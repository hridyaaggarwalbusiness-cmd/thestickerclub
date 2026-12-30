import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { configure, products } from "../src/catalog.js";
import { edits, liveCollections, matches } from "../src/edits.js";

test("curated links use real sticker IDs and hide collections with no live designs", () => {
  const { patch } = JSON.parse(readFileSync("scripts/batch1.json", "utf8"));
  const stickers = Object.fromEntries(
    Object.entries(patch)
      .filter(([k]) => k.startsWith("stickers/"))
      .map(([k, v]) => [k.split("/")[1], v]),
  );
  try {
    configure({ stickers, categories: patch.categories });
    assert.deepEqual(
      liveCollections(),
      edits.map((e) => e.name),
    );
    for (const group of edits) {
      const ids = products
        .filter((p) => matches(p, group.name))
        .map((p) => p.id);
      assert.deepEqual(ids.sort(), [...group.ids].sort());
    }
    for (const id of edits[0].ids) stickers[id].state = "Hidden";
    configure({ stickers, categories: patch.categories });
    assert(!liveCollections().includes(edits[0].name));
  } finally {
    configure();
  }
});

import { terms, calculate, defaults } from "../src/catalog.js";
import { changeConfig } from "../src/operations.js";
test("shipping above ₹219 uses the pre-discount subtotal and still charges COD", () => {
  const [, rates] = changeConfig({
    type: "delivery",
    value: { ...defaults, threshold: 220, days: "3–4" },
  });
  try {
    configure({ delivery: rates });
    assert.equal(calculate(219, terms()).shipping, 40);
    assert.equal(calculate(210, terms("", "cod")).total, 269);
    assert.equal(calculate(220, terms("STICK15", "cod")).total, 206);
    assert.equal(calculate(220, terms("STICK15", "upi")).total, 187);
    assert.equal(calculate(220, terms()).shipping, 0);
  } finally {
    configure();
  }
});

import { parseStorefront, chatLink } from "../src/storefront.js";

test("chat stays on WhatsApp and uses the manager's public contact details", () => {
  const copy = parseStorefront({
    phone: "+91 96191 57301",
    greeting: "Question & order #1?",
    second: "",
  });
  const link = new URL(chatLink(copy));
  assert.equal(link.origin + link.pathname, "https://wa.me/919619157301");
  assert.equal(link.searchParams.get("text"), copy.greeting);
  assert.equal(copy.second, "");
  assert.throws(() => parseStorefront({ phone: "bad" }));
  assert.throws(() => parseStorefront({ email: "invalid" }));
  assert.throws(() => parseStorefront({ picks: Array(5).fill("same") }));
});
