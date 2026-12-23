import "./payment.css";
import React, { useState } from "react";
import { Upload } from "lucide-react";
import { validImage } from "./operations";

// Re-encode raster images to remove file metadata and bound the database write.
// Keep text readable. Ask for a cropped image rather than shrinking indefinitely.
async function checkQR(data) {
  const { default: decode } = await import("jsqr");
  const preview = new Image();
  preview.src = data;
  await preview.decode();
  const canvas = document.createElement("canvas");
  canvas.width = preview.width;
  canvas.height = preview.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(preview, 0, 0);
  const result = decode(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  );
  if (!result)
    throw Error(
      "QR code unreadable. Upload a sharp, straight image with a white border.",
    );
  if (!/^upi:\/\/pay\?/i.test(result.data))
    throw Error("Choose a standard UPI payment QR code (upi://pay).");
  const fields = new URLSearchParams(
    result.data.slice(result.data.indexOf("?") + 1),
  );
  if (
    fields.getAll("pa").length !== 1 ||
    !/^[^@\s]+@[^@\s]+$/.test(fields.get("pa"))
  )
    throw Error("This QR does not contain one valid UPI address.");
  if (
    fields.getAll("am").some((amount) => Number(amount) !== 0) ||
    fields.getAll("mam").some((amount) => Number(amount) !== 0) ||
    fields.getAll("cu").some((code) => code.toUpperCase() !== "INR")
  )
    throw Error("Choose a static INR QR with no fixed or minimum amount.");
}
async function prepare(file, qr) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Choose a PNG, JPEG or WebP up to 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("This image could not be opened. Choose another screenshot.");
  });
  try {
    if (Math.min(bitmap.width, bitmap.height) < 160)
      throw Error("Use a larger, readable image.");
    for (const side of qr ? [1280, 960, 768] : [1920, 1600, 1280]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", qr ? 0.98 : 0.88);
      const result = data.startsWith("data:image/webp;")
        ? data
        : canvas.toDataURL("image/jpeg", qr ? 0.96 : 0.86);
      if (validImage(result)) {
        if (qr) await checkQR(result);
        return result;
      }
    }
    throw Error("Crop the image to just the relevant details and try again.");
  } finally {
    bitmap.close();
  }
}
export default function PaymentImage({ qr = false, value, change, disabled }) {
  const [loading, set] = useState(false),
    [error, fail] = useState("");
  async function select(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    change("");
    fail("");
    set(true);
    try {
      change(await prepare(file, qr));
    } catch (ex) {
      fail(ex.message);
    } finally {
      set(false);
    }
  }
  const label = qr ? "Upload UPI QR code" : "Upload payment screenshot";
  return (
    <div className="paymentImage">
      {value && (
        <img
          src={value}
          alt={qr ? "UPI QR preview" : "Payment screenshot preview"}
        />
      )}
      <label>
        <Upload size={18} />
        {loading ? "Preparing image…" : value ? "Replace image" : label}
        <input
          type="file"
          aria-label={label}
          disabled={disabled || loading}
          accept="image/png,image/jpeg,image/webp"
          onChange={select}
        />
      </label>
      <small>PNG, JPG or WebP · Up to 10 MB</small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
