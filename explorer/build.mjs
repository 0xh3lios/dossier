import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { build } from "esbuild";

// Ship one browser module so a reader can open Explorer with Node alone.
const root = dirname(import.meta.dirname);
const outfile = "explorer/app.js";
const { outputFiles, metafile } = await build({
  absWorkingDir: root,
  entryPoints: ["explorer/main.tsx"],
  outfile,
  bundle: true,
  preserveSymlinks: true,
  // A classic script also runs from a folder on disk, where a browser refuses modules.
  format: "iife",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  legalComments: "eof",
  metafile: true,
  write: false,
});
const { imports, inputs } = metafile.outputs[outfile];
if (outputFiles.length !== 1 || imports.length) throw new Error("Explorer must be a standalone browser module.");

// Some upstream comments refer to license files that are absent at runtime.
// Include the terms once per distinct license, only for code in the bundle.
const packages = new Set();
for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
  const dir = file.match(/^(?:.*\/)?node_modules\/(?:@[^/]+\/)?[^/]+\//)?.[0];
  if (dir && bytesInOutput) packages.add(join(root, dir));
}
const licenses = new Map();
for (const dir of [...packages].sort()) {
  const { name, version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const notices = readdirSync(dir).filter(file => /^(license|notice)(\.|$)/i.test(file)).sort();
  if (!notices.some(file => /^license/i.test(file))) throw new Error(`Missing license for ${name}`);
  const terms = notices.map(file => readFileSync(join(dir, file), "utf8").trimEnd()).join("\n\n");
  if (!licenses.has(terms)) licenses.set(terms, []);
  licenses.get(terms).push(`${name}@${version}`);
}
const credits = [...licenses].map(([terms, names]) => `${names.join(", ")}\n\n${terms}`).join("\n\n");
const bundle = outputFiles[0].text + `/*! Bundled and minified by explorer/build.mjs\n\n${credits.replaceAll("*/", "* /")}\n*/\n`;
const path = join(root, outfile);
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== bundle) throw new Error("Explorer is out of date. Run node explorer/build.mjs.");
} else {
  writeFileSync(path, bundle);
}
