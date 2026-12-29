import { expenseRevision } from "./expenses";
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  initializeAuth,
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  linkWithPopup,
  browserLocalPersistence,
  signOut,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  onIdTokenChanged,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getDatabase,
  get,
  ref,
  query,
  orderByChild,
  equalTo,
  push,
  set,
  onValue,
  serverTimestamp,
  update,
} from "firebase/database";
import {
  upi,
  variantKey,
  orderLine,
  totals,
  calculate,
  terms,
} from "./catalog";
import {
  validImage,
  changeConfig,
  orderChange,
  canRequest,
} from "./operations";

let services;
async function start() {
  const response = await fetch("/__/firebase/init.json");
  if (!response.ok) throw Error("Unable to load the Firebase configuration.");
  const config = await response.json();
  if (config.projectId !== "stickkerclub")
    throw Error("Unexpected Firebase project.");
  const app = initializeApp(config);
  // Keep the same persistence across tabs. Migrating it after startup
  // makes an open expense editor see a temporary sign-out.
  const auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, indexedDBLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const db = getDatabase(
    app,
    "https://stickkerclub-default-rtdb.asia-southeast1.firebasedatabase.app",
  );
  await auth.authStateReady();
  return { auth, db };
}
const ready = () => (services ??= start());
const addressEmail = (value) => value.trim().toLowerCase();
const errorMap = {
  "auth/popup-closed-by-user":
    "Sign-in was closed. Choose Continue with Google to try again.",
  "auth/popup-blocked": "Allow pop-ups for this shop, then try again.",
  "auth/cancelled-popup-request": "Please use the most recent sign-in window.",
  "auth/account-exists-with-different-credential":
    "An account already uses this email. Please contact store support.",
  "auth/email-already-in-use":
    "This email is already registered. Please sign in.",
  "auth/invalid-email": "Please check your email address.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/invalid-login-credentials": "Email or password is incorrect.",
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/too-many-requests": "Too many requests. Try again later.",
  "auth/network-request-failed": "Check your network connection and try again.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/configuration-not-found":
    "Account setup is in progress. Please try again later.",
  "auth/operation-not-allowed":
    "Sign-in is unavailable. Please try again later.",
  PERMISSION_DENIED:
    "This change was declined. Check your details and refresh.",
};
function friendly(e) {
  return (
    errorMap[e.code] ||
    (/permission.denied/i.test(e.message)
      ? errorMap.PERMISSION_DENIED
      : e.message)
  );
}
async function profile(auth, db) {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return null;
  const grant = (await get(ref(db, "managers/" + u.uid))).val();
  // Email-bound invitations require a fresh verified token for the same UID and address.
  let manager =
    grant === true || (u.emailVerified && !!u.email && grant === u.email);
  if (!manager && u.emailVerified)
    manager = await get(ref(db, "ownerEmail"))
      .then((s) => s.val() === u.email)
      .catch(() => false);
  return {
    id: u.uid,
    name: u.displayName || u.email.split("@")[0],
    email: u.email,
    verified: u.emailVerified,
    pendingManager: !!u.email && grant === u.email && !u.emailVerified,
    manager,
  };
}

// The shop requires a Google-authenticated session. Admin authentication
// uses its own origin and the existing manager grants.
export async function watchCustomer(callback, fail) {
  const { auth } = await ready();
  return onIdTokenChanged(auth, async (u) => {
    if (!u || u.isAnonymous) return callback(null, !!u);
    try {
      const token = await u.getIdTokenResult();
      if (auth.currentUser !== u) return;
      callback(
        token.signInProvider === "google.com"
          ? {
              id: u.uid,
              email: u.email,
              name: u.displayName || u.email?.split("@")[0] || "Shopper",
              verified: true,
            }
          : null,
        false,
      );
    } catch (e) {
      if (auth.currentUser === u) fail(friendly(e));
    }
  });
}
export async function googleLogin(idToken) {
  const { auth } = await ready();
  try {
    if (idToken) {
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    } else if (auth.currentUser?.isAnonymous) {
      // Preserve the guest UID when Google creates a new account. An existing
      // Google account retains its own history, never merge based on email.
      try {
        await linkWithPopup(auth.currentUser, new GoogleAuthProvider());
      } catch (e) {
        const credential = GoogleAuthProvider.credentialFromError(e);
        if (e.code !== "auth/credential-already-in-use" || !credential) throw e;
        await signInWithCredential(auth, credential);
      }
    } else {
      await signInWithPopup(auth, new GoogleAuthProvider());
    }
    localStorage.removeItem("club-signed-out");
  } catch (e) {
    throw Error(friendly(e));
  }
}

export async function connection(callback) {
  const { db } = await ready();
  return onValue(ref(db, ".info/connected"), (s) => callback(s.val() === true));
}
export async function watchSession(callback) {
  const { auth, db } = await ready();
  return onIdTokenChanged(auth, async (u) => {
    try {
      const p = await profile(auth, db);
      if (auth.currentUser === u) callback(p);
    } catch {
      callback(null);
    }
  });
}

// The receipt lookup key does not grant access. Rules require ownership or manager access.
// The full shipping record is restricted to the purchaser's own query or managers.
async function trackingKey(id, email) {
  const bytes = new TextEncoder().encode(
    id.trim().toUpperCase() + "|" + addressEmail(email),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
const orderNumbers = new Map();
async function loadNumbers(auth, keys, admin = false) {
  if (keys.every((k) => orderNumbers.has(k))) return;
  const user = auth.currentUser;
  if (!user) return;
  // A delayed numbering service must never turn a saved order into a failed checkout.
  try {
    const result = admin
      ? await privateAction({}, "/numbers")
      : await fetch(
          "https://stickiverse-shipping.stickiverse25.workers.dev/numbers",
          {
            method: "POST",
            credentials: "omit",
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(7000),
            headers: { Authorization: "Bearer " + (await user.getIdToken()) },
          },
        ).then((r) => (r.ok ? r.json() : {}));
    if (auth.currentUser !== user) return;
    for (const [key, id] of Object.entries(result))
      if (/^STV-\d{6,}$/.test(id)) orderNumbers.set(key, id);
  } catch {
    // Retain the original trackable reference while offline.
  }
}
async function resolveKey(auth, db, id, email) {
  const value = id.trim().toUpperCase();
  if (!/^STV-\d{6,}$/.test(value)) return trackingKey(id, email);
  const uid = auth.currentUser?.uid;
  if (!uid) throw Error("Sign in to track this order.");
  const rows = (await get(owned(db, uid))).val() || {};
  await loadNumbers(auth, Object.keys(rows));
  const key = Object.keys(rows).find(
    (k) =>
      orderNumbers.get(k) === value &&
      rows[k].shipping.email === addressEmail(email),
  );
  if (!key) throw Error("Check your order number and checkout email.");
  return key;
}
function receipt(record, email, key) {
  const items = Object.values(record.items);
  const subtotal = items.reduce((s, i) => s + i.qty * i.unit, 0);
  return {
    id: orderNumbers.get(key) || record.id,
    originalId: record.id,
    email,
    items,
    bill: calculate(
      subtotal,
      record.terms || {
        fee: 49,
        threshold: 499,
        kind: "percent",
        amount: record.code === "STICK15" ? 15 : 0,
        minimum: 0,
      },
    ),
    code: record.code,
    tracking: record.tracking,
    shipment: record.shipment,
    carrier: record.carrier,
    history: record.history,
    cancelRequested: record.cancelRequested,
    cancelApproved: record.cancelApproved,
    cancelDeclined: record.cancelDeclined,
    method: record.upiRevision ? "upi" : "cod",
    payee: record.payee,
    upiRevision: record.upiRevision,
    status: record.status,
    created: record.created,
    key,
  };
}
const ordersFrom = (s) =>
  Object.entries(s.val() || {})
    .map(([key, row]) => ({
      ...receipt(row.receipt, row.shipping.email, key),
      shipping: row.shipping,
    }))
    .sort((a, b) => b.created - a.created);
const messagesFrom = (s) =>
  Object.entries(s.val() || {})
    .map(([id, m]) => ({ ...m, id }))
    .sort((a, b) => b.created - a.created);
const owned = (db, uid) =>
  query(ref(db, "orders"), orderByChild("uid"), equalTo(uid));

export async function subscribe(type, params, callback, onError) {
  const { auth, db } = await ready();
  const fail = (e) => onError(friendly(e));
  if (type === "config")
    return onValue(ref(db, "shop"), (s) => callback(s.val() || {}), fail);
  if (type === "manage") {
    // Wait for all initial snapshots so reconnecting never flashes
    // an empty queue or announces an old order as new.
    const result = {};
    const collections = ["orders", "messages", "ops", "resolved", "expenses"];
    let active = true,
      version = 0;
    const listeners = collections.map((collection) =>
      onValue(
        ref(db, collection),
        async (s) => {
          if (!active) return;
          if (collection === "orders") {
            const current = ++version;
            await loadNumbers(auth, Object.keys(s.val() || {}), true);
            if (!active || current !== version) return;
          }
          result[collection] =
            collection === "orders"
              ? ordersFrom(s)
              : collection === "messages"
                ? messagesFrom(s)
                : s.val() || {};
          if (collections.every((name) => Object.hasOwn(result, name)))
            callback({
              expenses: result.expenses,
              orders: result.orders.map((o) => ({
                ...o,
                ...result.ops[o.key],
              })),
              messages: result.messages.map((m) => ({
                ...m,
                closed: !!result.resolved[m.id],
              })),
            });
        },
        (error) => {
          if (!active) return;
          stop();
          fail(error);
        },
      ),
    );
    function stop() {
      active = false;
      listeners.forEach((unsubscribe) => unsubscribe());
    }
    return stop;
  }
  if (type === "orders") {
    // Bind the listener to the mounted customer, including across tab changes.
    let stop,
      version = 0;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      version++;
      stop?.();
      if (!user || user.uid !== params.uid) return callback([]);
      callback(null);
      stop = onValue(
        owned(db, user.uid),
        async (s) => {
          const current = ++version;
          const keys = Object.keys(s.val() || {});
          await loadNumbers(auth, keys);
          if (keys.some((k) => !orderNumbers.has(k)) && current === version) {
            await new Promise((resolve) => setTimeout(resolve, 700));
            await loadNumbers(auth, keys);
          }
          if (current !== version || auth.currentUser?.uid !== user.uid) return;
          callback(ordersFrom(s).map(({ shipping, ...order }) => order));
        },
        (e) => {
          if (auth.currentUser?.uid === user.uid) fail(e);
        },
      );
    });
    return () => {
      version++;
      unsubscribe();
      stop?.();
    };
  }
  const key =
    params.key || (await resolveKey(auth, db, params.id, params.email));
  return onValue(
    ref(db, "orders/" + key + "/receipt"),
    (s) => {
      if (s.exists()) callback(receipt(s.val(), params.email, key));
    },
    fail,
  );
}
async function execute(endpoint, b) {
  const { auth, db } = await ready();
  if (endpoint === "me")
    return { user: await profile(auth, db), online: false };
  if (endpoint === "register" || endpoint === "login") {
    const email = addressEmail(b.email);
    if (endpoint === "register") {
      const name = b.name.trim();
      if (name.length < 2) throw Error("Enter your full name.");
      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        b.password,
      );
      await updateProfile(result.user, { displayName: name });
    } else await signInWithEmailAndPassword(auth, email, b.password);
    return { user: await profile(auth, db) };
  }
  if (endpoint === "forget" && !auth.currentUser?.isAnonymous)
    throw Error("This guest session has already ended.");
  if (endpoint === "logout" || endpoint === "forget") {
    localStorage.setItem("club-signed-out", "1");
    window.google?.accounts?.id?.disableAutoSelect();
    await signOut(auth);
    return { user: null };
  }
  if (endpoint === "verify") return sendEmailVerification(auth.currentUser);
  if (endpoint === "reset")
    return sendPasswordResetEmail(auth, addressEmail(b.email));
  if (endpoint === "config") return (await get(ref(db, "shop"))).val() || {};
  if (endpoint.startsWith("art/") && /^art\/[a-z0-9-]+$/.test(endpoint))
    return (await get(ref(db, endpoint))).val();
  if (!auth.currentUser) throw Error("Sign in to continue.");
  const uid = auth.currentUser.uid;
  if (endpoint === "orders" && b) {
    const { items, code, address, method, key } = b;
    if (!["cod", "upi"].includes(method))
      throw Error("Choose a payment method.");
    if (
      method === "upi" &&
      (!validImage(b.proof) ||
        !upi.enabled ||
        upi.revision !== b.upiRevision ||
        !(b.expected > 0))
    )
      throw Error(
        "Check the payment screenshot and QR settings. If you already paid, contact support before retrying.",
      );
    if (totals(items, code, method).total !== b.expected)
      throw Error("Prices changed. Review your order.");
    const shipping = Object.fromEntries(
      Object.entries(address).map(([k, v]) => [k, v.trim()]),
    );
    shipping.email = addressEmail(address.email);
    const id = "ST-" + key.replaceAll("-", "").slice(0, 32).toUpperCase();
    const hash = await trackingKey(id, shipping.email);
    const details = {
      id,
      created: serverTimestamp(),
      code,
      terms: terms(code, method),
      ...(method === "upi"
        ? {
            status: "Payment review",
            upiRevision: b.upiRevision,
            payee: upi.payee,
          }
        : { status: "Confirmed" }),
      items: Object.fromEntries(
        items.map(({ id, size, qty }) => [
          variantKey(id, size),
          orderLine({ id, size, qty }),
        ]),
      ),
    };
    const path = "orders/" + hash;
    try {
      const row = { uid, shipping, receipt: details };
      if (method === "upi")
        await update(ref(db), { [path]: row, ["proofs/" + hash]: b.proof });
      else await set(ref(db, path), row);
    } catch (error) {
      const previous = (await get(ref(db, path + "/receipt"))).val();
      if (
        previous?.id === id &&
        !!previous.upiRevision === (method === "upi") &&
        (await get(owned(db, uid))).hasChild(hash)
      )
        return receipt(previous, shipping.email, hash);
      throw error;
    }
    await loadNumbers(auth, [hash]);
    return receipt({ ...details, created: Date.now() }, shipping.email, hash);
  }
  if (endpoint === "orders") {
    const snapshot = await get(owned(db, uid));
    await loadNumbers(auth, Object.keys(snapshot.val() || {}));
    return ordersFrom(snapshot);
  }
  if (endpoint === "track" || endpoint === "cancel") {
    const key = await resolveKey(auth, db, b.id, b.email);
    const path = "orders/" + key + "/receipt";
    const record = (await get(ref(db, path))).val();
    await loadNumbers(auth, [key]);
    if (
      !record ||
      ![record.id, orderNumbers.get(key)].includes(b.id.trim().toUpperCase())
    )
      throw Error("Check your order number and checkout email.");
    if (endpoint === "cancel") {
      if (!canRequest(receipt(record, b.email, key)))
        throw Error(
          "This order is no longer eligible for a cancellation request.",
        );
      await set(ref(db, path + "/cancelRequested"), serverTimestamp());
      return receipt(
        (await get(ref(db, path))).val(),
        addressEmail(b.email),
        key,
      );
    }
    return receipt(record, addressEmail(b.email), key);
  }
  if (endpoint === "contact") {
    await set(push(ref(db, "messages")), {
      name: b.name.trim(),
      email: addressEmail(b.email),
      message: b.message.trim(),
      created: serverTimestamp(),
    });
    return { saved: true };
  }

  if (endpoint === "manage/proof") {
    if (!/^[a-f0-9]{64}$/.test(b.key)) throw Error("Invalid order.");
    return (await get(ref(db, "proofs/" + b.key))).val();
  }
  if (endpoint === "manage/expense") {
    const entry = expenseRevision(b, uid, serverTimestamp());
    try {
      await update(ref(db, "expenses/" + b.id), {
        latest: b.version,
        ["versions/" + b.version]: entry,
      });
    } catch (e) {
      if (e.code === "PERMISSION_DENIED")
        throw Error(
          "Could not save. Check your access and reopen the expense to see any recent changes.",
        );
      throw e;
    }
    return { saved: true };
  }
  if (endpoint === "manage/publish87") {
    if (!(await profile(auth, db))?.manager)
      throw Error("Manager access required.");
    const response = await fetch("/stickiverse-87.json", {
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw Error("Batch unavailable. Reload and try again.");
    const { publishBatch } = await import("./publishBatch");
    await publishBatch(db, await response.json());
    return { saved: true };
  }
  if (endpoint === "manage/config") {
    const [path, value] = changeConfig(b);
    const patch = { ["shop/" + path]: value };
    if (b.type === "stickers") {
      const oldNumber = (
        await get(ref(db, "shop/" + path + "/designNumber"))
      ).val();
      if (oldNumber && oldNumber !== value.designNumber)
        patch["shop/designs/d" + oldNumber] = null;
      if (value.designNumber)
        patch["shop/designs/d" + value.designNumber] = value.id;
    }
    if (b.art && value.img?.startsWith("art:"))
      patch["art/" + value.img.slice(4)] = b.art;
    await update(ref(db), patch);
    return { saved: true };
  }
  if (endpoint === "manage/message") {
    if (!/^[a-z0-9_-]{20}$/i.test(b.id)) throw Error("Invalid message.");
    await set(ref(db, "resolved/" + b.id), b.closed || null);
    return { saved: true };
  }
  if (endpoint === "manage/status") {
    if ((!b.action || b.action === "status") && b.status !== "Cancelled")
      throw Error("Delhivery updates shipment progress automatically.");
    if (!/^[a-f0-9]{64}$/.test(b.key)) throw Error("Invalid order.");
    const base = "orders/" + b.key + "/receipt",
      privatePath = "ops/" + b.key;
    const [record, ops] = await Promise.all(
      [base, privatePath].map((p) => get(ref(db, p))),
    );
    const order = { ...receipt(record.val(), "", b.key), ...ops.val() };
    if ((order.version || 0) !== b.version)
      throw Error("Order changed. Reopen it and try again.");
    const patch = orderChange(order, b, serverTimestamp());
    const changes = { [privatePath + "/version"]: b.version + 1 };
    if (b.action === "verifyUPI") {
      const reference = "upiReferences/" + b.utr;
      if ((await get(ref(db, reference))).exists())
        throw Error(
          "This bank reference was already used. Check the original credit.",
        );
      changes[reference] = b.key;
      changes[privatePath + "/paidAt"] = serverTimestamp();
      changes[privatePath + "/utr"] = b.utr;
      changes[privatePath + "/verifiedBy"] = uid;
    }
    const hidden = ["note", "collect"].includes(b.action);
    for (const [key, value] of Object.entries(patch)) {
      if (key === "history")
        changes[base + "/history/" + patch.status] = serverTimestamp();
      else changes[(hidden ? privatePath : base) + "/" + key] = value;
    }
    await update(ref(db), changes);
    return patch;
  }
  throw Error("This operation is unavailable.");
}
export async function firebaseApi(endpoint, b) {
  try {
    return await execute(endpoint, b);
  } catch (e) {
    throw Error(friendly(e));
  }
}

let check;
export async function privateAction(body, route = "/admin") {
  const { auth } = await ready();
  const { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } =
    await import("firebase/app-check");
  check ??= initializeAppCheck(auth.app, {
    provider: new ReCaptchaEnterpriseProvider(
      "6Lf5HVMuAAAAAN4jNUXlO5WGJvwcyyb1s7dct5QK",
    ),
    isTokenAutoRefreshEnabled: true,
  });
  const user = auth.currentUser;
  if (!user) throw Error("Sign in again.");
  // Only this deployment may receive manager identity and App Check tokens.
  const origin = "https://stickiverse-shipping.stickiverse25.workers.dev";
  const [id, attestation] = await Promise.all([
    user.getIdToken(),
    getToken(check),
  ]);
  const res = await fetch(origin + (route === "/numbers" ? route : "/admin"), {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(route === "/numbers" ? 7000 : 45000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + id,
      "X-Firebase-AppCheck": attestation.token,
    },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Check manager permissions.");
  return result;
}

export async function auditExport({ report, count, full }) {
  const { auth, db } = await ready();
  if (!auth.currentUser) throw Error("Sign in again.");
  await set(push(ref(db, "reportAudit")), {
    uid: auth.currentUser.uid,
    report,
    count,
    full,
    at: serverTimestamp(),
  });
}
