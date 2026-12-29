// The Cloudflare object has no public endpoint. Its single account is
// provisioned internally, independently of any shopper or manager.
export class ShippingIdentity {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      if (new URL(request.url).pathname === "/public-key") {
        const storage = this.ctx.storage;
        let keys = await storage.get("routeKeys");
        if (!keys) {
          const pair = await crypto.subtle.generateKey(
            {
              name: "RSA-OAEP",
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash: "SHA-256",
            },
            true,
            ["encrypt", "decrypt"],
          );
          keys = {
            public: await crypto.subtle.exportKey("jwk", pair.publicKey),
            private: await crypto.subtle.exportKey("pkcs8", pair.privateKey),
          };
          await storage.put("routeKeys", keys);
        }
        return Response.json(keys.public);
      }
      if (this.token && Date.now() < this.until)
        return Response.json(this.token);

      const storage = this.ctx.storage;
      const login = await storage.get("login");
      const uid = await storage.get("uid");
      if (!login || !uid) return new Response(null, { status: 503 });
      const config = await fetch(
        "https://stickkerclub-admin.web.app/__/firebase/init.json",
        { signal: AbortSignal.timeout(5000) },
      )
        .then((r) => r.json())
        .catch(() => null);
      if (
        config?.projectId !== "stickkerclub" ||
        config.appId !== "1:252333858621:web:55042df8cf45c49c3a6f54"
      )
        return new Response("Config", { status: 503 });
      const response = await fetch(
        "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword" +
          "?key=" +
          encodeURIComponent(config.apiKey),
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({ ...login, returnSecureToken: true }),
        },
      );
      if (!response.ok) return new Response(null, { status: 503 });
      const { idToken, localId } = await response.json();
      if (!idToken || !localId || (uid && localId !== uid))
        return new Response(null, { status: 403 });
      this.token = { idToken };
      this.until = Date.now() + 3000000;
      return Response.json(this.token);
    });
  }
}
export async function workerIdentity(env) {
  const stub = env.IDENTITY.get(env.IDENTITY.idFromName("shipping"));
  const response = await stub.fetch("https://identity.internal/");
  if (!response.ok) throw Error("Worker identity unavailable");
  return response.json();
}
