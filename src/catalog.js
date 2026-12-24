export const originalCategories = [
  "Trending",
  "Cute",
  "Gaming",
  "Aesthetic",
  "Quotes",
  "Nature",
  "Premium",
];
const originalCollections = [
  "Bestsellers",
  "New Arrivals",
  "Premium",
  "Retro Club",
  "Japan Edit",
];
export let categoryList, categories, collections;
export function legacyTags(tags) {
  return [...new Set([...originalCategories, ...originalCollections])].filter(
    (t) => (" " + tags + " ").includes(" " + t + " "),
  );
}
// A category keeps the same ID when renamed or hidden, even on bundled designs.
export const categoryIcon = (name) => {
  if (!name) return 0;
  const index = originalCategories.indexOf(
    categoryList.entries.find((c) => c.name === name)?.id,
  );
  return index === -1 ? -1 : index + 1;
};
export const variantKey = (id, size) =>
  id + "-" + String(size).replace(".", "_");
export const originals = [
  [
    "cat",
    "Cool Cat",
    89,
    "Cute Trending Bestsellers",
    "An orange tabby in glossy shades and a hoodie. A little attitude for your laptop lid.",
  ],
  [
    "wave",
    "The Great Wave",
    99,
    "Nature Aesthetic Premium Bestsellers Japan Edit",
    "A crest of indigo and ivory sea foam curls over a distant Mount Fuji.",
  ],
  [
    "phones",
    "Analog Sound",
    119,
    "Premium Aesthetic Trending Bestsellers Retro Club",
    "A coiled cable, brushed metal and cushioned ear pads, drawn in black and antique gold.",
  ],
  [
    "koi",
    "Golden Koi",
    129,
    "Nature Aesthetic Premium Bestsellers Japan Edit New Arrivals",
    "A swirling koi framed by maple leaves and fine gold-toned waves.",
  ],
  [
    "astro",
    "Space Drifter",
    99,
    "Cute Gaming Trending Bestsellers",
    "A pocket-sized astronaut with a galaxy reflected in the visor.",
  ],
  [
    "vibes",
    "Good Vibes",
    79,
    "Quotes Trending Bestsellers",
    "Bold black lettering topped with a tiny golden crown.",
  ],
  [
    "moth",
    "Lunar Moth",
    129,
    "Nature Aesthetic Premium Trending New Arrivals Bestsellers",
    "Crescent moons and delicate gold details across midnight-black wings.",
  ],
  [
    "game",
    "Player One",
    89,
    "Gaming Trending Bestsellers",
    "A classic controller with colorful buttons for your gaming setup.",
  ],
  [
    "tree",
    "Rising Sun",
    119,
    "Premium Nature Japan Edit New Arrivals Aesthetic",
    "A windswept pine over a rocky ledge, silhouetted against a vermilion sun.",
  ],
  [
    "tiger",
    "Tiger Spirit",
    129,
    "Premium Nature Japan Edit New Arrivals Trending",
    "A roaring tiger in rolling gold clouds, inspired by vintage tattoo flash.",
  ],
  [
    "gt",
    "Midnight GT",
    119,
    "Premium Aesthetic Gaming New Arrivals Retro Club",
    "A forest-green coupe with gold racing stripes and gleaming chrome details.",
  ],
  [
    "smile",
    "Liquid Sunshine",
    79,
    "Trending Cute Retro Club",
    "A melting golden smile with glossy highlights.",
  ],
  [
    "moon",
    "Violet Wings",
    89,
    "Nature Aesthetic",
    "An intricately patterned butterfly in shades of violet and lilac.",
  ],
  [
    "mountain",
    "Alpine Sunset",
    99,
    "Nature Retro Club",
    "A warm sunset, evergreen forests and snowcapped peaks in a circular trail badge.",
  ],
  [
    "ramen",
    "Ramen Break",
    89,
    "Cute Japan Edit",
    "A bowl of steaming noodles complete with soft egg and chopsticks.",
  ],
  [
    "calico",
    "Happy Calico",
    79,
    "Cute",
    "A little calico kitten with a raised paw and rosy cheeks.",
  ],
  [
    "frog",
    "Mushroom Buddy",
    79,
    "Cute Nature",
    "A small woodland friend tucked under a red mushroom cap.",
  ],
  [
    "sunset",
    "Afterglow",
    99,
    "Nature Aesthetic Retro Club",
    "A pink ocean sunset framed by silhouetted palms.",
  ],
  [
    "ghost",
    "Boo Love",
    79,
    "Cute Gaming",
    "A friendly floating ghost holding a pink heart.",
  ],
  [
    "shoes",
    "Street Classics",
    99,
    "Aesthetic Retro Club",
    "Two high-tops in black and tangerine, with vintage ivory panels and contrast stitching.",
  ],
  [
    "console",
    "Pocket Arcade",
    89,
    "Gaming Retro Club",
    "A nostalgic handheld console in soft lavender.",
  ],
  [
    "dream",
    "Dream Big",
    79,
    "Quotes",
    "Flowing brush lettering with a tiny star.",
  ],
  [
    "sunflower",
    "Sun Chaser",
    89,
    "Nature Aesthetic",
    "Golden petals and deep green leaves in an inked botanical illustration.",
  ],
  [
    "chill",
    "Just Chill",
    79,
    "Quotes Retro Club",
    "A laid-back reminder in chunky, two-tone retro lettering.",
  ],
].map(([id, name, price, tags, description]) => ({
  id,
  name,
  price,
  tags,
  description,
  img: "/stickers/" + id + ".webp",
}));
// Published overrides sit on top of the bundled catalog. Historical receipts
// carry their own item, delivery and discount terms.
export const starterSizes = [5, 7, 10];
export const defaults = {
  fee: 40,
  threshold: 150,
  deliveryCost: 40,
  days: "5–8",
  promo: "STICK15",
};
export const standard = {
  code: "STICK15",
  kind: "percent",
  amount: 15,
  minimum: 0,
  enabled: true,
  expires: 0,
};
export let upi = {};
export let products = [],
  catalog = [],
  coupons = {},
  settings = {};
export function configure(config = {}) {
  upi = config.upi || {};
  settings = { ...defaults, ...config.delivery };
  coupons = { STICK15: standard, ...config.discounts };
  categoryList = config.categories || {
    revision: 0,
    entries: originalCategories.map((name) => ({ id: name, name })),
  };
  const names = new Map(
    categoryList.entries.filter((c) => !c.hidden).map((c) => [c.id, c.name]),
  );
  categories = [...names.values()];
  const label = (id) =>
    originalCategories.includes(id)
      ? names.get(id)
      : names.get(id) || (originalCollections.includes(id) ? id : null);
  collections = originalCollections.map(label).filter(Boolean);
  const updates = config.stickers || {};
  catalog = [
    ...originals.filter((p) => !updates[p.id]),
    ...Object.values(updates),
  ].map((p) => {
    const prices = p.variants
      ? Object.fromEntries(
          Object.values(p.variants).map((v) => [v.size, v.unit]),
        )
      : p.prices || { 5: p.price - 20, 7: p.price, 10: p.price + 30 };
    const sizes = Object.keys(prices)
      .filter((s) => prices[s] != null)
      .map(Number)
      .sort((a, b) => a - b);
    const defaultSize = sizes.includes(p.defaultSize)
      ? p.defaultSize
      : sizes.includes(7)
        ? 7
        : sizes[0];
    const tagIds = p.tagIds || legacyTags(p.tags);
    return {
      state: "Live",
      ...p,
      tagIds,
      tags: tagIds.map(label).filter(Boolean),
      prices,
      sizes,
      defaultSize,
      price: prices[defaultSize],
    };
  });
  products = catalog.filter((p) => p.state === "Live");
}
configure();
export const find = (id) => products.find((p) => p.id === id);
export const price = (id, size) => find(id)?.prices[size];
export function available(code, now = Date.now()) {
  const c = coupons[code];
  return c?.enabled && (!c.expires || c.expires > now) ? c : null;
}
export const COD_FEE = 19;
export function terms(code = "", method = "") {
  const c = available(code);
  if (code && !c) throw Error("This coupon is invalid or expired.");
  return {
    fee: settings.fee,
    deliveryCost: settings.deliveryCost,
    ...(method === "cod" ? { codFee: COD_FEE } : {}),
    threshold: settings.threshold,
    kind: c?.kind || "percent",
    amount: c?.amount || 0,
    minimum: c?.minimum || 0,
  };
}
export function calculate(subtotal, t) {
  const shipping = subtotal >= t.threshold ? 0 : t.fee;
  const discount =
    subtotal < t.minimum
      ? 0
      : Math.min(
          subtotal,
          t.kind === "percent"
            ? Math.round((subtotal * t.amount) / 100)
            : t.amount,
        );
  return {
    subtotal,
    shipping,
    discount,
    // Merchant cost is independent of the amount collected from the customer.
    ...(!shipping && t.deliveryCost
      ? { deliveryCost: t.deliveryCost, freeFrom: t.fee ? t.threshold : 0 }
      : {}),
    ...(t.codFee ? { codFee: t.codFee } : {}),
    total: subtotal + shipping - discount + (t.codFee || 0),
  };
}
export function totals(items, code = "", method = "") {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 100 ||
    items.some(
      (i) =>
        !i ||
        !find(i.id) ||
        !find(i.id).sizes.includes(i.size) ||
        !Number.isInteger(i.qty) ||
        i.qty < 1 ||
        i.qty > 50,
    ) ||
    new Set(items.map((i) => i.id + "-" + i.size)).size !== items.length
  )
    throw Error("Check your cart quantities and sizes.");
  const subtotal = items.reduce((s, i) => s + price(i.id, i.size) * i.qty, 0);
  const t = terms(code, method);
  if (subtotal < t.minimum)
    throw Error("This coupon requires a subtotal of ₹" + t.minimum + ".");
  return calculate(subtotal, t);
}
export function orderLine({ id, size, qty }) {
  const p = find(id);
  return {
    id,
    size,
    qty,
    unit: price(id, size),
    ...(p.designNumber ? { designNumber: p.designNumber } : {}),
    ...(p.revision ? { name: p.name, img: p.img } : {}),
  };
}
export function originalItem(i) {
  return i.name
    ? i
    : originals.find((p) => p.id === i.id) ||
        find(i.id) || { name: i.id, img: "/favicon.svg" };
}
