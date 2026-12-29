import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

mkdirSync("work", { recursive: true });
const dir = mkdtempSync("work/shopper-");
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: "4898",
    STORE_DB: ":memory:",
    STRIPE_SECRET_KEY: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
await once(server.stdout, "data");
const base = "http://127.0.0.1:4898/";
const errors = [];
let context;
async function visit(profile, width = 390) {
  await context?.close();
  context = await chromium.launchPersistentContext(dir + "/" + profile, {
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
    viewport: { width, height: 880 },
    reducedMotion: "reduce",
  });
  const page = context.pages()[0];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto(base);
  await page.waitForSelector(".store .card");
  return page;
}
const customer = {
  name: "Sample Shopper",
  email: randomUUID() + "@example.com",
};
const button = (page, name) =>
  page.getByRole("button", { name, exact: true }).first();
async function fill(page, data) {
  for (const [name, value] of Object.entries(data))
    await page.locator('[name="' + name + '"]').fill(value);
}
async function purchase(p, name) {
  await p.getByLabel("Add " + name + " to cart", { exact: true }).click();
  await button(p, "Shopping bag").click();
  await p.getByText("Proceed to Checkout").click();
  await fill(p.locator(".checkout"), {
    ...customer,
    address: "Sample Street 12",
    city: "Mumbai",
    state: "Maharashtra",
    pin: "400001",
    phone: "9876543210",
  });
  await button(p, "Place Order").click();
  await p.getByText("Order confirmed", { exact: true }).waitFor();
  return await p.locator(".order .row b").first().innerText();
}
async function account(p, create) {
  await button(p, "Sign in").click();
  const form = p.locator("dialog");
  if (create) await button(form, "Create an account").click();
  await fill(form, {
    ...(create ? customer : { email: customer.email }),
    password: "Only for testing 5512!",
  });
  await button(form, create ? "Create account" : "Sign in").click();
  await form.getByText("Hi, Sample Shopper").waitFor();
  await p.keyboard.press("Escape");
}
async function check(p, ids) {
  await p
    .locator(".recentOrder")
    .getByText("Your orders (" + ids.length + ")")
    .waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    p.viewportSize().width,
  );
  await p.locator(".recentOrder").click();
  await p.getByRole("heading", { name: "Your orders", exact: true }).waitFor();
  assert.deepEqual(await p.locator(".order > .row > b").allInnerTexts(), ids);
  assert.equal(await p.locator("main input").count(), 0);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    p.viewportSize().width,
  );
}
try {
  let p = await visit("guest");
  const first = await purchase(p, "Cool Cat");
  p = await visit("guest");
  await check(p, [first]);
  await p.goto(base);
  const second = await purchase(p, "Golden Koi");
  p = await visit("guest", 320);
  await check(p, [second, first]);
  const receiptText = async (page, id) => {
    const order = page.locator(".order").filter({ hasText: id });
    await button(order, "View receipt").click();
    const modal = page.getByRole("dialog", { name: "Order receipt" });
    const text = await modal.locator(".receiptSheet").textContent();
    assert.ok(text.includes(id));
    assert.ok(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.keyboard.press("Escape");
    await modal.waitFor({ state: "detached" });
    return text;
  };
  const storedReceipt = await receiptText(p, first);
  assert.ok(!storedReceipt.includes(second));
  console.log(
    "Two guest purchases restored after browser restarts, newest first",
  );
  p = await visit("account", 1366);
  await p.locator('nav a[href="#/orders"]').click();
  await p.getByText("No orders yet").waitFor();
  await account(p, true);
  await p.goto(base);
  const third = await purchase(p, "Cool Cat");
  p = await visit("another", 1366);
  await account(p, false);
  await check(p, [third]);
  await button(p, "My account").click();
  await button(p, "Sign out").click();
  await p.keyboard.press("Escape");
  await p.getByText("No orders yet").waitFor();
  console.log(
    "Account history available across devices, hidden after sign-out",
  );
  p = await visit("guest", 390);
  await check(p, [second, first]);
  await button(p, "Forget guest orders on this device").click();
  await p.getByText("No orders yet").waitFor();
  p = await visit("guest");
  await p.locator(".mobileOrders").click();
  await p.getByText("No orders yet").waitFor();
  await p.getByText("Track another order").click();
  await fill(p.locator("main"), { id: first, email: customer.email });
  await button(p, "Track order").click();
  await p.locator(".order").getByText(first).waitFor();
  assert.equal(await receiptText(p, first), storedReceipt);
  assert.deepEqual(errors, []);
  console.log(
    "Guest history cleared without deleting orders, manual tracking works",
  );
} finally {
  await context?.close();
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
