// A new sandbox per page load. This module has no auth, database or storage client.
import { revise } from "./expenses.js";
import { originals, totals, orderLine, configure } from "./catalog.js";
import { changeConfig, orderChange } from "./operations.js";

const buyers = [
  ["Aarav Shah", "Mumbai", "Maharashtra"],
  ["Diya Rao", "Bengaluru", "Karnataka"],
  ["Kabir Kapoor", "Delhi", "Delhi"],
  ["Nisha Menon", "Kochi", "Kerala"],
  ["Arjun Roy", "Kolkata", "West Bengal"],
  ["Riya Singh", "Jaipur", "Rajasthan"],
  ["Meera Das", "Pune", "Maharashtra"],
  ["Ishaan Patel", "Ahmedabad", "Gujarat"],
];
const hour = 3600000;
function makeOrder(i, now) {
  const customer = i % buyers.length;
  const [name, city, state] = buyers[customer];
  const email = "shopper" + (customer + 1) + "@example.com";
  const created = now - (i * 12 + (i % 3)) * hour - 1200000;
  const status =
    ["Confirmed", "Confirmed", "Packing", "Shipped", "Shipped"][i] ||
    (i % 13 === 0 ? "Cancelled" : "Delivered");
  const code = i % 4 === 0 ? "STICK15" : "";
  const items = Array.from({ length: 1 + (i % 3) }, (_, j) =>
    orderLine({
      id: originals[(i * 3 + j * 5) % 14].id,
      size: [7, 5, 10][(i + j) % 3],
      qty: 1 + ((i * 7 + j) % 5),
    }),
  );
  const history = {};
  if (status === "Cancelled") history.Cancelled = created + hour;
  else if (status !== "Confirmed") {
    history.Packing = created + 2 * hour;
    if (status !== "Packing") history.Shipped = created + 10 * hour;
    if (status === "Delivered") history[status] = created + 48 * hour;
  }
  return {
    id: "DEMO-" + (32001000 - i),
    created,
    history,
    status,
    method: "cod",
    code,
    email,
    items,
    bill: totals(items, code, "cod"),
    shipping: {
      name,
      email,
      city,
      state,
      address: "Sample address " + (customer + 1),
      pin: "000000",
      phone: "0000000000",
    },
    ...(history.Shipped
      ? { carrier: "Demo Courier", tracking: "SAMPLE-" + (17000 + i) }
      : {}),
    ...(history.Delivered && i !== 5 ? { paidAt: history.Delivered } : {}),
  };
}
export function sampleStore(now = Date.now()) {
  const config = {};
  const artwork = new Map();
  const orders = Array.from({ length: 58 }, (_, i) => makeOrder(i, now));
  const messages = [
    "Can I get the Great Wave sticker in 10 cm?",
    "Do you offer bulk pricing for a college event?",
    "My order arrived today. Thank you!",
  ].map((message, i) => ({
    id: i + 1,
    name: orders[i].shipping.name,
    email: orders[i].email,
    created: now - (i + 1) * hour,
    message,
    closed: i === 2,
  }));
  let data = { orders, messages, expenses: {} };
  function apply(path, body) {
    if (path === "expense") {
      data = {
        ...data,
        expenses: {
          ...data.expenses,
          [body.id]: revise(data.expenses[body.id], body, "Preview"),
        },
      };
    } else if (path === "status") {
      data = {
        ...data,
        orders: data.orders.map((o) =>
          o.id === body.id
            ? {
                ...o,
                ...orderChange(o, body, Date.now()),
                version: (o.version || 0) + 1,
              }
            : o,
        ),
      };
    } else if (path === "message") {
      data = {
        ...data,
        messages: data.messages.map((m) =>
          m.id === body.id ? { ...m, closed: body.closed } : m,
        ),
      };
    } else if (path === "config") {
      const [key, value] = changeConfig(body);
      const [section, id] = key.split("/");
      if (body.art) artwork.set(value.img, body.art);
      if (id) (config[section] ??= {})[id] = value;
      else config[section] = value;
      configure(config);
      data = { ...data };
    } else throw Error("This action is unavailable in preview.");
    return data;
  }
  return { data, apply, artwork };
}
