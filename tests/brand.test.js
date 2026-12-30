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
