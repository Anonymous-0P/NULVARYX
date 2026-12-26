// Prepare static, public VM components. Student data never enters this directory.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import ts from "typescript";
import hashes from "../apps/web/src/lib/machine-assets.json" with { type: "json" };

const web = join(import.meta.dirname, "../apps/web");
const source = join(web, "src/lib/machine-worker.ts");
const output = join(web, "public/machine-runtime");
const lib = dirname(createRequire(join(web, "package.json")).resolve("v86"));
const urls = {
  "seabios.bin":
    "https://raw.githubusercontent.com/copy/v86/3b34a0f/bios/seabios.bin",
  "buildroot.bin": "https://i.copy.sh/buildroot-bzimage68.bin",
};
const hash = (data) => createHash("sha256").update(data).digest("hex");

async function install(name, expected) {
  const file = join(output, name);
  const cached = await readFile(file).catch(() => null);
  if (cached && hash(cached) === expected) return;
  let data;
  if (name === "v86.wasm") {
    data = await readFile(join(lib, name));
  } else {
    const response = await fetch(urls[name], {
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw new Error("Download failed for " + name);
    data = new Uint8Array(await response.arrayBuffer());
  }
  if (hash(data) !== expected)
    throw new Error("Integrity check failed for " + name);
  await writeFile(file, data);
}

await mkdir(output, { recursive: true });
// Keep v86 on the scheduling API or its timer fallback. Hide nested workers
// so it never tries to use a blob worker under our restrictive worker CSP.
const worker = ts.transpileModule(await readFile(source, "utf8"), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.None,
  },
});
await writeFile(
  join(output, "worker.js"),
  "const Worker = undefined;\n" +
    (await readFile(join(lib, "libv86.js"), "utf8")) +
    "\n" +
    worker.outputText,
);
await writeFile(
  join(output, "LICENSE.txt"),
  await readFile(join(lib, "../LICENSE")),
);
try {
  await Promise.all(
    Object.entries(hashes).map(([name, value]) => install(name, value)),
  );
} catch (error) {
  if (process.env.CI || process.argv.includes("--check")) throw error;
  console.warn(
    "Linux machines unavailable. The Academy can still run.",
    error.message,
  );
}
