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
  USE_CARRIER_DEFAULTS: "true",
  COD_ENABLED: "true",
  PICKUP_IST: "14:00",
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
const order = { receipt, shipping };
test("COD uses frozen discount, fee once, and no guessed package details", () => {
  const s = manifest(order, {}, null, "key", cfg).shipments[0];
  assert.equal(s.cod_amount, 153);
  assert.equal(s.total_amount, 153);
  assert.equal(s.phone, "9999999999");
  assert(!("weight" in s));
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
test("keeps reference, SKU quantities and address and only supplies requested flyer dimensions", () => {
  const row = structuredClone(order);
  row.receipt.items.b = { id: "cat", size: 12.5, unit: 60, qty: 3 };
  const payload = manifest(row, {}, null, "key", cfg);
  assert.equal(payload.pickup_location.name, "Desk");
  const s = payload.shipments[0];
  assert.equal(s.order, receipt.id);
  assert.equal(s.add, shipping.address);
  assert.equal(s.products_desc, "Stickers cat-7 x2, cat-12_5 x3");
  assert.equal(s.quantity, 5);
  assert.equal(s.payment_mode, "COD");
  assert(!("shipment_width" in s));
  const f = manifest(
    row,
    {},
    null,
    "key",
    settings({ ...env, REQUIRE_DIMENSIONS: "true" }),
  ).shipments[0];
  assert.deepEqual(
    [f.shipment_length, f.shipment_width, f.shipment_height],
    [20, 15, 1],
  );
  assert(!("weight" in f));
});
