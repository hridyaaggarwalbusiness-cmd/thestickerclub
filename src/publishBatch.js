import { get, ref, update } from "firebase/database";
const canon = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );

// Apply only to the known pre-import catalog, or resume after releasing old model numbers.
export async function publishBatch(db, { original, patch, images, release }) {
  const shop = ref(db, "shop");
  const released = { stickers: { ...original.stickers } };
  for (const [path, value] of Object.entries(release))
    if (value) released.stickers[path.split("/")[1]] = value;
  const final = { stickers: {}, designs: {}, categories: patch.categories };
  for (const [path, value] of Object.entries(patch)) {
    const [collection, key] = path.split("/");
    if (key) final[collection][key] = value;
  }
  const read = async () => {
    const { stickers, designs, categories } = (await get(shop)).val() || {};
    const state = canon({ stickers, designs, categories });
    if (state === canon(final)) return "done";
    if (state === canon(original)) return "initial";
    if (state === canon(released)) return "released";
    throw Error(
      "The catalog has changed. Import stopped to protect your edits.",
    );
  };
  if ((await read()) === "done") return;
  const entries = Object.entries(images);
  if (entries.length !== 87 || Object.keys(final.designs).length !== 87)
    throw Error("Incomplete batch.");
  // Image records are immutable. A retry can reuse an identical upload.
  for (let i = 0; i < entries.length; i += 10) {
    const pending = {};
    await Promise.all(
      entries.slice(i, i + 10).map(async ([path, data]) => {
        if (!/^art\/[a-f0-9]{32}$/.test(path))
          throw Error("Invalid image path.");
        const old = (await get(ref(db, path))).val();
        if (old === null) pending[path] = data;
        else if (old !== data)
          throw Error("Image conflict. Catalog unchanged.");
      }),
    );
    if (Object.keys(pending).length) await update(ref(db), pending);
  }
  const stage = await read();
  if (stage === "done") return;
  if (stage === "initial") await update(shop, release);
  await update(shop, patch);
  if ((await read()) !== "done")
    throw Error("Check the catalog before retrying.");
}
