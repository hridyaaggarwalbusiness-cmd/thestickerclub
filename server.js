import { revise } from "./src/expenses.js";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import Stripe from "stripe";
import { scrypt, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { db, sql, receipt } from "./db.js";
import {
  validImage,
  changeConfig,
  orderChange,
  canRequest,
} from "./src/operations.js";
import { upi, totals, configure, orderLine } from "./src/catalog.js";
const app = express(),
  dev = process.argv.includes("--dev"),
  port = Number(process.env.PORT || 3000);
const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STORE_URL } = process.env;
const stripe =
  STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET && STORE_URL
    ? new Stripe(STRIPE_SECRET_KEY)
    : null;
const token = () => randomBytes(32).toString("hex");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const failure = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const clean = (value, max = 120, min = 2) => {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.length > max
  )
    failure("Please check the required fields.");
  return value.trim();
};
function email(value) {
  const addr = clean(value).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr))
    failure("Enter a valid email address.");
  return addr;
}
app.use(
  helmet({
    contentSecurityPolicy: dev
      ? false
      : { directives: { "frame-ancestors": null } },
    frameguard: false,
    strictTransportSecurity: false,
  }),
);
if (process.env.PROXY_HOPS)
  app.set("trust proxy", Number(process.env.PROXY_HOPS));
// The local SQLite server sends only a change signal. Keep manager events
// separate so visitors never receive order data or sales activity.
const streams = { config: new Set(), manage: new Set() };
const changes = (topic) => (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" });
  const send = (data) => {
    if (
      topic === "manage" &&
      !sql(
        "SELECT 1 FROM sessions JOIN managers USING(uid) WHERE token=? AND expires>?",
      ).get(req.sid, Date.now())
    ) {
      res.end();
      return;
    }
    res.write(data);
  };
  streams[topic].add(send);
  const heartbeat = setInterval(() => send(": keepalive\n\n"), 25000);
  res.on("close", () => {
    clearInterval(heartbeat);
    streams[topic].delete(send);
  });
  send("data: ready\n\n");
};
function publish(topic) {
  for (const send of streams[topic]) send("data: changed\n\n");
}
const getOrder = (id) => sql("SELECT * FROM orders WHERE id=?").get(id);
function settle(session) {
  const row = sql("SELECT * FROM orders WHERE stripe=?").get(session.id);
  if (
    !row ||
    session.payment_status !== "paid" ||
    session.currency !== "inr" ||
    session.amount_total !== JSON.parse(row.bill).total * 100
  )
    failure("Payment is not confirmed. Please contact support.");
  const result = sql(
    "UPDATE orders SET status='Confirmed' WHERE id=? AND status='Pending payment'",
  ).run(row.id);
  if (result.changes) publish("manage");
  return receipt(getOrder(row.id));
}
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  (req, res) => {
    if (!stripe) return res.sendStatus(404);
    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        req.headers["stripe-signature"],
        STRIPE_WEBHOOK_SECRET,
      );
    } catch {
      return res.sendStatus(400);
    }
    if (
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
      ].includes(event.type) &&
      event.data.object.payment_status === "paid"
    )
      settle(event.data.object);
    res.sendStatus(200);
  },
);
const limit = (max) =>
  rateLimit({
    windowMs: 900000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please wait a few minutes." },
  });
app.use(
  "/api",
  express.json({ limit: "320kb" }),
  limit(500),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method === "POST" &&
      (!req.is("application/json") ||
        !req.body ||
        req.get("sec-fetch-site") === "cross-site")
    )
      failure("Invalid request.");
    const cookie = req
      .get("cookie")
      ?.match(/(?:^|;\s*)stick_session=([0-9a-f]{64})/)?.[1];
    req.sid = digest(cookie || "");
    req.guest =
      !!cookie &&
      !!sql("SELECT 1 FROM guest_orders WHERE token=? AND expires>?").get(
        req.sid,
        Date.now(),
      );
    req.user =
      sql(
        "SELECT users.id,name,email FROM users JOIN sessions ON uid=users.id WHERE token=? AND expires>?",
      ).get(req.sid, Date.now()) || null;
    if (req.user)
      req.user.manager = !!sql("SELECT uid FROM managers WHERE uid=?").get(
        req.user.id,
      );
    next();
  },
);
function config() {
  const data = {};
  for (const { path, value } of sql(
    "SELECT * FROM shop WHERE path NOT LIKE 'art/%'",
  ).all()) {
    const [k, id] = path.split("/");
    if (id) (data[k] ??= {})[id] = JSON.parse(value);
    else data[k] = JSON.parse(value);
  }
  return data;
}
app.get("/api/config/events", changes("config"));
app.get("/api/config", (_, res) => res.json(config()));
app.get("/api/art/:id", (req, res) =>
  res.json(
    JSON.parse(
      sql("SELECT value FROM shop WHERE path=?").get("art/" + req.params.id)
        ?.value || "null",
    ),
  ),
);
app.get("/api/me", (req, res) =>
  res.json({ user: req.user, guest: req.guest, online: Boolean(stripe) }),
);
const hash = (pass, salt) =>
  promisify(scrypt)(pass, salt, 64, { N: 32768, maxmem: 64 * 1024 ** 2 });
app.post(["/api/login", "/api/register"], limit(25), async (req, res) => {
  const reg = req.path.endsWith("register"),
    addr = email(req.body.email),
    pass = req.body.password;
  if (typeof pass !== "string" || pass.length < 8 || pass.length > 120)
    failure("Use a password of 8–120 characters.");
  const row = sql("SELECT * FROM users WHERE email=?").get(addr);
  const salt = row?.salt || token();
  const key = await hash(pass, salt);
  if (reg) {
    const result = sql(
      "INSERT OR IGNORE INTO users(name,email,salt,hash) VALUES(?,?,?,?)",
    ).run(clean(req.body.name), addr, salt, key.toString("hex"));
    if (!result.changes)
      failure("This email is already registered. Please sign in.");
  } else if (!row || !timingSafeEqual(key, Buffer.from(row.hash, "hex")))
    failure("Email or password is incorrect.", 401);
  const user = sql("SELECT id,name,email FROM users WHERE email=?").get(addr);
  user.manager = !!sql("SELECT uid FROM managers WHERE uid=?").get(user.id);
  if (req.guest) sql("DELETE FROM guest_orders WHERE token=?").run(req.sid);
  const session = token(),
    maxAge = 30 * 86400000;
  sql("DELETE FROM sessions WHERE expires<? OR token=?").run(
    Date.now(),
    req.sid,
  );
  sql("INSERT INTO sessions VALUES(?,?,?)").run(
    digest(session),
    user.id,
    Date.now() + maxAge,
  );
  res
    .cookie("stick_session", session, {
      httpOnly: true,
      sameSite: "lax",
      secure:
        req.secure ||
        req.get("x-forwarded-proto") === "https" ||
        STORE_URL?.startsWith("https://"),
      maxAge,
    })
    .json({ user });
});
app.post("/api/forget", (req, res) => {
  if (req.user) failure("Sign out of your account first.", 403);
  sql("DELETE FROM guest_orders WHERE token=?").run(req.sid);
  res.clearCookie("stick_session").json({ saved: true });
});
app.post("/api/logout", (req, res) => {
  sql("DELETE FROM sessions WHERE token=?").run(req.sid);
  res.clearCookie("stick_session").json({ user: null });
});
app.post("/api/contact", limit(15), (req, res) => {
  const b = req.body;
  sql("INSERT INTO messages(name,email,message,created) VALUES(?,?,?,?)").run(
    clean(b.name),
    email(b.email),
    clean(b.message, 2500, 5),
    new Date().toISOString(),
  );
  publish("manage");
  res.json({ saved: true });
});
app.post("/api/orders", limit(40), async (req, res) => {
  const { address: a, method, key, items, code } = req.body;
  if (
    !a ||
    !["cod", "upi", "stripe"].includes(method) ||
    (method === "stripe" && !stripe) ||
    typeof key !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(key)
  )
    failure("Invalid checkout request.");
  const addr = email(a.email);
  const shipping = {
    name: clean(a.name),
    email: addr,
    address: clean(a.address, 240),
    city: clean(a.city),
    state: clean(a.state),
    pin: clean(a.pin, 6, 6),
    phone: clean(a.phone, 14, 10),
  };
  if (
    !/^[1-9]\d{5}$/.test(shipping.pin) ||
    !/^(?:\+91 ?)?[6-9]\d{9}$/.test(shipping.phone)
  )
    failure("Check your mobile number and PIN code.");
  let bill;
  try {
    configure(config());
    bill = totals(items, code, method);
    if (
      method === "upi" &&
      (!req.user ||
        !validImage(req.body.proof) ||
        !upi.enabled ||
        !(bill.total > 0) ||
        req.body.upiRevision !== upi.revision)
    )
      failure("Sign in and check the QR code and payment image.");
    if (req.body.expected !== undefined && req.body.expected !== bill.total)
      failure("Prices have changed. Refresh and review your order.");
  } catch (ex) {
    failure(ex.message);
  }
  const lines = items.map(orderLine);
  const ref = digest(
    JSON.stringify([key, method, lines, bill, shipping, req.user?.id]),
  );
  let row = sql("SELECT * FROM orders WHERE ref=?").get(ref);
  const isNew = !row;
  if (method === "upi") db.exec("BEGIN IMMEDIATE");
  try {
    if (isNew) {
      const id = "ST-" + randomBytes(6).toString("hex").toUpperCase();
      sql(
        "INSERT INTO orders(id,ref,uid,email,shipping,items,bill,method,status,created) VALUES(?,?,?,?,?,?,?,?,?,?)",
      ).run(
        id,
        ref,
        req.user?.id ?? null,
        addr,
        JSON.stringify(shipping),
        JSON.stringify(lines),
        JSON.stringify(bill),
        method,
        method === "upi"
          ? "Payment review"
          : method === "cod"
            ? "Confirmed"
            : "Pending payment",
        new Date().toISOString(),
      );
      if (method === "upi")
        sql("INSERT INTO upi_payments(id,proof) VALUES(?,?)").run(
          id,
          req.body.proof,
        );
      if (!req.user) {
        const maxAge = 365 * 86400000;
        const session = req.guest ? null : token();
        if (session)
          res.cookie("stick_session", session, {
            httpOnly: true,
            sameSite: "lax",
            secure:
              req.secure ||
              req.get("x-forwarded-proto") === "https" ||
              STORE_URL?.startsWith("https://"),
            maxAge,
          });
        sql("DELETE FROM guest_orders WHERE expires<=?").run(Date.now());
        sql("INSERT INTO guest_orders VALUES(?,?,?)").run(
          session ? digest(session) : req.sid,
          id,
          Date.now() + maxAge,
        );
      }
      row = getOrder(id);
    }
    sql("INSERT OR IGNORE INTO ops VALUES(?,?)").run(
      row.id,
      JSON.stringify({
        public: {
          code: code || "",
          ...(method === "upi"
            ? { upiRevision: upi.revision, payee: upi.payee }
            : {}),
        },
      }),
    );
    if (method === "upi") db.exec("COMMIT");
  } catch (e) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw e;
  }
  if (row.status !== "Pending payment") {
    if (isNew) publish("manage");
    return res.json(receipt(row));
  }
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: addr,
      client_reference_id: row.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "inr",
            unit_amount: bill.total * 100,
            product_data: { name: "The Sticker Club order " + row.id },
          },
        },
      ],
      success_url: STORE_URL + "/?session_id={CHECKOUT_SESSION_ID}#/paid",
      cancel_url: STORE_URL + "/#/checkout",
    },
    { idempotencyKey: ref },
  );
  sql("UPDATE orders SET stripe=? WHERE id=?").run(session.id, row.id);
  res.json({ url: session.url });
});
app.post("/api/payment", limit(40), async (req, res) => {
  if (!stripe) failure("Online payment is unavailable.");
  res.json(
    settle(
      await stripe.checkout.sessions.retrieve(clean(req.body.session, 256)),
    ),
  );
});
app.get("/api/orders", (req, res) => {
  if (!req.user && req.guest)
    return res.json(
      sql(
        "SELECT orders.* FROM orders JOIN guest_orders ON order_id=orders.id WHERE token=? AND expires>? AND uid IS NULL AND status!='Pending payment' ORDER BY created DESC",
      )
        .all(req.sid, Date.now())
        .map(receipt),
    );
  if (!req.user) failure("Sign in to see orders.", 401);
  res.json(
    sql(
      "SELECT * FROM orders WHERE uid=? AND status!='Pending payment' ORDER BY created DESC",
    )
      .all(req.user.id)
      .map(receipt),
  );
});
app.post(["/api/track", "/api/cancel"], limit(60), (req, res) => {
  const row = getOrder(clean(req.body.id).toUpperCase());
  if (
    !row ||
    row.email !== email(req.body.email) ||
    row.status === "Pending payment"
  )
    failure("No matching order. Check your order number and email.", 404);
  if (req.path.endsWith("cancel")) {
    const owns = row.uid
      ? req.user?.id === row.uid
      : req.guest &&
        sql(
          "SELECT 1 FROM guest_orders WHERE order_id=? AND token=? AND expires>?",
        ).get(row.id, req.sid, Date.now());
    if (!owns) failure("Open this order from the account that placed it.", 403);
    if (!canRequest(receipt(row)))
      failure("This order is no longer eligible for a cancellation request.");
    const ops = JSON.parse(
      sql("SELECT value FROM ops WHERE id=?").get(row.id)?.value || "{}",
    );
    ops.public = { ...ops.public, cancelRequested: Date.now() };
    sql("INSERT OR REPLACE INTO ops VALUES(?,?)").run(
      row.id,
      JSON.stringify(ops),
    );
    publish("manage");
  }
  res.json(receipt(getOrder(row.id)));
});
app.use("/api/manage", (req, res, next) => {
  if (!req.user?.manager) failure("Manager permission required.", 403);
  next();
});
app.post("/api/manage/proof", (req, res) => {
  const payment = sql("SELECT proof FROM upi_payments WHERE id=?").get(
    clean(req.body.id),
  );
  if (!payment) failure("Image unavailable.", 404);
  res.set("Cache-Control", "no-store").json(payment.proof);
});
app.get("/api/manage/events", changes("manage"));
app.get("/api/manage", (req, res) => {
  const orders = sql(
    "SELECT * FROM orders WHERE status!='Pending payment' ORDER BY created DESC",
  )
    .all()
    .map((row) => ({
      ...receipt(row),
      ...JSON.parse(
        sql("SELECT value FROM ops WHERE id=?").get(row.id)?.value || "{}",
      ).private,
      shipping: JSON.parse(row.shipping),
    }));
  res.json({
    orders,
    expenses: Object.fromEntries(
      sql("SELECT id,value FROM expenses")
        .all()
        .map((row) => [row.id, JSON.parse(row.value)]),
    ),
    messages: sql("SELECT * FROM messages ORDER BY created DESC")
      .all()
      .map((m) => ({
        ...m,
        closed: !!sql("SELECT 1 FROM ops WHERE id=?").get("msg" + m.id),
      })),
  });
});

app.post("/api/manage/expense", (req, res) => {
  const b = req.body;
  try {
    const prior = sql("SELECT value FROM expenses WHERE id=?").get(b.id);
    const next = revise(prior ? JSON.parse(prior.value) : null, b, req.user.id);
    const result = prior
      ? sql("UPDATE expenses SET latest=?,value=? WHERE id=? AND latest=?").run(
          next.latest,
          JSON.stringify(next),
          b.id,
          b.previous,
        )
      : sql("INSERT OR IGNORE INTO expenses VALUES(?,?,?)").run(
          b.id,
          next.latest,
          JSON.stringify(next),
        );
    if (!result.changes) failure("Expense changed. Reopen it before saving.");
    publish("manage");
    res.json({ saved: true });
  } catch (e) {
    failure(e.message);
  }
});
app.post("/api/manage/message", (req, res) => {
  const { id, closed } = req.body;
  if (!sql("SELECT id FROM messages WHERE id=?").get(id))
    failure("Message not found.");
  if (closed)
    sql("INSERT OR REPLACE INTO ops VALUES(?,?)").run("msg" + id, "{}");
  else sql("DELETE FROM ops WHERE id=?").run("msg" + id);
  publish("manage");
  res.json({ saved: true });
});
app.post("/api/manage/config", (req, res) => {
  try {
    const [path, value] = changeConfig(req.body);
    const existing = JSON.parse(
      sql("SELECT value FROM shop WHERE path=?").get(path)?.value || "{}",
    );
    if ((existing.revision || 0) !== value.revision - 1)
      failure("This item changed. Refresh before saving.");
    if (
      value.designNumber &&
      Object.values(config().stickers || {}).some(
        (p) => p.id !== value.id && p.designNumber === value.designNumber,
      )
    )
      failure("Design number already in use.");
    if (req.body.art) {
      if (
        !/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(req.body.art) ||
        req.body.art.length > 256000 ||
        !value.img?.startsWith("art:")
      )
        failure("Invalid artwork.");
      sql("INSERT INTO shop VALUES(?,?)").run(
        "art/" + value.img.slice(4),
        JSON.stringify(req.body.art),
      );
    }
    sql("INSERT OR REPLACE INTO shop VALUES(?,?)").run(
      path,
      JSON.stringify(value),
    );
    publish("config");
    res.json(config());
  } catch (e) {
    failure(e.message);
  }
});
app.post("/api/manage/status", (req, res) => {
  const b = req.body,
    row = getOrder(clean(b.id));
  if (!row || row.status === "Pending payment") failure("Invalid order.");
  const ops = JSON.parse(
    sql("SELECT value FROM ops WHERE id=?").get(row.id)?.value || "{}",
  );
  const current = { ...receipt(row), ...ops.private };
  if ((current.version || 0) !== (b.version ?? current.version ?? 0))
    failure("Order changed. Reopen the order.");
  try {
    const patch = orderChange(current, b, Date.now());
    const isPrivate = ["note", "collect"].includes(b.action);
    const part = isPrivate ? "private" : "public";
    ops[part] = { ...ops[part], ...patch };
    ops.private = { ...ops.private, version: (current.version || 0) + 1 };
    db.exec("BEGIN IMMEDIATE");
    if (b.action === "verifyUPI") {
      if (sql("SELECT id FROM upi_payments WHERE utr=?").get(b.utr))
        failure("This reference was already used.");
      if (
        !sql("UPDATE upi_payments SET utr=? WHERE id=? AND utr IS NULL").run(
          b.utr,
          row.id,
        ).changes
      )
        failure("Missing proof or payment already recorded.");
      Object.assign(ops.private, {
        utr: b.utr,
        paidAt: patch.history.Confirmed,
        verifiedBy: req.user.id,
      });
    }
    if (patch.status)
      sql("UPDATE orders SET status=? WHERE id=?").run(patch.status, row.id);
    delete ops.public?.status;
    sql("INSERT OR REPLACE INTO ops VALUES(?,?)").run(
      row.id,
      JSON.stringify(ops),
    );
    db.exec("COMMIT");
    publish("manage");
    res.json(patch);
  } catch (e) {
    if (db.isTransaction) db.exec("ROLLBACK");
    failure(e.message);
  }
});
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err.name, err.code || "Request failed");
  res.status(status).json({
    error:
      status === 500
        ? "Could not complete this request. Please try again."
        : err.type
          ? "Invalid input"
          : err.message,
  });
});
if (dev) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/*.{crt,pem}",
          "**/.git/**",
          "**/data/**",
          "**/*.sqlite*",
          "**/work/**",
        ],
      },
    },
  });
  app.use(vite.middlewares);
} else app.use(express.static("dist"));
app.listen(port, "0.0.0.0", () =>
  console.log("The Sticker Club listening on " + port),
);
