import React, { useEffect, useRef, useState } from "react";
import { configure } from "./catalog";
export { hosted, cloud, api, useSubscription };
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

export function useConfig() {
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true,
      stop,
      last;
    function receive(data) {
      const key = JSON.stringify(data);
      if (active && key !== last) {
        last = key;
        configure(data);
        refresh((v) => v + 1);
      }
    }
    if (hosted)
      cloud()
        .then((m) => m.subscribe("config", null, receive, () => {}))
        .then((f) => {
          if (active) stop = f;
          else f();
        })
        .catch(() => {});
    else {
      const poll = () =>
        api("config")
          .then(receive)
          .catch(() => {});
      poll();
      const timer = setInterval(poll, 8000);
      window.addEventListener("focus", poll);
      window.addEventListener("config-saved", poll);
      stop = () => {
        clearInterval(timer);
        window.removeEventListener("focus", poll);
        window.removeEventListener("config-saved", poll);
      };
    }
    return () => {
      active = false;
      stop?.();
    };
  }, []);
  return revision;
}
const cache = new Map();
export function Artwork({ src, ...props }) {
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
      src={remote ? (image?.src === src ? image.value : "/mark.svg") : src}
      {...props}
    />
  );
}
