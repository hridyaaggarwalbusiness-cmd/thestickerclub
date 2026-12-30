import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { categories, products } from "../src/catalog.js";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";

const origin = process.env.SHOP_TEST_URL;
const executablePath =
  process.env.CHROME_PATH ||
  ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const browser = await chromium.launch({
  executablePath,
  ...(origin && process.env.HTTPS_PROXY
    ? { proxy: { server: process.env.HTTPS_PROXY } }
    : {}),
});
let app;
try {
  if (!origin) {
    app = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        PORT: "4788",
        STORE_DB: ":memory:",
        STRIPE_SECRET_KEY: "",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(app.stdout, "data");
  }
  for (const width of [390, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 880 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    // White paper surrounding a ring with an intentionally white center.
    await page.route("**/stickers/cat.webp", (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/><circle cx="50" cy="50" r="30" stroke="black" fill="white"/></svg>',
      }),
    );
    await page.goto(origin || "http://localhost:4788/");
    const cards = page.locator(".store .card");
    await cards.first().waitFor();
    assert.equal(await cards.count(), products.length);
    assert.ok(
      new Set(await cards.evaluateAll((nodes) => nodes.map((n) => n.offsetTop)))
        .size > 1,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    const initialDocument = await page.evaluateHandle(() => document);

    const gallery = page.locator("dialog .gallery");
    await page.getByLabel("Explore Cool Cat").click();
    await gallery.getByLabel("Laptop view").click();
    const decal = gallery.locator(".decal");
    await gallery.locator(".decal[style*=data]").waitFor();
    const mask = await decal.evaluate((el) => getComputedStyle(el).maskImage);
    assert.deepEqual(
      await gallery
        .locator(".miniDecal")
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).maskImage)),
      [mask, mask],
    );
    assert.deepEqual(
      await page.evaluate(async (css) => {
        const im = new Image();
        im.src = css.slice(5, -2);
        await im.decode();
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.drawImage(im, 0, 0);
        return [0, 50].map((x) => ctx.getImageData(x, x, 1, 1).data[3]);
      }, mask),
      [0, 255],
    );
    const originalWidth = (await decal.boundingBox()).width;
    await page.getByRole("button", { name: "10 cm", exact: true }).click();
    assert.ok((await decal.boundingBox()).width > originalWidth);
    await gallery.getByLabel("Bottle view").click();
    assert.equal(
      await decal.evaluate((el) => getComputedStyle(el).maskImage),
      mask,
    );
    await gallery.getByLabel("Sticker view").click();
    assert.equal(
      await decal.evaluate((el) => getComputedStyle(el).maskImage),
      "none",
    );
    await gallery.getByLabel("Bottle view").click();
    await gallery.getByLabel("Zoom sticker").click();
    await gallery.getByLabel("Zoom out").click();
    await page.keyboard.press("Escape");
    await gallery.waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "Apply offer", exact: true })
      .click();
    const offer = page.locator(".announcement button");
    assert.equal(await offer.getAttribute("aria-pressed"), "true");
    await offer.click();
    assert.equal(await offer.getAttribute("aria-pressed"), "false");
    await page.locator(".slogan a").click();
    const filters = page.locator(".facets");
    for (const category of categories) {
      await filters
        .getByRole("button", { name: category, exact: true })
        .click();
      assert.equal(
        await cards.count(),
        products.filter((p) => p.tags.includes(category)).length,
      );
    }
    await filters.getByRole("button", { name: "All", exact: true }).click();
    await page.getByLabel("Golden Koi size").selectOption("10");
    await page.getByLabel("Add Golden Koi to cart").click();
    await page.getByLabel("Add another Golden Koi").click();
    await page.getByLabel("Preview Golden Koi").click();
    const view = page.getByRole("dialog");
    await view.waitFor();
    const position = await page.evaluate(() => scrollY);
    assert.equal(await view.locator(".chips .selected").innerText(), "10 cm");
    await page.keyboard.press("Escape");
    await view.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => scrollY), position);
    if (width < 721)
      await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByRole("searchbox", { name: "Search stickers" })
      .fill("golden koi");
    assert.equal(await cards.count(), 1);
    await page.getByLabel("Shopping bag").click();
    await view.getByLabel("Promo code").fill("stick15");
    await view.getByRole("button", { name: "Apply", exact: true }).click();
    assert.match(await view.locator(".bill").innerText(), /₹270/);
    await view.getByText("Proceed to Checkout").click();
    await page.locator(".checkout").waitFor();
    assert.equal(await page.getByLabel("Promo code").inputValue(), "STICK15");
    assert.match(await page.locator(".bill").innerText(), /₹289/);
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    assert.match(await page.locator(".bill").innerText(), /₹337/);
    await page.getByLabel("Promo code").fill("STICK15");
    await page.getByLabel("Promo code").press("Enter");
    assert.match(await page.locator(".bill").innerText(), /₹289/);
    assert.ok(await page.evaluate((doc) => doc === document, initialDocument));
    assert.deepEqual(errors, []);
    console.log(width + "px catalog, previews, filters and checkout passed");
    await page.close();
  }
} finally {
  app?.kill();
  await browser.close();
}
