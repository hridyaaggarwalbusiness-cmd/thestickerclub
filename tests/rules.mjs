import { numbers } from "../shipping/numbers.js";
import { carrier } from "../shipping/carrier.js";
import { rest } from "../shipping/database.js";
import { createMockUserToken } from "@firebase/util";
import { start, pickups, poll, manager } from "../shipping/workflow.js";
// Run only against the local Firebase Realtime Database emulator.
import { initializeApp, deleteApp } from "firebase/app";
import {
  getDatabase,
  query,
  orderByChild,
  equalTo,
  ref,
  get,
  set,
  update,
  connectDatabaseEmulator,
  serverTimestamp,
} from "firebase/database";
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  originals,
  terms,
  orderLine,
  configure,
  totals,
  calculate,
} from "../src/catalog.js";
import { changeConfig } from "../src/operations.js";
for (const k of ["http_proxy", "HTTP_PROXY", "HTTPS_PROXY", "https_proxy"])
  delete process.env[k];
const ns = "demo-sticker-club",
  port = 9003;
const seed = async (path, body) => {
  const r = await fetch(
    "http://127.0.0.1:" + port + "/" + path + ".json?ns=" + ns,
    {
      method: "PUT",
      headers: { Authorization: "Bearer owner" },
      body: JSON.stringify(body),
    },
  );
  if (!r.ok) throw Error(await r.text());
};
const apps = [];
function session(
  uid,
  verified = true,
  email = uid + "@example.com",
  provider = "google.com",
) {
  const app = initializeApp(
    { projectId: ns, databaseURL: "https://" + ns + ".firebaseio.com" },
    uid + "-" + apps.length,
  );
  apps.push(app);
  const db = getDatabase(app);
  connectDatabaseEmulator(db, "127.0.0.1", port, {
    mockUserToken: {
      sub: uid,
      firebase: { sign_in_provider: provider },
      email,
      email_verified: verified,
    },
  });
  return db;
}
const deny = (task) => assert.rejects(task, /permission.denied/i);
try {
  await seed(
    ".settings/rules",
    JSON.parse(fs.readFileSync("database.rules.json")),
  );
  await seed("", {
    ownerEmail: "owner@example.com",
    managers: { manager: true, invited: "invited@example.com" },
    variants: { "cat-7": orderLine({ id: "cat", size: 7, qty: 1 }) },
  });
  const admin = session("manager"),
    user = session("shopper");
  const shipping = {
    name: "Test User",
    address: "Test Street",
    state: "Delhi",
    city: "Delhi",
    email: "shopper@example.com",
    phone: "9876543210",
    pin: "110001",
  };
  const line = { id: "cat", size: 7, qty: 1 };
  const order = (code = "") => ({
    uid: "shopper",
    shipping,
    receipt: {
      id: "ST-" + "A".repeat(32),
      status: "Confirmed",
      terms: terms(code, "cod"),
      code,
      created: serverTimestamp(),
      items: { "cat-7": orderLine(line) },
    },
  });
  const path = "orders/" + "a".repeat(64);
  const next = "orders/" + "b".repeat(64);
  await deny(
    set(ref(session("shopper", true, undefined, "anonymous"), path), order()),
  );
  await deny(
    set(ref(session("shopper", true, undefined, "password"), path), order()),
  );
  for (const field of ["cancelRequested", "cancelDeclined", "cancelApproved"]) {
    const forged = order();
    forged.receipt[field] = serverTimestamp();
    await deny(set(ref(user, path), forged));
  }
  const forgedDelivery = order();
  forgedDelivery.receipt.terms.deliveryCost = 1;
  await deny(set(ref(user, path), forgedDelivery));
  delete forgedDelivery.receipt.terms.deliveryCost;
  await deny(set(ref(user, path), forgedDelivery));
  const noFee = order();
  delete noFee.receipt.terms.codFee;
  await deny(set(ref(user, path), noFee));
  noFee.receipt.terms.codFee = 1;
  await deny(set(ref(user, path), noFee));
  await set(ref(user, path), order());
  const pending = session("invited", false),
    wrong = session("invited", true, "wrong@example.com"),
    other = session("another", true, "invited@example.com");
  for (const account of [pending, wrong, other]) {
    await deny(get(ref(account, "orders")));
    await deny(set(ref(account, "shop/delivery"), { revision: 1 }));
  }
  for (const account of [session("invited"), session("owner")])
    assert.equal((await get(ref(account, "orders"))).size, 1);
  await deny(get(ref(session("owner", false), "orders")));
  const ownedOrders = (db, uid) =>
    query(ref(db, "orders"), orderByChild("uid"), equalTo(uid));
  assert.equal((await get(ownedOrders(user, "shopper"))).size, 1);
  assert.equal((await get(ownedOrders(other, "another"))).size, 0);
  await deny(get(ownedOrders(other, "shopper")));
  await deny(get(ref(user, "orders")));
  await deny(get(ref(user, "ops")));
  await deny(set(ref(user, "shop/delivery"), { revision: 1 }));
  await deny(set(ref(user, path + "/receipt/status"), "Delivered"));
  await deny(set(ref(user, path + "/receipt/tracking"), "foo"));
  await deny(update(ref(user), { [path + "/receipt/items/cat-7/unit"]: 1 }));
  const changes = {
    delivery: { fee: 25, threshold: 600, promo: "SAVE", days: "2-4" },
    stickers: {
      ...originals[0],
      state: "Live",
      prices: { 5: 70, 7: 125, 10: 150 },
      price: 125,
    },
    discounts: {
      code: "SAVE",
      amount: 10,
      kind: "flat",
      minimum: 50,
      enabled: true,
      expires: 0,
    },
  };
  const config = {};
  for (const [type, value] of Object.entries(changes)) {
    const [key, v] = changeConfig({ type, value });
    await set(ref(admin, "shop/" + key), v);
    await deny(set(ref(admin, "shop/" + key), v));
  }
  await deny(set(ref(user, next), order()));
  configure((await get(ref(user, "shop"))).val());
  const bad = order("SAVE");
  bad.receipt.terms.amount = 500;
  await deny(set(ref(user, next), bad));
  const correct = order("SAVE");
  await set(ref(user, next), correct);
  assert.equal(
    calculate(125, correct.receipt.terms).total,
    totals([line], "SAVE", "cod").total,
  );
  const at = (db, k = next) => ref(db, k + "/receipt");
  await deny(get(at(other)));
  await deny(
    set(ref(admin, next + "/receipt/shipment"), { state: "Delivered" }),
  );
  const locked = "orders/" + "9".repeat(64);
  await seed(locked, {
    ...(await get(ref(admin, path))).val(),
    receipt: {
      ...(await get(at(admin, path))).val(),
      shipment: { state: "Booking" },
    },
  });
  await deny(update(at(user, locked), { cancelRequested: serverTimestamp() }));
  await deny(update(at(admin, locked), { tracking: "test" }));
  await deny(
    update(at(admin, locked), {
      status: "Packing",
      "history/Packing": serverTimestamp(),
    }),
  );
  await deny(get(ref(admin, "shippingAudit")));
  const log = "reportAudit/" + "a".repeat(20);
  const exportRecord = {
    uid: "manager",
    report: "orders",
    at: serverTimestamp(),
    count: 10,
    full: false,
  };
  await deny(set(ref(user, log), exportRecord));
  await set(ref(admin, log), exportRecord);
  await deny(set(ref(admin, log), exportRecord));
  await deny(get(ref(user, log)));
  await seed(locked, null);
  let serviceDB;
  {
    // Drive the production REST adapter under the restricted password UID.
    await seed("shippingUid", "backend");
    const backend = rest(
      "http://127.0.0.1:" + port,
      createMockUserToken(
        { sub: "backend", firebase: { sign_in_provider: "password" } },
        ns,
      ),
      ns,
    );
    serviceDB = backend;
    const config = {
      channel: "stickiverse",
      warehouse: "Desk",
      client: "Club",
      cod: true,
      time: "10:00",
    };
    const skey = "7".repeat(64);
    const route = "orders/" + skey;
    const record = (await get(ref(admin, path))).val();
    await seed(route, record);
    const aliases = await numbers(backend, "shopper", false);
    assert.match(aliases[skey], /^STV-\d{6}$/);
    assert.equal(
      (await numbers(backend, "manager", true))[skey],
      aliases[skey],
    );
    assert.deepEqual(await numbers(backend, "stranger", false), {});
    await deny(get(ref(user, "shippingIndex/orderNumbers")));
    console.log("Private sequential order references passed.");
    await assert.rejects(backend.ref(route + "/shipping/name").set("changed"));
    await assert.rejects(backend.ref("managers/backend").set(true));
    assert.equal(await manager(backend, { uid: "manager", token: {} }), true);
    assert.equal(await manager(backend, { uid: "shopper", token: {} }), false);
    let posts = 0,
      requests = 0;
    const fake = {
      service: async () => {},
      book: async (payload) => {
        if (!posts) assert.equal(payload.shipments[0].order, aliases[skey]);
        posts++;
        return "123456789012";
      },
      pickup: async () => {
        requests++;
        return "12345";
      },
      track: async () => ({ name: "Delivered", at: Date.now() }),
    };
    const outcomes = await Promise.allSettled(
      [1, 2].map(() => start(backend, fake, config, skey, "manager")),
    );
    if (!posts) throw outcomes[0].reason;
    assert.equal(posts, 1);
    assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
    await pickups(backend, fake, config, Date.now());
    await pickups(backend, fake, config, Date.now());
    assert.equal(requests, 1);
    assert.equal(
      (await get(at(user, route))).val().shipment.pickupTime,
      "10:00",
    );
    assert.equal(
      (await get(at(user, route))).val().shipment.pickup,
      "scheduled",
    );
    await poll(backend, fake, skey, Date.now() + 1);
    assert.equal((await get(at(user, route))).val().status, "Delivered");
    assert.equal((await get(ref(admin, "ops/" + skey))).exists(), false);
    // The same shop reference cannot be submitted from a different record.
    const copy = "8".repeat(64);
    await seed("orders/" + copy, record);
    await assert.rejects(
      start(backend, fake, config, copy, "manager"),
      /Check Delhivery/,
    );
    assert.equal(posts, 1);
    await seed("orders/" + copy, null);
    // A carrier returning a previous AWB must not replace the original index.
    record.receipt.id = "ST-" + "B".repeat(32);
    await seed("orders/" + copy, record);
    await assert.rejects(
      start(backend, fake, config, copy, "manager"),
      /Check Delhivery/,
    );
    assert.equal(
      (await backend.ref("shippingIndex/123456789012").get()).val(),
      skey,
    );
    assert.equal(
      (await get(at(user, "orders/" + copy))).val().shipment.state,
      "Booking under review",
    );
    await seed("orders/" + copy, null);
    record.receipt.id = "ST-" + "C".repeat(32);
    // A new order needs its own key. Reusing a booked number must never POST.
    await seed(route, record);
    await assert.rejects(
      start(backend, fake, config, skey, "manager"),
      /Check Delhivery/,
    );
    assert.equal(posts, 2);
    const timeoutKey = "9".repeat(64);
    record.receipt.id = "ST-" + "F".repeat(32);
    let attempts = 0;
    await seed("orders/" + timeoutKey, record);
    await assert.rejects(
      start(
        backend,
        {
          ...fake,
          book: async () => {
            attempts++;
            throw Error("timeout");
          },
        },
        config,
        timeoutKey,
        "manager",
      ),
      /Check Delhivery/,
    );
    await assert.rejects(start(backend, fake, config, timeoutKey, "manager"));
    assert.equal(attempts, 1);
    await seed("orders/" + timeoutKey, null);
    assert.equal(posts, 2);
    record.receipt.id = "ST-" + "D".repeat(32);
    await seed(route, record);
    await assert.rejects(
      start(
        backend,
        {
          ...fake,
          service: async () => {
            await update(at(user, route), {
              cancelRequested: serverTimestamp(),
            });
          },
        },
        config,
        skey,
        "manager",
      ),
    );
    assert.equal(posts, 2);
    await seed(route, null);
  }

  const request = { cancelRequested: serverTimestamp() };
  const cancel = {
    status: "Cancelled",
    "history/Cancelled": serverTimestamp(),
  };
  await deny(update(at(user), cancel));
  await deny(update(at(other), request));
  await update(at(user), request);
  await deny(update(at(user), request));
  await deny(update(at(user), { cancelRequested: null }));
  await deny(
    update(at(user), { ...cancel, cancelApproved: serverTimestamp() }),
  );
  await deny(update(at(admin), cancel));
  await deny(
    update(at(admin), {
      status: "Packing",
      "history/Packing": serverTimestamp(),
    }),
  );
  await deny(update(at(admin), { cancelApproved: serverTimestamp() }));
  await update(at(admin), { ...cancel, cancelApproved: serverTimestamp() });
  await deny(update(at(admin), { cancelDeclined: serverTimestamp() }));
  await update(ref(admin), {
    [path + "/receipt/status"]: "Packing",
    [path + "/receipt/history/Packing"]: serverTimestamp(),
    ["ops/" + "a".repeat(64) + "/version"]: 1,
  });
  await update(at(user, path), request);
  await deny(update(at(user, path), { cancelDeclined: serverTimestamp() }));
  await update(at(admin, path), { cancelDeclined: serverTimestamp() });
  await deny(update(at(user, path), request));
  await update(ref(admin, path + "/receipt"), {
    tracking: "TRACK123",
    carrier: "Sample",
  });
  assert.equal(
    (await get(ref(user, path + "/receipt"))).val().items["cat-7"].unit,
    89,
  );
  assert.equal((await get(ref(admin, "orders"))).size, 2);
  const proof =
    "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
  const setup = { enabled: true, qr: proof, payee: "Test shop", revision: 1 };
  await deny(set(ref(user, "shop/upi"), setup));
  await set(ref(admin, "shop/upi"), setup);
  const payKey = "e".repeat(64),
    upath = "orders/" + payKey,
    imagePath = "proofs/" + payKey;
  const manual = order("SAVE");
  manual.receipt.id = "ST-" + "E".repeat(32);
  Object.assign(manual.receipt, {
    status: "Payment review",
    upiRevision: 1,
    payee: setup.payee,
  });
  const submission = { [upath]: manual, [imagePath]: proof };
  await deny(update(ref(user), submission));
  delete manual.receipt.terms.codFee;
  await deny(set(ref(user, upath), manual));
  await deny(set(ref(user, imagePath), proof));
  await deny(update(ref(user), { ...submission, [imagePath]: "invalid" }));
  await deny(update(ref(user), { ...submission, [upath]: order("SAVE") }));
  await update(ref(user), submission);
  await deny(get(ref(other, imagePath)));
  await deny(get(ref(user, imagePath)));
  await deny(set(ref(user, imagePath), proof));
  assert.equal((await get(ref(admin, imagePath))).val(), proof);
  const confirm = {
    status: "Confirmed",
    "history/Confirmed": serverTimestamp(),
  };
  await deny(update(at(admin, upath), confirm));
  await deny(
    update(at(admin, upath), {
      status: "Packing",
      "history/Packing": serverTimestamp(),
    }),
  );
  await deny(update(at(admin, upath), { tracking: "1234", carrier: "Demo" }));
  const flag = {
    status: "Payment issue",
    "history/Payment issue": serverTimestamp(),
  };
  await deny(update(at(user, upath), flag));
  await update(at(admin, upath), flag);
  const verify = (key, utr) => ({
    ["orders/" + key + "/receipt/status"]: "Confirmed",
    ["orders/" + key + "/receipt/history/Confirmed"]: serverTimestamp(),
    ["ops/" + key]: {
      version: 1,
      paidAt: serverTimestamp(),
      verifiedBy: "manager",
      utr,
    },
    ["upiReferences/" + utr]: key,
  });
  await deny(update(ref(user), verify(payKey, "123456789012")));
  await update(ref(admin), verify(payKey, "123456789012"));
  await deny(get(ref(user, "upiReferences/123456789012")));
  const secondKey = "f".repeat(64);
  await update(ref(user), {
    ["orders/" + secondKey]: manual,
    ["proofs/" + secondKey]: proof,
  });
  await deny(update(ref(admin), verify(secondKey, "123456789012")));
  await update(ref(admin), verify(secondKey, "123456789013"));
  await update(at(admin, upath), {
    status: "Packing",
    "history/Packing": serverTimestamp(),
  });
  console.log(
    "Private UPI evidence, bank review and duplicate reference checks passed.",
  );
  {
    // Real rules and REST operations, synthetic carrier transport only.
    const awb = "888888888888";
    let scans = 0,
      bookings = 0;
    const fakeProvider = carrier("fixture", async (url, req) => {
      assert.equal(req.headers.Authorization, "Token fixture");
      const endpoint = new URL(url);
      if (endpoint.pathname === "/c/api/pin-codes/json/")
        return Response.json({
          delivery_codes: [
            { postal_code: { pin: 110001, pre_paid: "Y", cod: "N" } },
          ],
        });
      if (endpoint.pathname === "/api/cmu/create.json") {
        bookings++;
        const [item] = JSON.parse(req.body.get("data")).shipments;
        assert.equal(
          item.order,
          (await numbers(serviceDB, "shopper", false))[payKey],
        );
        assert.match(item.order, /^STV-\d{6}$/);
        assert.equal(item.total_amount, 140);
        assert.equal(item.payment_mode, "Prepaid");
        assert.equal(item.cod_amount, 0);
        assert.equal(item.shipping_mode, "Surface");
        assert.equal(item.seller_name, "Stickiverse");
        assert.deepEqual(
          [
            item.weight,
            item.shipment_length,
            item.shipment_width,
            item.shipment_height,
          ],
          [50, 20, 15, 1],
        );
        return Response.json({
          success: true,
          packages: [{ status: "Success", waybill: awb, refnum: item.order }],
        });
      }
      assert.equal(endpoint.pathname, "/api/v1/packages/json/");
      assert.equal(endpoint.searchParams.get("waybill"), awb);
      const [StatusType, Status] = [
        ["UD", "In Transit"],
        ["UD", "Dispatched"],
        ["DL", "Delivered"],
      ][scans++];
      const StatusDateTime = new Date(
        Date.now() - 60000 + scans * 1000,
      ).toISOString();
      return Response.json({
        ShipmentData: [
          {
            Shipment: {
              AWB: awb,
              Status: { StatusType, Status, StatusDateTime },
            },
          },
        ],
      });
    });
    const cfg = {
      channel: "stickiverse",
      autoPickup: true,
      warehouse: "Desk",
      client: "Club",
      pilot: manual.receipt.id,
    };
    await start(serviceDB, fakeProvider, cfg, payKey, "manager");
    assert.equal(bookings, 1);
    await pickups(serviceDB, fakeProvider, cfg, Date.now());
    assert.equal(
      (await get(at(admin, upath))).val().shipment.pickup,
      "automatic",
    );
    await deny(get(at(other, upath)));
    await deny(get(ref(user, "shippingIndex/" + awb)));
    let time = Date.now();
    for (const name of ["In transit", "Out for delivery", "Delivered"]) {
      time += 610000;
      await Promise.all([
        poll(serviceDB, fakeProvider, payKey, time),
        poll(serviceDB, fakeProvider, payKey, time),
      ]);
      for (const actor of [admin, user]) {
        const r = (await get(at(actor, upath))).val();
        assert.equal(r.shipment.state, name);
        assert.equal(r.tracking, awb);
        assert.equal(r.status, name === "Delivered" ? "Delivered" : "Shipped");
      }
    }
    await poll(serviceDB, fakeProvider, payKey, time + 610000);
    assert.equal(scans, 3);
    console.log(
      "Prepaid booking, automatic pickup, restricted tracking and concurrent polls passed.",
    );
  }
  // Manager sizes are exact. Removing a size must also disable checkout
  const cost = "expenses/" + "a".repeat(32),
    v1 = "b".repeat(32),
    v2 = "c".repeat(32);
  const record = {
    name: "Label stock",
    category: "Packaging",
    vendor: "",
    note: "",
    day: Date.parse("2025-05-01"),
    paise: 9900,
    actor: "manager",
    previous: "",
    at: serverTimestamp(),
    voided: false,
  };
  const saveCost = (client, v, fields = {}) =>
    update(ref(client, cost), {
      latest: v,
      ["versions/" + v]: { ...record, ...fields },
    });
  await deny(saveCost(user, v1, { actor: "shopper" }));
  for (const invalid of [
    { paise: -1 },
    { paise: 3.4 },
    { name: "  " },
    { actor: "other" },
    { day: 86400000 * 400000 },
    { category: "x" },
    { voided: true },
    { extra: 1 },
  ]) {
    await deny(saveCost(admin, v1, invalid));
  }
  const deliveryEntry = (db, key, version, fields) =>
    update(ref(db, "expenses/delivery_" + key), {
      latest: version,
      ["versions/" + version]: { ...record, category: "Shipping", ...fields },
    });
  await deny(deliveryEntry(user, "a".repeat(64), v1, { actor: "shopper" }));
  await deny(deliveryEntry(admin, "0".repeat(64), v1, {}));
  await deliveryEntry(admin, "a".repeat(64), v1, { paise: 5000 });
  await deny(deliveryEntry(admin, "a".repeat(64), v2, { paise: 3000 }));
  await deliveryEntry(admin, "a".repeat(64), v2, { paise: 3000, previous: v1 });
  await saveCost(admin, v1);
  await deny(get(ref(user, "expenses")));
  await deny(get(ref(user, cost)));
  await deny(saveCost(admin, v2));
  await saveCost(admin, v2, { previous: v1, paise: 10000 });
  await deny(set(ref(admin, cost + "/versions/" + v1), null));
  await deny(set(ref(admin, cost + "/latest"), v1));
  await deny(set(ref(admin, cost), null));
  assert.equal((await get(ref(admin, cost + "/versions"))).size, 2);
  await deny(
    update(at(admin, path), {
      status: "Returned",
      "history/Returned": serverTimestamp(),
    }),
  );
  await deny(
    update(ref(admin, "ops/" + "a".repeat(64)), {
      version: 2,
      refunded: 1,
      refunds: { 1: { amount: 1, at: serverTimestamp() } },
    }),
  );
  console.log(
    "Manager expense permissions, validation and immutable history passed.",
  );
  // with the old price, even if the starter catalog offered that size.
  const [, resized] = changeConfig({
    type: "stickers",
    revision: 1,
    value: { ...changes.stickers, designNumber: "27", prices: { 12.5: 160 } },
  });
  await deny(set(ref(admin, "shop/stickers/cat"), resized));
  await update(ref(admin, "shop"), {
    "stickers/cat": resized,
    "designs/d27": "cat",
  });
  await deny(
    update(ref(admin, "shop"), {
      "stickers/other": { ...resized, id: "other", revision: 1 },
      "designs/d27": "other",
    }),
  );
  await deny(set(ref(admin, "shop/designs/d27"), null));
  const third = "orders/" + "c".repeat(64);
  await deny(set(ref(user, third), order("SAVE")));
  configure((await get(ref(user, "shop"))).val());
  const fractional = order("SAVE");
  const selected = orderLine({ id: "cat", size: 12.5, qty: 1 });
  fractional.receipt.items = { "cat-12_5": { ...selected, unit: 1 } };
  await deny(set(ref(user, third), fractional));
  fractional.receipt.items = { "cat-12_5": { ...selected, size: 7 } };
  await deny(set(ref(user, third), fractional));
  assert.equal(selected.designNumber, "27");
  fractional.receipt.items = {
    "cat-12_5": { ...selected, designNumber: "28" },
  };
  await deny(set(ref(user, third), fractional));
  fractional.receipt.items = { "cat-12_5": selected };
  await set(ref(user, third), fractional);
  const categoryConfig = {
    revision: 1,
    entries: [{ id: "c-demo", name: "Space Travel", hidden: false }],
  };
  await deny(set(ref(user, "shop/categories"), categoryConfig));
  await set(ref(admin, "shop/categories"), categoryConfig);
  assert.equal(
    (await get(ref(user, "shop/categories/entries/0/name"))).val(),
    "Space Travel",
  );
  // Existing sticker overrides keep their legacy prices until the next edit.
  await update(ref(admin, "shop"), {
    "stickers/cat": { ...resized, revision: 3, designNumber: "28" },
    "designs/d27": null,
    "designs/d28": "cat",
  });
  assert.equal(
    (
      await get(ref(admin, third + "/receipt/items/cat-12_5/designNumber"))
    ).val(),
    "27",
  );
  const legacy = { ...changes.stickers, revision: 4 };
  await update(ref(admin, "shop"), {
    "stickers/cat": legacy,
    "designs/d28": null,
  });
  configure((await get(ref(user, "shop"))).val());
  await set(ref(user, "orders/" + "d".repeat(64)), order("SAVE"));
  const [, single] = changeConfig({
    type: "stickers",
    revision: 4,
    value: {
      ...changes.stickers,
      designNumber: "29",
      prices: { 0: 120 },
      defaultSize: 0,
    },
  });
  await update(ref(admin, "shop"), {
    "stickers/cat": single,
    "designs/d29": "cat",
  });
  configure((await get(ref(user, "shop"))).val());
  const plain = order("SAVE");
  const item = orderLine({ id: "cat", size: 0, qty: 1 });
  assert.equal(item.unit, 120);
  plain.receipt.items = { "cat-0": item };
  await set(ref(user, "orders/" + "5".repeat(64)), plain);
  console.log("Single-price checkout without a size passed.");
  await set(ref(admin, "art/test"), "data:image/webp;base64,AA");
  await deny(set(ref(user, "art/test"), "data:image/webp;base64,AB"));
  console.log(
    "Order, discount, item, shipping, access and history rules passed.",
  );
} finally {
  await Promise.all(apps.map((a) => deleteApp(a)));
}
