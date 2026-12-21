import React from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
export const shop = (t) => "#/shop/" + encodeURIComponent(t || "");

export function Logo() {
  return (
    <a className="logo" href="#/" aria-label="The Sticker Club home">
      <img src="/mark.svg" alt="" />
      <span>
        The Sticker <b>Club</b>
      </span>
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
export function Rays() {
  return (
    <svg
      aria-hidden="true"
      className="rays"
      viewBox="0 0 52 50"
      fill="currentColor"
    >
      <path d="M1 31 9 2q3-5 7 1L7 32zM14 34 40 9q6-3 6 5L18 39zM23 43l25-6q6 0 2 7l-26 4z" />
    </svg>
  );
}
export function Hero() {
  return (
    <section className="billboard">
      <img
        className="tiger"
        alt=""
        fetchPriority="high"
        src="/tiger-wave.webp"
      />
      <div className="wrap poster">
        <div className="slogan">
          <h1>
            <span>Peel. Stick.</span> <em>Stand out.</em>
          </h1>
          <p>Premium waterproof vinyl stickers.</p>
          <a className="btn gold" href={shop()}>
            Shop stickers <ArrowDown />
          </a>
        </div>
        <a className="artLink" href={shop("Japan Edit")}>
          Shop the Japan Edit <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}
