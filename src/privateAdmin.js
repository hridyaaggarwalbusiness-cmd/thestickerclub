import { hosted, cloud } from "./bridge";
import { dateKey } from "./operations";
export const shippingReady =
  hosted &&
  !!import.meta.env.VITE_SHIPPING_ORIGIN &&
  !!import.meta.env.VITE_APP_CHECK_SITE_KEY;
export async function privateAction(body) {
  if (!shippingReady) throw Error("Secure service is not configured.");
  return (await cloud()).privateAction(body);
}
export function downloadFile(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function exportReportFile(report, rows) {
  const dialog = document.createElement("dialog");
  dialog.className = "secureExport";
  const secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  dialog.innerHTML = `<h2>Encrypted Excel export</h2>
 <p>Save this one-time password in a password manager. Extract the AES-encrypted ZIP using 7-Zip or Keka. The extracted Excel file is no longer encrypted.</p>
 <input aria-label="Archive password" type="password" readonly>
 <button type="button">Show password</button>
 <label><input type="checkbox"> Include private contact, payment and vendor details</label>
 <p role="alert"></p>
 <div class="tools"><button>Cancel</button><button class="gold">Download ZIP</button></div>`;
  const [reveal, cancel, save] = dialog.querySelectorAll("button"),
    [password, full] = dialog.querySelectorAll("input");
  password.value = secret;
  reveal.onclick = () => {
    password.type = password.type === "text" ? "password" : "text";
    reveal.textContent =
      password.type === "text" ? "Hide password" : "Show password";
    password.select();
  };
  if (!["orders", "expenses"].includes(report))
    full.parentElement.hidden = true;
  cancel.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  save.onclick = async () => {
    save.disabled = full.disabled = true;
    try {
      if (hosted)
        await (
          await cloud()
        ).auditExport({ report, count: rows.length - 1, full: full.checked });
      const { encryptedReport } = await import("./workbook");
      const bytes = await encryptedReport(rows, secret, !full.checked);
      if (!dialog.open) return;
      downloadFile(
        new Blob([bytes], { type: "application/zip" }),
        "club-" + report + "-" + dateKey(Date.now()) + ".zip",
      );
      cancel.textContent = "Close";
      dialog.querySelector("p").textContent =
        "Download started. Save this password before closing. Keep the extracted workbook private.";
    } catch {
      dialog.querySelector('[role="alert"]').textContent =
        "Export failed. Check the secure service and your manager access.";
      save.disabled = full.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}
