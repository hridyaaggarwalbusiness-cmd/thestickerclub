import { timingSafeEqual } from "node:crypto";
// Cloudflare exposes this extension on SubtleCrypto.
crypto.subtle.timingSafeEqual ??= timingSafeEqual;
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

// Simulate the private warehouse match for the synthetic Desk fixture only.
// The separate mismatch case below exercises the real digest.
function fixtureWarehouse(t) {
  t.mock.method(crypto.subtle, "digest", async (algorithm, input) => {
    assert.equal(algorithm, "SHA-256");
    assert.equal(new TextDecoder().decode(input), "Desk");
    return Uint8Array.from(
      Buffer.from(
        "72cde7782d6be28fc014a20374fd226130000ed6fe790e09ca650515c1627900",
        "hex",
      ),
    ).buffer;
  });
}

test("untrusted requests fail before provider or database access", async (t) => {
  fixtureWarehouse(t);
  const req = (path, headers = {}) =>
    new Request("https://example.invalid/" + path, {
      method: "POST",
      headers,
      body: "{}",
    });
  assert.equal((await worker.fetch(req("admin"), {})).status, 403);
  assert.equal(
    (
      await worker.fetch(
        req("admin", { Origin: "https://stickkerclub-admin.web.app" }),
        {},
      )
    ).status,
    401,
  );
  const env = {
    SHIPPING_ENABLED: "true",
    PICKUP_IST: "14:00",
    CLIENT: "Club",
    WAREHOUSE: "Desk",
    CONFIRMED_ROUTE: JSON.stringify({
      channel: "stickiverse",
      client: "Club",
      warehouse: "Desk",
    }),
    DELHIVERY_TOKEN: "fake",
    DELHIVERY_WEBHOOK: "a".repeat(40),
  };
  assert.equal(
    (
      await worker.fetch(
        req("hook", { Authorization: "Bearer " + "b".repeat(40) }),
        env,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await worker.fetch(
        req("hook", { Authorization: "Bearer " + env.DELHIVERY_WEBHOOK }),
        env,
      )
    ).status,
    400,
  );
  await worker.scheduled({ scheduledTime: 0 }, { SHIPPING_ENABLED: "false" });
});

test("status works before Firebase setup and never returns the token", async () => {
  const res = await worker.fetch(new Request("https://example.invalid/"), {
    SHIPPING_ENABLED: "false",
    DELHIVERY_TOKEN: "fake",
  });
  assert.deepEqual(await res.json(), {
    service: "Stickiverse Shipping",
    shippingEnabled: false,
    codEnabled: false,
  });
});

test("shipping stays disabled when the switch or credential is missing", async () => {
  for (const env of [
    { DELHIVERY_TOKEN: "fake" },
    { SHIPPING_ENABLED: "true" },
    { SHIPPING_ENABLED: "true", DELHIVERY_TOKEN: "fake" },
  ]) {
    const response = await worker.fetch(
      new Request("https://example.invalid/"),
      env,
    );
    assert.equal((await response.json()).shippingEnabled, false);
    await worker.scheduled({ scheduledTime: 0 }, env);
  }
});

test("installation is closed and disabled scheduler does not touch the account", async () => {
  const env = {
    SHIPPING_ENABLED: "false",
    IDENTITY: {
      idFromName() {
        assert.fail("unexpected login");
      },
    },
  };
  const result = await worker.fetch(
    new Request("https://example.invalid/install", { method: "POST" }),
    env,
  );
  assert.equal(result.status, 403);
  await worker.scheduled({ scheduledTime: 0 }, env);
});

test("public readiness requires a full route and reports COD independently", async (t) => {
  const env = {
    SHIPPING_ENABLED: "true",
    DELHIVERY_TOKEN: "fixture",
    CLIENT: "Club",
    WAREHOUSE: "Desk",
    CONFIRMED_ROUTE: JSON.stringify({
      channel: "stickiverse",
      client: "Club",
      warehouse: "Desk",
    }),
  };
  const read = async () =>
    (await worker.fetch(new Request("https://example.invalid/"), env)).json();
  assert.equal((await read()).shippingEnabled, false);
  env.AUTO_PICKUP = "true";
  // Even a self-consistent client and route cannot select another warehouse.
  assert.equal((await read()).shippingEnabled, false);
  fixtureWarehouse(t);
  assert.deepEqual(await read(), {
    service: "Stickiverse Shipping",
    shippingEnabled: true,
    codEnabled: false,
  });
  env.COD_ENABLED = "true";
  assert.equal((await read()).codEnabled, true);
  env.PILOT_ORDER_ID = "bad";
  assert.equal((await read()).shippingEnabled, false);
  assert.equal((await read()).codEnabled, false);
});
