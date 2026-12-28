import {
  defaults,
  legacyTags,
  variantKey,
  originalCategories,
} from "./catalog.js";
export const nextStage = {
  Confirmed: "Packing",
  Packing: "Shipped",
  Shipped: "Delivered",
};
export const awaitingUPI = (o) =>
  ["Payment review", "Payment issue"].includes(o.status);
export const booked = (o) =>
  !awaitingUPI(o) && !["Cancelled", "Returned"].includes(o.status);
export const validImage = (image) =>
  typeof image === "string" &&
  image.length <= 256000 &&
  /^data:image\/(?:webp;base64,UklGR|jpeg;base64,\/9j\/)[a-zA-Z0-9+/]+=*$/.test(
    image,
  );
export const stages = [
  "Payment review",
  "Payment issue",
  "Confirmed",
  "Packing",
  "Shipped",
  "Delivered",
  "Cancelled",
];
export function transitions(status) {
  return [
    nextStage[status],
    ...(["Confirmed", "Packing"].includes(status) ? ["Cancelled"] : []),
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
  if (type === "upi") {
    requireValue(
      validImage(v.qr) && text(v.payee, 80) && typeof v.enabled === "boolean",
      "Upload a QR image and enter the recipient name.",
    );
    return [
      "upi",
      { qr: v.qr, payee: v.payee.trim(), enabled: v.enabled, revision: rev },
    ];
  }
  if (type === "delivery") {
    const {
      fee,
      threshold,
      deliveryCost = defaults.deliveryCost,
      days,
      promo,
    } = v;
    requireValue(
      integer(fee) &&
        integer(threshold) &&
        integer(deliveryCost) &&
        /^[0-9]{1,2}([–-][0-9]{1,2})?$/.test(days) &&
        (!promo || /^[A-Z0-9_-]{3,25}$/.test(promo)),
      "Check delivery settings.",
    );
    return [
      "delivery",
      { fee, threshold, deliveryCost, days, promo: promo || "", revision: rev },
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
  if (type === "categories") {
    const entries = v.entries.map(({ id, name, hidden }) => ({
      id,
      name: name.trim().replace(/\s+/g, " "),
      hidden: !!hidden,
    }));
    const labels = entries.map((c) => c.name.toLowerCase());
    requireValue(
      entries.length &&
        entries.every(
          (c) =>
            text(c.name, 32) &&
            (originalCategories.includes(c.id) || /^c-[a-z0-9-]+$/.test(c.id)),
        ) &&
        new Set(entries.map((c) => c.id)).size === entries.length,
      "Give every category a name of up to 32 characters.",
    );
    const reserved = [
      "all",
      "all stickers",
      "bestsellers",
      "new arrivals",
      "retro club",
      "japan edit",
    ];
    requireValue(
      new Set([...labels, ...reserved]).size ===
        entries.length + reserved.length,
      "Use a different name for each category and collection.",
    );
    return ["categories", { entries, revision: rev }];
  }
  if (type === "stickers") {
    const { id, name, description, prices, img, state } = v;
    if (
      v.designNumber !== undefined ||
      (revision === 0 && img?.startsWith("art:"))
    )
      requireValue(
        typeof v.designNumber === "string" &&
          /^[1-9][0-9]{0,8}$/.test(v.designNumber),
        "Enter a design number from 1 to 999999999.",
      );
    const tagIds = v.tagIds || legacyTags(v.tags);
    const sizes = Object.keys(prices || {}).map(Number);
    requireValue(
      sizes.length &&
        sizes.every(
          (s) =>
            Number.isFinite(s) &&
            s > 0 &&
            /^\d+(\.\d{1,2})?$/.test(String(s)) &&
            integer(prices[s], 1),
        ),
      "Use a positive size in cm (up to two decimal places) and a whole price from ₹1 to ₹1,00,000.",
    );
    const defaultSize =
      v.defaultSize ?? (sizes.includes(7) ? 7 : Math.min(...sizes));
    requireValue(sizes.includes(defaultSize), "Choose a default size.");
    requireValue(
      /^[a-z][a-z0-9_-]{1,48}$/.test(id) &&
        text(name, 80) &&
        text(description, 500) &&
        Array.isArray(tagIds) &&
        tagIds.length &&
        tagIds.every((t) => text(t, 64)) &&
        ["Live", "Hidden", "Sold out", "Deleted"].includes(state),
      "Check the sticker name, description and categories.",
    );
    requireValue(
      /^\/stickers\/[a-z0-9_-]+\.webp$|^art:[a-z0-9-]{20,50}$/.test(img),
      "Select a sticker image.",
    );
    return [
      "stickers/" + id,
      {
        id,
        ...(v.designNumber ? { designNumber: v.designNumber } : {}),
        name: name.trim(),
        description: description.trim(),
        tagIds,
        variants: Object.fromEntries(
          sizes.map((size) => [
            variantKey(id, size),
            { size, unit: prices[size] },
          ]),
        ),
        defaultSize,
        price: prices[defaultSize],
        img,
        state,
        revision: rev,
      },
    ];
  }
  throw Error("Invalid setting.");
}
export const reviewPending = (o) =>
  !!o.cancelRequested && !o.cancelApproved && !o.cancelDeclined;
export const canRequest = (o) =>
  ["cod", "upi"].includes(o.method) &&
  ["Confirmed", "Packing"].includes(o.status) &&
  !o.cancelRequested &&
  !o.shipment;
export function orderChange(o, b, now) {
  const { action, status, tracking = "", carrier = "", note = "" } = b;
  if (action === "verifyUPI" || action === "flagUPI") {
    requireValue(
      o.method === "upi" && awaitingUPI(o) && !paid(o),
      "Payment has already been reviewed.",
    );
    const verify = action === "verifyUPI";
    if (verify)
      requireValue(
        typeof b.utr === "string" &&
          /^\d{12}$/.test(b.utr) &&
          b.amount === o.bill.total &&
          b.amount > 0,
        "Enter the exact credited amount and 12-digit UPI reference from your bank.",
      );
    else
      requireValue(
        o.status === "Payment review",
        "Payment is already flagged.",
      );
    const next = verify ? "Confirmed" : "Payment issue";
    return { status: next, history: { ...o.history, [next]: now } };
  }
  if (awaitingUPI(o) && action !== "note")
    throw Error("Verify the bank payment before fulfillment.");
  if (action === "approve" || action === "decline") {
    requireValue(
      reviewPending(o) && ["Confirmed", "Packing"].includes(o.status),
      "This request is no longer pending.",
    );
    if (action === "decline") return { cancelDeclined: now };
    return {
      cancelApproved: now,
      status: "Cancelled",
      history: { ...o.history, Cancelled: now },
    };
  }
  if (reviewPending(o) && action !== "note")
    throw Error("Review the cancellation request before continuing.");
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
  throw Error("Unknown order action.");
}
export function summary(orders) {
  const active = orders.filter(booked);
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
    codFees: sum(active, (o) => o.bill.codFee || 0),
  };
}
