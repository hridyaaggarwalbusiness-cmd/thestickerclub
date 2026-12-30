import { publicCopy } from "./storefront";
import {
  Trophy,
  Volleyball,
  Gamepad2,
  SprayCan,
  Clapperboard,
  Swords,
  Shield,
  PawPrint,
  Car,
  Quote,
  Flame,
  Laugh,
  Skull,
} from "lucide-react";
import homePicks from "./homePicks.json";
import { placementMask } from "./placement.js";
import React from "react";
import { Artwork } from "./bridge";
import { find, products, settings } from "./catalog";
import { ArrowRight, Tags } from "lucide-react";
export const shop = (t) => "#/shop/" + encodeURIComponent(t || "");
export function Logo() {
  return (
    <a className="logo" href="#/" aria-label="Stickiverse home">
      <img src="/mark.svg" alt="" />
      <span>Stickiverse</span>
    </a>
  );
}
export function Star({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 40 44" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20 0C22 15 24 19 40 22C25 24 23 28 20 44C17 28 15 24 0 22C16 19 18 15 20 0Z"
      />
    </svg>
  );
}
const icons = [
  <g>
    {[3, 22].flatMap((x) =>
      [3, 22].map((y) => (
        <rect key={x + "-" + y} x={x} y={y} rx="3" width="15" height="15" />
      )),
    )}
  </g>,
  <path d="M18 4q2-4 4 0l4.5 9 10 1.6q4.4.6 1.2 4l-7.2 7 1.7 10q.6 4-3 2l-9.2-5-9.2 5q-3.6 2-3-2l1.7-10-7.2-7q-3.2-3.4 1.2-4L13.5 13Z" />,
  <>
    <path d="M5 15C4 3 5 2 15 10Q20 8 25 10C35 2 36 3 35 15C42 29 32 35 20 35S-2 29 5 15" />
    <g fill="#201b15">
      <circle cx="13" cy="21" r="2" />
      <circle cx="27" cy="21" r="2" />
      <path d="M17 23h6l-3 3Z" />
      <path
        d="M15 26q2 4 5 0 3 4 5 0"
        fill="none"
        stroke="#211c17"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </g>
  </>,
  <>
    <path d="M6 12Q9 6 16 9H24Q31 6 34 12C36 16 43 33 34 33Q31 33 26 27H14Q9 33 6 33C-3 33 4 16 6 12Z" />
    <g fill="#201b15">
      <path d="M11 14h3v9h-3zM8 17h9v3H8z" />
      <circle cx="26" cy="20" r="2" />
      <circle cx="30" cy="16" r="2" />
    </g>
  </>,
  <>
    <circle cx="20" cy="20" r="13" />
    <g fill="none" transform="rotate(-26 20 20)">
      <path
        d="M6 17C-13 26 22 31 36 23Q43 19 34 17"
        stroke="#201b15"
        strokeWidth="6"
      />
      <path
        d="M6 17C-13 26 22 31 36 23Q43 19 34 17"
        stroke="currentColor"
        strokeWidth="2.8"
      />
    </g>
    <path d="M32 1l1.5 4L38 6l-4.5 1.5L32 12l-1.5-4.5L26 6l4.5-1Z" />
  </>,
  <path d="M17 11C17 6 4 7 4 16q0 7 8 8-1 5-8 7l2 3c11-3 13-11 12-18q0-3-1-5Zm18 0c0-5-13-4-13 5q0 7 8 8-1 5-8 7l2 3c11-3 13-11 12-18q0-3-1-5Z" />,
  <path d="M20 2 9 16h5L6 24h6L4 32h13v5h6v-5h13l-8-8h6l-8-8h5Z" />,
  <>
    <path d="M2 11l10 7L20 5l8 13 10-7-5 18H7ZM7 31h26v3H7Z" />
    <circle cx="20" cy="5" r="2.6" />
    <circle cx="3" cy="11" r="2.4" />
    <circle cx="37" cy="11" r="2.4" />
  </>,
];

const symbols = {
  Cricket: Trophy,
  Football: Volleyball,
  Gaming: Gamepad2,
  "Street Art": SprayCan,
  "Film & Music": Clapperboard,
  Anime: Swords,
  Heroes: Shield,
  Animals: PawPrint,
  Cars: Car,
  Quotes: Quote,
  Attitude: Flame,
  Memes: Laugh,
  "Dark Art": Skull,
};
export function CategoryIcon({ index, name }) {
  const Symbol = Object.hasOwn(symbols, name) && symbols[name];
  if (Symbol) return <Symbol aria-hidden="true" strokeWidth={1.75} />;
  if (index === -1) return <Tags aria-hidden="true" />;
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor">
      {icons[index]}
    </svg>
  );
}
export function tracePiece({ currentTarget: image }) {
  if (image.src.endsWith("/favicon.svg")) return;
  const mask = placementMask(image);
  image.style.webkitMask = mask;
  image.style.mask = mask;
}

export function Hero({ inspect, pending }) {
  const copy = publicCopy(settings);
  const slots = ["cat", "vibes", "smile", "game", "astro"];
  // Use the same image IDs before and after the first live catalog snapshot.
  const featured = pending
    ? homePicks
    : (copy.picks || homePicks.map((p) => p.id)).map(
        (id, i) => find(id) || find(slots[i]),
      );
  const other = products.filter((p) => !featured.includes(p));
  return (
    <section className="billboard">
      <div className="poster wrap">
        <div className="slogan">
          <h1>
            {copy.title}
            <br />
            <em>{copy.accent}</em>
          </h1>
          <p>{copy.tagline}</p>
          <a href={shop()} className="btn gold">
            {copy.action} <ArrowRight />
          </a>
        </div>
        <div className="collage">
          <img className="ghostBadge" src="/mark.svg" alt="" />
          <svg
            className="doodles"
            viewBox="0 0 640 440"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M121 103l-25-19m37 3-11-27m-10 61-28-4M516 96l25-16m-18 35 27-2" />
          </svg>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Star key={n} className={"shine s" + n} />
          ))}
          {slots.map((id, i) => {
            const p = featured[i] || other.shift();
            if (!p) return null;
            return (
              <button
                className={"piece featuredPiece " + id}
                key={p.id}
                aria-label={"Explore " + p.name}
                aria-disabled={pending || undefined}
                onClick={
                  pending ? undefined : () => inspect(p.id, p.defaultSize)
                }
              >
                <Artwork
                  key={p.img}
                  onLoad={tracePiece}
                  src={p.img}
                  alt={p.name}
                  fetchPriority="high"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
