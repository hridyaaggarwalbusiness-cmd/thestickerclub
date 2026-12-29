import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
const base =
  "https://stickkerclub-default-rtdb.asia-southeast1.firebasedatabase.app";
const batch = JSON.parse(fs.readFileSync("scripts/batch1.json"));
const headers = { Authorization: "Bearer " + process.env.ACCESS };
async function request(path, opts = {}) {
  const res = await fetch(base + "/" + path + ".json", {
    ...opts,
    headers: { ...headers, ...opts.headers },
    redirect: "error",
  });
  if (!res.ok) throw Error("Catalog request failed " + res.status);
  return res;
}
const shop = await request("shop", { headers: { "X-Firebase-ETag": "true" } });
const state = await shop.json();
const { stickers, designs, categories } = state;
if (categories || !isDeepStrictEqual({ stickers, designs }, batch.original))
  throw Error("Catalog changed, stopping");
const tag = shop.headers.get("etag");
if (!tag) throw Error("No shop version");
for (const [path, uri] of Object.entries(batch.images)) {
  if (!/^art\/[a-f0-9]{32}$/.test(path)) throw Error("Unexpected image key");
  if ((await (await request(path)).json()) !== uri)
    await request(path, {
      method: "PUT",
      headers: { "if-match": "null_etag" },
      body: JSON.stringify(uri),
    });
}
for (const [path, val] of Object.entries(batch.patch)) {
  const [section, key] = path.split("/");
  if (section === "categories") state.categories = val;
  else if (["stickers", "designs"].includes(section)) state[section][key] = val;
  else throw Error("Unexpected catalog key");
}
await request("shop", {
  method: "PUT",
  body: JSON.stringify(state),
  headers: { "if-match": tag },
});
console.log("Published 87 models");
