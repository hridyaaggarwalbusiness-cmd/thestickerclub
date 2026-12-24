import { summary } from "../src/operations.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdirSync } from "node:fs";
import { products, totals } from "../src/catalog.js";

test("Catalog artwork, pricing and shipping", () => {
  assert.equal(products.length, new Set(products.map((p) => p.id)).size);
  for (const p of products) assert.ok(existsSync("public" + p.img));
  const item = { id: "koi", size: 10, qty: 2 };
  assert.deepEqual(totals([item], "STICK15"), {
    subtotal: 318,
    shipping: 0,
    deliveryCost: 40,
    freeFrom: 150,
    discount: 48,
    total: 270,
  });
  assert.equal(totals([{ ...item, qty: 4 }]).shipping, 0);
  assert.equal(totals([item], "STICK15", "cod").total, 289);
  assert.equal(totals([item], "STICK15", "upi").total, 270);
  assert.equal(totals([{ ...item, qty: 4 }], "", "cod").total, 655);
  for (const data of [
    [item, item],
    [],
    [{ ...item, id: "fake" }],
    [{ ...item, qty: -5 }],
    [{ ...item, size: 4 }],
  ])
    assert.throws(() => totals(data));
  assert.throws(() => totals([item], "INVALID"));
});

test(
  "Accounts, checkout, access control and fulfillment",
  { timeout: 20000 },
  async (t) => {
    mkdirSync("work", { recursive: true });
    const env = {
      ...process.env,
      PORT: "4789",
      STORE_DB: "work/test-" + randomUUID() + ".sqlite",
      STRIPE_SECRET_KEY: "",
    };
    const server = spawn(process.execPath, ["server.js"], {
      env,
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(() => server.kill());
    await once(server.stdout, "data");
    let cookie = "";
    async function send(path, data, status = 200) {
      const response = await fetch("http://localhost:4789/api/" + path, {
        method: data ? "POST" : "GET",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (response.headers.has("set-cookie"))
        cookie = response.headers.get("set-cookie").split(";")[0];
      const out = await response.json();
      assert.equal(response.status, status, path + " " + JSON.stringify(out));
      return out;
    }
    const address = {
      name: "Test Shopper",
      email: "buyer@example.com",
      phone: "9876543210",
      address: "123 Example Street",
      city: "Delhi",
      state: "Delhi",
      pin: "110001",
    };
    const account = { ...address, password: "Test example only" };
    await send("register", account);
    await send("logout", {});
    await send("login", { ...account, password: "not the password" }, 401);
    await send("login", account);
    const body = {
      address,
      items: [{ id: "cat", qty: 1, size: 7, unit: 0 }],
      method: "cod",
      key: randomUUID(),
      total: 0,
    };
    await send("orders", { ...body, method: "stripe" }, 400);
    await send("orders", { ...body, items: [] }, 400);
    const { id, bill } = await send("orders", body);
    assert.equal((await send("orders", body)).id, id);
    assert.equal(bill.total, 148);
    assert.equal(bill.codFee, 19);
    assert.equal((await send("orders")).length, 1);
    const track = { id, email: address.email };
    await send("track", { id, email: "visitor@example.com" }, 404);
    await send("contact", { ...address, message: "Help with a sticker" });
    await send("manage", undefined, 403);
    const cost = {
      id: "e".repeat(32),
      version: "a".repeat(32),
      previous: "",
      value: {
        name: "Ink",
        category: "Printing & materials",
        date: "2025-01-01",
        amount: "35.15",
      },
    };
    await send("manage/expense", cost, 403);
    await send("manage/status", { id, status: "Shipped" }, 403);
    execFileSync(process.execPath, ["manage.js", "grant", address.email], {
      env,
    });
    assert.equal((await send("manage")).messages.length, 1);
    await send("manage/expense", cost);
    await send("manage/expense", cost, 400);
    const changed = {
      ...cost,
      previous: cost.version,
      version: "b".repeat(32),
      value: { ...cost.value, amount: "100" },
    };
    await send("manage/expense", changed);
    const saved = (await send("manage")).expenses[cost.id];
    assert.equal(saved.versions[saved.latest].paise, 10000);
    assert.equal(Object.keys(saved.versions).length, 2);
    assert.ok(!(await send("config")).expenses);
    await send("manage/status", { id, status: "Delivered" }, 400);
    for (const status of ["Packing", "Shipped", "Delivered"]) {
      await send("manage/status", { id, status });
      assert.equal((await send("track", track)).status, status);
    }
    await send("cancel", track, 400);
    await send("manage/status", { id, status: "Returned" }, 400);
    await send("manage/status", { id, action: "refund", amount: 1 }, 400);
    for (const action of ["approve", "decline"]) {
      const { id } = await send("orders", { ...body, key: randomUUID() });
      const lookup = { id, email: address.email };
      const pending = await send("cancel", lookup);
      assert.equal(pending.status, "Confirmed");
      assert.ok(pending.cancelRequested);
      await send("cancel", lookup, 400);
      await send("manage/status", { id, status: "Packing" }, 400);
      await send("manage/status", { id, action });
      await send("manage/status", { id, action }, 400);
      const resolved = await send("track", lookup);
      assert.equal(
        resolved.status,
        action === "approve" ? "Cancelled" : "Confirmed",
      );
      assert.ok(
        action === "approve"
          ? resolved.cancelApproved
          : resolved.cancelDeclined,
      );
    }
    const proof =
      "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
    const manual = {
      ...body,
      key: randomUUID(),
      method: "upi",
      upiRevision: 1,
      proof,
    };
    await send("orders", manual, 400);
    await send("manage/config", {
      type: "upi",
      value: { enabled: true, qr: proof, payee: "Test shop" },
    });
    await send("orders", { ...manual, proof: null }, 400);
    await send("orders", { ...manual, upiRevision: 2 }, 400);
    const pendingUPI = await send("orders", manual);
    assert.equal(pendingUPI.status, "Payment review");
    assert.equal((await send("orders", manual)).id, pendingUPI.id);
    assert.ok(!JSON.stringify(pendingUPI).includes(proof));
    assert.equal(await send("manage/proof", { id: pendingUPI.id }), proof);
    const check = {
      id: pendingUPI.id,
      action: "verifyUPI",
      utr: "012345678901",
      amount: 129,
    };
    await send("manage/status", { id: pendingUPI.id, status: "Packing" }, 400);
    await send("manage/status", { ...check, amount: 137 }, 400);
    await send("manage/status", { ...check, utr: "123" }, 400);
    await send("manage/status", { id: pendingUPI.id, action: "flagUPI" });
    const held = summary([pendingUPI]);
    assert.deepEqual(
      [held.booked, held.collected, held.unpaid, held.units],
      [0, 0, 0, 0],
    );
    await send("manage/status", check);
    await send("manage/status", check, 400);
    const confirmed = (await send("manage")).orders.find(
      (o) => o.id === pendingUPI.id,
    );
    assert.equal(confirmed.status, "Confirmed");
    assert.equal(summary([confirmed]).collected, 129);
    const tracked = await send("track", {
      id: pendingUPI.id,
      email: address.email,
    });
    assert.ok(!tracked.utr && !tracked.proof);
    const duplicate = await send("orders", { ...manual, key: randomUUID() });
    await send("manage/status", { ...check, id: duplicate.id }, 400);
    assert.equal(
      (await send("track", { id: duplicate.id, email: address.email })).status,
      "Payment review",
    );
    await send("logout", {});
    await send("manage/proof", { id: pendingUPI.id }, 403);
    await send("orders", { ...manual, key: randomUUID() }, 400);
    await send("orders", undefined, 401);
    const guest = await send("orders", { ...body, key: randomUUID() });
    assert.equal(
      (await send("cancel", { id: guest.id, email: address.email })).status,
      "Confirmed",
    );
  },
);
