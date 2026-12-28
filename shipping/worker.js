import { createRemoteJWKSet, jwtVerify } from "jose";
export { ShippingIdentity } from "./identity.js";
import { workerIdentity } from "./identity.js";
import { database } from "./database.js";
import { carrier, settings, awbPattern, Hold } from "./carrier.js";
import { start, quota, manager, pickups, poll, read } from "./workflow.js";
const project = "stickkerclub",
  number = "252333858621";
const origin = "https://stickkerclub-admin.web.app";
const identity = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
const apps = createRemoteJWKSet(
  new URL("https://firebaseappcheck.googleapis.com/v1/jwks"),
);
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers":
    "Authorization,Content-Type,X-Firebase-AppCheck",
  "Cache-Control": "no-store",
};
const reply = (data, status = 200) => Response.json(data, { status, headers });
const enabled = (env) =>
  env.SHIPPING_ENABLED === "true" && !!env.DELHIVERY_TOKEN;

async function authenticate(req, env) {
  const { payload } = await jwtVerify(
    (req.headers.get("Authorization") || "").replace(/^Bearer /, ""),
    identity,
    {
      algorithms: ["RS256"],
      issuer: "https://securetoken.google.com/" + project,
      audience: project,
      requiredClaims: ["sub", "exp", "iat", "auth_time"],
    },
  );
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(payload.sub)) throw Error();
  const check = await jwtVerify(
    req.headers.get("X-Firebase-AppCheck") || "",
    apps,
    {
      algorithms: ["RS256"],
      issuer: "https://firebaseappcheck.googleapis.com/" + number,
      audience: "projects/" + number,
      requiredClaims: ["sub", "exp", "iat"],
    },
  );
  if (check.payload.sub !== "1:252333858621:web:55042df8cf45c49c3a6f54")
    throw Error();
  return { uid: payload.sub, token: payload };
}
async function action(db, env, uid, { action, key }) {
  if (action === "check") {
    if (!env.DELHIVERY_TOKEN)
      throw new Hold("No courier credential configured.");
    await carrier(env.DELHIVERY_TOKEN).service({
      pin: "122003",
      payment_mode: "Prepaid",
    });
    return { serviceable: true };
  }
  if (!enabled(env)) throw new Hold("Live shipping is disabled.");
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
    throw new Hold("Invalid order.");
  const api = carrier(env.DELHIVERY_TOKEN);
  if (action === "start") return start(db, api, settings(env), key, uid);
  if (action === "label") {
    const r = await read(db.ref("orders/" + key + "/receipt"));
    if (!r?.shipment || !awbPattern.test(r.tracking))
      throw new Hold("Shipment unavailable.");
    await db
      .ref("shippingAudit")
      .push()
      .set({ action, key, uid, at: Date.now() });
    return { pdf: await api.label(r.tracking) };
  }
  throw new Hold("Unknown action.");
}
async function webhook(req, env) {
  const expected = new TextEncoder().encode("Bearer " + env.DELHIVERY_WEBHOOK),
    sent = new TextEncoder().encode(req.headers.get("Authorization") || "");
  if (
    !enabled(env) ||
    expected.length < 39 ||
    expected.length !== sent.length ||
    !crypto.subtle.timingSafeEqual(expected, sent)
  )
    return reply({}, 403);
  const awb = String((await req.json())?.Shipment?.AWB || "");
  if (!awbPattern.test(awb)) return reply({}, 400);
  const db = await database(env);
  await quota(db.ref("shippingLimits/hook"), 120);
  const key = await read(db.ref("shippingIndex/" + awb));
  // A scan only triggers a verified read. Never trust status in a push.
  if (key) {
    const ref = db.ref("orders/" + key + "/receipt/shipment");
    await ref.transaction((s) =>
      s?.due && !s.terminal && Date.now() - (s.lastPoll || 0) > 30000
        ? { ...s, due: Date.now() }
        : undefined,
    );
    await poll(db, carrier(env.DELHIVERY_TOKEN), key, Date.now());
  }
  return reply({ ok: true });
}

export default {
  async fetch(req, env) {
    try {
      // Temporary install verification. No shipment or customer reads.
      if(req.method==="POST" && new URL(req.url).pathname==="/install" && !enabled(env)){
        const proof=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(req.headers.get("X-Install")||""));
        if(Array.from(new Uint8Array(proof),n=>n.toString(16).padStart(2,"0")).join("")!=="43adb2832ed3e5eac35073bfc0523babe05fd69de1b1270a3a28ac674659de2b")return reply({},403);
        const diagnostic=e=> e.message.replace(/https?:[^ ]+/g,"URL").replace(/[a-zA-Z0-9_-]{18,}/g,"[redacted]").slice(0,125);
        const identityStatus=await workerIdentity(env).catch(e=>({problem:diagnostic(e)}));
        const {localId}=identityStatus;
        let databaseConnected=false,service="unverified";
        if(localId)try{await read((await database(env)).ref("ownerEmail"));databaseConnected=true;}catch(e){identityStatus.problem=diagnostic(e)}
        if(env.DELHIVERY_TOKEN){
          try{await carrier(env.DELHIVERY_TOKEN,async(url,opts)=>{
            const r=await fetch(url,opts);
            if(!r.ok || !r.headers.get("content-type")?.includes("json"))throw Error("HTTP "+r.status);
            return r;
          }).service({pin:"122003",payment_mode:"Prepaid"});service="ok";}catch(e){service=e instanceof Hold?"unserviceable":diagnostic(e);}
        }
        return reply({localId,databaseConnected,service,problem:identityStatus.problem});
      }
      if (req.method === "GET" && new URL(req.url).pathname === "/")
        return reply({
          service: "Stickiverse Shipping",
          shippingEnabled: enabled(env),
        });
      if (req.method === "OPTIONS") return new Response(null, { headers });
      if (
        req.method !== "POST" ||
        Number(req.headers.get("Content-Length")) > 65536
      )
        return reply({}, 400);
      const path = new URL(req.url).pathname;
      if (path === "/hook") return await webhook(req, env);
      if (path !== "/admin" || req.headers.get("Origin") !== origin)
        return reply({}, 403);
      const auth = await authenticate(req, env).catch(() => null);
      if (!auth)
        return reply(
          { error: "Sign in again and check App Check settings." },
          401,
        );
      const db = await database(env);
      if (!(await manager(db, auth)))
        return reply({ error: "Manager access required." }, 403);
      await quota(db.ref("shippingLimits/" + auth.uid), 30);
      return reply(await action(db, env, auth.uid, await req.json()));
    } catch (e) {
      return reply(
        {
          error:
            e instanceof Hold
              ? e.message
              : "Service unavailable. Check the order before retrying.",
        },
        e instanceof Hold ? 409 : 503,
      );
    }
  },
  async scheduled(event, env) {
    if (env.IDENTITY && !enabled(env)) await workerIdentity(env);
    if (!enabled(env)) return;
    try {
      const db = await database(env),
        api = carrier(env.DELHIVERY_TOKEN),
        now = Date.now();
      // Separate batches keep each invocation below the Workers Free subrequest cap.
      if (Math.floor(event.scheduledTime / 300000) % 2 === 0)
        return await pickups(db, api, settings(env), now);
      const due = await read(
        db
          .ref("orders")
          .orderByChild("receipt/shipment/due")
          .startAt(1)
          .endAt(now)
          .limitToFirst(6),
      );
      const batch = await Promise.allSettled(
        Object.keys(due || {}).map((key) => poll(db, api, key, now)),
      );
      if (batch.some((r) => r.status === "rejected")) throw Error();
    } catch {
      throw Error("Shipping sync incomplete. Check pending orders.");
    }
  },
};
