import { sql } from "./db.js";
const [, , action, address] = process.argv;
if (!["grant", "revoke"].includes(action) || !address)
  throw Error("Usage: npm run manage -- grant|revoke owner@example.com");
const user = sql("SELECT id,email FROM users WHERE email=?").get(
  address.toLowerCase(),
);
if (!user) throw Error("Register this account in the shop first.");
if (action === "grant")
  sql("INSERT OR IGNORE INTO managers(uid) VALUES(?)").run(user.id);
else sql("DELETE FROM managers WHERE uid=?").run(user.id);
console.log(
  "Manager access " +
    (action === "grant" ? "enabled" : "disabled") +
    " for " +
    user.email +
    ". Reload the storefront.",
);
