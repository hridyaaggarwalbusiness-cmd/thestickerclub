// Use only the current deployment identity. Never replace manager settings.
import { execFileSync } from "node:child_process";
import { changeConfig } from "../src/operations.js";
import { defaults } from "../src/catalog.js";
const url =
  "https://stickkerclub-default-rtdb.asia-southeast1.firebasedatabase.app/shop/delivery.json";
const response = await fetch(url, { redirect: "error" });
if (!response.ok) throw Error("Could not check shipping configuration");
if ((await response.json()) !== null) {
  console.log("Existing delivery rates retained");
  process.exit(0);
}
const [, value] = changeConfig({
  type: "delivery",
  value: { ...defaults, threshold: 220, days: "3–4" },
});
const token = execFileSync(
  "gcloud",
  [
    "auth",
    "application-default",
    "print-access-token",
    "--scopes=https://www.googleapis.com/auth/firebase.database,https://www.googleapis.com/auth/userinfo.email",
  ],
  { encoding: "utf8" },
).trim();
const result = await fetch(url, {
  method: "PUT",
  redirect: "error",
  headers: {
    "If-Match": "null_etag",
    "Content-Type": "application/json",
    Authorization: "Bearer " + token,
  },
  body: JSON.stringify(value),
});
if (result.status === 401 || result.status === 403) {
  console.warn("::warning::Manager must save the launch rates in Shipping.");
} else if (result.status === 412) {
  console.log("Delivery settings changed, leaving manager rates intact.");
} else if (!result.ok)
  throw Error("Delivery update failed with HTTP " + result.status);
else console.log("Launch delivery rates saved");
