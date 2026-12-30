import React, { useState, useRef, useEffect } from "react";
import homePicks from "./homePicks.json";
import { Artwork, cloud, useSubscription } from "./bridge";
import { Star, tracePiece } from "./art";
import { ShieldCheck } from "lucide-react";

// Public web OAuth identifier. Firebase validates the Google credential.
const clientId =
  "252333858621-qbopshgugh3d328neu52icg7jck37fqh.apps.googleusercontent.com";

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.76h3.57c2.09-1.92 3.28-4.74 3.28-8.08z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.67l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 010-4.2V7.06H2.18a11 11 0 000 9.88z"
      />
      <path
        fill="#EA4335"
        d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0012 1C7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37z"
      />
    </svg>
  );
}

export default function CustomerGate({ children }) {
  const [session, set] = useState(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [skipped, skip] = useState(
    () => sessionStorage.getItem("club-browse") === "1",
  );
  const signing = useRef(false);
  useSubscription(
    (s) =>
      s.watchCustomer((user, guest) => {
        fail("");
        if (user) {
          sessionStorage.removeItem("club-browse");
          skip(false);
        }
        set({ user, guest });
      }, fail),
    [],
    fail,
  );
  async function login(token) {
    if (signing.current) return;
    signing.current = true;
    wait(true);
    fail("");
    try {
      if (!token) window.google?.accounts?.id?.cancel();
      await (await cloud()).googleLogin(token);
    } catch (e) {
      fail(e.message);
    } finally {
      signing.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (
      skipped ||
      !session ||
      session.user ||
      session.guest ||
      localStorage.getItem("club-signed-out")
    )
      return;
    // One Tap may be suppressed by the browser. Keep the explicit Firebase
    // popup available independently, including when GIS cannot load.
    let active = true;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const identity = window.google?.accounts?.id;
      if (!active || !identity || signing.current) return;
      identity.initialize({
        client_id: clientId,
        auto_select: true,
        use_fedcm_for_prompt: true,
        callback: ({ credential }) => {
          if (active && credential) login(credential);
        },
      });
      identity.prompt();
    };
    document.head.append(script);
    return () => {
      active = false;
      script.remove();
      window.google?.accounts?.id?.cancel();
    };
  }, [session, skipped]);
  if (session?.user) return children(session.user);
  const loginButton = (
    <>
      <button disabled={busy} onClick={() => login()}>
        <GoogleLogo />
        {busy ? "Signing in…" : "Continue with Google"}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
  if (skipped && (session || !error)) return children(null, loginButton);
  return (
    <main className="clubEntry">
      <div className="entryArt" aria-hidden="true">
        {homePicks.slice(0, 4).map(({ id, img }) => (
          <Artwork key={id} src={img} onLoad={tracePiece} alt="" />
        ))}
        <Star />
        <Star />
        <Star />
        <Star />
      </div>
      <section>
        <img className="seal" src="/mark.svg" alt="Stickiverse" />
        <h1>
          Welcome to
          <br />
          <em>Stickiverse.</em>
        </h1>
        {!session ? (
          error ? (
            <button onClick={() => location.reload()}>Retry connection</button>
          ) : (
            <p role="status">Restoring your session…</p>
          )
        ) : (
          <>
            <p>
              Browse as a guest or sign in now. You’ll need Google to place an
              order.
            </p>
            {session.guest && (
              <small>
                Using an existing Google account? Keep your guest order numbers
                and checkout emails for tracking.
              </small>
            )}
            {loginButton}
            <button
              className="skipEntry"
              disabled={busy}
              onClick={() => {
                sessionStorage.setItem("club-browse", "1");
                fail("");
                skip(true);
              }}
            >
              Skip for now
            </button>
            <small>
              <ShieldCheck size={17} /> Google sign-in is saved on this browser.
            </small>
          </>
        )}
        {!session && error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
