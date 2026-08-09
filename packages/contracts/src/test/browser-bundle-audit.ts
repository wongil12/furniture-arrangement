import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../../src/browser/index.ts", import.meta.url));
const result = await build({ entryPoints: [entry], bundle: true, format: "esm", platform: "browser", write: false, metafile: true, logLevel: "silent" });
const inputs = Object.keys(result.metafile.inputs);
const forbidden = inputs.filter((path) => /(?:node:|apps\/api|src\/server|src\/test|pg|kysely|testcontainers)/.test(path));
if (forbidden.length) throw new Error(`Browser boundary violation: ${forbidden.join(", ")}`);
console.log(`BROWSER_BUNDLE_AUDIT_OK inputs=${inputs.length} bytes=${result.outputFiles[0]?.contents.byteLength ?? 0}`);
