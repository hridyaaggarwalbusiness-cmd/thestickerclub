import { bookingNumber } from "./numbers.js";
import {
  Hold,
  channel,
  flyer,
  manifest,
  applyScan,
  pickupSlot,
} from "./carrier.js";

export const read = async (ref) => (await ref.get()).val();
export async function manager(db, auth) {
  if (!auth) return false;
  const grant = await read(db.ref("managers/" + auth.uid));
  const { email, email_verified } = auth.token;
  return (
    grant === true ||
    !!(
      email_verified &&
      email &&
      (grant === email || (await read(db.ref("ownerEmail"))) === email)
    )
  );
}

export async function quota(ref, limit, now = Date.now()) {
  const result = await ref.transaction((v) => {
    if (!v || now >= v.until) return { count: 1, until: now + 60000 };
    if (v.count < limit) return { ...v, count: v.count + 1 };
  });
  if (!result.committed) throw new Hold("Too many requests. Wait a minute.");
}

// A manager can check an actual order even with live booking switched off.
// Send only the saved PIN to the carrier and never act on a browser-supplied PIN.
export async function checkDestination(db, api, key) {
  const row = await read(db.ref("orders/" + key));
  const pin = row?.shipping?.pin;
  if (!row?.receipt || !/^[1-9]\d{5}$/.test(pin))
    throw new Hold("Check the order PIN code.");
  const payment_mode = row.receipt.upiRevision ? "Prepaid" : "COD";
  await api.service({ pin, payment_mode });
  return { serviceable: true, paymentMode: payment_mode };
}

export async function start(db, api, c, key, uid) {
  const order = db.ref("orders/" + key),
    receipt = order.child("receipt");
  const [row, ops] = await Promise.all([
    read(order),
    read(db.ref("ops/" + key)),
  ]);
  if (!row) throw new Hold("Order unavailable.");
  const reference = /^\d{12}$/.test(ops?.utr)
    ? await read(db.ref("upiReferences/" + ops.utr))
    : null;
  const orderNumber = await bookingNumber(db, key);
  const payload = manifest(
    { ...row, orderNumber },
    ops || {},
    reference,
    key,
    c,
  );
  await api.service(payload.shipments[0]);
  // Lock against concurrent staff actions and cancellation requests before POST.
  const now = Date.now();
  const reservation = await receipt
    .child("shipment")
    .transaction((s) => (s ? undefined : { state: "Booking", updated: now }));
  if (!reservation.committed)
    throw new Hold("Order changed. Refresh to see its status.");
  const audit = db.ref("shippingAudit").push();
  try {
    await audit.set({
      action: "book",
      orderNumber,
      channel,
      packaging: flyer,
      key,
      uid,
      at: now,
      amount: payload.shipments[0].cod_amount,
    });
    // Different customer records can still carry the same shop order ID.
    // Keep both locks on ambiguous failures until a human reconciles them.
    const orderLock = await db
      .ref("shippingIndex/byOrder/" + row.receipt.id)
      .transaction((v) => (v == null ? key : undefined));
    if (!orderLock.committed) throw Error("Duplicate reference");
    const numberLock = await db
      .ref("shippingIndex/byOrder/" + orderNumber)
      .transaction((v) => (v == null ? key : undefined));
    if (!numberLock.committed) throw Error("Duplicate order number");
    const awb = await api.book(payload);
    const binding = await db
      .ref("shippingIndex/" + awb)
      .transaction((v) => (v == null ? key : undefined));
    if (!binding.committed) throw Error("Duplicate waybill");
    const at = Date.now();
    await db.ref().update({
      ["orders/" + key + "/receipt/tracking"]: awb,
      ["orders/" + key + "/receipt/carrier"]: "Delhivery",
      ["orders/" + key + "/receipt/shipment"]: {
        state: "Booked",
        channel,
        pickup: c.autoPickup ? "automatic" : "queued",
        updated: at,
        due: at,
      },
      ["shippingAudit/" + audit.key + "/awb"]: awb,
    });
    return { awb };
  } catch {
    // A timeout may occur AFTER acceptance. Never replay the POST automatically.
    await receipt
      .child("shipment")
      .transaction((s) =>
        s?.state === "Booking"
          ? { state: "Booking under review", updated: Date.now() }
          : undefined,
      );
    throw new Hold(
      "Check Delhivery One by order ID before any further booking.",
    );
  }
}

export async function poll(db, api, key, now) {
  const ref = db.ref("orders/" + key + "/receipt");
  const lock = await ref.child("shipment").transaction((s) => {
    if (!s?.due || s.due > now || s.terminal) return;
    return { ...s, lastPoll: now, due: now + 600000 };
  });
  if (!lock.committed) return;
  const r = await read(ref);
  const event = await api.track(r.tracking);
  if (!event) throw Error("Unrecognized tracking response");
  const previous = r.status;
  const result = applyScan(r, event, Date.now());
  if (!result) return;
  // Do not overwrite a concurrent pickup assignment with an older snapshot.
  const changes = {
    "shipment/state": r.shipment.state,
    "shipment/updated": r.shipment.updated,
    "shipment/scanAt": r.shipment.scanAt,
  };
  if (!r.shipment.pickup) changes["shipment/pickup"] = null;
  if (r.shipment.terminal) {
    changes["shipment/terminal"] = true;
    changes["shipment/due"] = null;
  }
  if (previous !== r.status) {
    changes.status = r.status;
    changes["history/" + r.status] = { ".sv": "timestamp" };
  }
  await ref.update(changes);
}

export async function pickups(db, api, c, now) {
  if (c.autoPickup) return;
  // One warehouse. Hold subsequent batches until scans confirm handover.
  const gate = db.ref("shippingPickup");
  const current = await read(gate);
  if (current) {
    if (!current.id) return;
    const pending = await read(
      db
        .ref("orders")
        .orderByChild("receipt/shipment/pickup")
        .equalTo("scheduled")
        .limitToFirst(1),
    );
    if (pending) return;
    await gate.transaction((v) =>
      v?.nonce === current.nonce ? null : undefined,
    );
  }
  const rows = await read(
    db
      .ref("orders")
      .orderByChild("receipt/shipment/pickup")
      .equalTo("queued")
      .limitToFirst(8),
  );
  if (!rows) return;
  if (
    c.channel !== channel ||
    Object.values(rows).some(
      (row) => row.receipt?.shipment?.channel !== channel,
    )
  )
    throw new Hold("Check shipment channel before pickup.");
  const keys = Object.keys(rows),
    slot = pickupSlot(now, c.time),
    nonce = crypto.randomUUID();
  const acquired = await gate.transaction((v) =>
    v ? undefined : { nonce, keys, slot, at: now },
  );
  if (!acquired.committed) return;
  const audit = db.ref("shippingAudit").push();
  await audit.set({ action: "pickup", nonce, keys, slot, at: now });
  let id;
  try {
    id = await api.pickup(c, keys.length, slot);
    await audit.child("pickupId").set(id);
  } catch {
    await gate.child("review").set(true);
  }
  for (const key of keys) {
    await db.ref("orders/" + key + "/receipt/shipment").transaction((s) => {
      if (s?.pickup !== "queued") return;
      return id
        ? {
            ...s,
            pickup: "scheduled",
            pickupDate: slot.pickup_date,
            pickupTime: c.time,
          }
        : { ...s, pickup: "review" };
    });
  }
  if (id) await gate.child("id").set(id);
}
