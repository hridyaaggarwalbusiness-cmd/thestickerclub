import { chromium } from "playwright-core";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
const env = {
  ...process.env,
  STORE_DB: "work/admin-" + randomUUID() + ".sqlite",
  PORT: "4896",
  STRIPE_SECRET_KEY: "",
};
const server = spawn(process.execPath, ["server.js"], {
  env,
  stdio: ["ignore", "pipe", "inherit"],
});
await once(server.stdout, "data");
const base = "http://localhost:4896/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 950 } }),
    errors = [];
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    if (d.type() !== "confirm") console.log("Dialog", d.message());
    await d.accept();
  });
  const route = (r) => p.goto(base + "admin.html#/" + r);
  const click = (name, target = p) =>
    target.getByRole("button", { name, exact: true }).first().click();
  const fill = async (data, page = p) => {
    for (const [key, value] of Object.entries(data))
      await page.locator('[name="' + key + '"]').fill(String(value));
  };
  const request = async (path, body) => {
    const res = await fetch(
      base + "api/" + path,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {},
    );
    return [res.status, await res.json()];
  };
  const creds = { email: "admin@example.com", password: "Test account 208" };
  await request("register", { ...creds, name: "Demo Owner" });
  const address = {
    name: "Demo Buyer",
    email: "demo@example.com",
    address: "Sample Street 123",
    city: "Mumbai",
    state: "Maharashtra",
    pin: "400001",
    phone: "9876543210",
  };
  await request("contact", {
    ...address,
    message: "Please help me with my order",
  });
  await route("overview");
  await fill(creds);
  await click("Sign in");
  await p.getByText(/needs manager access/).waitFor();
  for (const path of ["config", "status", "message"])
    assert.equal((await request("manage/" + path, {}))[0], 403);
  assert.equal((await request("manage/events"))[0], 403);
  await click("Sign out");
  await p.waitForSelector("[name=password]");
  execFileSync(process.execPath, ["manage.js", "grant", creds.email], { env });
  await fill(creds);
  await click("Sign in");
  const shop = await browser.newPage({ viewport: { width: 390, height: 878 } });
  shop.on("pageerror", (e) => errors.push(e.message));
  shop.setDefaultTimeout(6500);
  await shop.goto(base);

  await shop.locator(".store .card").first().waitFor();
  await route("storefront");
  await p.locator(".siteEditor").waitFor();
  await p.locator(".editGroup summary").first().click();
  await p.locator("[name=group0]").fill("Club favourites");
  await p.locator(".editChoices input").first().check();
  await fill({
    phone: "+91 91234 56789",
    greeting: "Hi, a sticker & a question?",
    title: "My stickers",
    story: "One sticker at a time.",
  });
  const pickers = p.locator(".heroChoice select");
  for (const [i, id] of ["cat", "wave", "koi", "moth", "game"].entries())
    await pickers.nth(i).selectOption(id);
  await click("Save storefront");
  await p.getByText("Storefront saved").waitFor();
  await shop
    .locator(".slogan")
    .getByText("My stickers", { exact: false })
    .waitFor();
  assert.equal(
    await shop.locator(".waChat").getAttribute("href"),
    "https://wa.me/919123456789?text=Hi%2C%20a%20sticker%20%26%20a%20question%3F",
  );
  await p.locator("[name=chat]").uncheck();
  await click("Save storefront");
  await shop.locator(".waChat").waitFor({ state: "hidden" });
  assert.equal(await shop.locator("#more-filters option").filter({hasText:"Club favourites"}).count(), 1);
  console.log(
    "Live copy, homepage pickers, WhatsApp number, message and visibility passed",
  );
  const uploaded = shop
    .locator(".store .card")
    .filter({ hasText: "Night garden" });
  assert.equal(await uploaded.count(), 0);
  await route("stickers");
  await click("Manage categories");
  await p.getByPlaceholder("e.g. Travel & Places").fill("Space Travel");
  await click("Save categories");
  await shop.locator(".facets").getByText("Space Travel").waitFor();
  await click("Add sticker");
  const panel = p.locator("dialog");
  await p.locator("input[type=file]").setInputFiles("public/stickers/koi.webp");
  await fill({
    name: "Night garden",
    designNumber: "27",
    description: "Illustration for test",
    singlePrice: 60,
  });
  await click("Nature");
  await click("Space Travel");
  assert.equal(await panel.locator(".sizeRow").count(), 0);
  for (const [i, size, price] of [
    [1, 5, 60],
    [2, 7, 100],
    [3, 10, 125],
  ]) {
    await click("Add size");
    await panel.getByLabel("Size " + i + " in cm").fill(String(size));
    await panel.getByLabel("Price " + i + " in rupees").fill(String(price));
  }
  await click("Add size");
  await panel.getByLabel("Size 4 in cm").fill("12.5");
  await panel.getByLabel("Price 4 in rupees").fill("100");
  await panel.getByLabel("Default size 4").check();
  await click("Save sticker");
  await panel.waitFor({ state: "hidden" });
  await uploaded.waitFor();
  await shop.locator(".facets").getByText("Space Travel").click();
  assert.equal(await shop.locator(".store .card").count(), 1);
  assert.equal(await uploaded.locator("select").inputValue(), "12.5");
  assert.equal(await uploaded.locator("option").count(), 4);
  await shop.locator(".facets").getByText("All", { exact: true }).click();
  console.log("New category and fourth default size are live");
  const modelSearch = p.getByPlaceholder("Sticker or model #", { exact: true });
  await modelSearch.fill("Model #27");
  assert.equal(await p.locator(".products button").count(), 1);
  await p.locator(".products").getByText("Night garden").waitFor();
  await modelSearch.fill("");
  await click("Search", shop);
  const searchBox = shop.getByRole("searchbox", { name: "Search stickers" });
  for (const q of ["27", "#27", "Model #27"]) {
    await searchBox.fill(q);
    await uploaded.getByText("Model #27").waitFor();
    assert.equal(await shop.locator(".store .card").count(), 1);
  }
  await searchBox.fill("");
  await shop.keyboard.press("Escape");
  await uploaded.scrollIntoViewIfNeeded();
  await uploaded.locator('img[src^="data:image/webp"]').waitFor();
  assert.match(await uploaded.innerText(), /₹100/);
  console.log("New listing and artwork received on open mobile storefront");
  await shop.getByLabel("Preview Night garden", { exact: true }).click();
  await shop.locator("dialog").getByText("Model #27").waitFor();
  await shop.keyboard.press("Escape");
  await route("coupons");
  await click("New coupon");
  await fill({ code: "NIGHT20", amount: 20, minimum: 50 });
  await click("Save coupon");
  await p.getByText("NIGHT20", { exact: true }).waitFor();
  await route("shipping");
  await fill({ fee: 33, threshold: 350, minDays: 2, maxDays: 4 });
  await p.locator("[name=promo]").selectOption("NIGHT20");
  await click("Save settings");
  await p.getByText("Store settings saved").waitFor();
  await shop.getByText("NIGHT20", { exact: true }).first().waitFor();
  assert.equal(await shop.locator(".waChat").count(), 0);
  await shop.locator(".announcement button").click();
  await click("Add Night garden to cart", shop);
  await click("Shopping bag", shop);
  await shop.getByText("Proceed to Checkout").click();
  await fill(address, shop);
  assert.match(await shop.locator(".bill").innerText(), /₹132/);
  await route("orders");
  await p.getByText("Live", { exact: true }).first().waitFor();
  await click("Place Order", shop);
  await shop.waitForSelector(".order");
  const id = await shop.locator(".order .row b").first().innerText();
  console.log("Manager gate, upload, coupon, rates and checkout passed");
  await p.getByText("#" + id, { exact: true }).waitFor();
  await p.getByText("New order from Demo Buyer", { exact: true }).waitFor();
  console.log("Matching order and notification received on open dashboard");
  await p.locator("td button").first().click();
  await panel.getByText(/12[.]5 cm/).waitFor();
  await panel.getByText(/Model #27/).waitFor();
  await panel.getByText("COD convenience fee").waitFor();
  await panel.locator(".line img").waitFor();
  assert.equal(
    await panel.locator('[name="carrier"], [name="tracking"]').count(),
    0,
  );
  assert.equal(await panel.getByText("Save tracking").count(), 0);
  async function viewReceipt(page, capture) {
    await click("View receipt", page);
    const receipt = page.getByRole("dialog", { name: "Order receipt" });
    await receipt.waitFor();
    const sheet = receipt.locator(".receiptSheet");
    const text = await sheet.textContent();
    assert.ok(text.includes(id));
    assert.ok(text.includes("Night garden"));
    assert.ok(text.includes("Model #27"));
    assert.ok(text.includes("NIGHT20"));
    assert.ok(text.includes("₹132"));
    assert.ok(text.includes("COD convenience fee"));
    assert.doesNotMatch(
      text,
      /Private test note|Store delivery cost|Save notes/,
    );
    assert.ok(await receipt.evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.ok(
      await receipt
        .getByRole("button", { name: "Print / Save PDF" })
        .isVisible(),
    );
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator(".receiptPrint").textContent(), text);
    const printed = await page.locator("body").innerText();
    assert.ok(printed.includes(id) && printed.includes("₹132"));
    assert.doesNotMatch(
      printed,
      /Private test note|Store delivery cost|Save notes|Print \/ Save PDF/,
    );
    await page.emulateMedia({ media: null });
    if (capture && process.env.CAPTURE) {
      await page.evaluate(() => document.fonts.ready);
      await receipt.screenshot({ path: "work/" + capture + ".png" });
      await page.pdf({ path: "work/" + capture + ".pdf", format: "A4" });
    }
    await click("Close receipt", receipt);
    await receipt.waitFor({ state: "detached" });
    return text;
  }
  const originalReceipt = await viewReceipt(shop, "buyer-receipt");
  await p.locator("textarea").fill("Private test note");
  await click("Save notes");
  await p.getByText("Order updated").waitFor();
  await p.waitForTimeout(300);
  assert.equal(await viewReceipt(p, "admin-receipt"), originalReceipt);
  console.log(
    "Admin and mobile buyer receipts match with no private notes or courier inputs",
  );
  // Local Express has no carrier. Simulate its stages for the ledger checks.
  for (const stage of ["Packing", "Shipped", "Delivered"]) {
    await click("Mark " + stage);
    await panel
      .locator(".tag")
      .getByText(stage, { exact: true })
      .waitFor({ timeout: 1500 })
      .catch(async () =>
        assert.equal(await panel.locator(".tag").innerText(), stage),
      );
  }
  await click("Record cash collected");
  assert.equal(await panel.getByText("Record refund").count(), 0);
  assert.equal(await panel.getByText("Mark Returned").count(), 0);
  await p.getByText(/Net collected · ₹132/).waitFor();
  await click("Close");
  const tracking = (await request("track", { id, email: address.email }))[1];
  assert.equal(tracking.status, "Delivered");
  assert.ok(!tracking.tracking);
  assert(!JSON.stringify(tracking).includes("Private test note"));
  const download = p.waitForEvent("download");
  await click("Export Excel");
  await click("Download ZIP");
  assert.match((await download).suggestedFilename(), /orders.*\.zip$/);
  await click("Close");
  await route("reports");
  await p.getByText("₹132", { exact: true }).first().waitFor();
  console.log(
    "Fulfilment, tracking, notes, payments, final sales, summary and export passed",
  );
  await p.setViewportSize({ width: 390, height: 855 });
  await p.locator(".sync").waitFor();
  assert.equal(await p.locator(".sync").innerText(), "Live");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  const viewer = await browser.newPage();
  viewer.setDefaultTimeout(6500);
  viewer.on("pageerror", (e) => errors.push(e.message));
  await viewer.goto(base);
  await viewer.getByLabel("Preview Night garden", { exact: true }).waitFor();
  const listing = viewer
    .locator(".store .card")
    .filter({ hasText: "New name" });
  await route("stickers");
  await click("Manage categories");
  await viewer.locator(".facets").getByText("Space Travel").click();
  await panel.getByLabel("Category 8").fill("Journeys");
  await click("Save categories");
  await viewer
    .locator('.facets button[aria-pressed="true"]')
    .filter({ hasText: "Journeys" })
    .waitFor();
  await viewer.getByLabel("Preview Night garden").waitFor();
  await click("Manage categories");
  await panel
    .locator(".categoryRow")
    .last()
    .getByRole("button", { name: "Hide" })
    .click();
  await click("Save categories");
  await viewer
    .locator('.facets button[aria-pressed="true"]')
    .filter({ hasText: "All" })
    .waitFor();
  assert.equal(
    await viewer.locator(".facets").getByText("Journeys").count(),
    0,
  );
  await click("Manage categories");
  await panel
    .locator(".categoryRow")
    .last()
    .getByRole("button", { name: "Show" })
    .click();
  await click("Save categories");
  await viewer.locator(".facets").getByText("Journeys").waitFor();
  await p.getByText("Night garden").click();
  await click("Remove size 4");
  await click("Remove size 3");
  await click("Remove size 1");
  await panel.getByLabel("Size 1 in cm").fill("8.5");
  await fill({ 7: 250, name: "New name", designNumber: "28" });
  await click("Save sticker");
  await listing.getByText("₹250", { exact: true }).waitFor();
  assert.equal(await listing.locator("option").count(), 1);
  assert.equal(await listing.locator("select").inputValue(), "8.5");
  console.log(
    "Renamed category preserves assignments and a single resized option works",
  );
  await p.getByText("New name").click();
  await click("Delete");
  await panel.waitFor({ state: "hidden" });
  await listing.waitFor({ state: "detached" });
  await shop.reload();
  await shop
    .locator(".order")
    .getByText(/12[.]5 cm/)
    .waitFor();

  await shop
    .locator(".order")
    .getByText(/Model #27/)
    .waitFor();
  await shop.getByText("₹132", { exact: true }).first().waitFor();
  assert.equal(
    await shop.getByText("Night garden", { exact: true }).count(),
    1,
  );
  assert.equal(await viewReceipt(shop), originalReceipt);
  await shop.goto(base + "#/");
  await shop.waitForSelector(".store");
  assert.equal(await shop.getByText("New name").count(), 0);
  await p.getByLabel("Availability").selectOption("Deleted");
  await p.getByText("New name").click();
  await p.locator("select[name=state]").selectOption("Live");
  await click("Restore sticker");
  await panel.waitFor({ state: "hidden" });
  await listing.waitFor();
  console.log(
    "Open storefront received rename, new price, removal and restoration",
  );
  await route("inbox");
  await click("Mark resolved");
  await click("Resolved");
  await click("Reopen");
  await route("customers");
  await p.locator(".customer").first().click();
  await panel.locator("td").first().waitFor();
  await click("Close");
  await route("overview");
  const costCard = p
    .locator(".moneyCards button")
    .filter({ hasText: "Free delivery" });
  await costCard.getByText("₹0", { exact: true }).waitFor();
  const [, freeOrder] = await request("orders", {
    address,
    items: [{ id: "cat", size: 7, qty: 4 }],
    method: "cod",
    key: randomUUID(),
  });
  assert.equal(freeOrder.bill.shipping, 0);
  await costCard.getByText("₹40", { exact: true }).waitFor();
  await p.getByLabel("Chart metric").selectOption("costs");
  await p.getByText("Expense trend").waitFor();
  await costCard.click();
  const expense = p.locator(".expenseRow");
  await expense.getByText("#" + freeOrder.id, { exact: false }).waitFor();
  assert.equal(await expense.count(), 1);
  await expense.click();
  await panel.getByText(freeOrder.id, { exact: true }).waitFor();
  await fill({ amount: 50 });
  await click("Save expense");
  await expense.getByText("₹50", { exact: true }).waitFor();
  await route("shipping");
  await fill({ threshold: 500, deliveryCost: 60 });
  await click("Save settings");
  await p.getByText("Store settings saved").waitFor();
  const [, paidOrder] = await request("orders", {
    address,
    items: [{ id: "cat", size: 7, qty: 4 }],
    method: "cod",
    key: randomUUID(),
  });
  assert.equal(paidOrder.bill.shipping, 33);
  await route("overview");
  await costCard.getByText("₹50", { exact: true }).waitFor();
  await p
    .getByRole("button", { name: "#" + freeOrder.id })
    .first()
    .click();
  await p.locator(".orderCost").click();
  await fill({ amount: 30 });
  await click("Save expense");
  await panel.getByText(/Store delivery cost · ₹30/).waitFor();
  await click("Close");
  await costCard.getByText("₹30", { exact: true }).waitFor();
  console.log(
    "Delivery ledger, rate changes, expense chart and editing in both views passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Mobile edit, delete, restoration, historical receipt, inbox and customer history passed",
  );
} finally {
  await browser.close();
  server.kill();
}
