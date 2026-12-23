import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
process.umask(0o077);
mkdirSync("data", { recursive: true });
export const db = new DatabaseSync(process.env.STORE_DB || "data/store.sqlite");
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS expenses(id TEXT PRIMARY KEY, latest TEXT NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shop(path TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS upi_payments(id TEXT PRIMARY KEY, proof TEXT NOT NULL, utr TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS ops(id TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT,email TEXT UNIQUE,salt TEXT,hash TEXT);
CREATE TABLE IF NOT EXISTS managers(uid INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS guest_orders(token TEXT, order_id TEXT UNIQUE, expires INTEGER);
CREATE INDEX IF NOT EXISTS guest_token ON guest_orders(token);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,ref TEXT UNIQUE,uid INTEGER,email TEXT,shipping TEXT,items TEXT,bill TEXT,method TEXT,status TEXT,created TEXT,stripe TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,name TEXT,email TEXT,message TEXT,created TEXT);
`);
export const sql = (s) => db.prepare(s);
export function receipt(row) {
  if (!row) throw Error("Order not found");
  const { id, email, method, status, created } = row;
  return {
    ...JSON.parse(
      sql("SELECT value FROM ops WHERE id=?").get(id)?.value || "{}",
    ).public,
    id,
    email,
    method,
    status,
    created,
    items: JSON.parse(row.items),
    bill: JSON.parse(row.bill),
  };
}
