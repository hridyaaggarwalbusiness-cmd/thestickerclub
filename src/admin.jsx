import { edits } from "./edits";
import homePicks from "./homePicks.json";
import { fields, publicCopy, parseStorefront } from "./storefront";
import { flyer, seller, pickupWindow } from "../shipping/parcel.js";
import {
  shippingReady,
  shippingOrigin,
  privateAction,
  downloadFile,
  exportReportFile,
} from "./privateAdmin";
import React, {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ReceiptText,
  LayoutDashboard,
  Package,
  Sticker,
  Users,
  TicketPercent,
  Truck,
  ChartNoAxesCombined,
  Mail,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Search,
  ArrowRight,
  Plus,
  Download,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  IndianRupee,
  Wallet,
  ShoppingBag,
  Clock,
  Inbox,
  Check,
  ChevronDown,
  Upload,
  Trash2,
  Pencil,
  PackageCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
  Store,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/full.css";
import { sampleStore } from "./sampleStore.js";
import {
  Artwork as LiveArtwork,
  hosted,
  api,
  useSubscription,
  useConfig,
  watchLocal,
} from "./bridge";
import {
  upi,
  catalog,
  categories,
  collections,
  settings,
  coupons,
  available,
  originalItem,
  modelQuery,
  categoryList,
} from "./catalog";
import {
  dateKey,
  awaitingUPI,
  booked,
  validImage,
  summary,
  paid,
  collected,
  stages,
  reviewPending,
  transitions,
} from "./operations";
import PaymentImage from "./PaymentImage";
import {
  categories as expenseCategories,
  expenseInput,
  expenseList,
  period,
  cashReport,
  inRange,
  today,
} from "./expenses";
import "./admin.css";
import OrderReceipt from "./OrderReceipt";
const storeURL = hosted ? "https://stickkerclub.web.app/" : "/";
const cash = (n) => "₹" + Number(n).toLocaleString("en-IN");
const when = (x, time = false) =>
  new Date(x).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
  });
const info = (e) => Object.fromEntries(new FormData(e.currentTarget));
const initials = (name) =>
  name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const keyOf = (o) => o.key || o.id;
const match = (q, ...values) =>
  values.join(" ").toLowerCase().includes(q.toLowerCase().trim());
function matchesSticker(query, p) {
  const number = modelQuery(query);
  return number
    ? number === p.designNumber
    : match(query, p.name, p.tags, p.id);
}
function exportOrders(rows) {
  exportReportFile("orders", [
    [
      "Order",
      "Created IST",
      "Customer",
      "Email",
      "Phone",
      "City",
      "State",
      "Status",
      "Items",
      "Subtotal",
      "Coupon",
      "Discount",
      "Shipping",
      "COD convenience fee",
      "Total",
      "Method",
      "UPI reference",
      "Collected",
      "Historical adjustment",
      "Net receipts",
      "Courier",
      "Tracking",
    ],
    ...rows.map((o) => [
      o.id,
      when(o.created, true),
      o.shipping.name,
      o.email,
      o.shipping.phone,
      o.shipping.city,
      o.shipping.state,
      o.status,
      o.items
        .map(
          (i) =>
            (i.designNumber ? "Model #" + i.designNumber + " · " : "") +
            originalItem(i).name +
            (i.size ? " " + i.size + " cm" : "") +
            " × " +
            i.qty,
        )
        .join(", "),
      o.bill.subtotal,
      o.code,
      o.bill.discount,
      o.bill.shipping,
      o.bill.codFee || 0,
      o.bill.total,
      o.method,
      o.utr,
      paid(o) ? o.bill.total : 0,
      o.refunded || 0,
      collected(o),
      o.carrier,
      o.tracking,
    ]),
  ]);
}
const C = createContext();
const useAdmin = () => useContext(C);
const pages = {
  Overview: LayoutDashboard,
  Orders: Package,
  Stickers: Sticker,
  Customers: Users,
  Coupons: TicketPercent,
  Shipping: Truck,
  Payments: Wallet,
  Expenses: ReceiptText,
  Reports: ChartNoAxesCombined,
  Inbox: Mail,
  Storefront: Store,
};
const route = () =>
  Object.keys(pages).find((p) => p.toLowerCase() === location.hash.slice(2)) ||
  "Overview";
const go = (name) => (location.hash = "/" + name.toLowerCase());
function Logo() {
  return (
    <a className="brand" href="#/overview">
      <img src="/mark.svg" alt="" />
      <span>Stickiverse</span>
    </a>
  );
}
function Tag({ value }) {
  return (
    <span className={"tag " + value.toLowerCase().replaceAll(" ", "")}>
      {value}
    </span>
  );
}
function Icon({ icon: I, label, ...rest }) {
  return (
    <button
      className="icon"
      type="button"
      title={label}
      aria-label={label}
      {...rest}
    >
      <I />
    </button>
  );
}
function Find({ q, set, placeholder }) {
  return (
    <label className="find">
      <Search />
      <input
        type="search"
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}
function Empty({ children }) {
  return (
    <div className="blank">
      <Inbox />
      {children}
    </div>
  );
}
function Field({ title, ...props }) {
  return (
    <label className="field">
      {title}
      <input required {...props} />
    </label>
  );
}
function Modal({ title, children, onClose }) {
  const { close: closeModal, sandbox } = useAdmin(),
    close = onClose || closeModal,
    ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="panel"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      ref={ref}
    >
      <section>
        <div className="panelHead">
          <h2>
            {title}
            {sandbox && <small>Preview · sample data</small>}
          </h2>
          <Icon icon={X} label="Close" onClick={close} />
        </div>
        {children}
      </section>
    </dialog>
  );
}
function Gate({ user, setUser }) {
  const [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [create, toggle] = useState(false),
    [visible, show] = useState(false);
  async function login(e, action) {
    e.preventDefault();
    const form = e.currentTarget.form || e.currentTarget;
    wait(true);
    say("");
    try {
      const result = await api(
        action,
        form instanceof HTMLFormElement
          ? Object.fromEntries(new FormData(form))
          : {},
      );
      if (action === "reset") say("Check your email for a reset link.");
      else if (action === "verify")
        say("Check your inbox, verify your email and sign in again.");
      else setUser(result.user);
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gate">
      <section>
        <Logo />
        <div className="gateBody">
          <img src="/stickers/cat.webp" alt="" />
          <h1>Store admin</h1>
          {user === null && !create && (
            <p>Sign in to manage live orders and stickers.</p>
          )}
          {user === undefined ? (
            <p>Checking your access…</p>
          ) : user ? (
            <>
              <p>
                <b>{user.email}</b>
              </p>
              <p>
                {user.pendingManager
                  ? "Your manager invitation is ready. Verify this email, then sign out and back in to open the dashboard."
                  : "This account needs manager access. Only the verified store owner and approved managers can open the dashboard."}
              </p>
              {hosted && !user.verified && (
                <button className="gold" onClick={(e) => login(e, "verify")}>
                  Verify email
                </button>
              )}
              <button onClick={(e) => login(e, "logout")}>Sign out</button>
            </>
          ) : (
            <form onSubmit={(e) => login(e, create ? "register" : "login")}>
              {create && <Field title="Full name" name="name" minLength={2} />}
              <Field
                title="Email address"
                name="email"
                type="email"
                autoComplete="email"
              />
              <div className="password">
                <Field
                  title="Password"
                  name="password"
                  type={visible ? "text" : "password"}
                  minLength={8}
                  autoComplete={create ? "new-password" : "current-password"}
                />
                <Icon
                  icon={visible ? EyeOff : Eye}
                  label="Toggle password"
                  onClick={() => show(!visible)}
                />
              </div>
              <button className="gold" disabled={busy}>
                <LockKeyhole />
                {create ? "Register account" : "Sign in"}
              </button>
              {hosted && !create && (
                <button
                  type="button"
                  className="link"
                  onClick={(e) => login(e, "reset")}
                >
                  Forgot password?
                </button>
              )}
              <button
                className="link"
                type="button"
                onClick={() => {
                  toggle(!create);
                  say("");
                }}
              >
                {create ? "Back to sign in" : "First time here? Register"}
              </button>
              {create && (
                <p>
                  Registration alone gives no admin access. The owner must
                  verify the project owner email.
                </p>
              )}
            </form>
          )}
          {msg && <p role="alert">{msg}</p>}
          <a href={storeURL}>
            <Store /> Visit storefront
          </a>
        </div>
      </section>
    </div>
  );
}
// The public preview is a separate, in-memory workspace. Only App can mount
// the live Firebase listeners, after checking a manager's authenticated session.
const previewUntil = Date.parse("2026-12-22T22:00:00Z");
const params = new URLSearchParams(location.search);
const preview =
  params.has("preview") &&
  !params.has("live") &&
  (!hosted || Date.now() < previewUntil);
const liveLink = location.pathname + "?live";
function Artwork({ src, ...props }) {
  const { sandbox } = useAdmin();
  if (!sandbox) return <LiveArtwork src={src} {...props} />;
  return <img src={sandbox.artwork.get(src) || src} {...props} />;
}
function Preview() {
  const [sandbox] = useState(() => sampleStore());
  const [data, set] = useState(sandbox.data);
  useEffect(() => {
    if (!hosted) return;
    const t = setTimeout(
      () => location.replace(liveLink),
      Math.min(2147483647, Math.max(0, previewUntil - Date.now())),
    );
    return () => clearTimeout(t);
  }, []);
  return (
    <Workspace
      user={{ name: "Preview" }}
      sandbox={sandbox}
      data={data}
      connected={true}
      revision={1}
      logout={() => location.assign(liveLink)}
      commit={(path, body) => set(sandbox.apply(path, body))}
    />
  );
}
function App() {
  const [user, set] = useState(undefined);
  useSubscription((s) => s.watchSession(set), []);
  useEffect(() => {
    if (!hosted)
      api("me")
        .then((x) => set(x.user))
        .catch(() => set(null));
    const t = setTimeout(() => set((v) => (v === undefined ? null : v)), 10000);
    return () => clearTimeout(t);
  }, []);
  if (
    hosted &&
    user?.manager &&
    new URLSearchParams(location.search).has("publish87")
  )
    return <Publish87 />;
  return user?.manager ? (
    <Admin user={user} logout={() => api("logout", {}).then(() => set(null))} />
  ) : (
    <Gate user={user} setUser={set} />
  );
}
function Publish87() {
  const [state, set] = useState("ready"),
    [error, fail] = useState("");
  async function publish() {
    set("working");
    fail("");
    try {
      await api("manage/publish87", {});
      set("done");
    } catch (e) {
      set("ready");
      fail(e.message);
    }
  }
  return (
    <main
      style={{
        maxWidth: 560,
        margin: "10vh auto",
        padding: 28,
        lineHeight: 1.6,
      }}
    >
      <img src="/mark.svg" alt="Stickiverse" width="58" />
      <h1>Stickiverse · Models 1–87</h1>
      {state === "done" ? (
        <p role="status">
          Published and verified.{" "}
          <a href="https://stickkerclub.web.app/">View the store</a>
        </p>
      ) : (
        <>
          <p>
            Replace the current listings with 87 stickers at ₹10 each, without
            sizes. Existing orders and receipts will stay intact.
          </p>
          <button
            className="gold"
            style={{ padding: 16, borderRadius: 10 }}
            disabled={state === "working"}
            onClick={publish}
          >
            {state === "working"
              ? "Publishing… Keep this page open"
              : "Publish 87 stickers"}
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      )}
      <p>
        <a href="/">Back to admin</a>
      </p>
    </main>
  );
}
function Admin({ user, logout }) {
  const { revision, configError } = useConfig(),
    [data, set] = useState(null),
    [error, fail] = useState("");
  const [connected, online] = useState(!hosted);
  useSubscription((s) => s.connection(online), []);
  function accept(d) {
    set(d);
    fail("");
  }
  function reject(message) {
    fail(message);
    set(null);
  }
  useSubscription((s) => s.subscribe("manage", {}, accept, reject), [], reject);
  useEffect(() => {
    if (!hosted) return watchLocal("manage", accept, reject, online);
  }, []);
  function commit(path, body) {
    return api("manage/" + path, body);
  }
  return (
    <Workspace
      {...{ user, logout, revision, data, connected, commit }}
      error={error || configError}
    />
  );
}
function Workspace({
  user,
  logout,
  revision,
  data,
  error,
  connected,
  commit,
  sandbox,
}) {
  const [page, change] = useState(route),
    [menu, expand] = useState(false),
    [modal, open] = useState(null),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [query, search] = useState(""),
    [preset, filter] = useState("All statuses"),
    [expenseView, setExpenseView] = useState({}),
    previous = useRef(null);
  useEffect(() => {
    if (!data) return;
    const known = previous.current;
    if (known) {
      const added = data.orders.filter((o) => !known.has(keyOf(o)));
      if (data.orders.some((o) => reviewPending(o) && !known.get(keyOf(o))))
        say("Cancellation request received");
      else if (added.length === 1)
        say("New order from " + added[0].shipping.name);
      else if (added.length) say(added.length + " new orders");
    }
    previous.current = new Map(
      data.orders.map((o) => [keyOf(o), reviewPending(o)]),
    );
  }, [data]);
  useEffect(() => {
    const update = () => {
      if (route() !== "Expenses") setExpenseView({});
      change(route());
      expand(false);
      open(null);
      search("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => say(""), 4000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const orders = data?.orders || [],
    messages = data?.messages || [],
    pending = orders.filter((o) => o.status === "Confirmed").length,
    payments = orders.filter(awaitingUPI).length,
    reviews = orders.filter(reviewPending).length,
    unread = messages.filter((m) => !m.closed).length;
  useEffect(() => {
    document.title =
      (pending ? "(" + pending + ") " : "") + page + " · Stickiverse Admin";
  }, [page, pending]);
  const close = () => open(null);
  async function save(path, body, message = "Saved", dismiss = true) {
    if (busy) return;
    if (!connected) {
      window.alert("Reconnect to save your changes.");
      return false;
    }
    wait(true);
    try {
      await commit(path, body);
      if (dismiss) close();
      say(message);
      return true;
    } catch (e) {
      window.alert(e.message);
      return false;
    } finally {
      wait(false);
    }
  }
  const order = (o) => open({ type: "order", key: keyOf(o) });
  const selected = orders.find((o) => keyOf(o) === modal?.key);
  return (
    <C.Provider
      value={{
        sandbox,
        expenses: expenseList(data?.expenses, orders),
        viewExpenses: (range, source) => {
          setExpenseView({ mode: String(range || "all"), source });
          go("Expenses");
        },
        orders,
        messages,
        open,
        order,
        close,
        save,
        busy,
        filter,
        preset,
        revision,
      }}
    >
      <div className="adminShell">
        {menu && (
          <button
            className="scrim"
            aria-label="Close menu"
            onClick={() => expand(false)}
          />
        )}
        <aside className={menu ? "show" : ""}>
          <Logo />
          <nav>
            {Object.entries(pages).map(([name, I], i) => (
              <React.Fragment key={name}>
                {[0, 4, 9].includes(i) && (
                  <small>
                    {i === 0 ? "Workspace" : i === 4 ? "Business" : "Support"}
                  </small>
                )}
                <a
                  href={"#/" + name.toLowerCase()}
                  onClick={() => {
                    expand(false);
                    filter("All statuses");
                  }}
                  aria-current={page === name ? "page" : undefined}
                >
                  <I />
                  {name}
                  {name === "Orders" && pending > 0 && <b>{pending}</b>}
                  {name === "Payments" && !!payments && <b>{payments}</b>}
                  {name === "Inbox" && unread > 0 && <b>{unread}</b>}
                </a>
              </React.Fragment>
            ))}
          </nav>
          <a className="visit" href={storeURL} target="_blank" rel="noreferrer">
            <Store />
            View store
            <ExternalLink />
          </a>
          <div className="profile">
            <i>{initials(user.name)}</i>
            <span>
              {user.name}
              <small>{sandbox ? "Sample data" : "Store manager"}</small>
            </span>
            <Icon
              icon={LogOut}
              label={sandbox ? "Exit preview" : "Sign out"}
              onClick={logout}
            />
          </div>
        </aside>
        <main>
          {sandbox && (
            <div className="demoNotice">
              <span>
                <b>Admin preview</b> · Sample edits stay here. Refresh to reset.
              </span>
              <a href={liveLink}>
                Sign in <ArrowRight />
              </a>
            </div>
          )}
          <header>
            <Icon label="Menu" icon={Menu} onClick={() => expand(true)} />
            <span className="crumb">
              Admin <ChevronRight /> <b>{page}</b>
            </span>
            <div className="global">
              <Find
                q={query}
                set={search}
                placeholder="Order, sticker or model #"
              />
              {query && (
                <div className="matches">
                  {[
                    ...orders
                      .filter((o) =>
                        match(
                          query,
                          o.id,
                          o.originalId,
                          o.email,
                          o.shipping.name,
                        ),
                      )
                      .slice(0, 4)
                      .map((o) => ({
                        name: o.shipping.name,
                        sub: o.id,
                        act: () => order(o),
                      })),
                    ...catalog
                      .filter(
                        (p) =>
                          p.state !== "Deleted" && matchesSticker(query, p),
                      )
                      .slice(0, 4)
                      .map((p) => ({
                        name: p.name,
                        sub:
                          (p.designNumber
                            ? "Model #" + p.designNumber + " · "
                            : "") + cash(p.price),
                        act: () => open({ type: "sticker", p }),
                      })),
                  ].map((r, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        r.act();
                        search("");
                      }}
                    >
                      {r.name}
                      <small>{r.sub}</small>
                    </button>
                  ))}
                  <button onClick={() => search("")}>Clear search</button>
                </div>
              )}
            </div>
            {!sandbox && (
              <span
                aria-live="polite"
                className={"sync" + (error || !connected ? " offline" : "")}
              >
                <i />
                {error || (data && !connected)
                  ? "Offline"
                  : data && revision
                    ? "Live"
                    : "Connecting"}
              </span>
            )}
            <Icon icon={Mail} label="Open inbox" onClick={() => go("Inbox")} />
          </header>
          <div className="content" key={page}>
            {page !== "Payments" && !!payments && (
              <button className="reviewQueue" onClick={() => go("Payments")}>
                <Wallet /> {payments} UPI{" "}
                {payments === 1 ? "payment" : "payments"} awaiting verification{" "}
                <ArrowRight />
              </button>
            )}
            {!!reviews && (
              <button
                className="reviewQueue"
                onClick={() => {
                  filter("Cancellation requests");
                  go("Orders");
                }}
              >
                <Clock /> {reviews} cancellation{" "}
                {reviews === 1 ? "request" : "requests"} awaiting review{" "}
                <ArrowRight />
              </button>
            )}
            {data && !connected && (
              <p role="alert">
                Offline · Showing the last update. Changes are paused until
                reconnection.
              </p>
            )}
            {error ? (
              <Empty>
                {error}
                <button onClick={() => location.reload()}>Reconnect</button>
              </Empty>
            ) : !data || !revision ? (
              <Empty>Loading store data…</Empty>
            ) : page === "Overview" || page === "Reports" ? (
              <Dashboard reports={page === "Reports"} />
            ) : page === "Orders" ? (
              <Orders />
            ) : page === "Stickers" ? (
              <Stickers />
            ) : page === "Coupons" ? (
              <Coupons />
            ) : page === "Expenses" ? (
              <Expenses initial={expenseView} />
            ) : page === "Payments" ? (
              <Payments />
            ) : page === "Shipping" ? (
              <Shipping key={settings.revision || 0} />
            ) : page === "Storefront" ? (
              <StorefrontEditor />
            ) : page === "Customers" ? (
              <Customers />
            ) : (
              <Messages />
            )}
          </div>
        </main>
      </div>
      {selected && modal?.type === "order" && (
        <OrderPanel key={keyOf(selected)} o={selected} />
      )}
      {selected && modal?.type === "delivery" && (
        <OrderCostEditor order={selected} />
      )}
      {modal?.type === "categories" && <CategoryEditor />}
      {modal?.type === "sticker" && <StickerEditor p={modal.p} />}
      {modal?.type === "coupon" && <CouponEditor c={modal.c} />}
      {modal?.type === "customer" && <CustomerPanel email={modal.email} />}
      {notice && (
        <div role="status" className="toast">
          <Check />
          {notice}
        </div>
      )}
    </C.Provider>
  );
}
function Title({ name, description, children }) {
  return (
    <div className="title">
      <div>
        <h1>{name}</h1>
        <p>{description}</p>
      </div>
      <div className="tools">{children}</div>
    </div>
  );
}
function Period({ value, set }) {
  return (
    <label className="period">
      <CalendarDays />
      <select
        aria-label="Date range"
        value={value}
        onChange={(e) => set(+e.target.value)}
      >
        <option value="1">Today</option>
        {[7, 30, 90, 365].map((d) => (
          <option key={d} value={d}>
            Last {d} days
          </option>
        ))}
        <option value="0">All time</option>
      </select>
      <ChevronDown />
    </label>
  );
}
function inPeriod(o, d) {
  return !d || dateKey(o.created) >= dateKey(Date.now() - (d - 1) * 86400000);
}
const valueINR = (n) =>
  (n / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
const entryID = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const outcome = (n) => (n < 0 ? "Loss" : n > 0 ? "Profit" : "Break-even");

function CashSummary({ range }) {
  const { orders, expenses, viewExpenses } = useAdmin();
  const report = cashReport(orders, expenses, period(range || "all"));
  const { count, costs, deliveries, deliveryCount, net, profit } = report;
  const cards = [
    [
      ReceiptText,
      "Total expenses",
      costs,
      count + " active " + (count === 1 ? "entry" : "entries"),
      "",
    ],
    [
      Truck,
      "Free delivery",
      deliveries,
      deliveryCount +
        " " +
        (deliveryCount === 1 ? "order" : "orders") +
        " · Store paid",
      "delivery",
    ],
    [
      Package,
      "Other expenses",
      costs - deliveries,
      count -
        deliveryCount +
        " manual " +
        (count - deliveryCount === 1 ? "entry" : "entries"),
      "manual",
    ],
    [
      ChartNoAxesCombined,
      outcome(profit),
      Math.abs(profit),
      valueINR(net) + " net receipts",
      "",
    ],
  ];
  return (
    <div className="kpis moneyCards">
      {cards.map(([Icon, title, value, hint, source]) => (
        <button
          key={title}
          className="box stat"
          onClick={() => viewExpenses(range, source)}
        >
          <span>
            <Icon />
            {title}
          </span>
          <strong>{valueINR(value)}</strong>
          <small>{hint}</small>
        </button>
      ))}
    </div>
  );
}
function Expenses({ initial }) {
  const { orders, expenses } = useAdmin();
  const [mode, setMode] = useState(initial.mode || "all"),
    [source, setSource] = useState(initial.source || ""),
    [custom, setCustom] = useState(() => period("month")),
    [q, search] = useState(""),
    [category, group] = useState(""),
    [voids, show] = useState(false),
    [editing, edit] = useState(null),
    [order, sort] = useState("Latest first"),
    [limit, more] = useState(30);
  const range = mode === "custom" ? custom : period(mode);
  const invalid =
    (!range.from && mode === "custom") ||
    !range.to ||
    range.from > range.to ||
    range.to > today();
  const report = cashReport(orders, expenses, range);
  const { net, profit, receipts, refunds, costs, split } = report;
  const list = expenses.filter(
    (e) =>
      e.voided === voids &&
      inRange(e.date, range) &&
      (!category || category === e.category) &&
      (!source || !!e.order === (source === "delivery")) &&
      match(
        q,
        e.name,
        e.vendor,
        e.note,
        e.category,
        e.date,
        e.order?.id,
        e.order?.shipping?.name,
      ),
  );
  if (order === "Highest amount") list.sort((a, b) => b.paise - a.paise);
  if (order === "Oldest first") list.reverse();
  const subtotal = list.reduce((n, e) => n + e.paise, 0);
  function reset() {
    search("");
    group("");
    setSource("");
    show(false);
    more(30);
    sort("Latest first");
  }
  function done(value) {
    edit(null);
    if (!editing?.id) reset();
    if (!inRange(value.date, range) || invalid) setMode("all");
  }
  function download() {
    exportReportFile("expenses", [
      [
        "Expense date",
        "Expense",
        "Category",
        "Vendor",
        "Notes",
        "Amount INR",
        "State",
        "Last updated IST",
        "Record ID",
        "Source",
        "Order ID",
        "Order date IST",
        "Order status",
        "Free shipping threshold INR",
        "Original delivery cost INR",
      ],
      ...list.map((e) => [
        e.date,
        e.name,
        e.category,
        e.vendor,
        e.note,
        (e.paise / 100).toFixed(2),
        e.voided ? "Voided" : "Active",
        when(e.at, true),
        e.id,
        e.order ? "Free delivery" : "Manual",
        e.order?.id || "",
        e.order ? dateKey(e.order.created) : "",
        e.order?.status || "",
        e.order?.bill.freeFrom ?? "",
        e.order?.bill.deliveryCost || "",
      ]),
    ]);
  }
  function exportReport() {
    exportReportFile("profit-loss", [
      ["Cash basis in INR", range.from || "Start", range.to],
      ["Payments received", (receipts / 100).toFixed(2)],
      ...(refunds
        ? [["Historical adjustments", (refunds / 100).toFixed(2)]]
        : []),
      ["Net receipts", (net / 100).toFixed(2)],
      ...split.map(([k, n]) => [k, (n / 100).toFixed(2)]),
      ["Total expenses", (costs / 100).toFixed(2)],
      ["Included store-paid delivery", (report.deliveries / 100).toFixed(2)],
      ["Profit / loss", (profit / 100).toFixed(2)],
    ]);
  }
  return (
    <>
      <Title
        name="Expenses"
        description="Record business costs and track profit or loss in rupees."
      >
        <button className="gold" onClick={() => edit({})}>
          <Plus />
          Add expense
        </button>
      </Title>
      <div className="expenseDates tools">
        <select
          aria-label="Expense period"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          {Object.entries({
            all: "All time",
            1: "Today",
            7: "Last 7 days",
            30: "Last 30 days",
            90: "Last 90 days",
            365: "Last 365 days",
            month: "This month",
            last: "Last month",
            year: "This year",
            custom: "Custom dates",
          }).map(([key, label]) => (
            <option value={key} key={key}>
              {label}
            </option>
          ))}
        </select>
        {mode === "custom" ? (
          ["from", "to"].map((k) => (
            <label key={k}>
              {k === "from" ? "From" : "To"}{" "}
              <input
                type="date"
                max={today()}
                value={custom[k]}
                onChange={(e) => setCustom({ ...custom, [k]: e.target.value })}
              />
            </label>
          ))
        ) : (
          <small>
            {range.from ? when(range.from) + " – " : "Through "}
            {when(range.to)} · IST
          </small>
        )}
        <button disabled={invalid} onClick={exportReport}>
          <Download />
          Export P&amp;L
        </button>
      </div>
      {invalid ? (
        <p role="alert">Choose a valid start and end date up to today.</p>
      ) : (
        <>
          <div className="financeOverview">
            <section className="cashOutcome">
              <span>
                <ChartNoAxesCombined /> Cash {outcome(profit).toLowerCase()}
              </span>
              <strong>{valueINR(Math.abs(profit))}</strong>
              <div>
                Net receipts <b>{valueINR(net)}</b>
              </div>
              <div>
                Expenses <b>{valueINR(costs)}</b>
              </div>
              <small>
                Includes {valueINR(report.deliveries)} for{" "}
                {report.deliveryCount} free{" "}
                {report.deliveryCount === 1 ? "delivery" : "deliveries"}. Costs
                count from their expense date. Payments count when received.
              </small>
              {refunds > 0 && (
                <small>
                  Net receipts include {valueINR(refunds)} in historical
                  deductions.
                </small>
              )}
            </section>
            <section className="box spending">
              <div className="bar">
                <h2>Spending by category</h2>
                <b>{valueINR(costs)}</b>
              </div>
              {!split.length ? (
                <p>
                  Record your first expense for this period to see where the
                  money went.
                </p>
              ) : (
                split.map(([k, n]) => (
                  <button
                    key={k}
                    aria-pressed={category === k && !voids}
                    onClick={() => {
                      reset();
                      if (category !== k || voids) group(k);
                    }}
                  >
                    <span>{k}</span>
                    <b>{valueINR(n)}</b>
                    <i>
                      <i style={{ width: (100 * n) / costs + "%" }} />
                    </i>
                  </button>
                ))
              )}
            </section>
          </div>
          <section className="box ledger">
            <div className="bar">
              <h2>Expense ledger</h2>
              <button disabled={!list.length} onClick={download}>
                <Download />
                Export Excel
              </button>
            </div>
            <div className="tools filters">
              <Find
                q={q}
                set={search}
                placeholder="Search expenses, orders or vendors"
              />
              <select
                value={category}
                aria-label="Expense category"
                onChange={(e) => group(e.target.value)}
              >
                <option value="">All categories</option>
                {expenseCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Expense source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                <option value="">All sources</option>
                <option value="delivery">Free delivery</option>
                <option value="manual">Manual expenses</option>
              </select>
              <select
                value={order}
                aria-label="Sort expenses"
                onChange={(e) => sort(e.target.value)}
              >
                {["Latest first", "Oldest first", "Highest amount"].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <select
                aria-label="Entry status"
                value={voids ? "Voided" : "Active"}
                onChange={(e) => show(e.target.value === "Voided")}
              >
                <option>Active</option>
                <option>Voided</option>
              </select>
              {(q || category || voids || source) && (
                <button onClick={reset}>Clear filters</button>
              )}
            </div>
            <small>
              {list.length} {voids ? "voided" : "active"} · {valueINR(subtotal)}{" "}
              {voids ? "excluded from expenses" : "shown"} · Filters here only
              affect the ledger.
            </small>
            {!list.length ? (
              <Empty>
                {voids || q || category || source
                  ? "No matching records."
                  : "No expenses recorded in this period."}
              </Empty>
            ) : (
              list.slice(0, limit).map((e) => (
                <button
                  className="expenseRow"
                  key={e.id}
                  onClick={() => edit(e)}
                >
                  <span>
                    <b>{e.name}</b>
                    {e.order && (
                      <small className="origin">
                        #{e.order.id} · {e.order.status} ·{" "}
                        {e.latest ? "Edited" : "Automatic"}
                      </small>
                    )}
                    {(e.vendor || e.note) && (
                      <small>
                        {[e.vendor, e.note].filter(Boolean).join(" · ")}
                      </small>
                    )}
                  </span>
                  <span>{e.category}</span>
                  <time>{when(e.date)}</time>
                  <b>{valueINR(e.paise)}</b>
                  <ChevronRight />
                </button>
              ))
            )}
            {list.length > limit && (
              <button onClick={() => more(limit + 30)}>Show more</button>
            )}
          </section>
        </>
      )}
      {editing && (
        <ExpensePanel
          key={editing.id || "new"}
          item={editing}
          close={() => edit(null)}
          done={done}
        />
      )}
    </>
  );
}
function ExpensePanel({ item, close, done }) {
  const { save, busy, expenses } = useAdmin();
  const [id] = useState(() => item.id || entryID()),
    [version] = useState(entryID),
    [error, fail] = useState("");
  const current = expenses.find((e) => e.id === id);
  const stale =
    item.id &&
    (current?.latest !== item.latest || current?.excluded !== item.excluded);
  const existing = item.id
    ? {
        name: item.name,
        date: item.date,
        category: item.category,
        amount: (item.paise / 100).toFixed(2),
        vendor: item.vendor,
        note: item.note,
      }
    : {};
  async function commit(value) {
    if (busy || stale) return;
    fail("");
    try {
      const checked = expenseInput(value);
      if (
        !item.id &&
        expenses.some(
          (e) =>
            !e.voided &&
            e.name.toLowerCase() === checked.name.toLowerCase() &&
            e.day === checked.day &&
            e.paise === checked.paise,
        ) &&
        !confirm(
          "An expense with the same date, name and amount exists. Add a separate entry?",
        )
      )
        return;
      const ok = await save(
        "expense",
        { id, version, previous: item.latest || "", value },
        value.voided
          ? "Expense voided"
          : item.voided
            ? "Expense restored"
            : "Expense saved",
        false,
      );
      if (ok) done(value);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <Modal
      title={
        item.voided
          ? "Voided expense"
          : item.id
            ? "Edit expense"
            : "Add expense"
      }
      onClose={close}
    >
      {item.order && (
        <div className="deliveryInfo">
          <b>
            <Truck size={17} /> Store-paid delivery ·{" "}
            {current?.order?.status || item.order.status}
          </b>
          <p>{item.order.id}</p>
          <small>
            {when(item.order.created, true)} · {item.order.shipping?.name}
          </small>
          <small>
            Subtotal {cash(item.order.bill.subtotal)} · Free from{" "}
            {cash(item.order.bill.freeFrom)} · Original cost{" "}
            {cash(item.order.bill.deliveryCost)}
          </small>
          <small>
            {item.excluded
              ? "This order is excluded from expenses."
              : "Changing this cost only updates the expense ledger."}
          </small>
        </div>
      )}
      {stale && (
        <p role="alert">
          This record changed in another session. Close and reopen it to see the
          latest details.
        </p>
      )}
      <form
        className="expenseForm"
        onSubmit={(e) => {
          e.preventDefault();
          commit(info(e));
        }}
      >
        <fieldset disabled={busy || item.voided || stale}>
          <Field
            title="Expense name"
            name="name"
            defaultValue={existing.name}
            maxLength="100"
            placeholder="e.g. Vinyl sheets"
          />
          <div className="two">
            <Field
              title="Amount (₹)"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              max="999999999.99"
              name="amount"
              defaultValue={existing.amount}
              placeholder="0.00"
            />
            <Field
              title="Expense date"
              type="date"
              name="date"
              defaultValue={existing.date || today()}
              min="1970-01-01"
              max={today()}
            />
          </div>
          <label className="field">
            Category
            {item.order && (
              <input type="hidden" name="category" value="Shipping" />
            )}
            <select
              disabled={!!item.order}
              name={item.order ? undefined : "category"}
              defaultValue={existing.category || "Other"}
            >
              {expenseCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <Field
            title="Vendor (optional)"
            name="vendor"
            maxLength="100"
            defaultValue={existing.vendor}
            required={false}
          />
          <label className="field">
            Notes (optional)
            <textarea
              name="note"
              maxLength="600"
              rows="3"
              defaultValue={existing.note}
              placeholder="Receipt number, order ID or other details"
            />
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          {!item.voided && (
            <button className="gold" disabled={busy || stale}>
              Save expense
            </button>
          )}
          {item.id && !item.excluded && (
            <button
              type="button"
              className={item.voided ? "gold" : "danger"}
              disabled={busy || stale}
              onClick={() =>
                confirm(
                  item.voided
                    ? "Restore this expense to the totals?"
                    : "Exclude this expense from totals? You can restore it from Voided.",
                ) && commit({ ...existing, voided: !item.voided })
              }
            >
              {item.voided ? "Restore expense" : "Void expense"}
            </button>
          )}
        </div>
      </form>
      {item.id && (
        <div className="piece">
          <h3>Change history</h3>
          {Object.entries(item.versions)
            .sort((a, b) => b[1].at - a[1].at)
            .map(([key, v]) => (
              <details key={key} className="changeLog">
                <summary>
                  {key === "original"
                    ? "Automatic"
                    : v.voided
                      ? "Voided"
                      : v.previous || item.order
                        ? "Saved"
                        : "Created"}{" "}
                  · {when(v.at, true)} · {valueINR(v.paise)}
                </summary>
                <p>
                  {v.name} · {when(v.day)} · {v.category}
                </p>
                <p>
                  {v.vendor} {v.note}
                </p>
                {key !== "original" && <small>Manager ID · {v.actor}</small>}
              </details>
            ))}
        </div>
      )}
    </Modal>
  );
}

function Dashboard({ reports }) {
  const { orders, open, filter } = useAdmin(),
    [range, set] = useState(30);
  const rows = orders.filter((o) => inPeriod(o, range)),
    a = summary(rows),
    pending = orders.filter((o) => o.status === "Confirmed"),
    items = {};
  for (const o of rows.filter(booked))
    for (const i of o.items) {
      const x = (items[i.id] ??= { ...originalItem(i), units: 0, total: 0 });
      x.units += i.qty;
      x.total += i.qty * i.unit;
    }
  const top = Object.values(items).sort((x, y) => y.units - x.units);
  return (
    <>
      <Title
        name={reports ? "Sales reports" : "Overview"}
        description={
          reports
            ? "Sales and receipts by order date · India time"
            : "Your store at a glance"
        }
      >
        <Period value={range} set={set} />
        {reports ? (
          <button className="gold" onClick={() => exportOrders(rows)}>
            <Download />
            Export Excel
          </button>
        ) : (
          <button className="gold" onClick={() => open({ type: "sticker" })}>
            <Plus />
            Add sticker
          </button>
        )}
      </Title>
      <div className="kpis">
        {[
          [
            Wallet,
            "Net collected",
            cash(a.collected),
            "Payments on these orders",
          ],
          [ShoppingBag, "Total orders", a.count, "Including cancellations"],
          [IndianRupee, "Order value", cash(a.booked), "Confirmed sales only"],
          [Clock, "Awaiting payment", cash(a.unpaid), "Open cash on delivery"],
        ].map(([I, t, n, h]) => (
          <section className="box stat" key={t}>
            <span>
              <I />
              {t}
            </span>
            <strong>{n}</strong>
            <small>{h}</small>
          </section>
        ))}
      </div>
      <CashSummary range={range} />
      <div className="dash">
        <section className="box graph">
          <Chart rows={rows} range={range} />
        </section>
        <section className="box">
          <h2>{reports ? "Breakdown" : "Fulfilment"}</h2>
          {reports ? (
            <dl>
              {[
                ["Units sold", a.units],
                ["Average order", cash(a.average)],
                ["Discounts", cash(a.discount)],
                ["Shipping charged", cash(a.shipping)],
                ["COD convenience fees", cash(a.codFees)],
                ...(a.refunds
                  ? [["Historical adjustments", cash(a.refunds)]]
                  : []),
              ].map(([t, n]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{n}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <>
              <button
                className="queue"
                onClick={() => {
                  filter("Confirmed");
                  go("Orders");
                }}
              >
                <PackageCheck />
                <span>
                  <b>
                    {pending.length} new{" "}
                    {pending.length === 1 ? "order" : "orders"}
                  </b>
                  <small>Ready for packing · All time</small>
                </span>
                <ChevronRight />
              </button>
              {["Packing", "Shipped", "Delivered", "Cancelled"].map((t) => (
                <div className="statusRow" key={t}>
                  <Tag value={t} />
                  <b>{rows.filter((o) => o.status === t).length}</b>
                </div>
              ))}
            </>
          )}
        </section>
        <section className="box recent">
          <div className="bar">
            <h2>{reports ? "Order records" : "Recent orders"}</h2>
            <button
              className="link"
              onClick={() => {
                filter("All statuses");
                go("Orders");
              }}
            >
              All orders <ArrowRight />
            </button>
          </div>
          <OrderTable rows={reports ? rows : rows.slice(0, 5)} compact />
        </section>
        <section className="box leaders">
          <div className="bar">
            <h2>Top stickers</h2>
            {reports && (
              <Icon
                label="Export sticker sales"
                icon={Download}
                onClick={() =>
                  exportReportFile("stickers", [
                    ["Design", "Units", "Before discounts"],
                    ...top.map((p) => [p.name, p.units, p.total]),
                  ])
                }
              />
            )}
          </div>
          {!top.length ? (
            <Empty>Rankings appear after the first sale.</Empty>
          ) : (
            top.slice(0, reports ? undefined : 5).map((p) => (
              <div key={p.id} className="line">
                <Artwork src={p.img} alt="" />
                <span>
                  {p.name}
                  <small>{p.units} sold</small>
                </span>
                <b>{cash(p.total)}</b>
              </div>
            ))
          )}
        </section>
      </div>
      {reports && (
        <p className="foot">
          Amounts reflect the current state of orders placed in the selected
          period. Top sticker sales are before discounts and shipping. Cash
          profit uses payment dates and expense dates. See Expenses for a
          detailed breakdown.
        </p>
      )}
    </>
  );
}
function Chart({ rows, range }) {
  const [metric, choose] = useState("collected"),
    [hover, set] = useState(null);
  const { expenses } = useAdmin();
  const spending = metric === "costs" || metric === "delivery";
  const activeCosts = expenses.filter(
    (e) => !e.voided && (metric !== "delivery" || e.order),
  );
  const today = Date.parse(dateKey(Date.now())),
    day = 86400000;
  const earliest = spending
    ? (activeCosts.at(-1)?.day ?? today)
    : Date.parse(dateKey(rows.at(-1)?.created || Date.now()));
  const days = range || Math.max(7, 1 + (today - earliest) / day);
  const buckets = Math.min(12, days),
    step = Math.ceil(days / buckets);
  const series = Array.from({ length: Math.ceil(days / step) }, (_, i) => {
    const from = today - (days - 1 - i * step) * day;
    const until = Math.min(today, from + (step - 1) * day);
    return {
      label: new Date(from).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      from,
      until,
      value: 0,
    };
  });
  if (spending) {
    for (const e of activeCosts) {
      const b = series.find((b) => b.from <= e.day && b.until >= e.day);
      if (b) b.value += e.paise;
    }
    for (const b of series) b.value /= 100;
  } else
    for (const o of rows) {
      const t = Date.parse(dateKey(o.created)),
        b = series.find((b) => b.from <= t && b.until >= t);
      if (b)
        b.value +=
          metric === "collected" ? collected(o) : !booked(o) ? 0 : o.bill.total;
    }
  const max = Math.max(100, ...series.map((x) => x.value)),
    h = Math.ceil(max / 100) * 100;
  const index = hover ?? series.length - 1,
    point = series[index] || series.at(-1);
  return (
    <>
      <div className="bar">
        <h2>{spending ? "Expense trend" : "Sales trend"}</h2>
        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="collected">Net collected</option>
          <option value="booked">Order value</option>
          <option value="costs">Total expenses</option>
          <option value="delivery">Free delivery</option>
        </select>
      </div>
      <p className="readout">
        {when(point.from)}
        {point.until !== point.from && " – " + when(point.until)}{" "}
        <b>{cash(point.value)}</b>
      </p>
      <div
        className={spending ? "chart costChart" : "chart"}
        onMouseLeave={() => set(null)}
      >
        {[4, 3, 2, 1, 0].map((n) => (
          <div className="guide" key={n} style={{ bottom: n * 25 + "%" }}>
            <span>{cash((h * n) / 4)}</span>
          </div>
        ))}
        {series.map((b, i) => (
          <button
            key={i}
            title={b.label + " · " + cash(b.value)}
            aria-label={b.label + " " + cash(b.value)}
            onFocus={() => set(i)}
            onMouseEnter={() => set(i)}
            onClick={() => set(i)}
          >
            <i style={{ height: Math.max(1, (100 * b.value) / h) + "%" }} />
            <small>{b.label}</small>
          </button>
        ))}
      </div>
    </>
  );
}
function OrderTable({ rows, compact = false }) {
  const { order } = useAdmin(),
    [page, set] = useState(0),
    size = 15,
    n = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  if (!rows.length) return <Empty>No orders in this view.</Empty>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Status</th>
              {!compact && <th>Payment</th>}
              <th>Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.slice(n * size, (n + 1) * size).map((o) => (
              <tr key={keyOf(o)} onClick={() => order(o)}>
                <td>
                  <button className="link" title={o.id}>
                    #{o.id}
                  </button>
                  <small>{when(o.created)}</small>
                </td>
                <td>
                  {o.shipping.name}
                  {!compact && <small>{o.email}</small>}
                </td>
                <td>
                  <Tag value={o.status} />
                  {o.shipment && (
                    <small>
                      {o.shipment.state}
                      {o.shipment.pickup
                        ? " · Pickup " + o.shipment.pickup
                        : ""}
                    </small>
                  )}
                  {reviewPending(o) && <small>Cancellation requested</small>}
                </td>
                {!compact && (
                  <td>
                    {o.refunded
                      ? "Refunded " + cash(o.refunded)
                      : awaitingUPI(o)
                        ? "UPI · On hold"
                        : paid(o)
                          ? "Collected"
                          : o.status === "Cancelled" || o.status === "Returned"
                            ? "Closed"
                            : "COD due"}
                  </td>
                )}
                <td>
                  <b>{cash(o.bill.total)}</b>
                </td>
                <td>
                  <ChevronRight />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > size && (
        <div className="bar pager">
          <Icon
            label="Previous page"
            icon={ChevronLeft}
            onClick={() => set(n - 1)}
            disabled={!n}
          />
          Page {n + 1} of {Math.ceil(rows.length / size)}
          <Icon
            label="Next page"
            icon={ChevronRight}
            disabled={(n + 1) * size >= rows.length}
            onClick={() => set(n + 1)}
          />
        </div>
      )}
    </>
  );
}
function Orders() {
  const { orders, preset, filter } = useAdmin(),
    [q, set] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [pay, pick] = useState("All payments");
  const rows = orders.filter(
    (o) =>
      (preset === "All statuses" ||
        preset === o.status ||
        (preset === "Cancellation requests" && reviewPending(o))) &&
      (!from || dateKey(o.created) >= from) &&
      (!to || dateKey(o.created) <= to) &&
      match(
        q,
        o.id,
        o.originalId,
        o.shipping.name,
        o.shipping.phone,
        o.email,
        o.tracking,
        o.utr,
        o.code,
        o.items.map((i) => [originalItem(i).name, i.designNumber]),
      ) &&
      (pay === "All payments" ||
        (pay === "UPI"
          ? o.method === "upi"
          : pay === "Collected"
            ? paid(o)
            : o.method === "cod" && !paid(o) && booked(o))),
  );
  return (
    <>
      <Title
        name="Orders"
        description={
          rows.length +
          " matching · " +
          cash(summary(rows).booked) +
          " order value"
        }
      >
        <button onClick={() => exportOrders(rows)}>
          <Download />
          Export Excel
        </button>
      </Title>
      <section className="box">
        <div className="tools filters">
          <Find
            q={q}
            set={set}
            placeholder="Search orders, products or customers"
          />
          <select
            aria-label="Status"
            value={preset}
            onChange={(e) => filter(e.target.value)}
          >
            {["All statuses", "Cancellation requests", ...stages].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Payment"
            value={pay}
            onChange={(e) => pick(e.target.value)}
          >
            {["All payments", "UPI", "COD due", "Collected"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label>
            From{" "}
            <input
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
          <button
            className="link"
            onClick={() => {
              start("");
              end("");
              filter("All statuses");
              pick("All payments");
              set("");
            }}
          >
            Clear
          </button>
        </div>
        <OrderTable rows={rows} key={[q, from, to, preset, pay].join("|")} />
      </section>
    </>
  );
}
function Payments() {
  const { orders } = useAdmin();
  const waiting = orders.filter(awaitingUPI);
  return (
    <>
      <Title
        name="UPI payments"
        description="Review bank credits and manage the QR code shown at checkout."
      />
      <section className="box">
        <h2>Needs review · {waiting.length}</h2>
        {waiting.length ? (
          <OrderTable rows={waiting} />
        ) : (
          <p>No outstanding UPI payments.</p>
        )}
      </section>
      <UPISettings key={upi.revision || 0} />
    </>
  );
}
function UPISettings() {
  const { save, busy } = useAdmin();
  const [qr, setQR] = useState(upi.qr || ""),
    [payee, name] = useState(upi.payee || ""),
    [enabled, toggle] = useState(!!upi.enabled),
    [checked, check] = useState(false);
  function submit(e) {
    e.preventDefault();
    if (enabled && (!checked || !qr)) return;
    save(
      "config",
      {
        type: "upi",
        revision: upi.revision || 0,
        value: { qr, payee, enabled },
      },
      enabled ? "UPI is active at checkout" : "UPI is disabled",
    );
  }
  return (
    <form onSubmit={submit} className="box upiSettings">
      <div className="bar">
        <h2>Checkout QR code</h2>
        <Tag value={upi.enabled ? "Live" : "Off"} />
      </div>
      <p>
        Use a static, amount-free UPI QR for your store. Upload just the code,
        with its white border. This image and recipient name will be public.
      </p>
      <div className="two">
        <PaymentImage
          qr
          value={qr}
          change={(v) => {
            setQR(v);
            check(false);
          }}
          disabled={busy}
        />
        <div>
          <Field
            title="Recipient name shown by UPI"
            value={payee}
            maxLength={80}
            onChange={(e) => {
              name(e.target.value);
              check(false);
            }}
            placeholder="Name on the receiving account"
          />
          <label className="check">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Offer UPI at checkout
          </label>
          {enabled && (
            <label className="check">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => check(e.target.checked)}
                required
              />{" "}
              I scanned this preview, verified the recipient and checked that
              the amount is editable.
            </label>
          )}
          <p>
            Check the preview without sending money. Disable UPI here to keep
            only cash on delivery. Existing orders stay available for review.
          </p>
          <button
            className="gold"
            disabled={busy || !qr || !payee.trim() || (enabled && !checked)}
          >
            Save UPI settings
          </button>
        </div>
      </div>
    </form>
  );
}
function UPIReview({ o, act, busy }) {
  const [image, set] = useState(null),
    [error, fail] = useState(""),
    [decoded, ready] = useState(false),
    [zoom, expand] = useState(false),
    [retry, reload] = useState(0);
  useEffect(() => {
    let active = true;
    fail("");
    set(null);
    ready(false);
    api("manage/proof", { id: o.id, key: o.key })
      .then((data) => {
        if (!validImage(data)) throw Error("Payment image unavailable.");
        if (active) set(data);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [o.id, retry]);
  function verify(e) {
    e.preventDefault();
    if (!decoded || busy) return;
    const { utr, amount } = info(e);
    if (+amount !== o.bill.total)
      return alert("The credit does not match this order total.");
    if (
      confirm(
        "Confirm the bank credit of " +
          cash(o.bill.total) +
          " for " +
          o.id +
          " with reference " +
          utr +
          "? This records payment and releases the order for packing.",
      )
    )
      act("verifyUPI", { utr, amount: +amount });
  }
  return (
    <section className="piece upiReview">
      <h3>UPI · {cash(o.bill.total)}</h3>
      <small>
        Recipient · {o.payee} · QR version {o.upiRevision}
      </small>
      {image ? (
        <button
          className={"proofViewer" + (zoom ? " zoomed" : "")}
          onClick={() => expand(!zoom)}
          aria-label="Zoom payment screenshot"
        >
          <img
            src={image}
            alt="Customer payment screenshot"
            onLoad={() => ready(true)}
            onError={() => {
              ready(false);
              set(null);
              fail(
                "Unable to display this image. Flag the issue and contact the customer.",
              );
            }}
          />
          <span>{zoom ? "Fit screenshot" : "Enlarge screenshot"}</span>
        </button>
      ) : error ? (
        <p role="alert">
          {error} <button onClick={() => reload(retry + 1)}>Retry</button>
        </p>
      ) : (
        <p>Loading payment screenshot…</p>
      )}
      {awaitingUPI(o) ? (
        <>
          <p>
            <b>Check your bank statement.</b> Match the recipient, credited
            amount, date and UPI reference. A screenshot alone cannot confirm a
            successful payment.
          </p>
          <form onSubmit={verify}>
            <Field
              title="Bank reference (12-digit UTR)"
              name="utr"
              pattern="[0-9]{12}"
              inputMode="numeric"
              maxLength="12"
              autoComplete="off"
            />
            <Field
              title="Amount credited (₹)"
              name="amount"
              type="number"
              min="1"
              step="0.01"
              autoComplete="off"
            />
            <label className="check">
              <input type="checkbox" required /> I verified this credit in the
              store’s bank account.
            </label>
            <div className="tools">
              <button className="gold" disabled={busy || !decoded}>
                Verify payment & confirm order
              </button>
              {o.status === "Payment review" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    confirm(
                      "Flag this payment as unmatched? The customer will see instructions to contact support. Shipping stays on hold.",
                    ) && act("flagUPI")
                  }
                >
                  Flag payment issue
                </button>
              )}
            </div>
          </form>
        </>
      ) : (
        <p>
          Bank reference · <b>{o.utr}</b>
          <br />
          Verified {when(o.paidAt, true)}
        </p>
      )}
    </section>
  );
}

function OrderCostEditor({ order }) {
  const { expenses, order: back } = useAdmin();
  const [item] = useState(() => expenses.find((e) => e.order === order));
  return (
    <ExpensePanel
      item={item}
      close={() => back(order)}
      done={() => back(order)}
    />
  );
}
function ShippingPanel({ o, busy }) {
  const [waiting, setWaiting] = useState(false),
    [message, setMessage] = useState("");
  const s = o.shipment;
  const [enabled, setEnabled] = useState(false);
  const [codEnabled, setCodEnabled] = useState(false);
  const codBlocked = o.method === "cod" && !codEnabled;
  useEffect(() => {
    if (!shippingReady || s) return;
    const abort = new AbortController();
    fetch(shippingOrigin + "/", {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: abort.signal,
    })
      .then((res) => res.json())
      .then((status) => {
        setEnabled(status.shippingEnabled === true);
        setCodEnabled(status.codEnabled === true);
      })
      .catch(() => setEnabled(false));
    return () => abort.abort();
  }, [!!s]);
  async function send(action) {
    setWaiting(true);
    setMessage("");
    try {
      const result = await privateAction(
        action === "check" ? { action } : { action, key: o.key },
      );
      if (action === "check") {
        setMessage(
          result.serviceable
            ? "Delhivery confirmed prepaid service for PIN 122003. No shipment created."
            : "Unable to confirm service.",
        );
        return;
      }
      if (action === "destination") {
        setMessage(
          result.serviceable
            ? "Delhivery serves this PIN for " +
                result.paymentMode +
                ". No shipment created."
            : "Could not confirm service for this order.",
        );
        return;
      }
      if (result.pdf)
        downloadFile(
          new Blob(
            [Uint8Array.from(atob(result.pdf), (c) => c.charCodeAt(0))],
            { type: "application/pdf" },
          ),
          "label-" + o.id + ".pdf",
        );
      else setMessage("Booked. Check pickup status below.");
    } catch (err) {
      setMessage(
        err.name === "Error"
          ? err.message
          : "Check the order and Delhivery One before retrying.",
      );
    } finally {
      setWaiting(false);
    }
  }
  if (!s && (o.tracking || !["Confirmed", "Packing"].includes(o.status)))
    return null;
  return (
    <div className="piece noPrint">
      <h3>Delhivery One</h3>
      {shippingReady && (
        <button
          type="button"
          disabled={busy || waiting}
          onClick={() => send("check")}
        >
          Check Delhivery connection
        </button>
      )}
      {s ? (
        <>
          <p role="status">
            {s.state} · {when(s.updated, true)}
          </p>
          {s.pickup && (
            <p>
              Pickup{" "}
              {s.pickup === "review"
                ? "needs review in Delhivery One"
                : s.pickup}{" "}
              {s.pickupDate}
              {s.pickup === "scheduled" &&
                s.pickupTime === pickupWindow.time &&
                " · Requested " + pickupWindow.label}
            </p>
          )}
          {!o.tracking && (
            <small>
              Do not rebook. If booking stalls, check the order ID in Delhivery
              One.
            </small>
          )}
          {o.tracking && !s.terminal && (
            <button disabled={waiting || busy} onClick={() => send("label")}>
              Download label
            </button>
          )}
        </>
      ) : (
        <>
          <p>
            {o.method === "upi"
              ? "Prepaid · ₹0 to collect"
              : "COD · " + cash(o.bill.total) + " to collect"}
          </p>
          <p>
            {seller} · {flyer.mode} · 1 {flyer.type} · {flyer.grams} g ·{" "}
            {flyer.length} × {flyer.width} × {flyer.height} cm
          </p>
          {shippingReady && <p>Preferred pickup · {pickupWindow.label}</p>}
          {shippingReady && (
            <button
              type="button"
              disabled={busy || waiting}
              onClick={() => send("destination")}
            >
              Check delivery PIN
            </button>
          )}
          {enabled && !codBlocked && (
            <small>
              Start Shipment books a real parcel and requests pickup. Delhivery
              supplies the tracking number automatically. Pack the parcel and
              check your wallet balance first.
            </small>
          )}
          <button
            type="button"
            className="gold"
            disabled={
              busy ||
              waiting ||
              !enabled ||
              codBlocked ||
              reviewPending(o) ||
              (o.method === "upi" && !o.paidAt)
            }
            onClick={() => send("start")}
          >
            {waiting ? "Booking…" : "Start Shipment"}
          </button>
          {enabled && codBlocked && <small>COD booking is off.</small>}
          {!enabled && (
            <small>
              Live booking is off. You can still check the connection.
            </small>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}

function OrderPanel({ o }) {
  const { save, busy, expenses, open, sandbox } = useAdmin(),
    cost = expenses.find((e) => e.order === o),
    s = o.shipping;
  const act = (action, fields = {}) =>
    save(
      "status",
      { id: o.id, key: o.key, version: o.version || 0, action, ...fields },
      "Order updated",
      false,
    );
  const [note, set] = useState(o.note || "");
  return (
    <Modal title="Order details">
      <div className="bar">
        <Tag value={o.status} />
        <OrderReceipt order={o} sample={!!sandbox} />
      </div>
      <h3 className="long">{o.id}</h3>
      {o.method === "upi" && <UPIReview o={o} act={act} busy={busy} />}
      {reviewPending(o) && (
        <div className="piece reviewBox">
          <h3>Cancellation requested</h3>
          <small>{when(o.cancelRequested, true)}</small>
          <p>
            Fulfillment is on hold. Approve to cancel this order or decline to
            resume fulfillment. The customer will see your decision in Your
            orders.
          </p>
          <div className="tools">
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                confirm("Approve this request and cancel the order?") &&
                act("approve")
              }
            >
              Approve cancellation
            </button>
            <button
              disabled={busy}
              onClick={() =>
                confirm("Decline the request and resume fulfillment?") &&
                act("decline")
              }
            >
              Decline request
            </button>
          </div>
        </div>
      )}
      <small>
        {when(o.created, true)} ·{" "}
        {o.method === "upi"
          ? "UPI"
          : o.method === "cod"
            ? "Cash on delivery"
            : "Online payment"}
      </small>
      <div className="piece">
        <h3>Deliver to</h3>
        <b>{s.name}</b>
        <p>
          {s.address}, {s.city}, {s.state} {s.pin}
        </p>
        <a href={"tel:" + s.phone}>{s.phone}</a> ·{" "}
        <a href={"mailto:" + encodeURIComponent(o.email)}>{o.email}</a>
      </div>
      <div className="piece">
        {o.items.map((i) => (
          <div className="line" key={i.id + ":" + i.size}>
            <Artwork src={originalItem(i).img} alt="" />
            <span>
              {originalItem(i).name}
              <small>
                {i.designNumber && <strong>Model #{i.designNumber} · </strong>}
                {i.size ? i.size + " cm · " : ""}
                {cash(i.unit)} × {i.qty}
              </small>
            </span>
            <b>{cash(i.unit * i.qty)}</b>
          </div>
        ))}
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{cash(o.bill.subtotal)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{cash(o.bill.shipping)}</dd>
          </div>
          {!!o.bill.codFee && (
            <div>
              <dt>COD convenience fee</dt>
              <dd>{cash(o.bill.codFee)}</dd>
            </div>
          )}
          {!!o.bill.discount && (
            <div>
              <dt>Discount · {o.code}</dt>
              <dd>−{cash(o.bill.discount)}</dd>
            </div>
          )}
          <div>
            <dt>
              <b>Total</b>
            </dt>
            <dd>{cash(o.bill.total)}</dd>
          </div>
        </dl>
      </div>
      {cost && (
        <button
          className="orderCost"
          onClick={() => open({ type: "delivery", key: keyOf(o) })}
        >
          <Truck />
          Store delivery cost ·{" "}
          {cost.voided ? "Excluded" : valueINR(cost.paise)}
          <ChevronRight />
        </button>
      )}
      {hosted && !sandbox && <ShippingPanel key={o.key} o={o} busy={busy} />}
      <div className="piece">
        <h3>Order history</h3>
        {Object.entries({
          [o.method === "upi" ? "Order placed" : "Confirmed"]: o.created,
          ...(o.cancelRequested && {
            "Cancellation requested": o.cancelRequested,
          }),
          ...(o.cancelDeclined && {
            "Cancellation declined": o.cancelDeclined,
          }),
          ...(o.cancelApproved && {
            "Cancellation approved": o.cancelApproved,
          }),
          ...o.history,
          ...(o.status !== "Payment review" &&
          o.status !== "Confirmed" &&
          !o.history?.[o.status]
            ? { [o.status]: null }
            : {}),
        })
          .sort((a, b) => (a[1] || Infinity) - (b[1] || Infinity))
          .map(([stage, at]) => (
            <div className="stage" key={stage}>
              <CheckCircle2 />
              {stage}
              <small>{at ? when(at, true) : "Time unavailable"}</small>
            </div>
          ))}
        {o.carrier && (
          <p>
            {o.carrier} · Tracking number (AWB) {o.tracking}
          </p>
        )}
        <div className="tools noPrint">
          {!o.shipment &&
            !reviewPending(o) &&
            transitions(o.status)
              .filter((t) => !hosted || sandbox || t === "Cancelled")
              .map((t) => (
                <button
                  key={t}
                  disabled={busy}
                  className={
                    ["Cancelled", "Returned"].includes(t) ? "danger" : "gold"
                  }
                  onClick={() => {
                    if (
                      confirm(
                        "Change this order to " +
                          t +
                          "? This updates the customer’s tracking view.",
                      )
                    )
                      act("status", { status: t });
                  }}
                >
                  {t === "Cancelled" ? "Cancel order" : "Mark " + t}
                </button>
              ))}
        </div>
      </div>
      <div className="piece">
        <h3>Payment record</h3>
        <p>
          {paid(o)
            ? "Collected " +
              cash(o.bill.total) +
              (o.paidAt ? " · " + when(o.paidAt, true) : "")
            : ["Cancelled", "Returned"].includes(o.status)
              ? "No payment collected"
              : awaitingUPI(o)
                ? "UPI payment unverified"
                : o.shipment && o.status === "Delivered"
                  ? "COD delivered · confirm bank settlement"
                  : "Awaiting collection"}
        </p>
        {Object.values(o.refunds || {}).map((r) => (
          <p key={r.at}>
            Refund · {cash(r.amount)} · {when(r.at, true)}
          </p>
        ))}
        {paid(o) && <b>Net collected · {cash(collected(o))}</b>}
        {!paid(o) && o.status === "Delivered" && (
          <button
            disabled={busy}
            className="gold noPrint"
            onClick={() => {
              if (
                confirm(
                  "Confirm you received " + cash(o.bill.total) + " in full?",
                )
              )
                act("collect");
            }}
          >
            {o.shipment ? "Confirm COD settlement" : "Record cash collected"}
          </button>
        )}
      </div>
      <form
        className="piece noPrint"
        onSubmit={(e) => {
          e.preventDefault();
          act("note", { note });
        }}
      >
        <label className="field">
          Private team notes
          <textarea
            rows={3}
            maxLength={1500}
            value={note}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button disabled={busy}>Save notes</button>
      </form>
    </Modal>
  );
}
async function compress(file) {
  if (
    !["image/webp", "image/png", "image/jpeg"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Choose a PNG, JPEG or WebP up to 10 MB.");
  const bitmap = await createImageBitmap(file);
  for (const width of [960, 740, 560, 400]) {
    const scale = Math.min(1, width / Math.max(bitmap.width, bitmap.height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/webp", 0.88);
    if (data.startsWith("data:image/webp;") && data.length <= 256000) {
      bitmap.close();
      return data;
    }
  }
  bitmap.close();
  throw Error("Try a smaller image or upload from Chrome.");
}
function Stickers() {
  const { open } = useAdmin(),
    [q, set] = useState(""),
    [status, pick] = useState("Catalog"),
    [category, choose] = useState("");
  useEffect(() => {
    if (category && !categories.includes(category)) choose("");
  }, [category, categories]);
  const rows = catalog.filter(
    (p) =>
      (status === "Catalog" ? p.state !== "Deleted" : p.state === status) &&
      (!category || p.tags.includes(category)) &&
      matchesSticker(q, p),
  );
  return (
    <>
      <Title
        name="Stickers"
        description={rows.length + " designs · Printed to order"}
      >
        <button onClick={() => open({ type: "categories" })}>
          <Pencil />
          Manage categories
        </button>
        <button className="gold" onClick={() => open({ type: "sticker" })}>
          <Plus />
          Add sticker
        </button>
      </Title>
      <div className="tools filters">
        <Find q={q} set={set} placeholder="Sticker or model #" />
        <select
          aria-label="Availability"
          value={status}
          onChange={(e) => pick(e.target.value)}
        >
          {["Catalog", "Live", "Hidden", "Sold out", "Deleted"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="products">
        {rows.map((p) => (
          <button key={p.id} onClick={() => open({ type: "sticker", p })}>
            <div>
              <Artwork src={p.img} alt="" />
              <Tag value={p.state} />
            </div>
            <span>
              <b>{p.name}</b>
              <Pencil />
            </span>
            <small>
              {p.designNumber
                ? "Model #" + p.designNumber + " · "
                : "Unnumbered · "}
              {!p.defaultSize
                ? "One price"
                : p.sizes.length === 1
                  ? p.sizes[0] + " cm"
                  : p.sizes.length + " sizes"}{" "}
              · {p.sizes.length > 1 ? "From " : ""}
              {cash(Math.min(...Object.values(p.prices)))}
            </small>
          </button>
        ))}
      </div>
      {!rows.length && <Empty>No matching stickers.</Empty>}
    </>
  );
}
function CategoryEditor() {
  const { save, busy } = useAdmin();
  const [base] = useState(categoryList);
  const [entries, set] = useState(base.entries);
  const [name, rename] = useState("");
  const [error, fail] = useState("");
  function update(id, patch) {
    set(entries.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    fail("");
  }
  function add() {
    if (!name.trim()) return fail("Enter a category name.");
    set([...entries, { id: "c-" + crypto.randomUUID(), name: name.trim() }]);
    rename("");
    fail("");
  }
  function submit(e) {
    e.preventDefault();
    const value = {
      entries: name.trim()
        ? [...entries, { id: "c-" + crypto.randomUUID(), name: name.trim() }]
        : entries,
    };
    save(
      "config",
      { type: "categories", value, revision: base.revision },
      "Categories updated",
    );
  }
  return (
    <Modal title="Manage categories">
      <p>
        Rename a category to update its stickers. Hiding it keeps the stickers
        for sale and preserves their assignments.
      </p>
      <form onSubmit={submit}>
        <div className="categoryRow newCategory">
          <label className="field">
            New category
            <input
              placeholder="e.g. Travel & Places"
              maxLength={32}
              value={name}
              onChange={(e) => rename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
          </label>
          <button type="button" onClick={add}>
            <Plus />
            Add
          </button>
        </div>
        {entries.map((c, i) => (
          <div className="categoryRow" key={c.id}>
            <input
              aria-label={"Category " + (i + 1)}
              required
              maxLength={32}
              value={c.name}
              onChange={(e) => update(c.id, { name: e.target.value })}
            />
            {c.id.startsWith("c-") &&
            !base.entries.some((item) => item.id === c.id) ? (
              <button
                type="button"
                onClick={() => set(entries.filter((t) => t !== c))}
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                aria-pressed={!c.hidden}
                onClick={() => update(c.id, { hidden: !c.hidden })}
              >
                {c.hidden ? "Show" : "Hide"}
              </button>
            )}
          </div>
        ))}
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          <button className="gold" disabled={busy}>
            Save categories
          </button>
        </div>
      </form>
    </Modal>
  );
}

function StickerEditor({ p }) {
  const { save, busy } = useAdmin(),
    [art, replace] = useState(""),
    [pending, wait] = useState(false),
    [msg, err] = useState(""),
    [tags, pick] = useState(p?.tagIds || []),
    [rows, setRows] = useState(() =>
      (p?.sizes || []).filter(Boolean).map((size) => ({
        key: String(size),
        size,
        price: p?.prices[size] ?? "",
      })),
    ),
    [preferred, prefer] = useState(String(p?.defaultSize ?? 0)),
    [singlePrice, setSinglePrice] = useState(p?.prices[0] ?? "");
  const allTags = [
    ...categoryList.entries.filter((c) => !c.hidden || tags.includes(c.id)),
    ...collections
      .filter((t) => !categories.includes(t))
      .map((name) => ({ id: name, name })),
  ];
  function changeRow(row, patch) {
    err("");
    setRows(rows.map((r) => (r === row ? { ...r, ...patch } : r)));
  }
  function removeRow(row) {
    const remaining = rows.filter((r) => r !== row);
    setRows(remaining);
    if (!remaining.length) setSinglePrice(row.price);
    else if (preferred === row.key) prefer(remaining[0].key);
    err("");
  }
  const write = (value, art) =>
    save(
      "config",
      { type: "stickers", value, art, revision: p?.revision || 0 },
      "Catalog updated",
    );
  function submit(e) {
    e.preventDefault();
    const data = info(e);
    if (
      catalog.some(
        (s) => s.id !== p?.id && s.designNumber === data.designNumber,
      )
    )
      return err(
        "Model #" +
          data.designNumber +
          " is already in use. Choose a different number.",
      );
    if (!art && !p) return err("Choose your sticker artwork.");
    if (!tags.length) return err("Select a category or collection.");
    if (new Set(rows.map((r) => Number(r.size))).size !== rows.length)
      return err("Each size must be different.");
    const id = p?.id || "s" + crypto.randomUUID();
    const img = art ? "art:" + crypto.randomUUID() : p.img;
    write(
      {
        ...data,
        id,
        img,
        tagIds: tags,
        prices: !rows.length
          ? { 0: Number(singlePrice) }
          : Object.fromEntries(
              rows.map((r) => [Number(r.size), Number(r.price)]),
            ),
        defaultSize: !rows.length
          ? 0
          : Number(rows.find((r) => r.key === preferred).size),
      },
      art,
    );
  }
  return (
    <Modal title={p ? "Edit sticker" : "Add sticker"}>
      <form onSubmit={submit}>
        <label className="upload">
          {art || p ? (
            <Artwork src={art || p.img} alt="Artwork preview" />
          ) : (
            <Upload />
          )}
          <span>
            {pending
              ? "Optimizing…"
              : p || art
                ? "Replace artwork"
                : "Upload artwork"}
            <small>PNG, WebP or JPEG · Up to 10 MB</small>
          </span>
          <input
            aria-label="Artwork"
            type="file"
            disabled={pending}
            accept="image/webp,image/png,image/jpeg"
            onChange={async (e) => {
              const file = e.target.files[0];
              if (!file) return;
              wait(true);
              err("");
              try {
                replace(await compress(file));
              } catch (e) {
                err(e.message);
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        <Field
          title="Model number"
          name="designNumber"
          type="text"
          inputMode="numeric"
          pattern="[1-9][0-9]{0,8}"
          maxLength={9}
          placeholder="e.g. 27"
          defaultValue={p?.designNumber || ""}
        />
        <Field
          title="Sticker name"
          name="name"
          defaultValue={p?.name}
          maxLength={80}
        />
        <label className="field">
          Description
          <textarea
            name="description"
            defaultValue={p?.description}
            maxLength={500}
            required
            rows="3"
          />
        </label>
        {!rows.length ? (
          <>
            <Field
              title="Price (₹)"
              name="singlePrice"
              type="number"
              min="1"
              max="100000"
              value={singlePrice}
              onChange={(e) => setSinglePrice(e.target.value)}
            />
            <small>Size is optional. Leave it out to sell at one price.</small>
          </>
        ) : (
          <>
            <h3>Price by size</h3>
            <small>Choose the default size customers see first.</small>
          </>
        )}
        <div className="sizeRows">
          {rows.map((row, i) => (
            <div className="sizeRow" key={row.key}>
              <label className="field">
                Size (cm)
                <input
                  aria-label={"Size " + (i + 1) + " in cm"}
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={row.size}
                  onChange={(e) => changeRow(row, { size: e.target.value })}
                />
              </label>
              <label className="field">
                Price (₹)
                <input
                  name={row.key}
                  aria-label={"Price " + (i + 1) + " in rupees"}
                  type="number"
                  required
                  min="1"
                  max="100000"
                  value={row.price}
                  onChange={(e) => changeRow(row, { price: e.target.value })}
                />
              </label>
              <label className="field primarySize">
                Default
                <input
                  type="radio"
                  name="default"
                  aria-label={"Default size " + (i + 1)}
                  checked={row.key === preferred}
                  onChange={() => prefer(row.key)}
                />
              </label>
              <button
                className="icon"
                type="button"
                aria-label={"Remove size " + (i + 1)}
                onClick={() => removeRow(row)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            const key = crypto.randomUUID();
            if (!rows.length) prefer(key);
            setRows([
              ...rows,
              { key, size: "", price: rows.length ? "" : singlePrice },
            ]);
          }}
        >
          <Plus />
          Add size
        </button>
        <h3>Categories & collections</h3>
        <div className="chips">
          {allTags.map(({ id: t, name, hidden }) => (
            <button
              key={t}
              type="button"
              aria-pressed={tags.includes(t)}
              onClick={() =>
                pick(
                  tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t],
                )
              }
            >
              {name}
              {hidden ? " (hidden)" : ""}
            </button>
          ))}
        </div>
        <label className="field">
          Availability
          <select
            name="state"
            defaultValue={
              p?.state === "Deleted" ? "Hidden" : p?.state || "Live"
            }
          >
            <option>Live</option>
            <option>Hidden</option>
            <option>Sold out</option>
          </select>
        </label>
        <small>
          Only live stickers can be ordered. Deleting removes the listing and
          preserves existing order records.
        </small>
        {msg && <p role="alert">{msg}</p>}
        <div className="tools">
          <button disabled={busy || pending} className="gold">
            {p?.state === "Deleted" ? "Restore sticker" : "Save sticker"}
          </button>
          {p && p.state !== "Deleted" && (
            <button
              disabled={busy}
              type="button"
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    "Remove " +
                      p.name +
                      " from the store? You can restore it from Deleted.",
                  )
                )
                  write({ ...p, state: "Deleted" });
              }}
            >
              <Trash2 />
              Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
function Coupons() {
  const { open, save, busy } = useAdmin();
  return (
    <>
      <Title
        name="Coupons"
        description="Manage checkout discounts and expiry dates."
      >
        <button className="gold" onClick={() => open({ type: "coupon" })}>
          <Plus />
          New coupon
        </button>
      </Title>
      <section className="box">
        {Object.values(coupons).map((c) => (
          <div className="coupon" key={c.code}>
            <TicketPercent />
            <div>
              <b>{c.code}</b>
              <small>
                {c.kind === "flat" ? cash(c.amount) : c.amount + "%"} off ·{" "}
                {c.minimum ? cash(c.minimum) + " minimum" : "No minimum"} ·{" "}
                {c.expires ? "Ends " + when(c.expires - 1) : "No expiry"}
              </small>
            </div>
            <Tag
              value={
                !c.enabled
                  ? "Disabled"
                  : available(c.code)
                    ? "Active"
                    : "Expired"
              }
            />
            <button
              disabled={busy}
              onClick={() =>
                save(
                  "config",
                  {
                    type: "discounts",
                    value: { ...c, enabled: !c.enabled },
                    revision: c.revision || 0,
                  },
                  "Coupon updated",
                )
              }
            >
              {c.enabled ? "Disable" : "Enable"}
            </button>
            <Icon
              icon={Pencil}
              label={"Edit " + c.code}
              onClick={() => open({ type: "coupon", c })}
            />
          </div>
        ))}
      </section>
      <p className="foot">
        Choose the featured homepage offer in Shipping & store settings. Only
        one code applies per order.
      </p>
    </>
  );
}
function CouponEditor({ c }) {
  const { busy, save } = useAdmin(),
    [kind, set] = useState(c?.kind || "percent");
  function submit(e) {
    e.preventDefault();
    const b = info(e),
      code = b.code.toUpperCase();
    if (!c && coupons[code]) return alert("That code already exists.");
    save(
      "config",
      {
        type: "discounts",
        revision: c?.revision || 0,
        value: {
          kind,
          code,
          amount: +b.amount,
          enabled: !!b.enabled,
          minimum: +b.minimum,
          expires: b.end ? Date.parse(b.end + "T00:00:00+05:30") + 86400000 : 0,
        },
      },
      "Coupon saved",
    );
  }
  return (
    <Modal title={c ? "Edit coupon" : "New coupon"}>
      <form onSubmit={submit}>
        <Field
          title="Code"
          name="code"
          readOnly={!!c}
          defaultValue={c?.code}
          pattern="[a-zA-Z][a-zA-Z0-9_\-]{2,24}"
          placeholder="WELCOME10"
        />
        <small>
          Use 3–25 letters, numbers, dashes or underscores. Start with a letter.
        </small>
        <label className="field">
          Discount type
          <select value={kind} onChange={(e) => set(e.target.value)}>
            <option value="percent">Percentage</option>
            <option value="flat">Fixed amount</option>
          </select>
        </label>
        <div className="two">
          <Field
            title={kind === "percent" ? "Percentage off" : "Amount off · ₹"}
            name="amount"
            type="number"
            min="1"
            max={kind === "percent" ? 100 : 100000}
            defaultValue={c?.amount}
          />
          <Field
            title="Minimum subtotal · ₹"
            name="minimum"
            type="number"
            min="0"
            max="100000"
            defaultValue={c?.minimum || 0}
          />
        </div>
        <Field
          title="Valid through (IST) · optional"
          name="end"
          type="date"
          required={false}
          defaultValue={c?.expires ? dateKey(c.expires - 1) : ""}
        />
        <label className="check">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={c?.enabled ?? true}
          />
          Enable this coupon
        </label>
        <button disabled={busy} className="gold">
          Save coupon
        </button>
      </form>
    </Modal>
  );
}
function StorefrontEditor() {
  const { save, busy, sandbox } = useAdmin();
  const [base, setBase] = useState(() => ({ ...settings }));
  const [content, setContent] = useState(() => publicCopy(base));
  const live = catalog.filter((p) => p.state === "Live");
  const initial = homePicks.map((p) => p.id);
  const chosen = content.picks || initial;
  const groups = content.groups || edits;
  function changeGroup(i, patch) {
    update(
      "groups",
      groups.map((g, j) => (i === j ? { ...g, ...patch } : g)),
    );
  }

  const [error, fail] = useState("");
  function update(name, value) {
    setContent((prev) => ({ ...prev, [name]: value }));
    fail("");
  }
  const launch = hosted && !sandbox && !base.revision;
  const stale = (base.revision || 0) !== (settings.revision || 0);
  async function submit(e) {
    e.preventDefault();
    try {
      const storefront = parseStorefront(content);
      if (
        storefront.groups?.some((g) =>
          categories.some((c) => c.toLowerCase() === g.name.toLowerCase()),
        )
      )
        throw Error(
          "Choose a collection name different from a sticker category.",
        );
      if (
        storefront.picks &&
        storefront.picks.some((id) => !live.some((p) => p.id === id))
      )
        throw Error("Replace unavailable homepage designs before saving.");
      const value = {
        ...base,
        ...(launch ? { threshold: 220, days: "3–4" } : {}),
        storefront,
      };
      const revision = base.revision || 0;
      if (
        await save(
          "config",
          { type: "delivery", value, revision },
          "Storefront saved",
        )
      ) {
        setBase({ ...value, revision: revision + 1 });
        setContent(storefront);
        fail("");
      }
    } catch (e) {
      fail(e.message);
    }
  }
  function field(name) {
    const [label, , max] = fields[name];
    const Input = max > 110 ? "textarea" : "input";
    return (
      <label key={name} className="field">
        {label}
        <Input
          name={name}
          type={
            name === "email"
              ? "email"
              : name === "phone" || name === "second"
                ? "tel"
                : "text"
          }
          required={name !== "second"}
          maxLength={max}
          rows={max > 400 ? 5 : 3}
          value={content[name]}
          onChange={(e) => update(name, e.target.value)}
        />
      </label>
    );
  }
  return (
    <>
      <Title
        name="Storefront"
        description="Manage the public website. Saved changes appear for everyone."
      />
      <form className="box settings siteEditor" onSubmit={submit}>
        <h2>Contact & WhatsApp</h2>
        <p>
          Use public business details only. The first number receives WhatsApp
          chats.
        </p>
        {field("email")}
        <div className="two">
          {field("phone")}
          {field("second")}
        </div>
        <label className="check">
          <input
            name="chat"
            type="checkbox"
            checked={content.chat}
            onChange={(e) => update("chat", e.target.checked)}
          />{" "}
          Show floating WhatsApp button
        </label>
        {field("greeting")}
        <h2>Homepage</h2>
        <div className="two">
          {field("title")}
          {field("accent")}
        </div>
        {field("tagline")}
        {field("action")}
        <h3>Featured stickers</h3>
        <p>
          Choose five distinct live designs. The same set appears on the About
          page.
        </p>
        {chosen.map((id, i) => {
          const item = live.find((p) => p.id === id);
          return (
            <label className="heroChoice" key={i}>
              {item ? <Artwork src={item.img} alt="" /> : <span />}
              <span>
                Position {i + 1}
                <select
                  value={id}
                  onChange={(e) =>
                    update(
                      "picks",
                      chosen.map((v, j) => (j === i ? e.target.value : v)),
                    )
                  }
                >
                  {!item && <option value={id}>Choose a live design</option>}
                  {live.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.designNumber ? "#" + p.designNumber + " · " : ""}
                      {p.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          );
        })}
        <h2>Collections</h2>
        <p>
          Choose designs for the About page and the Collections menu. The first
          two selected designs form each cover. Empty collections stay hidden.
        </p>
        {groups.map((group, i) => (
          <details className="editGroup" key={i}>
            <summary>
              {group.name} ·{" "}
              {live.filter((p) => group.ids.includes(p.id)).length} designs
            </summary>
            <label className="field">
              Collection name
              <input
                maxLength={32}
                name={"group" + i}
                value={group.name}
                onChange={(e) => changeGroup(i, { name: e.target.value })}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={group.enabled !== false}
                onChange={(e) => changeGroup(i, { enabled: e.target.checked })}
              />{" "}
              Show collection
            </label>
            <div className="editChoices">
              {live.map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={group.ids.includes(p.id)}
                    onChange={(e) =>
                      changeGroup(i, {
                        ids: e.target.checked
                          ? [...group.ids, p.id]
                          : group.ids.filter((id) => id !== p.id),
                      })
                    }
                  />
                  {p.designNumber ? "#" + p.designNumber + " · " : ""}
                  {p.name}
                </label>
              ))}
            </div>
          </details>
        ))}
        <h2>About Stickiverse</h2>
        <div className="two">
          {field("aboutTitle")}
          {field("aboutAccent")}
        </div>
        {field("story")}
        {field("footer")}
        <h2>Product details</h2>
        {field("material")}
        <div className="two">
          {field("waterproof")}
          {field("fade")}
        </div>
        <h2>Support & policies</h2>
        {field("support")}
        {field("returns")}
        {field("care")}
        {field("privacy")}
        <p>
          Manage rates and delivery estimates in{" "}
          <a href="#/shipping">Shipping</a>.
        </p>
        {launch && (
          <p role="status">
            This first save will also activate free delivery above ₹219 and a
            3–4 day estimate. Standard delivery stays ₹40.
          </p>
        )}
        {stale && (
          <p role="alert">Settings changed elsewhere. Reload before saving.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="gold" disabled={busy || stale}>
          {busy ? "Saving…" : "Save storefront"}
        </button>
      </form>
    </>
  );
}

function Shipping() {
  const { save, busy, sandbox } = useAdmin(),
    proposed = hosted && !sandbox && !settings.revision,
    [draft, set] = useState(() =>
      proposed ? { ...settings, threshold: 220, days: "3–4" } : { ...settings },
    );
  function submit(e) {
    e.preventDefault();
    const b = info(e);
    const value = {
      ...b,
      ...(draft.storefront ? { storefront: draft.storefront } : {}),
      fee: +b.fee,
      threshold: +b.threshold,
      deliveryCost: +b.deliveryCost,
    };
    if (+b.minDays > +b.maxDays)
      return alert("Check the minimum and maximum delivery times.");
    value.days =
      b.minDays === b.maxDays ? b.minDays : b.minDays + "–" + b.maxDays;
    save(
      "config",
      { type: "delivery", value, revision: draft.revision || 0 },
      "Store settings saved",
    ).then((ok) => {
      if (ok) set({ ...value, revision: (draft.revision || 0) + 1 });
    });
  }
  const days = draft.days.split(/[–-]/);
  return (
    <>
      <Title
        name="Shipping & store"
        description="Updates apply to new checkouts across India."
      />
      <form onSubmit={submit} className="box settings">
        <h2>Delivery rates</h2>
        {proposed && (
          <p role="status">
            Launch rates are ready to save. Free delivery above ₹219 and
            estimated delivery in 3–4 days apply to new orders after saving.
          </p>
        )}
        <div className="two">
          <Field
            title="Standard charge · ₹"
            name="fee"
            type="number"
            defaultValue={draft.fee}
            min={0}
            max={100000}
          />
          <Field
            title="Free shipping from · ₹"
            name="threshold"
            type="number"
            defaultValue={draft.threshold}
            min={0}
            max={100000}
          />
        </div>
        <small>
          The threshold uses the subtotal before discounts. Set either amount to
          zero for free delivery on all orders.
        </small>
        <Field
          title="Store cost per free delivery · ₹"
          name="deliveryCost"
          type="number"
          min={0}
          max={100000}
          defaultValue={draft.deliveryCost}
        />
        <small>
          Each confirmed free-delivery order creates one editable Shipping
          expense at this rate. Set it to zero to stop automatic entries. Rate
          changes apply to new orders only.
        </small>
        <div className="two">
          <Field
            title="Minimum delivery days"
            name="minDays"
            type="number"
            defaultValue={days[0]}
            min="1"
            max="99"
          />
          <Field
            title="Maximum delivery days"
            name="maxDays"
            type="number"
            defaultValue={days.at(-1)}
            min="1"
            max="99"
          />
        </div>
        <h2>Storefront promotion</h2>
        <label className="field">
          Featured coupon
          <select name="promo" defaultValue={draft.promo}>
            <option value="">No promotion</option>
            {Object.keys(coupons).map((k) => (
              <option key={k} value={k}>
                {k}
                {!available(k) ? " · inactive" : ""}
              </option>
            ))}
          </select>
        </label>
        <p>
          Inactive coupons are hidden automatically. Codes shown here are
          public.
        </p>
        <button className="gold" disabled={busy}>
          Save settings
        </button>
      </form>
    </>
  );
}
function Customers() {
  const { orders, open } = useAdmin(),
    [q, set] = useState("");
  const customers = Object.values(Object.groupBy(orders, (o) => o.email))
    .map((rows) => ({
      ...rows[0].shipping,
      count: rows.length,
      total: summary(rows).collected,
      last: rows[0].created,
    }))
    .filter((c) => match(q, c.name, c.email, c.phone, c.city));
  return (
    <>
      <Title
        name="Customers"
        description={
          customers.length + " checkout email addresses · grouped by email"
        }
      >
        <Find q={q} set={set} placeholder="Search customers" />
      </Title>
      <section className="box">
        {customers.length ? (
          customers.map((c) => (
            <button
              className="customer"
              key={c.email}
              onClick={() => open({ type: "customer", email: c.email })}
            >
              <i>{initials(c.name)}</i>
              <span>
                {c.name}
                <small>{c.email}</small>
              </span>
              <span>
                {c.count} orders<small>{when(c.last)}</small>
              </span>
              <b>
                {cash(c.total)}
                <small>Net collected</small>
              </b>
              <ChevronRight />
            </button>
          ))
        ) : (
          <Empty>No matching customers.</Empty>
        )}
      </section>
    </>
  );
}
function CustomerPanel({ email }) {
  const { orders } = useAdmin(),
    rows = orders.filter((o) => o.email === email),
    s = rows[0].shipping;
  return (
    <Modal title={s.name}>
      <p>
        {s.email} · {s.phone}
      </p>
      <p>
        {s.city}, {s.state}
      </p>
      <h3>Order history</h3>
      <OrderTable compact rows={rows} />
    </Modal>
  );
}
function Messages() {
  const { messages, busy, save } = useAdmin(),
    [tab, set] = useState("Open"),
    [q, search] = useState("");
  const rows = messages.filter(
    (m) =>
      !!m.closed === (tab === "Resolved") &&
      match(q, m.name, m.email, m.message),
  );
  return (
    <>
      <Title name="Inbox" description="Contact requests from the store">
        <Find q={q} set={search} placeholder="Search messages" />
      </Title>
      <div className="chips filters">
        {["Open", "Resolved"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {rows.length ? (
        rows.map((m) => (
          <section className="box message" key={m.id}>
            <div className="bar">
              <b>{m.name}</b>
              <small>{when(m.created, true)}</small>
            </div>
            <small>{m.email}</small>
            <p>{m.message}</p>
            <div className="tools">
              <a
                className="button"
                href={
                  "mailto:" +
                  encodeURIComponent(m.email) +
                  "?subject=Stickiverse"
                }
              >
                <Mail />
                Reply by email
              </a>
              <button
                className="gold"
                disabled={busy}
                onClick={() =>
                  save(
                    "message",
                    { id: m.id, closed: !m.closed },
                    "Message updated",
                  )
                }
              >
                {m.closed ? "Reopen" : "Mark resolved"}
              </button>
            </div>
          </section>
        ))
      ) : (
        <Empty>No messages here.</Empty>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  preview ? <Preview /> : <App />,
);
