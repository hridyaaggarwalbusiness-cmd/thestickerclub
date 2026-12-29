// The Cloudflare object has no public endpoint. Its single account is
// provisioned internally, independently of any shopper or manager.
export class ShippingIdentity {
  constructor(ctx, env) {
    this.sealed = env?.SEALED_ROUTE;
    this.ctx = ctx;
  }

  async fetch(request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const path = new URL(request.url).pathname;
      if (path === "/route") {
        // Only the fixed deployment binding is accepted. No supplied ciphertext
        // or key material is accepted from requests.
        if (!this.sealed) return new Response(null, { status: 503 });
        if (!this.route) {
          const keys = await this.ctx.storage.get("routeKeys");
          if (!keys?.private) return new Response(null, { status: 503 });
          const key = await crypto.subtle.importKey(
            "pkcs8",
            keys.private,
            { name: "RSA-OAEP", hash: "SHA-256" },
            false,
            ["decrypt"],
          );
          const plain = await crypto.subtle.decrypt(
            { name: "RSA-OAEP" },
            key,
            Uint8Array.from(atob(this.sealed), (c) => c.charCodeAt(0)),
          );
          const { channel, client, warehouse } = JSON.parse(
            new TextDecoder().decode(plain),
          );
          this.route = { channel, client, warehouse };
        }
        return Response.json(this.route);
      }
      if (path !== "/") return new Response(null, { status: 404 });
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

// Cache across health checks within one deployment. No identity token leaves
// the private service to obtain the shipping profile.
let cached;
export async function deploymentRoute(env) {
  if (!env.SEALED_ROUTE) return undefined;
  if (cached?.sealed === env.SEALED_ROUTE && cached.binding === env.IDENTITY)
    return cached.route;
  const stub = env.IDENTITY.get(env.IDENTITY.idFromName("shipping"));
  const response = await stub.fetch("https://identity.internal/route");
  if (!response.ok) throw Error("Shipping profile unavailable");
  const route = await response.json();
  if (!route?.warehouse || !route.client)
    throw Error("Incomplete shipping profile");
  cached = { sealed: env.SEALED_ROUTE, binding: env.IDENTITY, route };
  return route;
}
