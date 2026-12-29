import { timingSafeEqual } from "node:crypto";
// Cloudflare exposes this extension on SubtleCrypto.
crypto.subtle.timingSafeEqual ??= timingSafeEqual;
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

test("untrusted requests fail before provider or database access", async () => {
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
    USE_CARRIER_DEFAULTS: "true",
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

test("public readiness requires a full route and reports COD independently", async () => {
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
    USE_CARRIER_DEFAULTS: "true",
  };
  const read = async () =>
    (await worker.fetch(new Request("https://example.invalid/"), env)).json();
  assert.equal((await read()).shippingEnabled, false);
  env.AUTO_PICKUP = "true";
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
