import { collections, products, settings } from "./catalog.js";

// Curated groups are display filters only. Never change the tags saved on an order.
export const edits = [
  {
    name: "Match Day",
    models: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17],
  },
  {
    name: "After Dark",
    models: [53, 19, 27, 28, 35, 43, 45, 50, 58, 64, 72, 73, 75],
  },
  {
    name: "Reaction Stickers",
    models: [79, 36, 48, 54, 67, 71, 80, 81, 82, 83, 84, 85, 86, 87],
  },
  {
    name: "Screen Legends",
    models: [42, 18, 20, 21, 22, 23, 25, 32, 37, 38, 47, 56, 62, 70, 74],
  },
].map(({ name, models }) => ({
  name,
  ids: models.map((n) => "stv-b1-" + String(n).padStart(3, "0")),
}));
import { publicCopy } from "./storefront.js";
let source, cached;
export function curated() {
  if (!cached || source !== settings) {
    source = settings;
    cached = (publicCopy(settings).groups || edits).filter(
      (g) => g.enabled !== false,
    );
  }
  return cached;
}
export function matches(p, tag) {
  return (
    !tag ||
    p.tags.includes(tag) ||
    curated().some((e) => e.name === tag && e.ids.includes(p.id))
  );
}
export function liveCollections() {
  return [...new Set([...curated().map((e) => e.name), ...collections])].filter(
    (tag) => products.some((p) => matches(p, tag)),
  );
}
