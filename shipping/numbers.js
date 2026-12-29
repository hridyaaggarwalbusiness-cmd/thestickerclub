// Only the service account can read or write this private ledger. Keep the
// original IDs intact for old links, carrier references and checkout retries.
export async function numbers(db, uid, admin) {
  const orders = db.ref("orders");
  const visible =
    (
      await (admin ? orders : orders.orderByChild("uid").equalTo(uid)).get()
    ).val() || {};
  const keys = Object.keys(visible).filter(
    (k) => admin || visible[k].uid === uid,
  );
  if (!keys.length) return {};
  const index = db.ref("shippingIndex/orderNumbers");
  let map = (await index.get()).val() || {};
  if (keys.some((k) => !map[k])) {
    const all = admin ? visible : (await orders.get()).val();
    const sorted = Object.keys(all).sort(
      (a, b) =>
        all[a].receipt.created - all[b].receipt.created || a.localeCompare(b),
    );
    const result = await index.transaction((previous) => {
      const next = { ...previous };
      let n = Object.keys(next).length;
      for (const k of sorted) if (!next[k]) next[k] = ++n;
      return next;
    });
    map = result.snapshot.val();
  }
  return Object.fromEntries(keys.map((k) => [k, formatNumber(map[k])]));
}

function formatNumber(n) {
  if (!Number.isSafeInteger(n) || n < 1) throw Error("Invalid order number");
  return "STV-" + String(n).padStart(6, "0");
}

export async function bookingNumber(db, key) {
  const value = (await db.ref("shippingIndex/orderNumbers/" + key).get()).val();
  // A booking can race the initial order history sync.
  return value == null
    ? (await numbers(db, null, true))[key]
    : formatNumber(value);
}
