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
