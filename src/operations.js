import { sizes } from "./catalog.js";
export const nextStage = {
  Confirmed: "Packing",
  Packing: "Shipped",
  Shipped: "Delivered",
  Delivered: "Returned",
};
export const stages = [
  "Confirmed",
  "Packing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
];
export function transitions(status) {
  return [
    nextStage[status],
    ...(["Confirmed", "Packing"].includes(status) ? ["Cancelled"] : []),
    ...(status === "Shipped" ? ["Returned"] : []),
  ].filter(Boolean);
}
export const paid = (o) => !!o.paidAt || o.method === "stripe";
export const collected = (o) =>
  paid(o) ? o.bill.total - (o.refunded || 0) : 0;
export const dateKey = (d) =>
  new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
const requireValue = (ok, m) => {
  if (!ok) throw Error(m);
};
const text = (s, max) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= max;
const integer = (n, min = 0, max = 100000) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
export function changeConfig(b) {
  const { type, value: v, revision = 0 } = b;
  requireValue(v && integer(revision), "Check the item version.");
  const rev = revision + 1;
  if (type === "delivery") {
    const { fee, threshold, days, promo } = v;
    requireValue(
      integer(fee) &&
        integer(threshold) &&
        /^[0-9]{1,2}([–-][0-9]{1,2})?$/.test(days) &&
        (!promo || /^[A-Z0-9_-]{3,25}$/.test(promo)),
      "Check delivery settings.",
    );
    return [
      "delivery",
      { fee, threshold, days, promo: promo || "", revision: rev },
    ];
  }
  if (type === "discounts") {
    const { code, kind, amount, minimum, enabled, expires } = v;
    requireValue(
      /^[A-Z][A-Z0-9_-]{2,24}$/.test(code) &&
        ["percent", "flat"].includes(kind) &&
        integer(amount, 1, kind === "flat" ? 100000 : 100) &&
        integer(minimum) &&
        integer(expires, 0, 8640000000000000) &&
        typeof enabled === "boolean",
      "Check coupon code, discount and dates.",
    );
    return [
      "discounts/" + code,
      { code, kind, amount, minimum, enabled, expires, revision: rev },
    ];
  }
  if (type === "stickers") {
    const { id, name, description, tags, prices, img, state } = v;
    requireValue(
      /^[a-z][a-z0-9_-]{1,48}$/.test(id) &&
        text(name, 80) &&
        text(description, 500) &&
        text(tags, 300) &&
        sizes.every((s) => integer(prices?.[s], 1)) &&
        ["Live", "Hidden", "Sold out", "Deleted"].includes(state),
      "Check the sticker name, description, categories and prices.",
    );
    requireValue(
      /^\/stickers\/[a-z0-9_-]+\.webp$|^art:[a-z0-9-]{20,50}$/.test(img),
      "Select a sticker image.",
    );
    return [
      "stickers/" + id,
      {
        id,
        name: name.trim(),
        description: description.trim(),
        tags,
        prices: { 5: prices[5], 7: prices[7], 10: prices[10] },
        price: prices[7],
        img,
        state,
        revision: rev,
      },
    ];
  }
  throw Error("Invalid setting.");
}
export function orderChange(o, b, now) {
  const { action, status, tracking = "", carrier = "", note = "", amount } = b;
  if (action === "status" || !action) {
    requireValue(
      transitions(o.status).includes(status),
      "Order status changed. Refresh your order list.",
    );
    return { status, history: { ...o.history, [status]: now } };
  }
  if (action === "shipping") {
    requireValue(
      text(tracking, 90) && text(carrier, 80),
      "Enter a courier and a tracking number.",
    );
    return { tracking: tracking.trim(), carrier: carrier.trim() };
  }
  if (action === "note") {
    requireValue(
      typeof note === "string" && note.length <= 1500,
      "Note is too long.",
    );
    return { note };
  }
  if (action === "collect") {
    requireValue(
      !paid(o) && o.status === "Delivered",
      "Only delivered COD orders can be marked collected.",
    );
    return { paidAt: now };
  }
  if (action === "refund") {
    requireValue(
      paid(o) && integer(amount, 1, o.bill.total - (o.refunded || 0)),
      "Check the available refund balance.",
    );
    return {
      refunded: (o.refunded || 0) + amount,
      refunds: {
        ...o.refunds,
        [String((o.refunded || 0) + amount)]: { amount, at: now },
      },
    };
  }
  throw Error("Unknown order action.");
}
export function summary(orders) {
  const active = orders.filter(
    (o) => !["Cancelled", "Returned"].includes(o.status),
  );
  const sum = (rows, fn) => rows.reduce((s, o) => s + fn(o), 0);
  return {
    count: orders.length,
    booked: sum(active, (o) => o.bill.total),
    collected: sum(orders, collected),
    refunds: sum(orders, (o) => o.refunded || 0),
    unpaid: sum(
      active.filter((o) => !paid(o)),
      (o) => o.bill.total,
    ),
    units: sum(active, (o) => sum(o.items, (i) => i.qty)),
    average: active.length
      ? Math.round(sum(active, (o) => o.bill.total) / active.length)
      : 0,
    discount: sum(active, (o) => o.bill.discount),
    shipping: sum(active, (o) => o.bill.shipping),
  };
}
