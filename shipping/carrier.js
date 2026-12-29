import { flyer, seller, pickupWindow } from "./parcel.js";
export { flyer };
import { calculate } from "./bill.js";

export class Hold extends Error {}
export const awbPattern = /^\d{8,24}$/;
export const channel = "stickiverse";
// The B2C API accepts a warehouse name but does not document a channel
// selector. This checks the store owner’s selected route, not a carrier response.
export function confirmedRoute(env) {
  let route;
  try {
    route = JSON.parse(env.CONFIRMED_ROUTE);
  } catch {
    return false;
  }
  return (
    route?.channel === channel &&
    !!env.WAREHOUSE?.trim() &&
    !!env.CLIENT?.trim() &&
    route.warehouse === env.WAREHOUSE &&
    route.client === env.CLIENT
  );
}

export function stickerDescription(items) {
  const lines = items.map((i) => {
    if (
      !/^[a-z][a-z0-9_-]{1,48}$/.test(i.id) ||
      !Number.isFinite(i.size) ||
      i.size < 0
    )
      throw new Hold("Check the sticker ID and size before booking.");
    // Use the saved variant key, including the size, even after a rename.
    const sku =
      i.size === 0 ? i.id : i.id + "-" + String(i.size).replace(".", "_");
    return sku + " x" + i.qty;
  });
  return "Stickers " + lines.join(", ");
}

export function settings(env, selected) {
  if (selected !== undefined) {
    if (
      selected.channel !== channel ||
      !selected.warehouse?.trim() ||
      !selected.client?.trim() ||
      (env.WAREHOUSE != null && env.WAREHOUSE !== selected.warehouse) ||
      (env.CLIENT != null && env.CLIENT !== selected.client) ||
      (env.CONFIRMED_ROUTE != null &&
        !confirmedRoute({
          WAREHOUSE: selected.warehouse,
          CLIENT: selected.client,
          CONFIRMED_ROUTE: env.CONFIRMED_ROUTE,
        }))
    )
      throw new Hold("Check the stickiverse shipping profile.");
  } else if (env.SEALED_ROUTE || !confirmedRoute(env)) {
    throw new Hold("Check the stickiverse channel and warehouse first.");
  }
  const { HSN, GSTIN, MODE } = env;
  const autoPickup = env.AUTO_PICKUP === "true";
  const pilot = env.PILOT_ORDER_ID;
  const max = env.MAX_ITEMS == null ? undefined : Number(env.MAX_ITEMS);
  if (
    (MODE != null && MODE !== flyer.mode) ||
    (max != null && (!Number.isSafeInteger(max) || max < 1)) ||
    (HSN && !/^\d{4,8}$/.test(HSN)) ||
    (GSTIN && !/^[A-Z0-9]{15}$/.test(GSTIN)) ||
    (pilot !== undefined && !/^ST-[A-F0-9]{32}$/.test(pilot)) ||
    (env.AUTO_PICKUP !== undefined &&
      !["true", "false"].includes(env.AUTO_PICKUP)) ||
    (!autoPickup &&
      env.PICKUP_IST != null &&
      env.PICKUP_IST !== pickupWindow.time)
  )
    throw new Hold("Complete the shipping configuration first.");
  return {
    warehouse: selected?.warehouse ?? env.WAREHOUSE,
    client: selected?.client ?? env.CLIENT,
    hsn: HSN,
    gstin: GSTIN,
    time: pickupWindow.time,
    autoPickup,
    pilot,
    channel,
    max,
    cod: env.COD_ENABLED === "true",
  };
}

export function eligible(r) {
  return (
    r &&
    ["Confirmed", "Packing"].includes(r.status) &&
    !r.shipment &&
    !r.tracking &&
    !r.carrier &&
    !r.cancelApproved &&
    (!r.cancelRequested || !!r.cancelDeclined)
  );
}

export function manifest(
  { receipt: r, shipping: s, orderNumber },
  ops,
  referenceKey,
  key,
  c,
) {
  if (
    typeof orderNumber !== "string" ||
    !/^STV-(?!000000$)(?:\d{6}|[1-9]\d{6,})$/.test(orderNumber)
  )
    throw new Hold("Order number unavailable. Refresh the order.");
  if (c.channel !== channel)
    throw new Hold("Only stickiverse shipments are supported.");
  if (!/^ST-[A-F0-9]{32}$/.test(r?.id) || (c.pilot && c.pilot !== r.id))
    throw new Hold("This order is outside the approved booking scope.");
  if (!eligible(r))
    throw new Hold(
      "Refresh the order and check shipment or cancellation status.",
    );
  const prepaid = !!r.upiRevision;
  if (
    prepaid
      ? !(
          ops.paidAt &&
          ops.verifiedBy &&
          /^\d{12}$/.test(ops.utr) &&
          referenceKey === key
        )
      : !c.cod || ops.paidAt
  )
    throw new Hold("Check payment verification or COD activation.");
  const items = Object.values(r.items || {}),
    t = r.terms;
  const qty = items.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = items.reduce((sum, i) => sum + i.qty * i.unit, 0);
  if (
    !t ||
    (prepaid ? t.codFee != null : t.codFee !== 19) ||
    !items.length ||
    items.length > 100 ||
    (c.max != null && qty > c.max) ||
    items.some(
      (i) =>
        !Number.isInteger(i.qty) ||
        i.qty < 1 ||
        i.qty > 50 ||
        !Number.isSafeInteger(i.unit) ||
        i.unit < 0,
    ) ||
    subtotal < t.minimum ||
    ops.refunded
  )
    throw new Hold("Check receipt terms, quantities and packaging limits.");
  const { total } = calculate(subtotal, t);
  if (!Number.isSafeInteger(total) || total <= 0 || total >= 50000)
    throw new Hold("Order value needs manual review.");
  const phone = s?.phone?.replace(/^\+91 ?/, "");
  if (
    !/^[6-9]\d{9}$/.test(phone) ||
    !/^[1-9]\d{5}$/.test(s.pin) ||
    [s.name, s.address, s.city, s.state].some(
      (v) => !v?.trim() || /[\x00-\x1f]/.test(v),
    )
  )
    throw new Hold("Check the shipping address and phone.");
  return {
    pickup_location: { name: c.warehouse },
    shipments: [
      {
        name: s.name,
        add: s.address,
        city: s.city,
        state: s.state,
        country: "India",
        pin: s.pin,
        phone,
        order: orderNumber,
        client: c.client,
        payment_mode: prepaid ? "Prepaid" : "COD",
        cod_amount: prepaid ? 0 : total,
        total_amount: total,
        products_desc: stickerDescription(items),
        quantity: qty,
        seller_name: seller,
        weight: flyer.grams,
        shipping_mode: flyer.mode,
        shipment_length: flyer.length,
        shipment_width: flyer.width,
        shipment_height: flyer.height,
        ...(c.hsn ? { hsn_code: c.hsn } : {}),
        ...(c.gstin ? { seller_gst_tin: c.gstin } : {}),
      },
    ],
  };
}

export function pickupSlot(now, time) {
  // Reserve at least two hours of lead time in India. Skip Sundays.
  const local = new Date(now + 19800000);
  const slot = new Date(local.toISOString().slice(0, 10) + "T" + time + ":00Z");
  if (slot - local < 7200000) slot.setUTCDate(slot.getUTCDate() + 1);
  if (slot.getUTCDay() === 0) slot.setUTCDate(slot.getUTCDate() + 1);
  return {
    pickup_date: slot.toISOString().slice(0, 10),
    pickup_time: time + ":00",
  };
}

export function scan(shipment, awb, now) {
  if (String(shipment?.AWB) !== awb) return;
  const s = shipment.Status;
  if (!s?.StatusDateTime) return;
  let ts = s.StatusDateTime;
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(ts)) ts += "+05:30";
  const at = Date.parse(ts);
  if (!Number.isFinite(at) || at > now + 300000) return;
  const type = s.StatusType,
    status = s.Status;
  const name =
    {
      "UD:Manifested": "Booked",
      "UD:Not Picked": "Awaiting pickup",
      "UD:In Transit": "In transit",
      "UD:Pending": "At delivery centre",
      "UD:Dispatched": "Out for delivery",
      "DL:Delivered": "Delivered",
      "DL:RTO": "Returned",
      "CN:Cancelled": "Cancelled",
      "UD:Undelivered": "Delivery attempted",
      "UD:Delayed": "Delayed",
      "UD:Lost": "Lost",
      "UD:Damaged": "Damaged",
    }[type + ":" + status] ||
    (type === "RT" ? "Returning to sender" : "Carrier update under review");
  return { name, at };
}

export function applyScan(r, event, now) {
  const s = r.shipment;
  if (!event || !s || s.terminal || event.at <= (s.scanAt || 0)) return;
  const { name, at } = event;
  const next =
    { Delivered: "Delivered", Returned: "Returned", Cancelled: "Cancelled" }[
      name
    ] ||
    ([
      "In transit",
      "At delivery centre",
      "Out for delivery",
      "Returning to sender",
      "Delivery attempted",
    ].includes(name)
      ? "Shipped"
      : null);
  if (next && next !== r.status) {
    r.status = next;
    r.history = { ...r.history, [next]: at };
  }
  if (next) delete s.pickup;
  if (["Delivered", "Cancelled", "Returned"].includes(next)) {
    s.terminal = true;
    delete s.due;
  }
  s.state = name;
  s.scanAt = at;
  s.updated = now;
  return r;
}

export function carrier(token, request = fetch) {
  async function call(path, body, form = false) {
    const response = await request("https://track.delhivery.com" + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: "Token " + token,
        Accept: "application/json",
        ...(body
          ? {
              "Content-Type": form
                ? "application/x-www-form-urlencoded"
                : "application/json",
            }
          : {}),
      },
      ...(body
        ? {
            method: "POST",
            body: form
              ? new URLSearchParams({
                  format: "json",
                  data: JSON.stringify(body),
                })
              : JSON.stringify(body),
          }
        : {}),
    });
    if (!response.ok) throw Error("Carrier unavailable");
    return response.json();
  }
  return {
    async service({ pin, payment_mode }) {
      const data = await call("/c/api/pin-codes/json/?filter_codes=" + pin);
      const p = data.delivery_codes?.find(
        (x) => String(x.postal_code?.pin) === pin,
      )?.postal_code;
      if (
        !p ||
        p.district === "NSZ" ||
        /embargo/i.test(p.remarks || p.remark || "") ||
        p[payment_mode === "COD" ? "cod" : "pre_paid"] !== "Y"
      )
        throw new Hold("PIN code or payment mode is not serviceable.");
    },
    async book(body) {
      const data = await call("/api/cmu/create.json", body, true);
      const item = data.packages?.[0];
      if (
        data.success !== true ||
        !Array.isArray(data.packages) ||
        data.packages.length !== 1 ||
        (typeof item?.waybill !== "string" &&
          !Number.isSafeInteger(item?.waybill)) ||
        item.status !== "Success" ||
        !awbPattern.test(String(item.waybill)) ||
        (item.refnum && item.refnum !== body.shipments[0].order)
      )
        throw Error("Booking needs reconciliation");
      return String(item.waybill);
    },
    async pickup(c, count, slot) {
      const result = await call("/fm/request/new/", {
        ...slot,
        pickup_location: c.warehouse,
        expected_package_count: count,
      });
      if (
        result.success === false ||
        result.error ||
        !/^[1-9]\d*$/.test(String(result.pickup_id))
      )
        throw Error("Check pickup");
      return String(result.pickup_id);
    },
    async track(awb) {
      const data = await call("/api/v1/packages/json/?waybill=" + awb);
      return scan(data.ShipmentData?.[0]?.Shipment, awb, Date.now());
    },
    async label(awb) {
      const data = await call("/api/p/packing_slip?pdf=true&wbns=" + awb);
      const item = data.packages?.[0];
      if (
        data.packages?.length !== 1 ||
        (item?.wbn != null && String(item.wbn) !== awb) ||
        (item?.waybill != null && String(item.waybill) !== awb) ||
        !item?.pdf_download_link
      )
        throw new Hold("Check the label in Delhivery One.");
      const link = new URL(item.pdf_download_link);
      // The documented PDF endpoint returns S3 links. Only allow HTTPS
      // object endpoints supplied by Delhivery. Never forward authorization.
      const trustedHost =
        /^(?:[a-z0-9-]+\.)*delhivery\.com$/.test(link.hostname) ||
        /^(?:[a-z0-9-]+\.)*s3(?:[.-][a-z]{2}-[a-z]+-\d+)?\.amazonaws\.com$/.test(
          link.hostname,
        );
      if (
        link.protocol !== "https:" ||
        !trustedHost ||
        link.port ||
        link.username ||
        link.password
      )
        throw new Hold("Download this label from Delhivery One.");
      const response = await request(link, {
        redirect: "manual",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw Error("Label unavailable");
      let size = 0,
        binary = "";
      for await (const bytes of response.body) {
        size += bytes.length;
        if (size > 4000000) throw Error("Invalid label");
        for (let i = 0; i < bytes.length; i += 16384)
          binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
      }
      if (!binary.startsWith("%PDF-") || !binary.slice(-1024).includes("%%EOF"))
        throw Error("Invalid label");
      return btoa(binary);
    },
  };
}
