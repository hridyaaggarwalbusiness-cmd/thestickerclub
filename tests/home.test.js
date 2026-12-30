import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

test("homepage picks have local artwork matching their live image IDs", () => {
  const picks = JSON.parse(readFileSync("src/homePicks.json", "utf8"));
  assert.equal(picks.length, 5);
  assert.equal(new Set(picks.map((p) => p.id)).size, 5);
  for (const { id, img } of picks) {
    assert.match(id, /^stv-b1-\d{3}$/);
    assert.match(img, /^art:[a-f0-9]{32}$/);
    const hash = img.slice(4);
    const bytes = readFileSync("src/branding/" + hash + ".webp");
    assert.equal(
      createHash("sha256").update(bytes).digest("hex").slice(0, 32),
      hash,
    );
  }
});
