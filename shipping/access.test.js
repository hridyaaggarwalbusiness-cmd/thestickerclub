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
