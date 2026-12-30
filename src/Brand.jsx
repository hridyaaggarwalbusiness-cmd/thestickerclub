import { publicCopy, chatLink } from "./storefront";
import React, { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Truck,
  ShoppingBag,
  Heart,
  Package,
  ShieldCheck,
  Sparkles,
  MessageCircle,
  Mail,
  Phone,
  Plus,
} from "lucide-react";
import { shop, tracePiece } from "./art";
import { Artwork } from "./bridge";
import { products, find, settings, upi, COD_FEE } from "./catalog";
import { curated } from "./edits";
import picks from "./homePicks.json";
import "./brand.css";

const rupees = (n) => "₹" + n.toLocaleString("en-IN");
export function About({ pending }) {
  const copy = publicCopy(settings);
  const [selected, choose] = useState(0);
  const available = pending
    ? picks
    : (copy.picks || picks.map((p) => p.id)).map(find).filter(Boolean);
  const current = available[selected] || available[0];
  const priceList = new Set(products.map((p) => p.price));
  const groups = curated()
    .map((e) => ({ ...e, designs: e.ids.map(find).filter(Boolean) }))
    .filter((e) => e.designs.length);
  return (
    <div className="story">
      <section className="storyIntro wrap">
        <div>
          <div className="brandLabel">
            <img src="/mark.svg" alt="" />
            About Stickiverse
          </div>
          <h1>
            {copy.aboutTitle} <em>{copy.aboutAccent}</em>
          </h1>
          <p>{copy.story}</p>
          <p>
            Choose individual {copy.material.toLowerCase()} stickers
            {!pending && priceList.size === 1
              ? " for " + rupees([...priceList][0]) + " each"
              : ""}
            . They’re {copy.waterproof.toLowerCase()} and{" "}
            {copy.fade.toLowerCase()}. Try a design on the laptop here, or open
            a sticker to see it on a bottle.
          </p>
          <a className="btn dark" href={shop()}>
            Shop all stickers <ArrowRight />
          </a>
        </div>
        {current && (
          <div className="tryDesk">
            <div className="deskPicture">
              <img
                className="deskPhoto"
                src="/desk.webp"
                alt="Silver laptop on a desk"
              />
              <Artwork
                key={current.img}
                className="tryDecal"
                src={current.img}
                onLoad={tracePiece}
                alt={current.name}
              />
            </div>
            <div className="tryPicker">
              <div>
                <b>Try a sticker</b>
                <small aria-live="polite">
                  {pending ? (
                    current.name
                  ) : (
                    <a href={"#/product/" + current.id}>
                      {current.name} <ArrowUpRight size={14} />
                    </a>
                  )}
                </small>
              </div>
              <div>
                {available.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => choose(i)}
                    aria-label={"Try " + p.name}
                    aria-pressed={current === p}
                  >
                    <Artwork src={p.img} alt="" onLoad={tracePiece} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
      {!pending && groups.length > 0 && (
        <section className="brandPicks">
          <div className="wrap">
            <div className="brandLabel">
              <Sparkles size={17} /> Stickiverse collections
            </div>
            <h2>Find your favourites</h2>
            <div className="editRows">
              {groups.map(({ name, designs }) => (
                <a href={shop(name)} key={name}>
                  <div>
                    {designs.slice(0, 2).map((p) => (
                      <Artwork
                        key={p.id}
                        src={p.img}
                        alt=""
                        onLoad={tracePiece}
                      />
                    ))}
                  </div>
                  <span>
                    {name}
                    <ArrowUpRight />
                  </span>
                  <small>
                    {designs.length}{" "}
                    {designs.length === 1 ? "design" : "designs"}
                  </small>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="storyEnd wrap">
        <div>
          <Heart />
          <h3>Save a favourite</h3>
          <p>
            Tap the heart on a sticker to keep it in your wishlist on this
            browser.
          </p>
        </div>
        <div>
          <ShoppingBag />
          <h3>Find it again</h3>
          <p>
            Each sticker has a model number. Enter it in the search bar to go
            straight to that design.
          </p>
        </div>
        <div>
          <Package />
          <h3>Follow your order</h3>
          <p>
            Sign in with the Google account you used at checkout to see tracking
            updates and your receipt in <a href="#/orders">Your orders</a>.
          </p>
        </div>
      </section>
    </div>
  );
}

export function ContactLinks() {
  const { email, phone, second } = publicCopy(settings);
  return (
    <address className="brandContacts">
      <a href={"mailto:" + email}>
        <Mail />
        {email}
      </a>
      {[...new Set([phone, second].filter(Boolean))].map((n) => (
        <a key={n} href={"tel:+91" + n}>
          <Phone />
          +91 {n.slice(0, 5)} {n.slice(5)}
        </a>
      ))}
    </address>
  );
}
export function FloatingChat() {
  const copy = publicCopy(settings);
  return copy.chat ? (
    <a
      className="waChat"
      aria-label="Chat with Stickiverse on WhatsApp"
      title="Chat on WhatsApp"
      target="_blank"
      rel="noopener noreferrer"
      href={chatLink(copy)}
    >
      <MessageCircle className="bubble" aria-hidden="true" />
      <Phone className="handset" aria-hidden="true" />
      <span>WhatsApp</span>
    </a>
  ) : null;
}
export function CareLayout({ contact = false, children }) {
  return (
    <div className="wrap carePage">
      <div className="careIntro">
        <div className="brandLabel">
          <img src="/mark.svg" alt="" />
          Stickiverse support
        </div>
        <h1>{contact ? "Contact us" : "Help & policies"}</h1>
        <p>
          {contact
            ? publicCopy(settings).support
            : "Check delivery charges, payment options and what to do if something goes wrong with your order."}
        </p>
        {contact && <ContactLinks />}
        <div className="careLinks">
          <a href="#/orders">
            <ShoppingBag />
            Your orders
            <ArrowUpRight />
          </a>
          <a href="#/track">
            <Truck />
            Track an order
            <ArrowUpRight />
          </a>
          {contact ? (
            <a href="#/help">
              <ShieldCheck />
              Help & policies
              <ArrowUpRight />
            </a>
          ) : (
            <a href="#/contact">
              <MessageCircle />
              Contact us
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
      <div className="careContent">{children}</div>
    </div>
  );
}

export function Help({ section }) {
  const questions = [
    [
      "shipping",
      "Delivery in India",
      <>
        <p>
          Estimated delivery is {settings.days} days.{" "}
          {!settings.threshold || !settings.fee ? (
            "Shipping is free."
          ) : (
            <>
              Shipping costs {rupees(settings.fee)} on orders below{" "}
              {rupees(settings.threshold)} and is free from{" "}
              {rupees(settings.threshold)}. The threshold uses your sticker
              subtotal before discounts.
            </>
          )}
        </p>
        <p>
          After shipment booking, check <a href="#/orders">Your orders</a> for
          tracking updates. The first scan can take time to appear.
        </p>
      </>,
    ],
    [
      "payment",
      "Payment options",
      <>
        <p>
          Cash on delivery adds {rupees(COD_FEE)} to the order total, even when
          shipping is free.
        </p>
        {upi.enabled && (
          <p>
            For UPI, pay the exact amount shown at checkout and attach the
            payment screenshot. We check it against the bank credit. If your
            account was debited, do not pay again.{" "}
            <a href="#/contact">Contact us</a> with the order number and
            transaction reference.
          </p>
        )}
      </>,
    ],
    [
      "changes",
      "Cancellations",
      <p>
        Before shipment booking, request cancellation in{" "}
        <a href="#/orders">Your orders</a>. We pause shipment while we check the
        request. Your order is cancelled only once we approve it.
      </p>,
    ],
    [
      "returns",
      "Returns and damaged orders",
      <p>
        {publicCopy(settings).returns} <a href="#/contact">Contact us</a>
      </p>,
    ],
    ["care", "How to apply a sticker", <p>{publicCopy(settings).care}</p>],
    [
      "privacy",
      "Privacy and account data",
      <>
        <p>{publicCopy(settings).privacy}</p>
        <p>
          Your browser stores your cart, wishlist and session. On a shared
          device, sign out after shopping. To request access to your data or ask
          for deletion, <a href="#/contact">contact Stickiverse</a>.
        </p>
      </>,
    ],
  ];
  return (
    <CareLayout>
      <div className="questions">
        {questions.map(([id, title, body]) => (
          <details key={id} open={id === (section || "shipping")}>
            <summary>
              {title}
              <Plus size={20} />
            </summary>
            {body}
          </details>
        ))}
      </div>
    </CareLayout>
  );
}
