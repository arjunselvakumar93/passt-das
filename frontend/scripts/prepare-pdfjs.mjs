import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const target = new URL("public/pdfjs/", root);
await mkdir(target, { recursive: true });
for (const name of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(
    fileURLToPath(new URL(`node_modules/pdfjs-dist/${name}`, root)),
    fileURLToPath(new URL(name, target)),
    { recursive: true },
  );
}
await cp(
  new URL("node_modules/pdfjs-dist/LICENSE", root),
  new URL("LICENSE", target),
);
