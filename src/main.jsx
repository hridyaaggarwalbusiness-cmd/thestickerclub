import { placementMask } from "./placement.js";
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
  QrCode,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/full.css";
import "./style.css";
import "./shop.css";
import {
  upi,
  categories,
  collections,
  products,
  originals,
  settings,
  available,
  originalItem,
  modelQuery,
  find,
  categoryIcon,
  categoryList,
  price,
  COD_FEE,
  totals,
} from "./catalog";
import PaymentImage from "./PaymentImage";
import { awaitingUPI, reviewPending, canRequest } from "./operations";
import OrderReceipt from "./OrderReceipt";
import CustomerGate from "./CustomerGate";
import { Star, Logo, Hero, shop, CategoryIcon } from "./art";
import { Artwork, api, hosted, useSubscription, useConfig } from "./bridge";
const adminLink = hosted
  ? "https://stickkerclub-admin.web.app/"
  : "/admin.html";
function useOffer() {
  const { savedCode: code, setCode } = useStore();
  const c = available(code) || available(settings.promo);
  return {
    c,
    code: available(code) ? code : "",
    apply: () => setCode(available(code) ? "" : c.code),
    amount: c?.kind === "flat" ? money(c.amount) : c?.amount + "%",
  };
}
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
  const { c, code, apply, amount } = useOffer();
  return (
    <div className="announcement">
      <div className="wrap">
        <span>
          <Truck size={16} />
          {!settings.fee || !settings.threshold
            ? "Free shipping across India"
            : "Free shipping on orders " + money(settings.threshold) + "+"}
        </span>
        <a href="#/track">Track order</a>
        {c && (
          <button
            onClick={apply}
            aria-pressed={!!code}
            title={code ? "Remove discount" : "Apply discount at checkout"}
          >
            {code ? (
              <>
                <Check size={16} />
                {amount} off applied · Undo
              </>
            ) : (
              <>
                Get {amount} off with <b>{c.code}</b>
                <TicketPercent size={16} />
              </>
            )}
          </button>
        )}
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
        placeholder="Sticker or model #"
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
            <a href="#/orders" className={page === "orders" ? "active" : ""}>
              Your orders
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
            <a
              href="#/orders"
              className="ico mobileOrders"
              aria-label="Your orders"
            >
              <Package />
            </a>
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
const builtins = new Set(originals.map((p) => p.id));
const featured = () => [
  ...products.filter((p) => !builtins.has(p.id)),
  ...displayOrder.map(find).filter(Boolean),
  ...products.filter((p) => builtins.has(p.id) && !displayOrder.includes(p.id)),
];
function Card({ p }) {
  const { inspect, add, cart, setCart, open } = useStore();
  const [selected, resize] = useState(
    () => cart.find((i) => i.id === p.id)?.size,
  );
  const size = p.sizes.includes(selected) ? selected : p.defaultSize;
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
          <Artwork
            loading="lazy"
            decoding="async"
            src={p.img}
            alt={p.name + " sticker"}
          />
        </button>
        {p.tags.includes("Bestsellers") &&
          (p.revision || ["cat", "astro", "moth"].includes(p.id)) && (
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
      {p.designNumber && (
        <small className="cardModel">Model #{p.designNumber}</small>
      )}
      <div className="cardBuy">
        {!!size && (
          <label>
            <select
              aria-label={p.name + " size"}
              className={String(size).length > 3 ? "longSize" : undefined}
              value={size}
              onChange={(e) => resize(Number(e.target.value))}
            >
              {p.sizes.map((v) => (
                <option key={v} value={v}>
                  {v} cm
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
        )}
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
  const { c, code, apply, amount } = useOffer();
  if (!c) return null;
  return (
    <aside className="clubOffer">
      <Artwork src="/mark.svg" alt="" loading="lazy" />
      <div>
        <h3>
          Get <em>{amount} off</em>
        </h3>
        <p>
          Save on your order with code <b>{c.code}</b>
          {c.minimum > 0 && " on " + money(c.minimum) + "+"}
        </p>
        <button className="btn gold" aria-pressed={!!code} onClick={apply}>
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
function Home({ pending }) {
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
  // Follow a selected category across a live rename. If it was hidden,
  // return to the full listing while keeping any search text.
  const previousCategories = useRef(categoryList);
  useEffect(() => {
    const before = previousCategories.current;
    previousCategories.current = categoryList;
    if (before === categoryList || !tag) return;
    const selected = before.entries.find((c) => !c.hidden && c.name === tag);
    if (!selected) return;
    const current = categoryList.entries.find(
      (c) => !c.hidden && c.id === selected.id,
    );
    if (current?.name !== tag) browse(current?.name || "", q);
  }, [categoryList, tag]);
  const filtered = range !== "All prices" || saved;
  function reset() {
    filter("All prices");
    setSaved(false);
    sortBy("Featured");
    browse("");
  }
  if (pending)
    return (
      <>
        <Hero inspect={inspect} pending />
        <section id="stickers" className="store wrap" aria-busy="true">
          <div
            className="facets"
            role="status"
            style={{
              minHeight: 84,
              alignItems: "center",
              justifyContent: "center",
              color: "white",
            }}
          >
            Loading stickers…
          </div>
        </section>
      </>
    );
  const count = categories.length + 1;
  const columns = (max) => Math.ceil(count / Math.ceil(count / max));
  const model = modelQuery(q);
  const items = featured().filter(
    (p) =>
      (!tag || p.tags.includes(tag)) &&
      (!saved || wish.includes(p.id)) &&
      (model
        ? p.designNumber === model
        : q
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .every((token) =>
              (
                p.name +
                " sticker " +
                p.tags.join(" ") +
                " " +
                p.description +
                (p.designNumber ? " model design #" + p.designNumber : "")
              )
                .toLowerCase()
                .includes(token),
            )) &&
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
        <div
          className="facets"
          style={{ "--columns": columns(8), "--phone-columns": columns(4) }}
          aria-label="Sticker categories"
        >
          {["", ...categories].map((c) => {
            return (
              <button
                key={c}
                aria-pressed={tag === c}
                onClick={() => {
                  if (!c) reset();
                  else browse(c === tag ? "" : c, q);
                }}
              >
                <CategoryIcon index={categoryIcon(c)} />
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
              <Artwork width="23" height="23" src="/favicon.svg" alt="" />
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
            Price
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
function shippingCopy() {
  return !settings.fee || !settings.threshold
    ? "Shipping is free."
    : "Shipping costs " +
        money(settings.fee) +
        " and is free from " +
        money(settings.threshold) +
        " before discounts.";
}
function Gallery({ p, size }) {
  const [outline, setOutline] = useState(null);
  const mask =
    outline?.src === p.img
      ? outline.mask
      : "linear-gradient(transparent,transparent)";
  const placement = { mask, WebkitMask: mask };
  function trace(event) {
    const image = event.currentTarget;
    if (image.src.endsWith("/favicon.svg")) return;
    setOutline({ src: p.img, mask: placementMask(image) });
  }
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
            <Artwork
              src={file || p.img}
              alt=""
              onLoad={file ? undefined : trace}
            />
            {file && (
              <Artwork
                src={p.img}
                style={placement}
                className="miniDecal"
                alt=""
              />
            )}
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
          <span
            className={"mockup scene" + view}
            style={{ "--size": Math.min(18, size || (view === 2 ? 9 : 9.5)) }}
          >
            {view > 0 && (
              <Artwork className="surface" src={mockups[view][1]} alt="" />
            )}
            <Artwork
              style={view ? placement : undefined}
              className="decal"
              src={p.img}
              alt={p.name}
            />
          </span>
          {view > 0 && <small>Placement preview</small>}
          {zoomed ? <ZoomOut /> : <ZoomIn />}
        </button>
      </div>
      <div className="deliveryNote">
        <Truck aria-hidden="true" />
        <div>
          <b>Delivery across India</b>
          <small>
            {settings.days} business days ·{" "}
            {settings.fee && settings.threshold
              ? "Free on " + money(settings.threshold) + "+"
              : "Free shipping"}
          </small>
        </div>
      </div>
    </div>
  );
}
function Details({ p, popup = false, startSize }) {
  const { add } = useStore(),
    [selected, set] = useState(startSize),
    size = p.sizes.includes(selected) ? selected : p.defaultSize,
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
            {p.tagIds.includes("Premium") && p.tags.includes("Premium") && (
              <span className="badge">Premium Collection</span>
            )}
            {popup ? <h2>{p.name}</h2> : <h1>{p.name} Sticker</h1>}
            {p.designNumber && (
              <small className="designNo">Model #{p.designNumber}</small>
            )}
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
            {!!size && (
              <>
                <b>Size</b>
                <div className="chips">
                  {p.sizes.map((n) => (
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
              </>
            )}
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
              <summary>Shipping & cancellations</summary>Standard delivery
              across India in {settings.days} business days. {shippingCopy()}{" "}
              <a href="#/help">Shipping and cancellation details</a>.
            </details>
          </div>
        </div>
      </div>
      {!popup && (
        <section className="wrap related">
          <h2>You may also like</h2>
          <Grid
            items={featured()
              .filter(
                (x) => x.id !== p.id && x.tags.some((t) => p.tags.includes(t)),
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
  return items.map((item, i) => {
    const { id, size, qty, unit } = item;
    const p = unit != null ? originalItem(item) : find(id);
    const designNumber = unit != null ? item.designNumber : p.designNumber;
    return (
      <div className="line" key={id + ":" + size}>
        <a href={find(id) ? product(id) : undefined}>
          <Artwork src={p.img} alt="" />
        </a>
        <div className="grow">
          <a href={find(id) ? product(id) : undefined}>
            <b>{p.name}</b>
          </a>
          <small>
            {[
              designNumber && "Model #" + designNumber,
              size ? size + " cm" : "",
              !edit && "Qty " + qty,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {edit && <Qty qty={qty} set={(q) => update(i, q)} />}
        </div>
        <div className="right">
          <b>{money((unit ?? price(id, size)) * qty)}</b>
          {edit && (
            <Icon
              icon={Trash2}
              label={"Remove " + p.name}
              onClick={() => update(i, 0)}
            />
          )}
        </div>
      </div>
    );
  });
}
function Amounts({ bill: { subtotal, discount, total, shipping, codFee } }) {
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
      {!!codFee && (
        <p>
          COD convenience fee<span>{money(codFee)}</span>
        </p>
      )}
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
          ? "Add " +
            money(settings.threshold - bill.subtotal) +
            " for free shipping"
          : "You’ve unlocked free shipping!"}
      </div>
      <progress
        className="deliveryProgress"
        aria-label="Free delivery progress"
        max={settings.threshold || 1}
        value={bill.shipping ? bill.subtotal : settings.threshold || 1}
      />
      <Lines items={cart} edit />
      <div className="cartEnd">
        <CouponInput />
        <Amounts bill={bill} />
        <small className="cartFee">
          Cash on delivery adds {money(COD_FEE)} at checkout.
        </small>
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
function CouponInput({ manual = false, busy = false }) {
  const { cart, code, savedCode, setCode } = useStore();
  const [promo, setPromo] = useState(savedCode),
    [msg, message] = useState("");
  useEffect(() => {
    setPromo(savedCode);
    message("");
  }, [code, savedCode]);
  function apply() {
    try {
      const c = promo.trim().toUpperCase();
      if (!c) throw Error("Enter a promo code.");
      totals(cart, c);
      setCode(c);
      message("");
    } catch (e) {
      message(e.message);
    }
  }
  return (
    <>
      <div className="row promoInput">
        <input
          aria-label="Promo code"
          placeholder="Promo code"
          value={promo}
          disabled={!!code || manual || busy}
          onChange={(e) => {
            message("");
            setPromo(e.target.value);
          }}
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
          disabled={manual || busy}
          onClick={() => (code ? (setCode(""), setPromo("")) : apply())}
        >
          {code ? "Remove" : "Apply"}
        </button>
      </div>
      {manual && (
        <small>To edit a coupon, switch payment methods before paying.</small>
      )}
      {savedCode && !code && (
        <small>
          Coupon {savedCode} is not applied. Check the minimum or expiry.{" "}
          <button
            type="button"
            disabled={manual || busy}
            onClick={() => setCode("")}
          >
            Remove
          </button>
        </small>
      )}
      {msg && (
        <p role="alert" className="error">
          {msg}
        </p>
      )}
    </>
  );
}
function Checkout() {
  const { cart, user, code, online, complete } = useStore(),
    [payment, choose] = useState("cod"),
    [proof, attach] = useState(""),
    [quote, lock] = useState(null),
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
  const bill = totals(cart, code, payment);
  const manual = payment === "upi";
  const changed =
    manual &&
    (!upi.enabled ||
      quote?.revision !== upi.revision ||
      quote?.total !== bill.total ||
      quote?.cart !== JSON.stringify(cart));
  function selectPayment(method) {
    if (
      manual &&
      !window.confirm(
        "Switch payment method? Only switch if you have not paid. If you paid, keep the screenshot and contact support.",
      )
    )
      return;
    choose(method);
    attach("");
    err("");
    lock(
      method === "upi"
        ? {
            revision: upi.revision,
            total: totals(cart, code, method).total,
            cart: JSON.stringify(cart),
          }
        : null,
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    err("");
    setBusy(true);
    try {
      const { method, ...address } = dataOf(e);
      if (method !== payment || (manual && (!proof || changed)))
        throw Error("Check your payment details before submitting.");
      const out = await api("orders", {
        address,
        method,
        ...(manual ? { proof, upiRevision: quote.revision } : {}),
        items: cart,
        expected: bill.total,
        code,
        key,
      });
      if (out.url) {
        location.assign(out.url);
        return;
      }
      complete(out);
    } catch (ex) {
      err(
        ex.message +
          (manual
            ? " If you paid, do not pay again. Check Your orders and contact support with your bank reference."
            : ""),
      );
      setBusy(false);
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
          <small>Delivery within India in {settings.days} business days.</small>
          <h3>Payment method</h3>
          <small>
            All sales are final. No returns or refunds except where required by
            law.
          </small>
          <label className="payment">
            <input
              type="radio"
              disabled={busy}
              checked={payment === "cod"}
              onChange={() => selectPayment("cod")}
              value="cod"
              name="method"
            />
            <span>
              Cash on delivery
              <small>
                A {money(COD_FEE)} convenience fee applies when you pay on
                delivery.
              </small>
            </span>{" "}
            <Truck />
          </label>
          {((upi.enabled && bill.total > (bill.codFee || 0)) || manual) && (
            <>
              <label className="payment">
                <input
                  type="radio"
                  name="method"
                  value="upi"
                  checked={manual}
                  disabled={busy}
                  onChange={() => selectPayment("upi")}
                />
                Pay by UPI <QrCode />
              </label>
              {manual &&
                (changed ? (
                  <div role="alert" className="reviewNote">
                    Payment details changed. Do not pay again. If you already
                    paid,{" "}
                    <a className="textlink" href="#/contact">
                      contact support
                    </a>{" "}
                    with your bank reference. Otherwise reselect your payment
                    method.
                  </div>
                ) : (
                  <section className="upiPay">
                    <strong>
                      Pay {money(bill.total)} to {upi.payee}
                    </strong>
                    <p>
                      Scan with your UPI app. Check the recipient and enter the
                      exact total, including delivery.
                    </p>
                    <img
                      className="payQR"
                      src={upi.qr}
                      alt="Store UPI payment QR code"
                    />
                    <a
                      download={
                        upi.qr.startsWith("data:image/jpeg")
                          ? "stickiverse-upi.jpg"
                          : "stickiverse-upi.webp"
                      }
                      className="textlink"
                      href={upi.qr}
                    >
                      Save QR to scan from your gallery
                    </a>
                    <h4>Attach proof of payment</h4>
                    <p>
                      Include the successful payment, recipient, amount and UPI
                      reference. Hide your balance and unrelated details. Never
                      share a PIN or OTP.
                    </p>
                    <PaymentImage
                      value={proof}
                      change={attach}
                      disabled={busy}
                    />
                    <small>
                      Our team checks the bank credit before confirming your
                      order.
                    </small>
                  </section>
                ))}
            </>
          )}
          {online && (
            <label className="payment">
              <input
                type="radio"
                name="method"
                value="stripe"
                checked={payment === "stripe"}
                disabled={busy}
                onChange={() => selectPayment("stripe")}
              />
              Pay online with Stripe
              <LockKeyhole />
            </label>
          )}
        </div>
        <div className="box">
          <h3>Order summary ({sumQty(cart)})</h3>
          <Lines items={cart} />
          <CouponInput manual={manual} busy={busy} />
          <Amounts bill={bill} />
          {error && <p className="error">{error}</p>}
          {manual && !proof && !changed && (
            <small className="proofNeeded">
              Attach your payment screenshot to place the order.
            </small>
          )}
          <button
            disabled={busy || (manual && (!proof || changed))}
            className="btn gold full"
          >
            {busy
              ? "Processing…"
              : manual
                ? "I’ve paid · Place order"
                : "Place Order"}{" "}
            <ArrowRight />
          </button>
        </div>
      </form>
    </div>
  );
}
function Order({ order, success = false, tracked = false }) {
  const [snapshot, update] = useState(order),
    [error, set] = useState(""),
    [confirm, ask] = useState(false),
    [sending, send] = useState(false);
  const { refreshOrders, orders } = useStore();
  const item = tracked ? snapshot : order;
  useSubscription(
    tracked && order.key
      ? (service) => service.subscribe("receipt", order, update, set)
      : null,
    [tracked, order.id, order.email],
    set,
  );
  async function cancel() {
    if (sending) return;
    set("");
    send(true);
    try {
      const out = await api("cancel", { id: item.id, email: item.email });
      update(out);
      refreshOrders();
      ask(false);
    } catch (ex) {
      set(ex.message);
    } finally {
      send(false);
    }
  }
  return (
    <div className="box order">
      {success && (
        <div className="center">
          <Check className="tick" />
          <h2>
            {awaitingUPI(item)
              ? "Order placed"
              : item.status === "Cancelled"
                ? "Order cancelled"
                : "Order confirmed"}
          </h2>
          {item.status === "Payment review" ? (
            <small className="reviewCaption">
              Our team is verifying your UPI payment. We’ll confirm your order
              once the payment is verified.
            </small>
          ) : (
            !awaitingUPI(item) && (
              <p>
                Sign in with the same account to track your order on another
                device.
              </p>
            )
          )}
        </div>
      )}
      <div className="row">
        <b>{item.id}</b>
        <span className="badge">{item.status}</span>
      </div>
      <small>
        {new Date(item.created).toLocaleDateString("en-IN")} ·{" "}
        {item.method === "upi"
          ? awaitingUPI(item)
            ? "UPI · " + item.payee
            : "UPI · Payment verified"
          : item.method === "cod"
            ? "Cash on delivery"
            : "Paid online"}
      </small>
      {!success && item.status === "Payment review" && (
        <small className="reviewCaption">
          We’re checking the bank credit. No further payment is needed.
        </small>
      )}
      {item.status === "Payment issue" && (
        <div className="reviewNote">
          We couldn’t match your payment to a bank credit. Please{" "}
          <a className="textlink" href="#/contact">
            contact support
          </a>{" "}
          with your order number and UPI reference. Do not pay again.
        </div>
      )}
      {item.shipment && (
        <div className="reviewNote" role="status">
          <strong>{item.shipment.state}</strong>
          {item.shipment.pickup === "scheduled" && (
            <p>Pickup scheduled · {item.shipment.pickupDate}</p>
          )}
          <small>
            Updated {new Date(item.shipment.updated).toLocaleString("en-IN")}
          </small>
        </div>
      )}
      {item.carrier && (
        <p>
          Shipment · {item.carrier} · Tracking number {item.tracking}
        </p>
      )}
      <Lines items={item.items} />
      <Amounts bill={item.bill} />
      <OrderReceipt order={item} />
      {sending && (
        <p role="status">
          Sending your request… Waiting for store confirmation.
        </p>
      )}
      {!sending && item.cancelRequested && (
        <div role="status" className="reviewNote">
          <strong>
            {reviewPending(item)
              ? "Cancellation requested"
              : item.cancelApproved
                ? "Cancellation approved"
                : "Cancellation declined"}
          </strong>
          <small>
            {new Date(
              item.cancelApproved ||
                item.cancelDeclined ||
                item.cancelRequested,
            ).toLocaleString("en-IN")}
          </small>
          {reviewPending(item)
            ? "Your request was sent to the store. Your order remains active and shipping is on hold until the team reviews it."
            : item.cancelApproved
              ? "The store approved your request and cancelled this order."
              : "The store declined your request. Contact us if you need help."}
        </div>
      )}
      {canRequest(item) &&
        (!tracked ||
          orders?.some((o) => o.id === item.id && o.email === item.email)) &&
        (confirm ? (
          <div className="reviewNote">
            <strong>Request cancellation?</strong>
            The store will review your request. Your order will only be
            cancelled after approval.
            <div className="row">
              <button disabled={sending} onClick={() => ask(false)}>
                Keep order
              </button>
              <button disabled={sending} className="btn dark" onClick={cancel}>
                {sending ? "Sending…" : "Send request"}
              </button>
            </div>
          </div>
        ) : (
          <button className="textlink" onClick={() => ask(true)}>
            Request cancellation
          </button>
        ))}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
function SignInPrompt({ page }) {
  const { loginButton } = useStore();
  const checkout = page === "checkout",
    support = page === "contact";
  return (
    <section className="loginPrompt box">
      <img src="/mark.svg" alt="Stickiverse" width="74" />
      <h2>
        {checkout
          ? "Sign in to check out"
          : support
            ? "Sign in to contact us"
            : page
              ? "Sign in to view orders"
              : "Sign in with Google"}
      </h2>
      <p>
        {checkout
          ? "Your cart is saved. Continue with Google to enter your delivery details and place your order."
          : support
            ? "Sign in to send a message to our support team."
            : "Use the same Google account on any device to see your orders and track deliveries."}
      </p>
      {loginButton}
      {page && (
        <a className="textlink" href={checkout ? "#/cart" : "#/"}>
          {checkout ? "Back to cart" : "Continue shopping"}
        </a>
      )}
    </section>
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
  const { user, setUser, orders } = useStore(),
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
          {hosted && (
            <p>Signed in with Google. Your orders are saved to this account.</p>
          )}
          {hosted && !user.verified && (
            <button
              type="button"
              className="textlink"
              onClick={(e) => emailAction("verify", e.currentTarget.form)}
            >
              Verify email address
            </button>
          )}

          {user.manager && (
            <a className="btn gold full" href={adminLink}>
              Store management
            </a>
          )}
          <button className="textlink">Sign out</button>
        </>
      ) : (
        <>
          <h2>{reg ? "Create account" : "Welcome back"}</h2>
          <p>
            {orders?.length
              ? "Signing in switches to your account orders. Save any guest order numbers first."
              : "Sign in for purchases made with your account."}
          </p>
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
      <a href="#/orders" className="btn outline full">
        Your orders <Package />
      </a>
      <a href="#/track" className="btn outline full">
        Track an order <Truck />
      </a>
    </form>
  );
}
function LatestOrder() {
  const { orders } = useStore();
  const latest = orders?.[0];
  if (!latest) return null;
  return (
    <a className="recentOrder" href="#/orders">
      <div className="wrap">
        <Artwork src={originalItem(latest.items[0]).img} alt="" />
        <div>
          <b>Your orders ({orders.length})</b>
          <small>
            Latest ·{" "}
            {new Date(latest.created).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </small>
        </div>
        <span className="badge">
          {reviewPending(latest) ? "In review" : latest.status}
        </span>
        <ChevronRight size={18} />
      </div>
    </a>
  );
}

function Orders({ track }) {
  const { user, open, orders, orderError, refreshOrders } = useStore(),
    [result, set] = useState(null),
    [error, err] = useState("");
  async function submit(e) {
    e.preventDefault();
    err("");
    set(null);
    try {
      set(await api("track", dataOf(e)));
    } catch (ex) {
      err(ex.message);
    }
  }
  async function forget() {
    if (
      !window.confirm(
        "Forget guest orders in this browser? Your orders will still be active. Keep your order numbers and checkout emails to track them later.",
      )
    )
      return;
    try {
      await api("forget", {});
      refreshOrders();
    } catch (e) {
      err(e.message);
    }
  }
  if (track)
    return (
      <div className="wrap page narrow">
        <h1>Track order</h1>
        {hosted && <p>Use the Google account you checked out with.</p>}
        <a className="historyLink" href="#/orders">
          <Package size={18} /> Your orders
        </a>
        <form onSubmit={submit}>
          <Field field={["id", "Order number", "text", "off"]} />
          <Field field={shippingFields[1]} value={user?.email} />
          <button className="btn dark full">
            Track order <ArrowRight />
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        {result && <Order key={result.id} order={result} tracked />}
      </div>
    );
  return (
    <div className="wrap page narrow">
      <h1>Your orders</h1>
      <p>
        {user
          ? "Orders placed with your account."
          : "Guest orders appear here while you use the same browser profile."}
      </p>
      <a className="historyLink" href="#/track">
        <Truck size={18} /> Track another order <ArrowRight size={16} />
      </a>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {orderError ? (
        <p role="alert" className="error">
          We couldn't load your orders.{" "}
          <button onClick={() => location.reload()}>Try again</button>
        </p>
      ) : orders === null ? (
        <p role="status">Loading orders…</p>
      ) : orders.length ? (
        <>
          {orders.map((o) => (
            <Order key={o.id} order={o} />
          ))}
          {!user && (
            <button className="textlink" onClick={forget}>
              Forget guest orders on this device
            </button>
          )}
        </>
      ) : (
        <>
          {!user && (
            <button className="textlink" onClick={() => open("Account")}>
              Sign in for account orders
            </button>
          )}
          <Empty
            title="No orders yet"
            text="Your purchases will appear here after checkout."
          />
        </>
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
          <h1>About Stickiverse</h1>
          <p>
            We make vinyl stickers for the everyday things you carry. A koi for
            your sketchbook. A tiny astronaut for your water bottle. A cat in
            shades, just because.
          </p>
          <p>
            Our collection pairs playful characters with detailed artwork
            inspired by Japanese prints, retro technology and the outdoors. Each
            design has its own selection of die-cut sizes.
          </p>
          <a className="btn dark" href={shop()}>
            Explore the shop <ArrowRight />
          </a>
        </div>
        <div className="productArt">
          <Artwork src="/stickers/koi.webp" alt="Golden Koi" />
        </div>
      </div>
    );
  return (
    <div className="page wrap narrow">
      <h1>Help & policies</h1>
      <h3>Shipping</h3>
      <p>
        We deliver within India in {settings.days} business days.{" "}
        {shippingCopy()} Use your order number and checkout email to{" "}
        <a href="#/track">track an order</a>.
      </p>
      <h3>Payments & cancellations</h3>
      <p>
        UPI payments are checked manually against bank credits. If your bank
        shows a debit, never pay twice. Contact us with your order number and
        transaction reference. Request cancellation in{" "}
        <a href="#/orders">Your orders</a> before shipment booking. Shipping
        pauses during review. The order is cancelled only if the store approves.
        All sales are final. We do not accept returns or offer refunds, except
        where required by law. If your order arrives damaged or incorrect,{" "}
        <a href="#/contact">contact us</a> with the order number.
      </p>
      <h3>Sticker care</h3>
      <p>
        Clean and dry your surface, then press firmly from the center out.
        Hand-wash decorated bottles and avoid abrasive cleaners.
      </p>
      <h3>Privacy</h3>
      <p>
        We store UPI screenshots privately for manual bank reconciliation. Only
        store managers can retrieve these uploads. We store checkout and account
        information to fulfill and track orders with our courier, and messages
        to handle support requests. This browser stores your cart, wishlist and
        a session that lets you see past orders. Anyone using the same browser
        profile may see those orders. On a shared device, sign out from My
        account when you finish. Contact us for data access or deletion
        requests.
      </p>
    </div>
  );
}
function Drawer() {
  const { panel, open, wish, cart, selection, loginButton } = useStore(),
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
            <a href="#/orders">Your orders</a>
            <button onClick={() => open("Account")}>
              {loginButton ? "Sign in" : "My account"}
            </button>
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
          find(selection.id) && (
            <Details p={find(selection.id)} startSize={selection.size} popup />
          )
        ) : loginButton ? (
          <SignInPrompt />
        ) : (
          <Account />
        )}
      </div>
    </dialog>
  );
}
function Management() {
  return (
    <div className="wrap page">
      <a href={adminLink} className="btn gold">
        Open admin panel <ArrowRight />
      </a>
    </div>
  );
}
function Footer() {
  const { open } = useStore();
  return (
    <>
      <div className="perks wrap">
        {[
          [
            Truck,
            "Free shipping",
            settings.fee && settings.threshold
              ? "On orders from " + money(settings.threshold)
              : "Across India",
          ],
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
            <a href="#/help">Shipping & Cancellations</a>
            <a href="#/contact">Contact</a>
          </div>
          <div>
            <b>Account</b>
            <a href="#/orders">Your orders</a>
            <button onClick={() => open("Account")}>My Account</button>
            <button onClick={() => open("Wishlist")}>Wishlist</button>
            <a href="#/help">Privacy</a>
          </div>
        </div>
        <small className="wrap">
          © {new Date().getFullYear()} Stickiverse. All rights reserved.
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
function App({ customer, loginButton }) {
  const [hash, setHash] = useState(location.hash),
    [panel, open] = useState(""),
    [rawCart, setCart] = useSaved("stick-bag", []),
    [rawWish, setWish] = useSaved("stick-wish", []),
    [lastId, saveId] = useSaved(
      "stick-last-order",
      read("stick-receipt", null)?.id || "",
    ),
    [orders, setOrders] = useState(null),
    [orderError, failOrders] = useState(""),
    [refresh, reload] = useState(0),
    [user, setUser] = useState(customer || null),
    [savedCode, setCode] = useSaved("club-coupon", ""),
    [online, setOnline] = useState(false);

  const { revision, configError } = useConfig();
  const cart = rawCart.filter((i) => find(i.id)?.sizes.includes(i.size));
  const wish = rawWish.filter((id) => find(id));
  const discount = available(savedCode);
  const subtotal = cart.reduce((n, i) => n + price(i.id, i.size) * i.qty, 0);
  const code = discount && subtotal >= discount.minimum ? savedCode : "";
  useEffect(() => {
    if (!revision) return;
    if (cart.length !== rawCart.length) {
      setCart(cart);
      notify("Unavailable designs or sizes removed from your cart");
    }
    if (wish.length !== rawWish.length) setWish(wish);
    if (selection && !find(selection.id)) open("");
  }, [revision]);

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
  const receipt = orders?.find(
    (order) =>
      order.id === lastId || (order.originalId && order.originalId === lastId),
  );
  const refreshOrders = () => {
    if (!hosted) reload((v) => v + 1);
  };
  function receiveOrders(items) {
    if (items?.length === 0) saveId("");
    failOrders("");
    setOrders(items);
  }
  function historyError(message) {
    setOrders(null);
    failOrders(message);
  }

  useSubscription(
    customer &&
      ((service) =>
        service.subscribe(
          "orders",
          { uid: customer?.id },
          receiveOrders,
          historyError,
        )),
    [],
    historyError,
  );
  useEffect(() => {
    // Older builds saved a complete receipt including the checkout email.
    localStorage.removeItem("stick-receipt");
  }, []);
  useEffect(() => {
    if (hosted) return;
    let active = true;
    async function restore() {
      try {
        const r = await api("me");
        if (!active) return;
        setUser(r.user);
        setOnline(r.online);
        const results = r.user || r.guest ? await api("orders") : [];
        if (active) receiveOrders(results);
      } catch (e) {
        if (active) historyError(e.message);
      }
    }
    restore();
    window.addEventListener("focus", refreshOrders);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshOrders);
    };
  }, [refresh, page]);
  useEffect(() => {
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
          "Premium Vinyl Stickers") + " | Stickiverse";
  }, [hash, revision]);
  function add(
    id,
    size = find(id)?.defaultSize,
    qty = 1,
    buy = false,
    quick = false,
  ) {
    if (
      cart.length >= 100 &&
      !cart.some((i) => i.id === id && i.size === size)
    ) {
      window.alert(
        "You can order up to 100 different sticker sizes at a time.",
      );
      return;
    }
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
      notify(find(id).name + (size ? " · " + size + " cm" : "") + " added");
    else open("Your Cart");
  }
  function complete(out) {
    saveId(out.originalId || out.id);
    refreshOrders();
    setCart([]);
    setCode("");
    location.hash = "#/confirmation";
  }
  return (
    <ctx.Provider
      value={{
        loginButton,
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
        setUser: (next) => {
          setUser(next);
          if (!hosted) setOrders(null);
          refreshOrders();
        },
        orders,
        orderError,
        refreshOrders,
        add,
        complete,
        code,
        savedCode,
        setCode,
        online,
      }}
    >
      <Header />
      {!page && <LatestOrder />}
      {configError && (
        <div className="wrap" role="alert">
          Store updates are unavailable.{" "}
          <button onClick={() => location.reload()}>Reconnect</button>
        </div>
      )}
      <main key={onHome ? "store" : hash}>
        {loginButton &&
        [
          "checkout",
          "orders",
          "track",
          "confirmation",
          "paid",
          "contact",
        ].includes(page) ? (
          <div className="wrap narrow page">
            <SignInPrompt page={page} />
          </div>
        ) : onHome ? (
          <Home pending={hosted && !revision} />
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
            <a href="#/orders" className="btn outline full">
              Your orders <Package />
            </a>
            <a href={shop()} className="btn dark full">
              Continue shopping <ArrowRight />
            </a>
          </div>
        ) : page === "orders" || page === "track" || page === "confirmation" ? (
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
createRoot(document.getElementById("root")).render(
  hosted ? (
    <CustomerGate>
      {(customer, loginButton) => (
        <App
          key={customer?.id || "guest"}
          customer={customer}
          loginButton={loginButton}
        />
      )}
    </CustomerGate>
  ) : (
    <App />
  ),
);
