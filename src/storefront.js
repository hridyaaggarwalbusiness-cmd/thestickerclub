// Public copy only. Keep credentials and customer details out of this object.
export const fields = {
  email: ["Support email", "stickiverse25@gmail.com", 100],
  phone: ["Primary mobile · WhatsApp", "9619157301", 16],
  second: ["Second mobile (optional)", "9460980663", 16],
  greeting: [
    "WhatsApp message",
    "Hi Stickiverse! I have a question about your stickers.",
    240,
  ],
  title: ["Headline · first line", "Your World.", 16],
  accent: ["Headline · gold line", "Your Stickers.", 16],
  tagline: ["Tagline", "Stick different. Be unique.", 48],
  action: ["Shop button", "Shop All", 22],
  aboutTitle: ["About heading", "Make it", 20],
  aboutAccent: ["About heading · accent", "yours.", 20],
  story: [
    "About Stickiverse",
    "We started Stickiverse to make it affordable to put a little of yourself on the things you use every day. A laptop lid can fit both your love of cricket and a panda in sunglasses.",
    900,
  ],
  material: ["Material and finish", "Glossy vinyl", 35],
  waterproof: ["First product feature", "Waterproof", 32],
  fade: ["Second product feature", "Fade-resistant", 32],
  care: [
    "Sticker care",
    "Choose a smooth, clean, dry surface. Check the placement before you peel off the backing. Press from the centre to the edges to smooth out air bubbles. Keep laptop vents and sensors clear.",
    600,
  ],
  support: [
    "Contact page introduction",
    "Asking about a sticker? Include its model number. For an order, include the STV number from your receipt.",
    360,
  ],
  returns: [
    "Returns and order issues",
    "We don’t accept returns. If anything is wrong with your order, please contact us with your order number and a brief description. We’ll help you find a solution.",
    600,
  ],
  privacy: [
    "Privacy and data use",
    "We use your account, address and order details to process your purchase and share delivery details with our courier. We keep messages to respond to support requests. Store managers can access UPI screenshots to check payments.",
    1200,
  ],
  footer: ["Footer line", "Your World. Your Stickers.", 80],
};
export function parseStorefront(input = {}) {
  const out = {};
  for (const [key, [label, fallback, max]] of Object.entries(fields)) {
    let value = input[key] ?? fallback;
    if (
      typeof value !== "string" ||
      value.length > max ||
      (!value.trim() && key !== "second")
    )
      throw Error("Check " + label);
    value = value.trim();
    if (key === "phone" || key === "second") {
      value = value
        .replace(/[ ()-]/g, "")
        .replace(/^(?:\+91|91)(?=\d{10}$)/, "");
      if ((value || key === "phone") && !/^[6-9]\d{9}$/.test(value))
        throw Error("Enter a valid Indian mobile number for " + label);
    }
    if (key === "email" && !/^[\w.%+-]+@[\w.-]+\.[a-z]{2,}$/i.test(value))
      throw Error("Check your support email.");
    out[key] = value;
  }
  out.chat = input.chat !== false;
  if (input.picks) {
    if (
      !Array.isArray(input.picks) ||
      input.picks.length !== 5 ||
      new Set(input.picks).size !== 5 ||
      !input.picks.every(
        (id) => typeof id === "string" && /^[a-z0-9_-]{1,100}$/i.test(id),
      )
    )
      throw Error("Choose five different stickers.");
    out.picks = input.picks;
  }
  if (input.groups) {
    if (!Array.isArray(input.groups) || input.groups.length !== 4)
      throw Error("Check your four collections.");
    const names = new Set();
    out.groups = input.groups.map(({ name, enabled, ids = [] }) => {
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 32 ||
        names.has(name.trim().toLowerCase())
      )
        throw Error("Give each collection a different name.");
      names.add(name.trim().toLowerCase());
      if (
        !Array.isArray(ids) ||
        ids.length > 300 ||
        !ids.every(
          (id) => typeof id === "string" && /^[a-z0-9_-]{1,100}$/i.test(id),
        )
      )
        throw Error("Check the stickers in " + name);
      return {
        name: name.trim(),
        enabled: enabled !== false,
        ids: [...new Set(ids)],
      };
    });
  }
  return out;
}
export function publicCopy(settings) {
  try {
    return parseStorefront(settings.storefront);
  } catch {
    return parseStorefront();
  }
}
export function chatLink(copy) {
  return (
    "https://wa.me/91" +
    copy.phone +
    "?text=" +
    encodeURIComponent(copy.greeting)
  );
}
