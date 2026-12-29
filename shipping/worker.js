import { createRemoteJWKSet, jwtVerify } from "jose";
export { ShippingIdentity } from "./identity.js";
import { deploymentRoute } from "./identity.js";
import { numbers } from "./numbers.js";
import { database } from "./database.js";
import { carrier, settings, awbPattern, Hold } from "./carrier.js";
import {
  checkDestination,
  start,
  quota,
  manager,
  pickups,
  poll,
  read,
} from "./workflow.js";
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
// Match the selected warehouse byte for byte without publishing its label.
// This is a configuration guard. Credentials and route approval remain separate.
async function activeSettings(env) {
  if (env.SHIPPING_ENABLED !== "true" || !env.DELHIVERY_TOKEN?.trim())
    return false;
  try {
    const config = settings(env, await deploymentRoute(env));
    const { warehouse } = config;
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(warehouse),
    );
    const fingerprint = Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    return fingerprint ===
      "72cde7782d6be28fc014a20374fd226130000ed6fe790e09ca650515c1627900"
      ? config
      : false;
  } catch {
    return false;
  }
}

async function authenticate(req, env, customer = false) {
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
  if (customer) {
    if (payload.firebase?.sign_in_provider !== "google.com") throw Error();
    return { uid: payload.sub };
  }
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
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
    throw new Hold("Invalid order.");
  if (!env.DELHIVERY_TOKEN?.trim())
    throw new Hold("No courier credential configured.");
  const api = carrier(env.DELHIVERY_TOKEN);
  if (action === "destination") return checkDestination(db, api, key);
  const config = await activeSettings(env);
  if (!config) throw new Hold("Live shipping is disabled.");
  if (action === "start") return start(db, api, config, key, uid);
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
    expected.length < 39 ||
    expected.length !== sent.length ||
    !crypto.subtle.timingSafeEqual(expected, sent) ||
    !(await activeSettings(env))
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
      if (req.method === "GET" && new URL(req.url).pathname === "/") {
        const shippingEnabled = !!(await activeSettings(env));
        return reply({
          service: "Stickiverse Shipping",
          orderReference: "STV",
          shippingEnabled,
          codEnabled: shippingEnabled && env.COD_ENABLED === "true",
        });
      }
      if (new URL(req.url).pathname === "/numbers") {
        const source = req.headers.get("Origin");
        if (![origin, "https://stickkerclub.web.app"].includes(source))
          return reply({}, 403);
        const options = {
          headers: {
            ...headers,
            "Access-Control-Allow-Origin": source,
            Vary: "Origin",
          },
        };
        if (req.method === "OPTIONS") return new Response(null, options);
        if (req.method !== "POST") return reply({}, 405);
        const admin = source === origin;
        const auth = await authenticate(req, env, !admin).catch(() => null);
        if (!auth) return Response.json({}, { ...options, status: 401 });
        const db = await database(env);
        if (admin && !(await manager(db, auth))) return reply({}, 403);
        await quota(db.ref("shippingLimits/numbers/" + auth.uid), 30);
        return Response.json(await numbers(db, auth.uid, admin), options);
      }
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
    const config = await activeSettings(env);
    if (!config) return;
    try {
      const db = await database(env),
        api = carrier(env.DELHIVERY_TOKEN),
        now = Date.now();
      // Separate batches keep each invocation below the Workers Free subrequest cap.
      if (Math.floor(event.scheduledTime / 300000) % 2 === 0)
        return await pickups(db, api, config, now);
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
