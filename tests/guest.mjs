// Exercise the hosted Firebase flow without creating users or orders.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.SHOP_TEST_URL || "https://stickkerclub.web.app/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  ...(process.env.HTTPS_PROXY && !base.includes("127.0.0.1")
    ? { proxy: { server: process.env.HTTPS_PROXY } }
    : {}),
});
try {
  for (const width of [320, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 740 } });
    page.setDefaultTimeout(15000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(base);
    const skip = button("Skip for now");
    await skip.waitFor();
    const rect = await skip.boundingBox();
    assert.ok(
      rect.height >= 48 && rect.width >= 240 && rect.y + rect.height <= 740,
    );
    await skip.click();
    await page.locator(".store .card").first().waitFor();
    await page.reload();
    await page
      .locator(
        '.store .card button[aria-label^="Add "][aria-label$=" to cart"]',
      )
      .first()
      .click();
    await button("Shopping bag").click();
    const promo = page.getByLabel("Promo code");
    await promo.waitFor();
    assert.ok(await promo.isVisible());
    assert.ok(await button("Apply").isVisible());
    await page.getByText(/Cash on delivery adds ₹19/).waitFor();
    assert.doesNotMatch(
      await page.locator(".bill").innerText(),
      /COD convenience fee/,
    );
    assert.ok(
      await page
        .locator(".promoInput")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await page.getByText("Proceed to Checkout").click();
    await page.getByText("Sign in to check out").waitFor();
    await page.reload();
    await button("Continue with Google").waitFor();
    assert.equal(await page.locator(".checkout").count(), 0);
    await page.getByText("Back to cart").click();
    await page.getByText("Proceed to Checkout").waitFor();
    await page.goto(base + "#/orders");
    await page.getByText("Sign in to view orders").waitFor();
    assert.equal(await page.locator(".order").count(), 0);
    console.log(width, "guest cart and sign-in protection passed");
    await page.close();
  }
} finally {
  await browser.close();
}
