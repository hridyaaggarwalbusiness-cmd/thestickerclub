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
import { edits } from "./edits";
import picks from "./homePicks.json";
import "./brand.css";

const rupees = (n) => "₹" + n.toLocaleString("en-IN");
export function About({ pending }) {
  const [selected, choose] = useState(0);
  const available = pending
    ? picks
    : picks.map((p) => find(p.id)).filter(Boolean);
  const current = available[selected] || available[0];
  const priceList = new Set(products.map((p) => p.price));
  const groups = edits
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
            Make it <em>yours.</em>
          </h1>
          <p>
            We started Stickiverse to make it affordable to put a little of
            yourself on the things you use every day. A laptop lid can fit both
            your love of cricket and a panda in sunglasses.
          </p>
          <p>
            Choose individual glossy vinyl stickers
            {!pending && priceList.size === 1
              ? " for " + rupees([...priceList][0]) + " each"
              : ""}
            . They’re waterproof and fade-resistant. Try a design on the laptop
            here, or open a sticker to see it on a bottle.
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
  return (
    <address className="brandContacts">
      <a href="mailto:stickiverse25@gmail.com">
        <Mail />
        stickiverse25@gmail.com
      </a>
      <a href="tel:+919619157301">
        <Phone />
        +91 96191 57301
      </a>
      <a href="tel:+919460980663">
        <Phone />
        +91 94609 80663
      </a>
    </address>
  );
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
            ? "Asking about a sticker? Include its model number. For an order, include the STV number from your receipt."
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
        We don’t accept returns. If anything is wrong with your order, please{" "}
        <a href="#/contact">contact us</a> with your order number and a brief
        description. We’ll help you find a solution.
      </p>,
    ],
    [
      "care",
      "How to apply a sticker",
      <p>
        Choose a smooth, clean, dry surface. Check the placement before you peel
        off the backing. Press from the centre to the edges to smooth out air
        bubbles. Keep laptop vents and sensors clear.
      </p>,
    ],
    [
      "privacy",
      "Privacy and account data",
      <>
        <p>
          We use your account, address and order details to process your
          purchase and share delivery details with our courier. We keep messages
          to respond to support requests. Store managers can access UPI
          screenshots to check payments.
        </p>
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
