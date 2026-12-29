// Build a separate document root for each Firebase Hosting site.
// Both apps use the same hashed shared chunks and the same Firebase project.
import { cpSync, copyFileSync, mkdirSync, renameSync } from "node:fs";
const root = "dist/admin";
mkdirSync(root, { recursive: true });
renameSync("dist/admin.html", root + "/index.html");
for (const file of ["mark.svg", "favicon.svg", "gold-wave.webp"])
  copyFileSync("dist/" + file, root + "/" + file);
for (const dir of ["stickers", "assets"])
  cpSync("dist/" + dir, root + "/" + dir, {
    recursive: true,
    filter: (src) => !src.startsWith("dist/assets/shop-"),
  });
copyFileSync("scripts/batch1.json", root + "/stickiverse-87.json");
