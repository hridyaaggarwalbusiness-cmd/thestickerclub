// The Cloudflare object has no public endpoint. Its single account is
// provisioned internally, independently of any shopper or manager.
export class ShippingIdentity {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch() {
    return this.ctx.blockConcurrencyWhile(async () => {
      if (this.token && Date.now() < this.until)
        return Response.json(this.token);

      const storage = this.ctx.storage;
      let login = await storage.get("login");
      const create = !login;
      if (create) {
        login = {
          email: "shipping-" + crypto.randomUUID() + "@stickiverse.invalid",
          password: crypto.randomUUID() + crypto.randomUUID() + "!4Z",
        };
        await storage.put("login", login);
      }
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
      const authenticate = async (action) => {
        const response = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:" +
            action +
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
        return response;
      };
      const previous = await storage.get("uid");
      let response = await authenticate(
        create ? "signUp" : "signInWithPassword",
      );
      if (!response.ok && !previous && !create)
        response = await authenticate("signUp");
      if (!response.ok) {
        const code = (
          await response.json().catch(() => null)
        )?.error?.message?.split(" ")[0];
        return new Response(
          /^[A-Z_]{2,60}$/.test(code) ? code : "Auth " + response.status,
          { status: 503 },
        );
      }
      const { idToken, localId } = await response.json();
      const uid = await storage.get("uid");
      if (!idToken || !localId || (uid && localId !== uid))
        return new Response(null, { status: 403 });
      if (!uid) await storage.put("uid", localId);
      this.token = { idToken, localId };
      this.until = Date.now() + 3000000;
      return Response.json(this.token);
    });
  }
}
export async function workerIdentity(env) {
  const stub = env.IDENTITY.get(env.IDENTITY.idFromName("shipping"));
  const response = await stub.fetch("https://identity.internal/");
  if (!response.ok) throw Error("Identity " + (await response.text()));
  return response.json();
}
