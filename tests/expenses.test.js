import { test } from "node:test";
import assert from "node:assert/strict";
import {
  period,
  expenseInput,
  expenseList,
  cashReport,
  revise,
} from "../src/expenses.js";
import { orderChange, transitions } from "../src/operations.js";

const value = {
  name: "Paper",
  date: "2025-02-01",
  category: "Packaging",
  amount: "12.34",
};
const draft = {
  value,
  previous: "",
  id: "a".repeat(32),
  version: "b".repeat(32),
};
test("Payments and expenses use their own dates in India, with paise precision", () => {
  const range = period("month", "2025-02-02");
  const created = Date.parse("2025-01-01");
  const paidAt = Date.parse("2025-01-31T18:30:00Z");
  const order = { method: "cod", bill: { total: 120 }, created, paidAt };
  const expenses = expenseList({ [draft.id]: revise(null, draft, "admin") });
  const report = cashReport(
    [
      order,
      { ...order, paidAt: paidAt - 1 },
      { ...order, paidAt: null },
      { ...order, method: "upi", paidAt: null, status: "Payment review" },
      { ...order, method: "upi", bill: { total: 10 } },
    ],
    expenses,
    range,
  );
  assert.equal(report.receipts, 13000);
  assert.equal(report.profit, 11766);
  assert.deepEqual(report.split, [["Packaging", 1234]]);
  assert.equal(cashReport([], expenses, range).profit, -1234);
  assert.equal(cashReport([], expenses, period("last", range.to)).profit, 0);
  assert.deepEqual(period("last", "2024-03-02"), {
    from: "2024-02-01",
    to: "2024-02-29",
  });
});
test("Historical corrections stay in their original period and new refunds are rejected", () => {
  const row = {
    paidAt: Date.parse("2025-01-01"),
    bill: { total: 150 },
    status: "Delivered",
    refunds: { 30: { amount: 30, at: Date.parse("2025-02-02") } },
  };
  assert.equal(
    cashReport([row], [], period("month", "2025-02-28")).profit,
    -3000,
  );
  assert.throws(() =>
    orderChange(row, { action: "refund", amount: 10 }, Date.now()),
  );
  assert.deepEqual(transitions("Delivered"), []);
  assert.deepEqual(transitions("Shipped"), ["Delivered"]);
});
test("Editing and voiding preserve the history without double counting", () => {
  const old = revise(null, draft, "admin");
  const changed = {
    ...draft,
    previous: draft.version,
    version: "c".repeat(32),
    value: { ...value, amount: "45.01" },
  };
  const record = revise(old, changed, "admin");
  assert.throws(() => revise(record, changed, "admin"));
  const get = (r) =>
    cashReport([], expenseList({ [draft.id]: r }), period("all")).costs;
  assert.equal(get(record), 4501);
  const removed = revise(
    record,
    {
      ...draft,
      previous: changed.version,
      version: "d".repeat(32),
      value: { ...changed.value, voided: true },
    },
    "admin",
  );
  assert.equal(get(removed), 0);
  assert.equal(Object.keys(removed.versions).length, 3);
  for (const bad of [
    { amount: "1.002" },
    { amount: "-1" },
    { amount: "0" },
    { date: "2023-02-29" },
    { date: "2999-01-01" },
    { name: " " },
  ]) {
    assert.throws(() => expenseInput({ ...value, ...bad }));
  }
});

import { calculate, terms, configure } from "../src/catalog.js";
test("Store delivery costs follow the saved threshold before discounts, independently of COD", () => {
  const before = terms("STICK15", "cod");
  assert.equal(calculate(149, before).shipping, 40);
  assert.equal(calculate(149, before).deliveryCost, undefined);
  const equal = calculate(150, before);
  assert.equal(equal.total, 146);
  assert.equal(equal.shipping, 0);
  assert.equal(equal.deliveryCost, 40);
  assert.equal(calculate(151, before).deliveryCost, 40);
  try {
    configure({ delivery: { threshold: 250, fee: 35, deliveryCost: 50 } });
    assert.equal(calculate(249, terms()).shipping, 35);
    assert.equal(calculate(250, terms()).deliveryCost, 50);
    assert.deepEqual(calculate(150, before), equal);
    configure({ delivery: { threshold: 0, fee: 40, deliveryCost: 30 } });
    assert.equal(calculate(50, terms()).deliveryCost, 30);
    configure({ delivery: { threshold: 150, fee: 40, deliveryCost: 0 } });
    assert.equal(calculate(250, terms()).deliveryCost, undefined);
  } finally {
    configure();
  }
});
test("Ledger merges order costs with saved edits and manual expenses without duplication", () => {
  const created = Date.parse("2025-01-31T19:30Z");
  const order = {
    id: "ST-123456789ABC",
    key: "f".repeat(64),
    created,
    method: "cod",
    status: "Confirmed",
    bill: calculate(150, terms("", "cod")),
  };
  const manual = { [draft.id]: revise(null, draft, "admin") };
  const entries = expenseList(manual, [order]);
  const item = entries.find((e) => e.order);
  assert.equal(item.date, "2025-02-01");
  assert.equal(item.paise, 4000);
  const change = {
    ...draft,
    id: item.id,
    value: { ...value, category: "Shipping", amount: "50" },
  };
  const saved = { ...manual, [item.id]: revise(null, change, "admin") };
  const range = period("month", "2025-02-03");
  const check = (o) => cashReport([o], expenseList(saved, [o]), range);
  assert.equal(check(order).costs, 6234);
  assert.equal(check(order).profit, -6234);
  assert.equal(
    check({ ...order, paidAt: created, status: "Delivered" }).profit,
    10666,
  );
  assert.equal(check({ ...order, cancelRequested: created }).costs, 6234);
  assert.equal(check({ ...order, status: "Cancelled" }).costs, 1234);
  assert.equal(
    check({ ...order, status: "Payment review", method: "upi" }).costs,
    1234,
  );
  assert.equal(
    check({ ...order, status: "Payment issue", method: "upi" }).costs,
    1234,
  );
  assert.equal(
    check({ ...order, bill: { total: 180, shipping: 0 } }).costs,
    1234,
  );
  assert.equal(check({ ...order, bill: calculate(149, terms()) }).costs, 1234);
  const voided = revise(
    null,
    { ...change, value: { ...change.value, voided: true } },
    "admin",
  );
  assert.equal(expenseList({ [item.id]: voided }, [order])[0].voided, true);
  assert.equal(
    expenseList(saved, [order]).find((e) => e.order).versions.original.paise,
    4000,
  );
});
