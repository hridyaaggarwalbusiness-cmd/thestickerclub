import React from "react";
import { find, categories } from "./catalog";
import { ArrowRight } from "lucide-react";
export const shop = (t) => "#/shop/" + encodeURIComponent(t || "");
export function Logo() {
  return (
    <a className="logo" href="#/">
      <img src="/mark.svg" alt="" />
      Stickerly<span>.</span>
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
  <path d="M21 2c2 8-7 11-5 19 3-1 5-4 6-7 9 9 6 19 0 22C36 34 40 21 31 11c1 6-3 7-3 7 1-6-1-12-7-16Zm-8 9C3 20 4 32 17 36 9 28 15 20 13 11Z" />,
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
export function CategoryBar() {
  return (
    <div className="categories wrap">
      {categories.map((c, i) => (
        <a href={shop(c)} key={c}>
          <svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor">
            {icons[i]}
          </svg>
          {c}
        </a>
      ))}
    </div>
  );
}
export function Hero() {
  return (
    <>
      <section className="hero">
        <svg
          className="orbits"
          preserveAspectRatio="none"
          viewBox="0 0 1440 540"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="gold">
              <stop stopColor="#d29445" stopOpacity=".05" />
              <stop offset=".46" stopColor="#f8bf6b" />
              <stop offset="1" stopColor="#bc863e" stopOpacity=".22" />
            </linearGradient>
          </defs>
          <g stroke="url(#gold)" strokeWidth="1.25">
            <path d="M-60 310 Q90 633 553 412 T1530 145" />
            <path d="M420 -60Q590 207 831 122T1350 -66" />
            <path d="M770 576C831 325 1175 589 1500 255" />
          </g>
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              opacity=".21"
              stroke="url(#gold)"
              strokeWidth=".65"
              d={`M-90 ${290 + i * 9} Q156 ${646 + i * 4} 553 ${425 + i * 5} T1540 ${130 - i * 8}`}
            />
          ))}
        </svg>
        <div className="heroInner wrap">
          <div className="copy">
            <h1>
              Stick It.
              <span className="twinkles">
                <Star />
                <Star />
              </span>
              <br />
              <em>Express It.</em>
            </h1>
            <p>
              Premium vinyl stickers for every mood,
              <br className="smallbreak" /> every vibe.
            </p>
            <a className="btn gold" href={shop()}>
              Shop Now <ArrowRight size={21} />
            </a>
          </div>
          <div className="collage">
            <svg
              className="doodles"
              viewBox="0 0 670 466"
              fill="none"
              stroke="#ffcb72"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                d="M102 142q-16-8-34-8m43-11-36-29m53 14-15-37M605 176l29-20m-26 39 35-3M80 365q-54 43-78-2c-20-40 70-43 30 16q-21 31-77 40"
                strokeDasharray="none"
              />
              <path d="M499 45l12-19m5 23 16-11" />
            </svg>
            <Star className="shine s1" />
            <Star className="shine s2" />
            <Star className="shine s3" />
            <Star className="shine s4" />
            <Star className="shine s5" />
            {["cat", "vibes", "smile", "phones", "astro"].map((id) => (
              <a href={"#/product/" + id} className={"piece " + id} key={id}>
                <img src={find(id).img} alt={find(id).name} />
              </a>
            ))}
          </div>
        </div>
      </section>
      <CategoryBar />
    </>
  );
}
