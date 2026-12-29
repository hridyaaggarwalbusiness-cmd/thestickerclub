import test from "node:test";
import assert from "node:assert/strict";
import {
  carrier,
  settings,
  manifest,
  applyScan,
  scan,
  pickupSlot,
} from "../shipping/carrier.js";
import {
  ZipReader,
  Uint8ArrayReader,
  Uint8ArrayWriter,
  TextWriter,
} from "@zip.js/zip.js";
import { encryptedReport } from "../src/workbook.js";

const env = {
  CONFIRMED_ROUTE: JSON.stringify({
    channel: "stickiverse",
    client: "Club",
    warehouse: "Desk",
  }),
  WAREHOUSE: "Desk",
  CLIENT: "Club",
  COD_ENABLED: "true",
  PICKUP_IST: "10:00",
};
const cfg = settings(env);
const receipt = {
  id: "ST-" + "A".repeat(32),
  status: "Confirmed",
  terms: {
    threshold: 150,
    fee: 49,
    kind: "percent",
    amount: 15,
    minimum: 0,
    codFee: 19,
  },
  items: { a: { id: "cat", size: 7, qty: 2, unit: 50 } },
};
const shipping = {
  name: "Test",
  phone: "+91 9999999999",
  address: "Test & Demo",
  pin: "110001",
  city: "Delhi",
  state: "Delhi",
};
const order = { receipt, shipping, orderNumber: "STV-000001" };
test("booking never falls back to a private reference", () => {
  for (const orderNumber of [undefined, receipt.id, "STV-000000", "STV-1"])
    assert.throws(
      () => manifest({ ...order, orderNumber }, {}, null, "key", cfg),
      /Order number unavailable/,
    );
});
test("COD uses frozen discount, fee once and a single 50 g Surface flyer", () => {
  const s = manifest(order, {}, null, "key", cfg).shipments[0];
  assert.equal(s.cod_amount, 153);
  assert.equal(s.total_amount, 153);
  assert.equal(s.phone, "9999999999");
  assert.equal(s.weight, 50);
  assert.equal(s.shipping_mode, "Surface");
  assert.equal(s.seller_name, "Stickiverse");
  assert.throws(() => manifest(order, {}, null, "key", { ...cfg, cod: false }));
  assert.throws(() =>
    manifest(
      { ...order, receipt: { ...receipt, cancelRequested: 1 } },
      {},
      null,
      "key",
      cfg,
    ),
  );
  assert.throws(() =>
    manifest(
      { ...order, receipt: { ...receipt, tracking: "AWB" } },
      {},
      null,
      "key",
      cfg,
    ),
  );
  assert.throws(() => settings({}));
});
test("prepaid needs matching private bank evidence and never requests COD", () => {
  const row = structuredClone(order);
  delete row.receipt.terms.codFee;
  row.receipt.upiRevision = 1;
  const ops = { paidAt: 2, utr: "123456789012", verifiedBy: "manager" };
  assert.throws(() => manifest(row, ops, "other", "key", cfg));
  assert.throws(() => manifest(row, {}, "key", "key", cfg));
  const s = manifest(row, ops, "key", "key", cfg).shipments[0];
  assert.equal(s.cod_amount, 0);
  assert.equal(s.total_amount, 134);
  assert.equal(s.payment_mode, "Prepaid");
  assert.equal(s.shipping_mode, "Surface");
  assert.equal(s.weight, 50);
});
test("carrier requests use form encoding, private token and verified response", async () => {
  const payload = manifest(order, {}, null, "key", cfg);
  const api = carrier("fake", async (url, req) => {
    assert.equal(req.headers.Authorization, "Token fake");
    assert(!url.includes("fake"));
    assert.equal(req.redirect, "manual");
    if (url.includes("pin-codes"))
      return Response.json({
        delivery_codes: [
          { postal_code: { pin: 110001, cod: "Y", pre_paid: "N" } },
        ],
      });
    assert.deepEqual(
      JSON.parse(req.body.get("data")),
      JSON.parse(JSON.stringify(payload)),
    );
    return Response.json({
      success: true,
      packages: [{ status: "Success", waybill: "123456789012" }],
    });
  });
  await api.service(payload.shipments[0]);
  await assert.rejects(api.service({ pin: "110001", payment_mode: "Prepaid" }));
  assert.equal(await api.book(payload), "123456789012");
  await assert.rejects(
    carrier("fake", async () => Response.json({ success: false })).book(
      payload,
    ),
  );
  assert.equal(
    pickupSlot(Date.parse("2026-01-03T13:00:00+05:30"), "14:00").pickup_date,
    "2026-01-05",
  );
});
test("unknown, stale, duplicate and wrong-AWB scans cannot mark delivery", () => {
  const r = {
    ...receipt,
    shipment: { state: "Booked", due: 1, pickup: "queued" },
  };
  const at = Date.parse("2026-01-03T13:00:00+05:30");
  const delivery = {
    AWB: "123",
    Status: {
      Status: "Delivered",
      StatusType: "DL",
      StatusDateTime: "2026-01-03T13:00:00",
    },
  };
  assert(!scan(delivery, "321", at));
  applyScan(r, { name: "In transit", at: at - 10 }, at);
  assert.equal(r.status, "Shipped");
  assert(!r.shipment.pickup);
  assert(!applyScan(r, { name: "Booked", at: at - 20 }, at));
  const event = scan(delivery, "123", at);
  assert.equal(event.at, at);
  applyScan(r, event, at);
  assert.equal(r.status, "Delivered");
  assert(!r.shipment.due);
  assert(!applyScan(r, event, at));
  assert(!applyScan(r, { name: "In transit", at: at + 3 }, at + 3));
});
test("Excel ZIP rejects incorrect password, masks private data and encodes formulas as text", async () => {
  const password = crypto.randomUUID();
  const bytes = await encryptedReport(
    [
      ["Customer", "Phone", "Items", "Total"],
      ["private name", "9999999999", "=1+2 & <f>", 123],
    ],
    password,
    true,
  );
  const open = async (bytes) =>
    new ZipReader(new Uint8ArrayReader(bytes), {
      useWebWorkers: false,
    }).getEntries();
  const [file] = await open(bytes);
  assert(file.encrypted);
  await assert.rejects(
    file.getData(new Uint8ArrayWriter(), { password: "wrong" }),
  );
  const book = await file.getData(new Uint8ArrayWriter(), { password });
  const entries = await open(book);
  const xml = await entries
    .find((e) => e.filename.endsWith("sheet1.xml"))
    .getData(new TextWriter());
  assert(!/private name|9999999999|<f>/.test(xml));
  assert(xml.includes("=1+2 &amp; &lt;f&gt;"));
  assert(xml.includes("<v>123</v>"));
});

test("only the confirmed stickiverse mapping can enable booking", () => {
  for (const change of [
    { WAREHOUSE: "stickiverse" },
    { CLIENT: "Other" },
    { CONFIRMED_ROUTE: undefined },
    { CONFIRMED_ROUTE: env.CONFIRMED_ROUTE.replace("stickiverse", "Other") },
    {
      CONFIRMED_ROUTE: env.CONFIRMED_ROUTE.replace(
        "stickiverse",
        "Stickiverse",
      ),
    },
  ])
    assert.throws(() => settings({ ...env, ...change }), /stickiverse/);
  assert.throws(() =>
    manifest(order, {}, null, "key", { ...cfg, channel: "Other" }),
  );
});
test("keeps reference, SKU quantities and address for one 20 × 15 × 1 cm flyer", () => {
  const row = structuredClone(order);
  row.receipt.items.b = { id: "cat", size: 12.5, unit: 60, qty: 3 };
  const payload = manifest(row, {}, null, "key", cfg);
  assert.equal(payload.pickup_location.name, "Desk");
  const s = payload.shipments[0];
  assert.equal(s.order, order.orderNumber);
  assert.equal(s.add, shipping.address);
  assert.equal(s.products_desc, "Stickers cat-7 x2, cat-12_5 x3");
  assert.equal(s.quantity, 5);
  assert.equal(s.payment_mode, "COD");
  assert.equal(payload.shipments.length, 1);
  const f = payload.shipments[0];
  assert.deepEqual(
    [f.shipment_length, f.shipment_width, f.shipment_height],
    [20, 15, 1],
  );
  assert.equal(f.weight, 50);
});

test("pilot scope and capacity limits apply even with legacy parcel settings", () => {
  const pilot = settings({
    ...env,
    AUTO_PICKUP: "true",
    PICKUP_IST: undefined,
    PILOT_ORDER_ID: receipt.id,
    USE_CARRIER_DEFAULTS: "false",
    PACK_GRAMS: "8",
    ITEM_GRAMS: "1.2",
    MAX_ITEMS: "5",
    MODE: "Surface",
    HSN: "1234",
  });
  assert.equal(pilot.autoPickup, true);
  const [item] = manifest(order, {}, null, "key", pilot).shipments;
  assert.equal(item.weight, 50);
  assert.equal(item.shipping_mode, "Surface");
  assert.throws(() => settings({ ...env, MODE: "Express" }));
  assert.throws(() => settings({ ...env, MAX_ITEMS: "0" }));
  assert.throws(() => settings({ ...env, HSN: "invalid" }));
  assert.equal(item.shipment_length, 20);
  assert.throws(() => settings({ ...env, PILOT_ORDER_ID: "" }));
  assert.throws(() => settings({ ...env, AUTO_PICKUP: "yes" }));
  assert.throws(() =>
    manifest(order, {}, null, "key", {
      ...pilot,
      pilot: "ST-" + "B".repeat(32),
    }),
  );
  assert.throws(() => manifest(order, {}, null, "key", { ...pilot, max: 1 }));
});

test("label follows one carrier-supplied HTTPS link with no token, rejects malformed files", async () => {
  const awb = "123456789012",
    pdf = "%PDF-1.4\nfixture\n%%EOF";
  const s3 =
    "https://labels.s3.ap-south-1.amazonaws.com/label.pdf?signature=fixture";
  let downloads = 0;
  const label = (url, body = pdf, wbn = awb, status = 200) =>
    carrier("fixture", async (input, req) => {
      assert.equal(req.redirect, "manual");
      if (typeof input === "string") {
        assert.equal(req.headers.Authorization, "Token fixture");
        assert.equal(new URL(input).searchParams.get("wbns"), awb);
        return Response.json({ packages: [{ wbn, pdf_download_link: url }] });
      }
      downloads++;
      assert.equal(req.headers, undefined);
      assert.equal(input.href, url);
      return new Response(body, { status });
    }).label(awb);
  for (const url of [s3, "https://labels.delhivery.com/file"])
    assert.equal(atob(await label(url)), pdf);
  for (const url of [
    "http://labels.delhivery.com/file",
    "https://labels.delhivery.com.invalid/file",
    "https://s3.amazonaws.com.example.org/file",
    "https://user@labels.delhivery.com/file",
    "https://localhost/file",
  ])
    await assert.rejects(label(url));
  await assert.rejects(label(s3, pdf, "123456789013"));
  assert.equal(downloads, 2);
  await assert.rejects(label(s3, "<html>"));
  await assert.rejects(label(s3, "%PDF-1.4"));
  await assert.rejects(label(s3, "x".repeat(4000001)));
  await assert.rejects(label(s3, pdf, awb, 302));
});

test("one pickup request contains the warehouse, date, local slot and parcel count", async () => {
  const slot = pickupSlot(Date.parse("2026-01-02T07:59:00+05:30"), cfg.time);
  const request = (result) =>
    carrier("fixture", async (url, req) => {
      assert.equal(url, "https://track.delhivery.com/fm/request/new/");
      assert.equal(req.method, "POST");
      assert.deepEqual(JSON.parse(req.body), {
        pickup_date: "2026-01-02",
        pickup_time: "10:00:00",
        pickup_location: "Desk",
        expected_package_count: 2,
      });
      return Response.json(result);
    }).pickup(cfg, 2, slot);
  assert.equal(await request({ pickup_id: 12345 }), "12345");
  for (const result of [
    {},
    { pickup_id: 0 },
    { success: false, pickup_id: 12345 },
  ])
    await assert.rejects(request(result));
});

test("mismatched or ambiguous bookings never supply a waybill", async () => {
  const pkg = {
    status: "Success",
    waybill: "123456789012",
    refnum: order.orderNumber,
  };
  for (const packages of [
    [{ ...pkg, refnum: "OTHER" }],
    [pkg, pkg],
    [{ ...pkg, waybill: 12345678901234567890 }],
    [],
  ]) {
    await assert.rejects(
      carrier("fixture", async () =>
        Response.json({ success: true, packages }),
      ).book(manifest(order, {}, null, "key", cfg)),
    );
  }
});

test("return and cancellation stop polling, future scans are ignored", () => {
  const at = Date.parse("2026-01-01T12:00:00Z");
  for (const [StatusType, Status, name] of [
    ["DL", "RTO", "Returned"],
    ["CN", "Cancelled", "Cancelled"],
  ]) {
    const r = { ...receipt, shipment: { pickup: "scheduled", due: at } };
    const shipment = {
      AWB: "123",
      Status: {
        StatusType,
        Status,
        StatusDateTime: new Date(at).toISOString(),
      },
    };
    assert.equal(scan(shipment, "123", at - 600000), undefined);
    applyScan(r, scan(shipment, "123", at), at);
    assert.equal(r.status, name);
    assert.equal(r.shipment.terminal, true);
    assert(!r.shipment.due && !r.shipment.pickup);
  }
});

test("a pickup timeout stays under review and never automatically resubmits", async () => {
  const { pickups } = await import("../shipping/workflow.js");
  const shipment = { channel: "stickiverse", pickup: "queued" };
  let gate = null,
    calls = 0;
  const snapshot = (v) => ({ val: () => v });
  const db = {
    ref(name) {
      if (name === "shippingPickup")
        return {
          get: async () => snapshot(gate),
          transaction: async (fn) => {
            gate = fn(gate);
            return { committed: true };
          },
          child: (field) => ({
            set: async (value) => {
              gate[field] = value;
            },
          }),
        };
      if (name === "orders")
        return {
          orderByChild() {
            return this;
          },
          equalTo() {
            return this;
          },
          limitToFirst() {
            return this;
          },
          get: async () => snapshot({ order: { receipt: { shipment } } }),
        };
      if (name === "shippingAudit")
        return { push: () => ({ set: async () => {} }) };
      assert.equal(name, "orders/order/receipt/shipment");
      return {
        transaction: async (fn) => Object.assign(shipment, fn(shipment)),
      };
    },
  };
  const api = {
    pickup: async () => {
      calls++;
      throw Error("timeout");
    },
  };
  for (let n = 0; n < 2; n++) await pickups(db, api, cfg, Date.now());
  assert.equal(gate.review, true);
  assert.equal(shipment.pickup, "review");
  assert.equal(calls, 1);
});

test("destination check uses only the saved PIN for read-only carrier requests", async () => {
  const { checkDestination } = await import("../shipping/workflow.js");
  let requested = 0;
  const api = carrier("fixture", async (url, req) => {
    requested++;
    assert.equal(
      url,
      "https://track.delhivery.com/c/api/pin-codes/json/?filter_codes=110001",
    );
    assert.equal(req.body, undefined);
    assert.equal(req.method ?? "GET", "GET");
    return Response.json({
      delivery_codes: [
        { postal_code: { pin: 110001, pre_paid: "Y", cod: "N" } },
      ],
    });
  });
  const row = structuredClone(order);
  const db = {
    ref(path) {
      assert.equal(path, "orders/sample");
      return { get: async () => ({ val: () => row }) };
    },
  };
  await assert.rejects(checkDestination(db, api, "sample"), /not serviceable/);
  row.receipt.upiRevision = 1;
  assert.deepEqual(await checkDestination(db, api, "sample"), {
    serviceable: true,
    paymentMode: "Prepaid",
  });
  row.shipping.pin = "bad";
  await assert.rejects(checkDestination(db, api, "sample"), /PIN/);
  assert.equal(requested, 2);
});

test("an embargo overrides a positive serviceability flag", async () => {
  const api = carrier("fixture", async () =>
    Response.json({
      delivery_codes: [
        { postal_code: { pin: 110001, pre_paid: "Y", remarks: "Embargo" } },
      ],
    }),
  );
  await assert.rejects(
    api.service({ pin: "110001", payment_mode: "Prepaid" }),
    /not serviceable/,
  );
});

test("pickup requests target 10 AM IST with lead time and skip Sundays", () => {
  const c = settings({ ...env, PICKUP_IST: undefined });
  assert.equal(c.time, "10:00");
  for (const [now, expected] of [
    ["2026-01-01T20:00:00Z", "2026-01-02"],
    ["2026-01-02T08:00:00+05:30", "2026-01-02"],
    ["2026-01-02T08:00:01+05:30", "2026-01-03"],
    ["2026-01-03T18:00:00+05:30", "2026-01-05"],
    ["2026-01-04T06:00:00+05:30", "2026-01-05"],
  ])
    assert.deepEqual(pickupSlot(Date.parse(now), c.time), {
      pickup_date: expected,
      pickup_time: "10:00:00",
    });
  assert.throws(() => settings({ ...env, PICKUP_IST: "18:00" }));
});

test("single-price stickers ship without a size suffix", () => {
  const row = structuredClone(order);
  row.receipt.items.a.size = 0;
  const [item] = manifest(row, {}, null, "key", cfg).shipments;
  assert.equal(item.products_desc, "Stickers cat x2");
  assert.equal(item.cod_amount, 153);
  row.receipt.items.a.size = -1;
  assert.throws(() => manifest(row, {}, null, "key", cfg));
});
