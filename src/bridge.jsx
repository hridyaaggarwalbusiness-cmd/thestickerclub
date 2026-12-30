import React, { useEffect, useRef, useState } from "react";
import { configure } from "./catalog";
export { hosted, cloud, api, useSubscription };
const hosted = import.meta.env.MODE === "firebase";
const cloud = () => import("./firebase");
function useSubscription(start, dependencies, onError) {
  useEffect(() => {
    if (!hosted || !start) return;
    let active = true,
      release;
    cloud()
      .then((service) => (active ? start(service) : undefined))
      .then((stop) => {
        if (!active) stop?.();
        else release = stop;
      })
      .catch((e) => {
        if (active) onError?.(e.message);
      });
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

// Local Express sends invalidations only. Each snapshot still needs its
// own authenticated request, including after the browser reconnects.
export function watchLocal(topic, receive, fail, connection) {
  let sequence = 0;
  const refresh = async () => {
    const request = ++sequence;
    try {
      const data = await api(topic);
      if (request === sequence) receive(data);
    } catch (e) {
      if (request === sequence) fail(e.message);
    }
  };
  const events = new EventSource("/api/" + topic + "/events");
  events.onmessage = refresh;
  events.onopen = () => connection?.(true);
  events.onerror = () => {
    connection?.(false);
    refresh();
  };
  window.addEventListener("focus", refresh);
  return () => {
    sequence++;
    events.close();
    window.removeEventListener("focus", refresh);
  };
}

export function useConfig() {
  const [revision, refresh] = useState(0);
  const [configError, fail] = useState("");
  function receive(data) {
    configure(data);
    refresh((v) => v + 1);
    fail("");
  }
  useSubscription((s) => s.subscribe("config", null, receive, fail), [], fail);
  useEffect(() => {
    if (!hosted) return watchLocal("config", receive, fail);
  }, []);
  return { revision, configError };
}
const cache = new Map();
// Match the original image ID so future manager uploads take precedence.
const bundled =
  typeof __CATALOG_IMAGES__ === "undefined" ? {} : __CATALOG_IMAGES__;
const corrections = import.meta.glob("./branding/*.webp", {
  eager: true,
  import: "default",
});
export function Artwork({ src, ...props }) {
  if (src?.startsWith("art:"))
    src = corrections[`./branding/${src.slice(4)}.webp`] ?? bundled[src] ?? src;
  const el = useRef(null),
    [image, setImage] = useState(null);
  const remote = src?.startsWith("art:");
  useEffect(() => {
    if (!remote) return;
    let active = true;
    function load() {
      if (!cache.has(src))
        cache.set(
          src,
          api("art/" + src.slice(4)).catch(() => {
            cache.delete(src);
            return null;
          }),
        );
      cache.get(src).then((value) => {
        if (active && value?.startsWith("data:image/webp;base64,"))
          setImage({ src, value });
      });
    }
    const ob = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          ob.disconnect();
          load();
        }
      },
      { rootMargin: "450px" },
    );
    ob.observe(el.current);
    return () => {
      active = false;
      ob.disconnect();
    };
  }, [src]);
  return (
    <img
      ref={el}
      src={remote ? (image?.src === src ? image.value : "/favicon.svg") : src}
      {...props}
    />
  );
}
