export const categories = [
  "Trending",
  "Cute",
  "Gaming",
  "Aesthetic",
  "Quotes",
  "Nature",
  "Premium",
];
export const collections = [
  "Bestsellers",
  "New Arrivals",
  "Premium",
  "Retro Club",
  "Japan Edit",
];
export const products = [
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
export const find = (id) => products.find((p) => p.id === id);
export const sizes = [5, 7, 10];
export const price = (id, size) =>
  find(id).price + { 5: -20, 7: 0, 10: 30 }[size];
export function totals(items, code = "") {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 69 ||
    items.some(
      (i) =>
        !i ||
        !find(i.id) ||
        !sizes.includes(i.size) ||
        !Number.isInteger(i.qty) ||
        i.qty < 1 ||
        i.qty > 50,
    ) ||
    new Set(items.map((i) => i.id + "-" + i.size)).size !== items.length
  )
    throw Error("Check your cart quantities and sizes.");
  const subtotal = items.reduce(
    (sum, i) => sum + price(i.id, i.size) * i.qty,
    0,
  );
  return summarize(subtotal, code);
}
export function summarize(subtotal, code = "") {
  const shipping = subtotal >= 499 ? 0 : 49;
  if (code && code !== "STICK15") throw Error("This promo code is invalid.");
  const discount = code ? Math.round(subtotal * 0.15) : 0;
  return {
    subtotal,
    shipping,
    discount,
    total: subtotal + shipping - discount,
  };
}
