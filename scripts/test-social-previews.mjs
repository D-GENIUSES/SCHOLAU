import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const web = path.join(root, "apps/web");
const require = createRequire(path.join(web, "package.json"));
const ts = require("typescript");
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(web, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const localRequire = name => name.startsWith(".")
    ? load(path.join(path.dirname(file), `${name}.ts`)) : require(name);
  new Function("require", "exports", code)(localRequire, exports);
  modules.set(file, exports);
  return exports;
}
const { previewText, socialMetadata } = load("lib/social-preview.ts");
assert.equal(previewText("**Find** $\\frac{1}{2} \\times \\sqrt{9}$"), "Find (1)/(2) × √(9)");
assert.equal(previewText("[Read](https://example.com) <b>this</b> &amp; learn"), "Read this & learn");
assert.ok(Array.from(previewText("a".repeat(1000))).length <= 220);
assert.ok(previewText("word ".repeat(100)).endsWith("…"));
const metadata = socialMetadata("Course", "Description", "/courses/example");
assert.equal(metadata.twitter.card, "summary_large_image");
assert.equal(metadata.openGraph.images[0].width, 1200);
assert.equal(metadata.openGraph.url, "https://scholau.com/courses/example");
assert.match(metadata.openGraph.images[0].url, /^https:\/\/scholau.com\/opengraph-image\?v=/);

// Exercise the actual renderer, including long topics, formula text and unbroken text.
process.chdir(web);
const { socialPreviewImage } = load("lib/social-preview-image.tsx");
const sharp = require("sharp");
const output = path.join(root, "test-results/social-previews");
fs.mkdirSync(output, { recursive: true });
for (const [name, question] of [
  ["brand", undefined],
  ["short", { topic: "Probability", prompt: "What is the probability of rolling an even number on a fair die?" }],
  ["long", { topic: "A very long topic title ".repeat(8), prompt: "Explain how the sample mean changes when observations are added to a data set. ".repeat(10) }],
  ["formula", { topic: "Algebra", prompt: "Evaluate $\\frac{1}{2} \\times \\sqrt{16}$ and find $x$ when $x^2 \\geq 4$." }],
  ["unbroken", { topic: "Text wrapping", prompt: "W".repeat(400) }],
]) {
  const response = await socialPreviewImage(question);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("cache-control"), /public/);
  const png = Buffer.from(await response.arrayBuffer());
  const image = await sharp(png).metadata();
  assert.equal(image.width, 1200);
  assert.equal(image.height, 630);
  fs.writeFileSync(path.join(output, `${name}.png`), png);
}
console.log("Social preview text, metadata and five PNG render scenarios passed.");
