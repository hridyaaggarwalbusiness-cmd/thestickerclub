import { dateKey, paid } from "./operations.js";

export const categories = [
  "Printing & materials",
  "Packaging",
  "Shipping",
  "Advertising",
  "Equipment",
  "Software",
  "Rent & utilities",
  "Wages",
  "Other",
];
export const dayMs = 86400000;
export const isoDay = (day) => new Date(day).toISOString().slice(0, 10);
export const today = () => dateKey(Date.now());
export function period(range, end = today()) {
  if (range === "all") return { from: "", to: end };
  if (range === "month") return { from: end.slice(0, 7) + "-01", to: end };
  if (range === "year") return { from: end.slice(0, 4) + "-01-01", to: end };
  if (range === "last") {
    const to = isoDay(Date.parse(end.slice(0, 7) + "-01") - dayMs);
    return { from: to.slice(0, 7) + "-01", to };
  }
  return {
    from: isoDay(Date.parse(end) - (Number(range) - 1) * dayMs),
    to: end,
  };
}
export function expenseInput({
  name,
  amount,
  date,
  category,
  vendor = "",
  note = "",
  voided = false,
}) {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 100 ||
    !categories.includes(category)
  )
    throw Error("Enter an expense name and category.");
  if (
    typeof amount !== "string" ||
    !/^\d{1,9}(\.\d{1,2})?$/.test(amount) ||
    Number(amount) <= 0
  )
    throw Error("Enter a positive amount with up to two decimal places.");
  const day = Date.parse(date);
  if (
    !Number.isFinite(day) ||
    day < 0 ||
    isoDay(day) !== date ||
    date > today()
  )
    throw Error("Choose a valid expense date up to today.");
  if (
    typeof vendor !== "string" ||
    vendor.length > 100 ||
    typeof note !== "string" ||
    note.length > 600 ||
    typeof voided !== "boolean"
  )
    throw Error("Check the vendor and notes.");
  return {
    name: name.trim(),
    category,
    paise: Math.round(Number(amount) * 100),
    day,
    vendor: vendor.trim(),
    note: note.trim(),
    voided,
  };
}
const identifier = /^[0-9a-f]{32}$/;
export function expenseRevision(b, actor, at) {
  if (
    !identifier.test(b.id) ||
    !identifier.test(b.version) ||
    (b.previous !== "" && !identifier.test(b.previous)) ||
    (!b.previous && b.value.voided)
  )
    throw Error("Invalid expense record.");
  return {
    ...expenseInput(b.value),
    previous: b.previous,
    actor: String(actor),
    at,
  };
}
export function revise(record, b, actor) {
  if ((record?.latest || "") !== b.previous || record?.versions[b.version])
    throw Error("Expense changed. Reopen it before saving.");
  const value = expenseRevision(b, actor, Date.now());
  return {
    latest: b.version,
    versions: { ...record?.versions, [b.version]: value },
  };
}
export function expenseList(records = {}) {
  return Object.entries(records)
    .map(([id, { latest, versions }]) => ({
      id,
      latest,
      versions,
      ...versions[latest],
      date: isoDay(versions[latest].day),
    }))
    .sort((a, b) => b.day - a.day || b.at - a.at);
}
export const inRange = (date, { from, to }) =>
  (!from || date >= from) && (!to || date <= to);
export function cashReport(orders, expenses, range) {
  let receipts = 0,
    refunds = 0,
    costs = 0;
  const split = new Map();
  for (const o of orders) {
    if (!paid(o)) continue;
    if (inRange(dateKey(o.paidAt || o.created), range))
      receipts += Math.round(o.bill.total * 100);
    for (const r of Object.values(o.refunds || {})) {
      if (inRange(dateKey(r.at), range)) refunds += Math.round(r.amount * 100);
    }
  }
  for (const e of expenses) {
    if (e.voided || !inRange(e.date, range)) continue;
    costs += e.paise;
    split.set(e.category, (split.get(e.category) || 0) + e.paise);
  }
  return {
    receipts,
    refunds,
    costs,
    net: receipts - refunds,
    profit: receipts - refunds - costs,
    split: [...split].sort((a, b) => b[1] - a[1]),
  };
}
