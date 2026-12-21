import React, {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  UserRound,
  ShoppingBag,
  Heart,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  Truck,
  ShieldCheck,
  Headphones,
  Check,
  Droplets,
  Layers,
  Package,
  Copy,
  ZoomIn,
  SlidersHorizontal,
  ArrowLeft,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/full.css";
import "./style.css";
import {
  categories,
  collections,
  products,
  find,
  sizes,
  price,
  totals,
} from "./catalog";
import { Star, Logo, Hero, shop } from "./art";
const ctx = createContext();
const useStore = () => useContext(ctx);
const money = (n) => "₹" + n.toLocaleString("en-IN");
const product = (id) => "#/product/" + id;
const sumQty = (items) => items.reduce((s, i) => s + i.qty, 0);
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? f;
  } catch {
    return f;
  }
};
function useSaved(key, initial) {
  const [value, set] = useState(() => read(key, initial));
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [value]);
  return [value, set];
}

const hosted = import.meta.env.MODE === "firebase";
const cloud = () => import("./firebase");
function useSubscription(start, dependencies) {
  useEffect(() => {
    if (!hosted || !start) return;
    let active = true,
      release;
    cloud()
      .then((service) => start(service))
      .then((stop) => {
        if (!active) stop?.();
        else release = stop;
      })
      .catch(() => {});
    return () => {
      active = false;
      release?.();
    };
  }, dependencies);
}
async function api(endpoint, body) {
  if (hosted) return (await cloud()).firebaseApi(endpoint, body);

  const res = await fetch(
    "/api/" + endpoint,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await res.json();
  if (!res.ok)
    throw Error(data.error || "Something went wrong. Please try again.");
  return data;
}
function Icon({ icon: Icon, label, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={"ico " + (props.className || "")}
    >
      <Icon />
      {children}
    </button>
  );
}
function Header() {
  const { page, cart, wish, open, user } = useStore();
  const [drop, setDrop] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    const outside = (e) => {
      if (!ref.current?.contains(e.target) || e.key === "Escape") setDrop("");
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", outside);
    };
  }, []);
  return (
    <header
      onClick={(e) => {
        if (e.target.closest("a")) setDrop("");
      }}
    >
      <div className="wrap nav">
        <Icon
          className="hamb"
          icon={Menu}
          label="Menu"
          onClick={() => open("Menu")}
        />
        <Logo />
        <nav ref={ref}>
          <a className={!page ? "active" : ""} href="#/">
            Home
          </a>
          {["Shop", "Collections"].map((title, i) => (
            <div className="dropdown" key={title}>
              <button
                aria-expanded={drop === title}
                className={page === "shop" && !i ? "active" : ""}
                onClick={() => setDrop(drop === title ? "" : title)}
              >
                {title}
                <ChevronDown size={15} />
              </button>
              {drop === title && (
                <div className="popup">
                  {(i ? collections : ["All Stickers", ...categories]).map(
                    (c) => (
                      <a key={c} href={shop(c === "All Stickers" ? "" : c)}>
                        {c}
                        <ChevronRight size={15} />
                      </a>
                    ),
                  )}
                </div>
              )}
            </div>
          ))}
          <a className={page === "about" ? "active" : ""} href="#/about">
            About
          </a>
          <a className={page === "contact" ? "active" : ""} href="#/contact">
            Contact
          </a>
        </nav>
        <div className="actions">
          <Icon icon={Search} label="Search" onClick={() => open("Search")} />
          <Icon
            className="desk"
            icon={UserRound}
            label={user ? "My account" : "Sign in"}
            onClick={() => open("Account")}
          />
          <Icon
            icon={Heart}
            label="Wishlist"
            className="wishTop"
            onClick={() => open("Wishlist")}
          >
            {!!wish.length && <b>{wish.length}</b>}
          </Icon>
          <Icon
            icon={ShoppingBag}
            label="Shopping bag"
            onClick={() => open("Your Cart")}
          >
            <b>{sumQty(cart)}</b>
          </Icon>
        </div>
      </div>
    </header>
  );
}
function Favorite({ id }) {
  const { wish, setWish } = useStore(),
    has = wish.includes(id);
  return (
    <Icon
      icon={Heart}
      className={"fav " + (has ? "loved" : "")}
      label={has ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={has}
      onClick={() =>
        setWish(has ? wish.filter((x) => x !== id) : [...wish, id])
      }
    />
  );
}
function Card({ p }) {
  const { add } = useStore();
  return (
    <article className="card">
      <div className="cardArt">
        <a href={product(p.id)}>
          <img loading="lazy" src={p.img} alt={p.name + " sticker"} />
        </a>
        <Favorite id={p.id} />
      </div>
      <div className="cardInfo">
        <div>
          <a href={product(p.id)}>{p.name}</a>
          <strong>{money(p.price)}</strong>
        </div>
        <Icon
          icon={Plus}
          className="quick"
          label={"Add " + p.name + " to cart"}
          onClick={() => add(p.id)}
        />
      </div>
    </article>
  );
}
function Grid({ items }) {
  return (
    <div className="grid">
      {items.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  );
}
function Showcase({
  title = "Bestsellers",
  items = products.filter((p) => p.tags.includes(title)),
  link = title,
}) {
  const track = useRef();
  function move(dir) {
    const t = track.current,
      max = t.scrollWidth - t.clientWidth;
    t.scrollTo({
      left:
        dir === 1 && t.scrollLeft >= max - 2
          ? 0
          : dir === -1 && t.scrollLeft <= 2
            ? max
            : t.scrollLeft +
              dir * (t.children[1].offsetLeft - t.children[0].offsetLeft),
      behavior: "smooth",
    });
  }
  return (
    <section className="showcase wrap">
      <div className="sectionTitle">
        <h2>
          <Star />
          {title}
          <Star />
        </h2>
        <a href={shop(link)}>
          View All <ArrowRight size={17} />
        </a>
      </div>
      <div className="slider">
        <div className="track" ref={track}>
          {items.map((p) => (
            <Card key={p.id} p={p} />
          ))}
        </div>
        <Icon
          className="prev"
          label={"Previous " + title}
          icon={ChevronLeft}
          onClick={() => move(-1)}
        />
        <Icon
          className="next"
          label={"Next " + title}
          icon={ChevronRight}
          onClick={() => move(1)}
        />
      </div>
    </section>
  );
}
function Home() {
  const [copied, set] = useState(false);
  return (
    <>
      <Hero />
      <Showcase />
      <section className="promo wrap">
        <div>
          <h2>15% off your order</h2>
          <p>
            Use code{" "}
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText("STICK15");
                  set(true);
                } catch {
                  set(false);
                }
              }}
            >
              STICK15 {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>{" "}
            at checkout.
          </p>
        </div>
        <div className="miniArt">
          {["tiger", "moth", "tree"].map((id) => (
            <img key={id} src={find(id).img} alt="" />
          ))}
        </div>
        <a className="btn gold" href={shop("Premium")}>
          Shop Premium <ArrowRight />
        </a>
      </section>
      <Showcase title="New Arrivals" />
    </>
  );
}
function Empty({ title, text, link = "Shop All", to = shop() }) {
  return (
    <div className="empty">
      <Star />
      <h2>{title}</h2>
      <p>{text}</p>
      <a href={to} className="btn dark">
        {link}
        <ArrowRight />
      </a>
    </div>
  );
}
function Catalog({ tag, query }) {
  const [q, setQ] = useState(query),
    [sort, sortBy] = useState("Featured"),
    [range, filter] = useState("All prices");
  const items = products.filter(
    (p) =>
      (!tag || p.tags.includes(tag)) &&
      [p.name, p.tags, p.description]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (range === "All prices" ||
        (range === "Under ₹100" ? p.price < 100 : p.price >= 100)),
  );
  if (sort !== "Featured")
    items.sort((a, b) =>
      sort === "Name A–Z"
        ? a.name.localeCompare(b.name)
        : (a.price - b.price) * (sort === "Price low to high" ? 1 : -1),
    );
  return (
    <div className="wrap page">
      <div className="pageHead">
        <h1>{tag || "Shop All Stickers"}</h1>
        <label className="search">
          <Search size={20} />
          <input
            type="search"
            value={q}
            placeholder="Search stickers…"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      <div className="chips">
        {["", ...new Set([...categories, ...collections])].map((t) => (
          <a key={t} href={shop(t)} className={tag === t ? "selected" : ""}>
            {t || "All"}
          </a>
        ))}
      </div>
      <div className="filters">
        <span>
          {items.length} sticker{items.length !== 1 ? "s" : ""}
        </span>
        <SlidersHorizontal size={17} />
        {[
          [range, filter, ["All prices", "Under ₹100", "₹100 and up"]],
          [
            sort,
            sortBy,
            ["Featured", "Price low to high", "Price high to low", "Name A–Z"],
          ],
        ].map(([value, set, opts], i) => (
          <select
            key={i}
            value={value}
            onChange={(e) => set(e.target.value)}
            aria-label={i ? "Sort by" : "Filter price"}
          >
            {opts.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ))}
      </div>
      {items.length ? (
        <Grid items={items} />
      ) : (
        <div className="empty">
          <h2>No stickers found</h2>
          <p>Try a different search or price range.</p>
          <button
            className="btn dark"
            onClick={() => {
              filter("All prices");
              setQ("");
              location.hash = shop();
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
function Qty({ qty, set }) {
  return (
    <div className="qty">
      <Icon
        icon={Minus}
        label="Decrease quantity"
        disabled={qty <= 1}
        onClick={() => set(qty - 1)}
      />
      <b>{qty}</b>
      <Icon
        icon={Plus}
        label="Increase quantity"
        disabled={qty >= 50}
        onClick={() => set(qty + 1)}
      />
    </div>
  );
}
function Details({ p }) {
  const { add, open } = useStore(),
    [size, set] = useState(7),
    [qty, change] = useState(1);
  return (
    <>
      <div className="wrap page">
        <div className="crumb">
          <a href="#/">Home</a> / <a href={shop()}>Shop</a> / {p.name}
        </div>
        <div className="split">
          <div className="productArt">
            <Favorite id={p.id} />
            <button
              className="zoom"
              onClick={() => open("Preview")}
              aria-label="Zoom sticker"
            >
              <img src={p.img} alt={p.name} />
              <ZoomIn />
            </button>
          </div>
          <div className="details">
            {p.tags.includes("Premium") && (
              <span className="badge">Premium Collection</span>
            )}
            <h1>{p.name} Sticker</h1>
            <h3>{money(price(p.id, size))}</h3>
            <p>{p.description}</p>
            <div className="features">
              <span>
                <Layers />
                Premium vinyl
              </span>
              <span>
                <Droplets />
                Waterproof
              </span>
              <span>
                <ShieldCheck />
                Fade resistant
              </span>
            </div>
            <b>Size</b>
            <div className="chips">
              {sizes.map((n) => (
                <button
                  className={size === n ? "selected" : ""}
                  key={n}
                  onClick={() => set(n)}
                >
                  {n} cm
                </button>
              ))}
            </div>
            <div className="row">
              <Qty qty={qty} set={change} />
              <button
                className="btn gold grow"
                onClick={() => add(p.id, size, qty)}
              >
                <ShoppingBag />
                Add to Cart
              </button>
            </div>
            <button
              className="btn dark full"
              onClick={() => add(p.id, size, qty, true)}
            >
              Buy Now <ArrowRight />
            </button>
            <details>
              <summary>Product details</summary>One die-cut vinyl sticker. Size
              is measured along the longest edge. Apply to a clean, dry, smooth
              surface and press from the center out.
            </details>
            <details>
              <summary>Shipping & returns</summary>Standard delivery across
              India in 5–8 business days. Shipping is ₹49 or free from ₹499.{" "}
              <a href="#/help">Read our return policy</a>.
            </details>
          </div>
        </div>
      </div>
      <Showcase
        title="You May Also Like"
        link=""
        items={products
          .filter((i) => i !== p)
          .sort(
            (a, b) =>
              Number(b.tags.includes(p.tags.split(" ")[0])) -
              Number(a.tags.includes(p.tags.split(" ")[0])),
          )
          .slice(0, 8)}
      />
    </>
  );
}
function Lines({ items, edit = false }) {
  const { setCart } = useStore();
  function update(i, qty) {
    setCart(
      items
        .map((it, j) => (j === i ? { ...it, qty } : it))
        .filter((it) => it.qty),
    );
  }
  return items.map(({ id, size, qty, unit }, i) => (
    <div className="line" key={id + size}>
      <a href={product(id)}>
        <img src={find(id).img} alt="" />
      </a>
      <div className="grow">
        <a href={product(id)}>
          <b>{find(id).name}</b>
        </a>
        <small>
          {size} cm{!edit && " × " + qty}
        </small>
        {edit && <Qty qty={qty} set={(q) => update(i, q)} />}
      </div>
      <div className="right">
        <b>{money((unit ?? price(id, size)) * qty)}</b>
        {edit && (
          <Icon
            icon={Trash2}
            label={"Remove " + find(id).name}
            onClick={() => update(i, 0)}
          />
        )}
      </div>
    </div>
  ));
}
function Amounts({ bill: { subtotal, discount, total, shipping } }) {
  return (
    <div className="bill">
      <p>
        Subtotal<span>{money(subtotal)}</span>
      </p>
      {discount > 0 && (
        <p>
          Discount <span>−{money(discount)}</span>
        </p>
      )}
      <p>
        Shipping<span>{shipping ? money(shipping) : "Free"}</span>
      </p>
      <p>
        Total<span>{money(total)}</span>
      </p>
    </div>
  );
}
function Cart() {
  const { cart, code } = useStore();
  if (!cart.length)
    return (
      <Empty
        title="Your cart is empty"
        text="Explore the collection to find your first sticker."
      />
    );
  const bill = totals(cart, code);
  return (
    <>
      <div className="ship">
        <Truck size={20} />
        {bill.shipping
          ? "Add " + money(499 - bill.subtotal) + " for free shipping"
          : "You’ve unlocked free shipping!"}
      </div>
      <Lines items={cart} edit />
      <div className="cartEnd">
        <Amounts bill={bill} />
        <a className="btn gold full" href="#/checkout">
          Proceed to Checkout <ArrowRight />
        </a>
        <a className="textlink" href={shop()}>
          Continue shopping
        </a>
      </div>
    </>
  );
}
function SearchPanel() {
  const [q, set] = useState(""),
    items = products.filter((p) =>
      (p.name + " " + p.tags + " " + p.description)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  return (
    <>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          location.hash = shop() + "?q=" + encodeURIComponent(q);
        }}
      >
        <input
          autoFocus
          type="search"
          placeholder="Search stickers…"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label="Search catalog">
          <Search />
        </button>
      </form>
      <h3>{q ? "Results (" + items.length + ")" : "Popular stickers"}</h3>
      {items.slice(0, 6).map((p) => (
        <a href={product(p.id)} className="line" key={p.id}>
          <img src={p.img} alt="" />
          <b className="grow">{p.name}</b>
          {money(p.price)}
        </a>
      ))}
      {items.length ? (
        <a
          href={shop() + "?q=" + encodeURIComponent(q)}
          className="btn full dark"
        >
          View All <ArrowRight />
        </a>
      ) : (
        <p>No matches. Try “cat” or “nature”.</p>
      )}
    </>
  );
}
const shippingFields = [
  ["name", "Full name", "text", "name"],
  ["email", "Email", "email", "email"],
  ["phone", "Mobile number", "tel", "tel"],
  [
    "address",
    "Street address, apartment or building",
    "text",
    "street-address",
  ],
  ["city", "City", "text", "address-level2"],
  ["state", "State or union territory", "text", "address-level1"],
  ["pin", "PIN code", "text", "postal-code"],
];
function Field({ field: [name, label, type, autocomplete], value }) {
  return (
    <label className={"field " + name}>
      {label}
      <input
        type={type}
        name={name}
        defaultValue={value}
        required
        autoComplete={autocomplete}
        maxLength={name === "address" ? 240 : 120}
        minLength={name === "password" ? 8 : 2}
        placeholder={name === "password" ? "At least 8 characters" : ""}
        pattern={
          name === "pin"
            ? "[1-9][0-9]{5}"
            : name === "phone"
              ? "(?:\\+91[ ]?)?[6-9][0-9]{9}"
              : undefined
        }
        title={
          name === "pin"
            ? "Enter a 6-digit Indian PIN code"
            : name === "phone"
              ? "Enter a 10-digit Indian mobile number"
              : undefined
        }
        inputMode={name === "pin" ? "numeric" : undefined}
      />
    </label>
  );
}
const dataOf = (e) => Object.fromEntries(new FormData(e.currentTarget));
function Checkout() {
  const { cart, user, code, setCode, online, complete } = useStore(),
    [promo, setPromo] = useState(code),
    [msg, message] = useState(""),
    [busy, setBusy] = useState(false),
    [error, err] = useState("");
  const [key] = useState(
    () =>
      crypto.randomUUID?.() ||
      Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join(""),
  );
  if (!cart.length)
    return (
      <Empty
        title="Your cart is empty"
        text="Add a sticker to start checkout."
      />
    );
  const bill = totals(cart, code);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    err("");
    setBusy(true);
    try {
      const { method, ...address } = dataOf(e);
      const out = await api("orders", {
        address,
        method,
        items: cart,
        code,
        key,
      });
      if (out.url) {
        location.assign(out.url);
        return;
      }
      complete(out);
    } catch (ex) {
      err(ex.message);
      setBusy(false);
    }
  }
  function apply() {
    try {
      const c = promo.trim().toUpperCase();
      totals(cart, c);
      setCode(c);
      message("");
    } catch {
      message("Invalid promo code.");
    }
  }
  return (
    <div className="wrap page">
      <div className="pageHead">
        <h1>Checkout</h1>
        <a href="#/cart">
          <ArrowLeft size={16} /> Edit cart
        </a>
      </div>
      <form onSubmit={submit} className="split checkout">
        <div>
          <h3>Shipping details</h3>
          <div className="fields">
            {shippingFields.map((f) => (
              <Field key={f[0]} field={f} value={user?.[f[0]]} />
            ))}
          </div>
          <small>We currently deliver within India.</small>
          <h3>Payment method</h3>
          <label className="payment">
            <input type="radio" defaultChecked value="cod" name="method" />
            Cash on delivery <Truck />
          </label>
          {online && (
            <label className="payment">
              <input type="radio" name="method" value="stripe" />
              Pay online with Stripe
              <LockKeyhole />
            </label>
          )}
        </div>
        <div className="box">
          <h3>Order summary ({sumQty(cart)})</h3>
          <Lines items={cart} />
          <div className="row promoInput">
            <input
              aria-label="Promo code"
              placeholder="Promo code"
              value={promo}
              disabled={!!code}
              onChange={(e) => setPromo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply();
                }
              }}
            />
            <button
              className="btn dark"
              type="button"
              onClick={() => (code ? (setCode(""), setPromo("")) : apply())}
            >
              {code ? "Remove" : "Apply"}
            </button>
          </div>
          {msg && <p className="error">{msg}</p>}
          <Amounts bill={bill} />
          {error && <p className="error">{error}</p>}
          <button disabled={busy} className="btn gold full">
            {busy ? "Processing…" : "Place Order"} <ArrowRight />
          </button>
        </div>
      </form>
    </div>
  );
}
function Order({ order, success = false }) {
  const [item, update] = useState(order),
    [error, set] = useState(""),
    [confirm, ask] = useState(false);
  const { save } = useStore();
  useSubscription(
    order.key
      ? (service) => service.subscribe("receipt", order, update, set)
      : null,
    [order.id, order.email],
  );
  useEffect(() => {
    if (success && !hosted)
      api("track", { id: order.id, email: order.email })
        .then(update)
        .catch(() => {});
  }, []);
  async function cancel() {
    try {
      const out = await api("cancel", { id: item.id, email: item.email });
      update(out);
      if (success) save(out);
      ask(false);
    } catch (ex) {
      set(ex.message);
    }
  }
  return (
    <div className="box order">
      {success && (
        <div className="center">
          <Check className="tick" />
          <h2>
            {item.status === "Cancelled"
              ? "Order cancelled"
              : "Order confirmed"}
          </h2>
          <p>Save your order number and email to track your delivery.</p>
        </div>
      )}
      <div className="row">
        <b>{item.id}</b>
        <span className="badge">{item.status}</span>
      </div>
      <small>
        {new Date(item.created).toLocaleDateString("en-IN")} ·{" "}
        {item.method === "cod" ? "Cash on delivery" : "Paid online"}
      </small>
      <Lines items={item.items} />
      <Amounts bill={item.bill} />
      {item.status === "Confirmed" && item.method === "cod" && (
        <div className="row">
          {confirm ? (
            <>
              <button onClick={() => ask(false)}>Keep order</button>
              <button onClick={cancel}>Yes, cancel order</button>
            </>
          ) : (
            <button className="textlink" onClick={() => ask(true)}>
              Cancel order
            </button>
          )}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
function Account() {
  const [notice, notify] = useState("");
  async function emailAction(action, form) {
    notify("");
    set("");
    const email = form.elements.namedItem("email");
    if (action === "reset" && !email.reportValidity()) return;
    try {
      await api(action, { email: email?.value });
      notify(
        action === "reset"
          ? "If your account exists, check your inbox for a reset link."
          : "Check your inbox to verify your email, then reload the shop.",
      );
    } catch (e) {
      set(e.message);
    }
  }
  const { user, setUser } = useStore(),
    [reg, setReg] = useState(false),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    set("");
    try {
      const out = await api(
        user ? "logout" : reg ? "register" : "login",
        dataOf(e),
      );
      setUser(out.user);
    } catch (ex) {
      set(ex.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {user ? (
        <>
          <h2>Hi, {user.name}</h2>
          <p>{user.email}</p>
          {hosted && !user.verified && (
            <button
              type="button"
              className="textlink"
              onClick={(e) => emailAction("verify", e.currentTarget.form)}
            >
              Verify email address
            </button>
          )}
          <a className="btn dark full" href="#/orders">
            My orders <Package />
          </a>
          {user.manager && (
            <a className="btn gold full" href="#/manage">
              Store management
            </a>
          )}
          <button className="textlink">Sign out</button>
        </>
      ) : (
        <>
          <h2>{reg ? "Create account" : "Welcome back"}</h2>
          <p>Sign in to see your order history.</p>
          {reg && <Field field={shippingFields[0]} />}
          <Field field={shippingFields[1]} />
          <Field
            field={[
              "password",
              "Password",
              "password",
              reg ? "new-password" : "current-password",
            ]}
          />
          <button className="btn gold full" disabled={busy}>
            {reg ? "Create account" : "Sign in"}
          </button>
          <button
            type="button"
            className="textlink"
            onClick={() => {
              setReg(!reg);
              set("");
            }}
          >
            {reg ? "Already registered? Sign in" : "Create an account"}
          </button>
          {hosted && !reg && (
            <button
              type="button"
              className="textlink"
              onClick={(e) => emailAction("reset", e.currentTarget.form)}
            >
              Forgot password?
            </button>
          )}
        </>
      )}
      {error && <p className="error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <a href="#/track" className="btn outline full">
        Track an order <Truck />
      </a>
    </form>
  );
}
function Orders({ track }) {
  const { user, open } = useStore(),
    [items, set] = useState(null),
    [error, err] = useState("");
  useSubscription(
    !track && user
      ? (service) => service.subscribe("orders", {}, set, err)
      : null,
    [user, track],
  );
  useEffect(() => {
    if (!hosted && !track && user)
      api("orders")
        .then(set)
        .catch((e) => err(e.message));
  }, [user, track]);
  async function submit(e) {
    e.preventDefault();
    err("");
    set(null);
    try {
      set([await api("track", dataOf(e))]);
    } catch (ex) {
      err(ex.message);
    }
  }
  return (
    <div className="wrap page narrow">
      <h1>{track ? "Track order" : "My orders"}</h1>
      {track ? (
        <form onSubmit={submit}>
          <Field field={["id", "Order number", "text", "off"]} />
          <Field field={shippingFields[1]} value={user?.email} />
          <button className="btn dark full">
            Track order <ArrowRight />
          </button>
        </form>
      ) : !user ? (
        <button className="btn dark full" onClick={() => open("Account")}>
          Sign in to view your orders
        </button>
      ) : null}
      {error && <p className="error">{error}</p>}
      {(user || track) &&
        items?.map((o) => <Order key={o.key || o.id} order={o} />)}
      {items && !items.length && (
        <Empty title="No orders yet" text="Your orders will appear here." />
      )}
    </div>
  );
}
function Information({ page }) {
  const [sent, set] = useState(false),
    [error, err] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      await api("contact", dataOf(e));
      set(true);
    } catch (ex) {
      err(ex.message);
    }
  }
  if (page === "contact")
    return (
      <div className="page wrap narrow">
        <h1>Get in touch</h1>
        {sent ? (
          <Empty
            title="Message received"
            text="Your message is saved with our support team."
            to="#/"
            link="Back home"
          />
        ) : (
          <form onSubmit={submit}>
            <p>Questions about a design or your order? Send us a message.</p>
            <Field field={shippingFields[0]} />
            <Field field={shippingFields[1]} />
            <label className="field">
              Message
              <textarea
                required
                name="message"
                minLength={5}
                maxLength={2500}
                rows={5}
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="btn gold full">
              Send message <ArrowRight />
            </button>
          </form>
        )}
      </div>
    );
  if (page === "about")
    return (
      <div className="page wrap split about">
        <div>
          <h1>About Stickerly</h1>
          <p>
            We make vinyl stickers for the everyday things you carry. A koi for
            your sketchbook. A tiny astronaut for your water bottle. A cat in
            shades, just because.
          </p>
          <p>
            Our collection pairs playful characters with detailed artwork
            inspired by Japanese prints, retro technology and the outdoors. Each
            design comes in three die-cut sizes.
          </p>
          <a className="btn dark" href={shop()}>
            Explore the shop <ArrowRight />
          </a>
        </div>
        <div className="productArt">
          <img src={find("koi").img} alt="Golden Koi" />
        </div>
      </div>
    );
  return (
    <div className="page wrap narrow">
      <h1>Help & policies</h1>
      <h3>Shipping</h3>
      <p>
        We deliver within India in 5–8 business days. Shipping is free for
        orders of ₹499 or more before discounts and ₹49 otherwise. Use your
        order number and checkout email to <a href="#/track">track an order</a>.
      </p>
      <h3>Returns & cancellations</h3>
      <p>
        Cancel a confirmed cash-on-delivery order on the tracking page before
        packing starts. For other changes or if an item is damaged or incorrect,{" "}
        <a href="#/contact">contact us</a> within seven days of delivery with
        your order number to request a replacement or refund.
      </p>
      <h3>Sticker care</h3>
      <p>
        Clean and dry your surface, then press firmly from the center out.
        Hand-wash decorated bottles and avoid abrasive cleaners.
      </p>
      <h3>Privacy</h3>
      <p>
        We store checkout and account information to fulfill and track orders,
        and messages to handle support requests. This browser stores your cart,
        wishlist and latest order receipt. Contact us for data access or
        deletion requests.
      </p>
    </div>
  );
}
function Drawer() {
  const { panel, open, wish, cart, slug } = useStore(),
    ref = useRef(null);
  useEffect(() => {
    let el = ref.current;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  const menu = panel === "Menu";
  return (
    <dialog
      className={panel === "Preview" ? "preview" : ""}
      ref={ref}
      onCancel={() => open("")}
      onClick={(e) => {
        if (e.target === ref.current || e.target.closest("a")) open("");
      }}
    >
      <div className="inside">
        <div className="drawerHead">
          <h2>
            {panel}
            {panel === "Your Cart" ? " (" + sumQty(cart) + ")" : ""}
          </h2>
          <Icon label="Close" icon={X} onClick={() => open("")} />
        </div>
        {menu ? (
          <div className="menuList">
            <a href="#/">Home</a>
            <a href={shop()}>Shop All</a>
            <details>
              <summary>Categories</summary>
              {categories.map((c) => (
                <a key={c} href={shop(c)}>
                  {c}
                </a>
              ))}
            </details>
            <details>
              <summary>Collections</summary>
              {collections.map((c) => (
                <a key={c} href={shop(c)}>
                  {c}
                </a>
              ))}
            </details>
            <a href="#/about">About</a>
            <a href="#/contact">Contact</a>
            <button onClick={() => open("Account")}>My account</button>
            <button onClick={() => open("Wishlist")}>
              Wishlist ({wish.length})
            </button>
            <a href="#/track">Track order</a>
          </div>
        ) : panel === "Your Cart" ? (
          <Cart />
        ) : panel === "Wishlist" ? (
          wish.length ? (
            <Grid items={wish.map(find)} />
          ) : (
            <Empty
              title="No favorites yet"
              text="Tap the heart on a sticker to save it here."
            />
          )
        ) : panel === "Search" ? (
          <SearchPanel />
        ) : panel === "Preview" ? (
          <img src={find(slug)?.img} alt="Sticker preview" />
        ) : (
          <Account />
        )}
      </div>
    </dialog>
  );
}
function Management() {
  const { user, open } = useStore();
  const [data, setData] = useState(null),
    [error, err] = useState(""),
    [messages, setTab] = useState(false),
    [q, search] = useState("");
  async function load() {
    try {
      setData(await api("manage"));
      err("");
    } catch (ex) {
      err(ex.message);
    }
  }
  useSubscription(
    user?.manager
      ? (service) => service.subscribe("manage", {}, setData, err)
      : null,
    [user],
  );
  useEffect(() => {
    if (!hosted && user?.manager) load();
  }, [user]);
  async function advance(id, status, key) {
    try {
      await api("manage/status", { id, status, key });
      await load();
    } catch (ex) {
      err(ex.message);
    }
  }
  if (!user?.manager)
    return (
      <div className="wrap page narrow">
        <h2>Store management</h2>
        {user ? (
          <p>This account does not have manager access.</p>
        ) : (
          <button className="btn dark full" onClick={() => open("Account")}>
            Sign in
          </button>
        )}
      </div>
    );
  const entries = (messages ? data?.messages : data?.orders)?.filter((item) =>
    JSON.stringify(item).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="page wrap narrow">
      <h1>Store management</h1>
      <div className="chips">
        {["Orders", "Messages"].map((text, i) => (
          <button
            key={text}
            className={messages === !!i ? "selected" : ""}
            onClick={() => {
              setTab(!!i);
              search("");
            }}
          >
            {text}
          </button>
        ))}
        <button onClick={load}>Refresh</button>
      </div>
      <div className="full">
        <input
          type="search"
          placeholder="Search records…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {error && <p className="error">{error}</p>}
      {!entries?.length && <p>No matching records.</p>}
      {entries?.map((o) => {
        if (messages)
          return (
            <div key={o.key || o.id} className="box order">
              <h3>{o.name}</h3>
              <small>{new Date(o.created).toLocaleString("en-IN")}</small>
              <a href={"mailto:" + encodeURIComponent(o.email)}>{o.email}</a>
              <p>{o.message}</p>
            </div>
          );
        const s = o.shipping,
          status = {
            Confirmed: "Packing",
            Packing: "Shipped",
            Shipped: "Delivered",
          }[o.status];
        return (
          <div key={o.key || o.id} className="box order">
            <div className="row">
              <b>{o.id}</b>
              <span className="badge">{o.status}</span>
            </div>
            <small>
              {new Date(o.created).toLocaleString("en-IN")} ·{" "}
              {o.method === "cod" ? "Cash on delivery" : "Paid online"}
            </small>
            <p>
              <b>{s.name}</b>
              <br />
              {s.email} · {s.phone}
              <br />
              {s.address}, {s.city}, {s.state} – {s.pin}
            </p>
            <Lines items={o.items} />
            <Amounts bill={o.bill} />
            {status && (
              <button
                className="btn dark full"
                onClick={() => advance(o.id, status, o.key)}
              >
                Mark as {status}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Footer() {
  const { open } = useStore();
  return (
    <>
      <div className="perks wrap">
        {[
          [Truck, "Free shipping", "On orders from ₹499"],
          [Droplets, "Waterproof vinyl", "Ready for everyday use"],
          [ShieldCheck, "Secure checkout", "Cash on delivery available"],
          [Headphones, "Customer support", "Here to help"],
        ].map(([I, t, s]) => (
          <div key={t}>
            <I />
            <div>
              <b>{t}</b>
              <small>{s}</small>
            </div>
          </div>
        ))}
      </div>
      <footer>
        <div className="wrap">
          <div>
            <Logo />
            <p>Premium vinyl stickers for every vibe.</p>
          </div>
          <div>
            <b>Explore</b>
            <a href={shop()}>Shop All</a>
            <a href={shop("Premium")}>Premium Collection</a>
            <a href="#/about">About</a>
          </div>
          <div>
            <b>Customer care</b>
            <a href="#/track">Track Order</a>
            <a href="#/help">Shipping & Returns</a>
            <a href="#/contact">Contact</a>
          </div>
          <div>
            <b>Account</b>
            <button onClick={() => open("Account")}>My Account</button>
            <button onClick={() => open("Wishlist")}>Wishlist</button>
            <a href="#/help">Privacy</a>
          </div>
        </div>
        <small className="wrap">
          © {new Date().getFullYear()} Stickerly. All rights reserved.
        </small>
      </footer>
    </>
  );
}
function Paid() {
  const { complete } = useStore(),
    [error, set] = useState("");
  useEffect(() => {
    let active = true;
    api("payment", {
      session: new URLSearchParams(location.search).get("session_id"),
    })
      .then((out) => {
        if (active) {
          history.replaceState(null, "", "/");
          complete(out);
        }
      })
      .catch((ex) => set(ex.message));
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="wrap page narrow">
      <h2>{error || "Checking your payment…"}</h2>
      {error && <a href="#/contact">Contact support</a>}
    </div>
  );
}
function App() {
  const [hash, setHash] = useState(location.hash),
    [panel, open] = useState(""),
    [cart, setCart] = useSaved("stick-bag", []),
    [wish, setWish] = useSaved("stick-wish", []),
    [receipt, save] = useSaved("stick-receipt", null),
    [user, setUser] = useState(null),
    [code, setCode] = useState(""),
    [online, setOnline] = useState(false);
  const [path, search] = hash.split("?"),
    [, page = "", raw = ""] = path.split("/");
  let slug = "";
  try {
    slug = decodeURIComponent(raw);
  } catch {}
  useSubscription((service) => service.watchSession(setUser), []);
  useEffect(() => {
    if (!hosted)
      api("me")
        .then((r) => {
          setUser(r.user);
          setOnline(r.online);
        })
        .catch(() => {});
    const change = () => {
      open("");
      window.scrollTo(0, 0);
      setHash(location.hash);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title =
      (page === "product"
        ? find(slug)?.name
        : slug ||
          page.charAt(0).toUpperCase() + page.slice(1) ||
          "Premium Vinyl Stickers") + " | Stickerly";
  }, [hash]);
  function add(id, size = 7, qty = 1, buy = false) {
    const prev = cart.find((i) => i.id === id && i.size === size);
    setCart(
      prev
        ? cart.map((i) =>
            i === prev ? { ...i, qty: Math.min(50, i.qty + qty) } : i,
          )
        : [...cart, { id, size, qty }],
    );
    if (buy) {
      open("");
      location.hash = "#/checkout";
    } else open("Your Cart");
  }
  function complete(out) {
    save(out);
    setCart([]);
    setCode("");
    location.hash = "#/confirmation";
  }
  return (
    <ctx.Provider
      value={{
        page,
        slug,
        panel,
        open,
        cart,
        setCart,
        wish,
        setWish,
        user,
        setUser,
        add,
        complete,
        code,
        setCode,
        online,
        save,
      }}
    >
      <Header />
      <main key={hash}>
        {!page ? (
          <Home />
        ) : page === "shop" ? (
          <Catalog
            tag={slug}
            query={new URLSearchParams(search).get("q") || ""}
          />
        ) : page === "product" && find(slug) ? (
          <Details p={find(slug)} />
        ) : page === "cart" ? (
          <div className="wrap page narrow">
            <h1>Your Cart</h1>
            <Cart />
          </div>
        ) : page === "checkout" ? (
          <Checkout />
        ) : page === "confirmation" && receipt ? (
          <div className="wrap page narrow">
            <Order order={receipt} success />
            <a href={shop()} className="btn dark full">
              Continue shopping <ArrowRight />
            </a>
          </div>
        ) : page === "orders" || page === "track" ? (
          <Orders track={page === "track"} />
        ) : page === "manage" ? (
          <Management />
        ) : page === "paid" ? (
          <Paid />
        ) : ["contact", "about", "help"].includes(page) ? (
          <Information page={page} />
        ) : (
          <Empty
            title="Page not found"
            text="Find your way back to the collection."
          />
        )}
      </main>
      <Footer />
      {panel && <Drawer key={panel} />}
    </ctx.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
