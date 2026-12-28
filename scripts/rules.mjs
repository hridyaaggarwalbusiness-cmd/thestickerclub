import { defaults } from "../src/catalog.js";
import { categories } from "../src/expenses.js";
import fs from "node:fs";
const manager =
  "auth != null && (root.child('managers').child(auth.uid).val() == true || (auth.token.email_verified == true && auth.token.email != null && (auth.token.email == root.child('ownerEmail').val() || auth.token.email == root.child('managers').child(auth.uid).val())) )";
const deny = { ".validate": false };
const valid = (expr) => ({ ".validate": expr });
const text = (min, max) =>
  valid(
    "newData.isString() && newData.val().length >= " +
      min +
      " && newData.val().length <= " +
      max,
  );
const timestamp = valid("newData.isNumber() && newData.val() == now");
const shape = (fields) => ({
  ".validate":
    "newData.hasChildren(['" + Object.keys(fields).join("','") + "'])",
  ...fields,
  $other: deny,
});
const email = valid(
  "newData.isString() && newData.val().length <= 120 && newData.val().matches(/^[^@ ]+@[^@ ]+\\.[^@ ]+$/)",
);
const shipping = shape({
  name: text(2, 120),
  email,
  address: text(2, 240),
  city: text(2, 120),
  state: text(2, 120),
  pin: valid("newData.isString() && newData.val().matches(/^[1-9][0-9]{5}$/)"),
  phone: valid(
    "newData.isString() && newData.val().matches(/^(\\+91 ?)?[6-9][0-9]{9}$/)",
  ),
});
// The existing variant index is the fallback until the manager edits a design.
const item = "newData.child('id').val()";
const custom = "root.child('shop/stickers').child(" + item + ")";
const base = "root.child('variants').child($variant)";
const match = (path, fields) =>
  fields
    .map(
      (k) =>
        "newData.child('" +
        k +
        "').val() == " +
        path +
        ".child('" +
        k +
        "').val()",
    )
    .join(" && ");
// Older listing overrides have a prices map. Only use it on legacy records.
const legacyPrices = [5, 7, 10]
  .map(
    (n) =>
      "(newData.child('size').val() == " +
      n +
      " && $variant == " +
      item +
      " + '-" +
      n +
      "' && newData.child('unit').val() == " +
      custom +
      ".child('prices/" +
      n +
      "').val())",
  )
  .join(" || ");
// A custom variant is keyed by the complete order line key. Check both
// fields against the current listing, including for fractional sizes.
const variants = custom + ".child('variants')";
const equalPrices =
  "(" +
  match(variants + ".child($variant)", ["size", "unit"]) +
  ") || (!" +
  variants +
  ".exists() && (" +
  legacyPrices +
  "))";
const variant = shape({
  id: valid(
    "newData.isString() && newData.val().matches(/^[a-z][a-z0-9_-]{1,48}$/)",
  ),
  size: valid("newData.isNumber()"),
  unit: valid("newData.isNumber()"),
  qty: valid(
    "newData.isNumber() && newData.val() >= 1 && newData.val() <= 50 && newData.val() % 1 == 0",
  ),
});
variant.designNumber = text(1, 9);
variant[".validate"] +=
  " && newData.child('designNumber').val() == " +
  custom +
  ".child('designNumber').val()";
variant.name = text(1, 80);
variant.img = text(1, 100);
variant[".validate"] +=
  " && ((" +
  custom +
  ".child('state').val() == 'Live' && " +
  match(custom, ["name", "img"]) +
  " && (" +
  equalPrices +
  ")) || (!" +
  custom +
  ".exists() && !newData.hasChild('img') && !newData.hasChild('name') && " +
  match(base, ["id", "size", "unit"]) +
  "))";
const eligible =
  "(data.parent().child('status').val() == 'Confirmed' || data.parent().child('status').val() == 'Packing')";
const pending =
  "(data.parent().child('cancelRequested').exists() && !data.parent().child('cancelApproved').exists() && !data.parent().child('cancelDeclined').exists())";
const stage = `((${eligible} && newData.val() == 'Cancelled') || (data.val() == 'Confirmed' && newData.val() == 'Packing') || (data.val() == 'Packing' && newData.val() == 'Shipped') || (data.val() == 'Shipped' && newData.val() == 'Delivered'))`;
// Status lives at orders/$key/receipt/status. Validate against the
// complete proposed tree so a bank reference cannot be reserved separately.
const proposedRoot = "newData.parent().parent().parent().parent()";
const privateOrder = proposedRoot + ".child('ops').child($key)";
const reference = privateOrder + ".child('utr').val()";
const verifyUPI = `((data.val() == 'Payment review' || data.val() == 'Payment issue') && newData.val() == 'Confirmed' && ${privateOrder}.child('paidAt').val() == now && ${privateOrder}.child('verifiedBy').val() == auth.uid && ${privateOrder}.child('utr').isString() && !root.child('upiReferences').child(${reference}).exists() && ${proposedRoot}.child('upiReferences').child(${reference}).val() == $key)`;
const status = {
  ".write": `(${manager}) && (!${pending} || newData.parent().child('cancelApproved').exists()) && newData.parent().child('history').child(newData.val()).exists() && (${stage} || (data.val() == 'Payment review' && newData.val() == 'Payment issue') || ${verifyUPI})`,
  ".validate":
    "data.exists() || (newData.parent().hasChild('upiRevision') ? newData.val() == 'Payment review' : newData.val() == 'Confirmed')",
};
const receipt = shape({
  id: valid("newData.isString() && newData.val().matches(/^ST-[A-F0-9]{32}$/)"),
  items: { ".validate": "newData.hasChildren()", $variant: variant },
  code: valid(
    "newData.isString() && (newData.val() == '' || newData.val().matches(/^[A-Z][A-Z0-9_-]{2,24}$/))",
  ),
  created: timestamp,
  status,
});
const delivery = "root.child('shop/delivery')";
const code = "newData.parent().child('code').val()";
const coupon = "root.child('shop/discounts').child(" + code + ")";
const free =
  "newData.child('amount').val() == 0 && newData.child('minimum').val() == 0 && newData.child('kind').val() == 'percent'";
const standard =
  "(" +
  code +
  " == 'STICK15' && !" +
  coupon +
  ".exists() && newData.child('amount').val() == 15 && newData.child('minimum').val() == 0 && newData.child('kind').val() == 'percent')";
const active =
  "(" +
  coupon +
  ".child('enabled').val() == true && (" +
  coupon +
  ".child('expires').val() == 0 || " +
  coupon +
  ".child('expires').val() > now) && " +
  match(coupon, ["amount", "minimum", "kind"]) +
  ")";
const validCost =
  "newData.isNumber() && newData.val() >= 0 && newData.val() <= 100000 && newData.val() % 1 == 0";
receipt.terms = shape({
  deliveryCost: valid(
    `(${validCost}) && newData.val() == (root.child('shop/delivery/deliveryCost').exists() ? root.child('shop/delivery/deliveryCost').val() : ${defaults.deliveryCost})`,
  ),
  fee: valid("newData.isNumber()"),
  threshold: valid("newData.isNumber()"),
  amount: valid("newData.isNumber()"),
  kind: text(1, 10),
  minimum: valid("newData.isNumber()"),
});
receipt.terms.codFee = valid("newData.val() == 19");
receipt.terms[".validate"] +=
  " && ((" +
  match(delivery, ["fee", "threshold"]) +
  ") || (!" +
  delivery +
  `.exists() && newData.child('fee').val() == ${defaults.fee} && newData.child('threshold').val() == ${defaults.threshold})) && ((` +
  code +
  " == '' && " +
  free +
  ") || (" +
  code +
  " != '' && (" +
  standard +
  " || " +
  active +
  ")))";
// Keep historical receipts intact. Only new COD orders require the fee.
receipt[".validate"] +=
  " && (data.exists() || (newData.hasChild('terms') && (newData.hasChild('upiRevision') ? !newData.child('terms/codFee').exists() : newData.child('terms/codFee').val() == 19)))";
receipt.upiRevision = valid(
  "newData.isNumber() && newData.val() == root.child('shop/upi/revision').val() && root.child('shop/upi/enabled').val() == true",
);
receipt.payee = valid("newData.val() == root.child('shop/upi/payee').val()");
receipt[".validate"] +=
  " && (data.exists() || (newData.hasChild('upiRevision') == newData.hasChild('payee') && newData.hasChild('upiRevision') == newData.parent().parent().parent().child('proofs').child($key).exists()))";
receipt[".read"] =
  `auth != null && (data.parent().child('uid').val() == auth.uid || (${manager}))`;
// Only the Admin SDK writes shipment state. Freeze client fulfillment and
// cancellation atomically with the booking reservation.
receipt.shipment = deny;
for (const key of ["tracking", "carrier"])
  receipt[key] = {
    ".write":
      manager +
      " && data.parent().exists() && data.parent().child('status').val() != 'Payment review' && data.parent().child('status').val() != 'Payment issue' && !" +
      pending,
    ".validate":
      "(" + manager + ") && newData.isString() && newData.val().length <= 90",
  };
receipt.history = {
  $step: {
    ".write": `!data.exists() && (${manager})`,
    ".validate":
      "newData.val() == now && newData.parent().parent().child('status').val() == $step && data.parent().parent().exists() && data.parent().parent().child('status').val() != $step",
  },
};
// A cancellation request never overwrites fulfillment. Decide once, with
// the approval, status and history timestamp committed in a single update.
receipt.cancelRequested = {
  ".write": `auth != null && auth.uid == data.parent().parent().child('uid').val() && !data.exists() && newData.exists() && ${eligible}`,
  ".validate": "data.parent().exists() && newData.val() == now",
};
const decide = `(${manager}) && ${pending} && ${eligible} && !data.exists() && newData.exists()`;
receipt.cancelApproved = {
  ".write": decide,
  ".validate":
    "data.parent().exists() && newData.val() == now && newData.parent().child('status').val() == 'Cancelled'",
};
receipt.cancelDeclined = {
  ".write": decide,
  ".validate":
    "data.parent().exists() && newData.val() == now && newData.parent().child('status').val() == data.parent().child('status').val()",
};
for (const field of [
  "status",
  "carrier",
  "tracking",
  "cancelRequested",
  "cancelApproved",
  "cancelDeclined",
]) {
  receipt[field][".write"] =
    "(" +
    receipt[field][".write"] +
    ") && !data.parent().child('shipment').exists()";
}
const orders = {
  ".indexOn": ["uid", "receipt/shipment/due", "receipt/shipment/pickup"],
  ".read":
    "auth != null && ((query.orderByChild == 'uid' && query.equalTo == auth.uid) || (" +
    manager +
    "))",
  $key: {
    ".write":
      "auth != null && !data.exists() && newData.exists() && $key.matches(/^[a-f0-9]{64}$/) && auth.token.firebase.sign_in_provider == 'google.com'",
    ...shape({ uid: valid("newData.val() == auth.uid"), receipt, shipping }),
  },
};
const messages = {
  ".read": manager,
  $id: {
    ".write":
      "auth != null && !data.exists() && newData.exists() && $id.matches(/^[A-Za-z0-9_-]{20}$/)",
    ...shape({
      name: text(2, 120),
      message: text(5, 2500),
      email,
      created: timestamp,
    }),
  },
};
const rules = {
  ".read": false,
  ".write": false,
  ownerEmail: {
    ".read":
      "auth != null && auth.token.email_verified == true && auth.token.email == data.val()",
  },
  managers: { $uid: { ".read": "auth != null && auth.uid == $uid" } },
  orders,
  messages,
};
const revision = {
  ".write": manager,
  ".validate":
    "newData.hasChild('revision') && ((!data.exists() && newData.child('revision').val() == 1) || newData.child('revision').val() == data.child('revision').val()+1)",
};
const image =
  "newData.isString() && newData.val().length <= 256000 && (newData.val().beginsWith('data:image/webp;base64,UklGR') || newData.val().beginsWith('data:image/jpeg;base64,/9j/'))";
rules.proofs = {
  $key: {
    ".read": manager,
    ".write":
      "auth != null && !data.exists() && newData.exists() && !root.child('orders').child($key).exists() && newData.parent().parent().child('orders').child($key).child('uid').val() == auth.uid",
    ".validate":
      image +
      " && newData.parent().parent().child('orders').child($key).child('receipt/status').val() == 'Payment review'",
  },
};
rules.upiReferences = {
  $utr: {
    ".read": manager,
    ".write": `(${manager}) && !data.exists() && newData.exists()`,
    ".validate":
      "$utr.matches(/^[0-9]{12}$/) && newData.isString() && newData.val().matches(/^[a-f0-9]{64}$/) && root.child('orders').child(newData.val()).child('receipt/upiRevision').exists() && root.child('orders').child(newData.val()).child('receipt/status').val() != 'Confirmed' && newData.parent().parent().child('orders').child(newData.val()).child('receipt/status').val() == 'Confirmed' && newData.parent().parent().child('ops').child(newData.val()).child('utr').val() == $utr",
  },
};
rules.shop = {
  upi: {
    ...revision,
    ".validate":
      revision[".validate"] +
      " && newData.hasChildren(['payee','enabled','qr'])",
    qr: valid(image),
    payee: text(1, 80),
    enabled: valid("newData.isBoolean()"),
    revision: valid("newData.isNumber()"),
    $other: deny,
  },
  ".read": true,
  delivery: {
    ...revision,
    deliveryCost: valid(validCost),
    fee: valid(validCost),
    threshold: valid(validCost),
    ".validate":
      revision[".validate"] +
      " && newData.hasChildren(['fee','threshold','deliveryCost'])",
  },
  categories: revision,
  // Commit each number reservation together with its sticker, even on renumbering.
  stickers: {
    $id: {
      ...revision,
      ".validate":
        revision[".validate"] +
        " && (newData.hasChild('designNumber') ? (newData.child('designNumber').isString() && newData.child('designNumber').val().matches(/^[1-9][0-9]{0,8}$/) && newData.parent().parent().child('designs').child('d'+newData.child('designNumber').val()).val()==$id) : (!newData.child('img').val().beginsWith('art:') || data.exists()))",
    },
  },
  designs: {
    $number: {
      ".write": `(${manager}) && (newData.exists() ? ((!data.exists() || data.val()==newData.val()) && newData.isString() && $number == 'd'+newData.parent().parent().child('stickers').child(newData.val()).child('designNumber').val()) : (data.exists() && (!newData.parent().parent().child('stickers').child(data.val()).hasChild('designNumber') || $number != 'd'+newData.parent().parent().child('stickers').child(data.val()).child('designNumber').val())))`,
    },
  },
  discounts: { $id: revision },
};
rules.art = {
  $id: {
    ".read": true,
    ".write": manager + " && !data.exists()",
    ".validate":
      "newData.isString() && newData.val().length <= 256000 && newData.val().beginsWith('data:image/webp;base64,')",
  },
};
// Append a new snapshot and move the pointer atomically. Old versions
// cannot be changed, deleted or selected again, even by another manager.
const expense = shape({
  name: valid(
    "newData.isString() && newData.val().length <= 100 && newData.val().matches(/.*[^ ].*/)",
  ),
  day: valid(
    "newData.isNumber() && newData.val() >= 0 && newData.val() % 86400000 == 0 && newData.val() <= now + 19800000",
  ),
  paise: valid(
    "newData.isNumber() && newData.val() % 1 == 0 && newData.val() > 0 && newData.val() <= 99999999999",
  ),
  category: valid(
    categories.map((c) => "newData.val() == '" + c + "'").join(" || "),
  ),
  note: text(0, 600),
  vendor: text(0, 100),
  voided: valid(
    "newData.isBoolean() && (data.parent().parent().parent().exists() || $id.beginsWith('delivery_') || newData.val() == false)",
  ),
  actor: valid("newData.val() == auth.uid"),
  at: timestamp,
  previous: valid(
    "(!data.parent().parent().parent().exists() && newData.val() == '') || newData.val() == data.parent().parent().parent().child('latest').val()",
  ),
});
expense[".write"] =
  `(${manager}) && !data.exists() && newData.exists() && $version == newData.parent().parent().child('latest').val()`;
rules.expenses = {
  ".read": manager,
  $id: {
    ".validate":
      "($id.matches(/^[a-f0-9]{32}$/) || ($id.matches(/^delivery_[a-f0-9]{64}$/) && root.child('orders').child($id.replace('delivery_', '')).child('receipt/terms/deliveryCost').val() > 0)) && newData.hasChildren(['latest','versions']) && !data.child('versions').child(newData.child('latest').val()).exists() && newData.child('versions').child(newData.child('latest').val()).exists()",
    latest: {
      ".write": `(${manager}) && newData.exists()`,
      ".validate":
        "newData.isString() && newData.val().matches(/^[a-f0-9]{32}$/)",
    },
    versions: { $version: expense },
    $other: deny,
  },
};
rules.resolved = { ".read": manager, ".write": manager };
rules.ops = {
  ".read": manager,
  $key: {
    ".write":
      manager +
      " && newData.exists() && root.child('orders').child($key).exists()",
    ".validate":
      "((!data.exists() && newData.child('version').val() == 1) || newData.child('version').val() == data.child('version').val()+1) && newData.child('refunded').val() == data.child('refunded').val() && newData.child('refunds').exists() == data.child('refunds').exists()",
    refunds: { ".validate": false },
  },
};
// Dedicated password-authenticated backend identity, never a manager.
// Only allow initial reservation while the current receipt is eligible.
const worker =
  "(auth != null && auth.uid == root.child('shippingUid').val() && auth.token.firebase.sign_in_provider == 'password')";
for (const node of [
  orders,
  rules.ownerEmail,
  rules.managers.$uid,
  rules.ops,
  rules.upiReferences.$utr,
]) {
  node[".read"] = "(" + node[".read"] + ") || " + worker;
}
receipt.shipment = {
  ".write":
    worker +
    " && newData.exists() && (data.exists() || (" +
    eligible +
    " && !" +
    pending +
    " && !data.parent().child('tracking').exists() && !data.parent().child('carrier').exists()))",
  ".validate": worker + " && newData.hasChildren(['state','updated'])",
};
for (const node of [
  receipt.status,
  receipt.tracking,
  receipt.carrier,
  receipt.history.$step,
]) {
  const parent =
    node === receipt.history.$step ? "data.parent().parent()" : "data.parent()";
  node[".write"] =
    "(" +
    node[".write"] +
    ") || (" +
    worker +
    " && newData.exists() && " +
    parent +
    ".child('shipment').exists())";
  node[".validate"] = "(" + node[".validate"] + ") || " + worker;
}
for (const path of ["shippingLimits", "shippingIndex", "shippingPickup"])
  rules[path] = { ".read": worker, ".write": worker };
rules.shippingAudit = {
  $id: {
    ".write": worker + " && !data.exists()",
    awb: { ".write": worker + " && !data.exists()" },
    pickupId: { ".write": worker + " && !data.exists()" },
  },
};

rules.reportAudit = {
  $id: {
    ".write": `(${manager}) && !data.exists() && newData.exists() && $id.matches(/^[A-Za-z0-9_-]{20}$/)`,
    ...shape({
      uid: valid("newData.val() == auth.uid"),
      report: valid(
        "newData.isString() && newData.val().matches(/^(orders|expenses|profit-loss|stickers)$/)",
      ),
      at: timestamp,
      count: valid(
        "newData.isNumber() && newData.val() >= 0 && newData.val() % 1 == 0",
      ),
      full: valid("newData.isBoolean()"),
    }),
  },
};
fs.writeFileSync(
  "database.rules.json",
  JSON.stringify({ rules }, null, 2) + "\n",
);
