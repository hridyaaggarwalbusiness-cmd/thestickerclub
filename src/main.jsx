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
  ArrowUp,
  ArrowDownWideNarrow,
  TicketPercent,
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
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  ArrowLeft,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/full.css";
import "./style.css";
import "./shop.css";
import {
  categories,
  collections,
  products,
  find,
  sizes,
  price,
  totals,
} from "./catalog";
import { Star, Logo, Hero, shop, CategoryIcon } from "./art";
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
function Announcement() {
  const { code, setCode } = useStore();
  return (
    <div className="announcement">
      <div className="wrap">
        <span>
          <Truck size={16} />
          Free shipping on orders ₹499+
        </span>
        <a href="#/track">Track Order</a>
        <button
          onClick={() => setCode(code ? "" : "STICK15")}
          aria-pressed={!!code}
          title={code ? "Remove discount" : "Apply discount at checkout"}
        >
          {code ? (
            <>
              <Check size={16} />
              15% off applied · Undo
            </>
          ) : (
            <>
              Get 15% off with <b>STICK15</b>
              <TicketPercent size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
function SearchField({ mobile = false }) {
  const { q, searchCatalog } = useStore();
  return (
    <form
      role="search"
      className="navSearch"
      onSubmit={(e) => {
        e.preventDefault();
        searchCatalog(q);
        e.currentTarget.querySelector("input").blur();
      }}
    >
      <Search size={18} />
      <input
        type="search"
        autoFocus={mobile}
        aria-label="Search stickers"
        placeholder="Search stickers"
        value={q}
        onChange={(e) => searchCatalog(e.target.value)}
      />
    </form>
  );
}
function Header() {
  const { page, cart, wish, open, user, mobileSearch, setMobileSearch } =
    useStore();
  const [drop, setDrop] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    const outside = (e) => {
      if (!ref.current?.contains(e.target) || e.key === "Escape") setDrop("");
      if (e.key === "Escape") setMobileSearch(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", outside);
    };
  }, []);
  return (
    <>
      <Announcement />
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
            <a href="#/" className={!page ? "active" : ""}>
              Home
            </a>
            {["Shop", "Collections"].map((title, i) => (
              <div className="dropdown" key={title}>
                <button
                  className={page === "shop" && i === 0 ? "active" : ""}
                  aria-expanded={drop === title}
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
            <SearchField />
            <Icon
              className="mobileMagnify"
              icon={mobileSearch ? X : Search}
              label={mobileSearch ? "Close search" : "Search"}
              onClick={() => setMobileSearch(!mobileSearch)}
            />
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
        {mobileSearch && (
          <div className="mobileSearch">
            <SearchField mobile />
          </div>
        )}
      </header>
    </>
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
const displayOrder = [
  "cat",
  "wave",
  "vibes",
  "astro",
  "koi",
  "phones",
  "game",
  "moth",
  "tiger",
  "smile",
  "gt",
  "tree",
];
const featured = [
  ...displayOrder.map(find).filter(Boolean),
  ...products.filter((p) => !displayOrder.includes(p.id)),
];
function Card({ p }) {
  const { inspect, add, cart, setCart, open } = useStore();
  const [size, resize] = useState(
    () => cart.find((i) => i.id === p.id)?.size || 7,
  );
  const line = cart.find((i) => i.id === p.id && i.size === size);
  const show = () => inspect(p.id, size);
  function change(qty) {
    setCart(
      cart
        .map((i) => (i === line ? { ...i, qty } : i))
        .filter((i) => i.qty > 0),
    );
  }
  return (
    <article className="card">
      <div className="cardArt">
        <button
          className="inspect"
          aria-label={"Preview " + p.name}
          onClick={show}
        >
          <img
            loading="lazy"
            decoding="async"
            src={p.img}
            alt={p.name + " sticker"}
          />
        </button>
        {p.tags.includes("Bestsellers") &&
          ["cat", "astro", "moth"].includes(p.id) && (
            <span className="bestseller">Bestseller</span>
          )}
        <Favorite id={p.id} />
      </div>
      <div className="cardInfo">
        <button className="cardName" onClick={show}>
          {p.name}
        </button>
        <strong>{money(price(p.id, size))}</strong>
      </div>
      <div className="cardBuy">
        <label>
          <select
            aria-label={p.name + " size"}
            value={size}
            onChange={(e) => resize(Number(e.target.value))}
          >
            {sizes.map((v) => (
              <option key={v} value={v}>
                {v} cm
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        {line ? (
          <div className="qty inBag">
            <Icon
              icon={line.qty === 1 ? Trash2 : Minus}
              label={"Remove one " + p.name}
              onClick={() => change(line.qty - 1)}
            />
            <button
              onClick={() => open("Your Cart")}
              aria-label={"Open cart, " + line.qty + " " + p.name}
            >
              {line.qty}
              <span> in cart</span>
            </button>
            <Icon
              icon={Plus}
              label={"Add another " + p.name}
              disabled={line.qty >= 50}
              onClick={() => change(line.qty + 1)}
            />
          </div>
        ) : (
          <button
            className="quick"
            aria-label={"Add " + p.name + " to cart"}
            onClick={() => add(p.id, size, 1, false, true)}
          >
            <Plus size={17} />
            Add<span> to cart</span>
          </button>
        )}
      </div>
    </article>
  );
}

function ClubOffer() {
  const { code, setCode } = useStore();
  return (
    <aside className="clubOffer">
      <img src="/club-box.webp" alt="" loading="lazy" />
      <div>
        <h3>
          Get <em>15% off</em>
        </h3>
        <p>
          Save on your order with code <b>STICK15</b>
        </p>
        <button
          className="btn gold"
          aria-pressed={!!code}
          onClick={() => setCode(code ? "" : "STICK15")}
        >
          {code ? (
            <>
              <Check />
              Applied · Undo
            </>
          ) : (
            <>
              Apply offer
              <ArrowRight />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
function Grid({ items, offer = false }) {
  return (
    <div className="grid">
      {items.map((p, i) => (
        <React.Fragment key={p.id}>
          {offer && i === 12 && <ClubOffer />}
          <Card p={p} />
        </React.Fragment>
      ))}
    </div>
  );
}
function SortMenu({ value, onChange }) {
  return (
    <label className="sortMenu">
      <ArrowDownWideNarrow size={18} />
      <span>Sort by</span> <strong>{value}</strong>
      <ChevronDown size={16} />
      <select
        aria-label="Sort by"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {["Featured", "Price low to high", "Price high to low", "Name A–Z"].map(
          (o) => (
            <option key={o}>{o}</option>
          ),
        )}
      </select>
    </label>
  );
}
function Home() {
  const { q, tag, browse, searchCatalog, wish, resetId, inspect } = useStore();
  const [sort, sortBy] = useState("Featured"),
    [range, filter] = useState("All prices"),
    [expand, toggle] = useState(false),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    filter("All prices");
    setSaved(false);
    sortBy("Featured");
    toggle(false);
  }, [resetId]);
  const filtered = range !== "All prices" || saved;
  function reset() {
    filter("All prices");
    setSaved(false);
    sortBy("Featured");
    browse("");
  }
  const items = featured.filter(
    (p) =>
      (!tag || p.tags.includes(tag)) &&
      (!saved || wish.includes(p.id)) &&
      q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((token) =>
          (p.name + " sticker " + p.tags + " " + p.description)
            .toLowerCase()
            .includes(token),
        ) &&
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
    <>
      <Hero inspect={inspect} />
      <section
        id="stickers"
        className="store wrap"
        aria-labelledby="store-title"
      >
        <div className="facets" aria-label="Sticker categories">
          {["", ...categories].map((c, i) => {
            return (
              <button
                key={c}
                aria-pressed={tag === c}
                onClick={() => {
                  if (!c) reset();
                  else browse(c === tag ? "" : c, q);
                }}
              >
                <CategoryIcon index={i} />
                {c || "All"}
              </button>
            );
          })}
        </div>

        <div className="shopHeading">
          <button
            className={"refine " + (filtered ? "applied" : "")}
            aria-label="Filters"
            aria-controls="more-filters"
            aria-expanded={expand}
            onClick={() => toggle(!expand)}
          >
            <SlidersHorizontal size={17} />
            <span>Filters</span>
            {filtered ? " •" : ""}
          </button>
          <div className="titleGroup">
            <h2 id="store-title">
              <img width="23" height="19" src="/mark.svg" alt="" />
              {q
                ? "Search results"
                : tag || (saved ? "Wishlist" : "All Stickers")}
            </h2>
            <span className="srOnly" aria-live="polite">
              {items.length} {items.length === 1 ? "design" : "designs"}
            </span>
          </div>
          <SortMenu value={sort} onChange={sortBy} />
        </div>
        <div id="more-filters" hidden={!expand} className="extraFilters">
          <label>
            Collection
            <select
              value={collections.includes(tag) ? tag : ""}
              onChange={(e) => browse(e.target.value, q)}
            >
              <option value="">All collections</option>
              {collections.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Price for 7 cm
            <select value={range} onChange={(e) => filter(e.target.value)}>
              {["All prices", "Under ₹100", "₹100 and up"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="savedOnly">
            <input
              type="checkbox"
              checked={saved}
              onChange={(e) => setSaved(e.target.checked)}
            />
            Wishlist only
          </label>
          <button className="clear" onClick={reset}>
            Reset all
          </button>
        </div>
        {(q || filtered || (tag && !categories.includes(tag))) && (
          <div className="activeFilters">
            {q && (
              <button onClick={() => searchCatalog("")}>
                “{q}” <X size={15} />
              </button>
            )}
            {tag && !categories.includes(tag) && (
              <button onClick={() => browse("", q)}>
                {tag} <X size={15} />
              </button>
            )}
            {range !== "All prices" && (
              <button onClick={() => filter("All prices")}>
                {range} <X size={15} />
              </button>
            )}
            {saved && (
              <button onClick={() => setSaved(false)}>
                Wishlist only <X size={15} />
              </button>
            )}
            <button className="clear" onClick={reset}>
              Reset all
            </button>
          </div>
        )}
        {items.length ? (
          <Grid
            items={items}
            offer={!q && !tag && !filtered && sort === "Featured"}
          />
        ) : (
          <div className="empty">
            <h2>No matches</h2>
            <p>Try another search or clear your filters.</p>
            <button className="btn dark" onClick={reset}>
              Show all stickers
            </button>
          </div>
        )}
        {items.length > 0 && (
          <div className="bottomLink">
            <button onClick={scrollShop}>
              <ArrowUp size={17} /> Back to stickers
            </button>
          </div>
        )}
      </section>
    </>
  );
}
function scrollShop() {
  document.getElementById("stickers")?.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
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

const mockups = [
  ["Sticker", ""],
  ["Laptop", "/desk.webp"],
  ["Bottle", "/flask.webp"],
];
function Gallery({ p, size }) {
  const [view, setView] = useState(0),
    [zoomed, zoom] = useState(false);
  return (
    <div className="gallery">
      <div className="views">
        {mockups.map(([name, file], i) => (
          <button
            key={name}
            aria-label={name + " view"}
            title={name + " view"}
            aria-pressed={i === view}
            onClick={() => {
              setView(i);
              zoom(false);
            }}
          >
            <img src={file || p.img} alt="" />
            {file && <img src={p.img} className="miniDecal" alt="" />}
          </button>
        ))}
      </div>
      <div className={"productArt" + (zoomed ? " magnified" : "")}>
        <Favorite id={p.id} />
        <button
          className="zoom"
          onClick={() => zoom(!zoomed)}
          aria-label={zoomed ? "Zoom out" : "Zoom sticker"}
        >
          <span className={"mockup scene" + view} style={{ "--size": size }}>
            {view > 0 && (
              <img className="surface" src={mockups[view][1]} alt="" />
            )}
            <img className="decal" src={p.img} alt={p.name} />
          </span>
          {view > 0 && <small>Placement preview</small>}
          {zoomed ? <ZoomOut /> : <ZoomIn />}
        </button>
      </div>
      <div className="deliveryNote">
        <Truck aria-hidden="true" />
        <div>
          <b>Delivery across India</b>
          <small>5–8 business days · Free on ₹499+</small>
        </div>
      </div>
    </div>
  );
}
function Details({ p, popup = false, startSize = 7 }) {
  const { add } = useStore(),
    [size, set] = useState(startSize),
    [qty, change] = useState(1);
  return (
    <>
      <div className="wrap page">
        {!popup && (
          <div className="crumb">
            <a href="#/">Home</a> / <a href={shop()}>Shop</a> / {p.name}
          </div>
        )}
        <div className="split">
          <Gallery p={p} size={size} key={p.id} />
          <div className="details">
            {p.tags.includes("Premium") && (
              <span className="badge">Premium Collection</span>
            )}
            {popup ? <h2>{p.name}</h2> : <h1>{p.name} Sticker</h1>}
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
                  aria-pressed={size === n}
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
              className="btn outline full"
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
      {!popup && (
        <section className="wrap related">
          <h2>You may also like</h2>
          <Grid
            items={featured
              .filter(
                (x) => x.id !== p.id && x.tags.includes(p.tags.split(" ")[0]),
              )
              .slice(0, 4)}
          />
        </section>
      )}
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
      <progress
        className="deliveryProgress"
        aria-label="Free delivery progress"
        max="499"
        value={Math.min(bill.subtotal, 499)}
      />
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
  useEffect(() => {
    setPromo(code);
    message("");
  }, [code]);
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
          <small>Delivery within India in 5–8 business days.</small>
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
          <h1>About The Sticker Club</h1>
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
  const { panel, open, wish, cart, selection } = useStore(),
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
      aria-label={panel}
      className={panel === "Quick look" ? "quickLook" : ""}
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
            <a href="#/about">Our Story</a>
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
        ) : panel === "Quick look" ? (
          <Details p={find(selection.id)} startSize={selection.size} popup />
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
            <p>Premium die-cut vinyl stickers.</p>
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
          © {new Date().getFullYear()} The Sticker Club. All rights reserved.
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
    [savedCode, setCode] = useSaved("club-coupon", ""),
    [online, setOnline] = useState(false);
  const code = savedCode === "STICK15" ? savedCode : "";
  const [path, search] = hash.split("?"),
    [, page = "", raw = ""] = path.split("/");
  let slug = "";
  try {
    slug = decodeURIComponent(raw);
  } catch {}
  const onHome = !page || page === "shop";
  const [resetId, resetStore] = useState(0),
    [selection, select] = useState(null),
    [mobileSearch, setMobileSearch] = useState(false);
  const [tag, setTag] = useState(page === "shop" ? slug : ""),
    [q, setQ] = useState(new URLSearchParams(search).get("q") || "");
  const [notice, notify] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  function inspect(id, size) {
    select({ id, size });
    open("Quick look");
  }
  function browse(category = "", query = "") {
    setTag(category);
    setQ(query);
    history[page === "shop" ? "replaceState" : "pushState"](
      null,
      "",
      shop(category) + (query ? "?q=" + encodeURIComponent(query) : ""),
    );
    setHash(location.hash);
    requestAnimationFrame(scrollShop);
  }
  function searchCatalog(value) {
    browse(tag, value);
  }
  useSubscription((service) => service.watchSession(setUser), []);
  useEffect(() => {
    if (!hosted)
      api("me")
        .then((r) => {
          setUser(r.user);
          setOnline(r.online);
        })
        .catch(() => {});
    function change() {
      const next = location.hash;
      const [path, search] = next.split("?");
      const category = path.startsWith("#/shop");
      let slug = "";
      try {
        slug = decodeURIComponent(path.split("/")[2] || "");
      } catch {}
      open("");
      resetStore((id) => id + 1);
      setTag(category ? slug : "");
      setQ(new URLSearchParams(search).get("q") || "");
      setHash(next);
      if (!category) setMobileSearch(false);
      if (category) requestAnimationFrame(scrollShop);
      else window.scrollTo(0, 0);
    }
    const repeat = (e) => {
      const a = e.target.closest("a");
      if (
        a &&
        (a.hash === location.hash || (a.hash === "#/" && !location.hash))
      )
        change();
    };
    if (location.hash.startsWith("#/shop")) requestAnimationFrame(scrollShop);
    window.addEventListener("hashchange", change);
    document.addEventListener("click", repeat);
    return () => {
      window.removeEventListener("hashchange", change);
      document.removeEventListener("click", repeat);
    };
  }, []);
  useEffect(() => {
    document.title =
      (page === "product"
        ? find(slug)?.name
        : slug ||
          page.charAt(0).toUpperCase() + page.slice(1) ||
          "Premium Vinyl Stickers") + " | The Sticker Club";
  }, [hash]);
  function add(id, size = 7, qty = 1, buy = false, quick = false) {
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
    } else if (quick && !panel)
      notify(find(id).name + " · " + size + " cm added");
    else open("Your Cart");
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
        inspect,
        selection,
        tag,
        q,
        resetId,
        browse,
        searchCatalog,
        mobileSearch,
        setMobileSearch,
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
      <main key={onHome ? "store" : hash}>
        {onHome ? (
          <Home />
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
      {!panel && onHome && notice && (
        <div role="status" className="added">
          <Check size={18} />
          {notice}
          <button
            onClick={() => {
              notify("");
              open("Your Cart");
            }}
          >
            View cart
          </button>
        </div>
      )}
      {panel && <Drawer key={panel} />}
    </ctx.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
