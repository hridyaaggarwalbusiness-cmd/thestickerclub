// Private worker account with limited Realtime Database grants. Never log
// requests, URLs or provider error bodies (REST auth travels in the query).
let session;
export async function database(env) {
  if (!session || Date.now() > session.until) {
    const response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" +
        encodeURIComponent(env.FIREBASE_WEB_KEY),
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          email: env.SERVICE_EMAIL,
          password: env.SERVICE_PASSWORD,
          returnSecureToken: true,
        }),
      },
    );
    if (!response.ok) throw Error("Service account unavailable");
    const { idToken } = await response.json();
    session = { token: idToken, until: Date.now() + 3000000 };
  }
  return rest(
    "https://stickkerclub-default-rtdb.asia-southeast1.firebasedatabase.app",
    session.token,
  );
}
export function rest(base, token, namespace) {
  async function call(path, method = "GET", body, headers = {}, filters = {}) {
    const url = new URL(base + "/" + path + ".json");
    url.searchParams.set("auth", token);
    if (namespace) url.searchParams.set("ns", namespace);
    for (const [name, value] of Object.entries(filters))
      url.searchParams.set(name, JSON.stringify(value));
    const res = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok && res.status !== 412) throw Error("Database operation failed");
    return {
      value: await res.json(),
      etag: res.headers.get("etag"),
      conflict: res.status === 412,
    };
  }
  const ref = (path = "", filters = {}) => ({
    child: (name) => ref(path + "/" + name),
    get: async () => {
      const data = await call(path, "GET", undefined, {}, filters);
      return { val: () => data.value };
    },
    set: (value) => call(path, "PUT", value),
    update: (value) => call(path, "PATCH", value),
    push: () => {
      const key = crypto.randomUUID();
      return { ...ref(path + "/" + key), key };
    },
    orderByChild: (orderBy) => ref(path, { ...filters, orderBy }),
    equalTo: (value) => ref(path, { ...filters, equalTo: value }),
    limitToFirst: (value) => ref(path, { ...filters, limitToFirst: value }),
    startAt: (value) => ref(path, { ...filters, startAt: value }),
    endAt: (value) => ref(path, { ...filters, endAt: value }),
    async transaction(change) {
      let row = await call(path, "GET", undefined, {
        "X-Firebase-ETag": "true",
      });
      for (let attempt = 0; attempt < 3; attempt++) {
        const value = change(row.value);
        if (value === undefined) return { committed: false };
        if (!row.etag) throw Error("Missing version");
        row = await call(path, "PUT", value, { "if-match": row.etag });
        if (!row.conflict)
          return {
            committed: true,
            snapshot: { val: () => value, exists: () => value != null },
          };
      }
      throw Error("Concurrent change");
    },
  });
  return { ref };
}
