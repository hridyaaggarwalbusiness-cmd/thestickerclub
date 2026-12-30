import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Serve the current catalog as individually cached WebPs. The browser still
// fetches only visible images. Updated manager uploads use new IDs in Firebase.
function catalogArtwork() {
  const assets = new Map();
  const paths = {};
  return {
    name: "catalog-artwork",
    apply: "build",
    config(_, { mode }) {
      if (mode === "firebase") {
        const { images } = JSON.parse(
          readFileSync("scripts/batch1.json", "utf8"),
        );
        for (const [key, value] of Object.entries(images)) {
          const source = Buffer.from(value.split(",")[1], "base64");
          const id = createHash("sha256")
            .update(source)
            .digest("hex")
            .slice(0, 32);
          if (key !== "art/" + id) throw Error("Catalog image mismatch");
          if (existsSync("src/branding/" + id + ".webp")) continue;
          const fileName = "assets/stv-" + id + ".webp";
          assets.set(fileName, source);
          paths["art:" + id] = "/" + fileName;
        }
      }
      return { define: { __CATALOG_IMAGES__: JSON.stringify(paths) } };
    },
    generateBundle() {
      for (const [fileName, source] of assets)
        this.emitFile({ type: "asset", fileName, source });
    },
  };
}

export default defineConfig({
  plugins: [react(), catalogArtwork()],
  build: {
    rollupOptions: { input: { shop: "index.html", admin: "admin.html" } },
  },
});
