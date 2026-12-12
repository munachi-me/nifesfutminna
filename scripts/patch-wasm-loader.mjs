// Sandbox-only helper: Prisma's generated wasm-worker-loader.mjs targets edge
// runtimes. On plain Node the dynamic `import("*.wasm")` does not yield the
// WebAssembly.Module shape Prisma expects, so we compile the bundled engine
// ourselves. Run after every `prisma generate`.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("../node_modules/.prisma/client/wasm-worker-loader.mjs", import.meta.url));
const patched = `export default (async () => {
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(new URL("./query_engine_bg.wasm", import.meta.url));
  const module = await WebAssembly.compile(bytes);
  return { default: module };
})();
`;
await writeFile(target, patched);
console.log("patched", target);
