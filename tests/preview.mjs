import { chromium } from "playwright-core";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
const remote = process.env.ADMIN_PREVIEW_URL;
const server = remote
  ? null
  : express().use(express.static("dist/admin")).listen(0, "127.0.0.1");
if (server) await once(server, "listening");
const url = remote || "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  ...(remote && process.env.HTTPS_PROXY
    ? { proxy: { server: process.env.HTTPS_PROXY } }
    : {}),
});
try {
  for (const width of [390, 1366]) {
    const p = await browser.newPage({ viewport: { width, height: 885 } });
    p.setDefaultTimeout(8000);
    const errors = [],
      backend = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("websocket", (ws) => backend.push(ws.url()));
    p.on("dialog", (d) => (d.type() === "confirm" ? d.accept() : d.dismiss()));
    p.on("request", (req) => {
      if (
        ["fetch", "xhr"].includes(req.resourceType()) ||
        req.method() !== "GET"
      )
        backend.push(new URL(req.url()).pathname);
    });
    if (!remote) await p.clock.setFixedTime(new Date("2026-12-21T23:00:00Z"));
    await p.goto(url + "?preview");
    await p.locator(".demoNotice").waitFor();
    await p.locator(".chart").waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    if (process.env.CAPTURE)
      await p.screenshot({ path: "work/demo" + width + ".jpg" });
    const nav = async (name) => {
      if (width < 980) await p.getByLabel("Menu", { exact: true }).click();
      await p.locator('nav a[href="#/' + name + '"]').click();
    };
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await nav("orders");
    await p.locator("td button").first().click();
    await click("View receipt");
    const receipt = p.getByRole("dialog", { name: "Order receipt" });
    await receipt.getByText("Sample order receipt").waitFor();
    await p.keyboard.press("Escape");
    await receipt.waitFor({ state: "detached" });
    await p.getByRole("dialog", { name: "Order details" }).waitFor();
    assert.equal(
      await p.locator('input[name="carrier"],input[name="tracking"]').count(),
      0,
    );
    await click("Mark Packing");
    await p.locator("dialog .tag.packing").waitFor();
    await click("Close");
    await nav("coupons");
    await click("New coupon");
    await p.fill("input[name=code]", "SANDBOX");
    await p.fill("input[name=amount]", "20");
    await click("Save coupon");
    await p.getByText("SANDBOX", { exact: true }).waitFor();
    await nav("stickers");
    await click("Add sticker");
    await p.setInputFiles("input[type=file]", "public/stickers/wave.webp");
    for (const [name, val] of Object.entries({
      name: "Sample wave",
      designNumber: "27",
      description: "Test art",
      singlePrice: "90",
    }))
      await p.fill('dialog [name="' + name + '"]', val);
    await click("Nature");
    await click("Save sticker");
    await p.getByText("Sample wave", { exact: true }).click();
    await p.locator('dialog img[src^="data:image/"]').waitFor();
    assert.equal(await p.locator(".sizeRow").count(), 0);
    assert.equal(
      await p.locator('input[name="singlePrice"]').inputValue(),
      "90",
    );
    await click("Add size");
    assert.equal(await p.getByLabel("Price 1 in rupees").inputValue(), "90");
    await click("Remove size 1");
    assert.equal(
      await p.locator('input[name="singlePrice"]').inputValue(),
      "90",
    );
    await click("Close");
    await nav("reports");
    await p.locator(".chart").waitFor();
    await nav("inbox");
    await click("Mark resolved");
    await nav("coupons");
    await p.reload();
    await p.locator(".coupon").first().waitFor();
    assert.equal(await p.getByText("SANDBOX", { exact: true }).count(), 0);
    assert.deepEqual(backend, []);
    assert.deepEqual(errors, []);
    if (remote) {
      await p.locator(".demoNotice a").click();
      await p.locator(".gate input[name=email]").waitFor();
    } else {
      await p.clock.setFixedTime(new Date("2026-12-23T00:00:00Z"));
      await p.reload();
      await p.locator(".gate").waitFor();
    }
    console.log(
      width +
        "px preview, edits, uploads, reset, network isolation and sign-in gate passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
  server?.close();
}
