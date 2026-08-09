import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { generateOpenApi } from "../server/openapi.js";

const output = fileURLToPath(new URL("../../openapi/openapi.generated.json", import.meta.url));
const rendered = `${JSON.stringify(generateOpenApi())}\n`;
if (process.argv.includes("--write")) await writeFile(output, rendered);
else if (process.argv.includes("--check")) {
  const existing = await readFile(output, "utf8");
  if (existing !== rendered) throw new Error("Generated OpenAPI differs; run openapi:generate and review the diff");
} else process.stdout.write(rendered);
