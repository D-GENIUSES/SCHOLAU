import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { referencesTeachingSource } from "../packages/core/src/ingestion/standalone-questions.ts";

const root = new URL("../", import.meta.url);
const files = execFileSync("git", ["ls-files", "supabase/content", "imports/level-100-200/prepared", "apps/web/components/guest"], { cwd: root, encoding: "utf8" }).trim().split(/\r?\n/).filter((file) => file.endsWith(".json"));
let checked = 0;
const findings: { file: string; field: string; text: string }[] = [];
function visit(value: unknown, file: string, path = "") {
  if (Array.isArray(value)) { value.forEach((item, i) => visit(item, file, `${path}[${i}]`)); return; }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    if ((key === "prompt" || key === "question") && typeof item === "string") {
      checked++;
      if (referencesTeachingSource(item)) findings.push({ file, field: `${path}.${key}`, text: item });
    } else if (item && typeof item === "object") visit(item, file, `${path}.${key}`);
  }
}
for (const file of files) visit(JSON.parse(readFileSync(new URL(file, root), "utf8").replace(/^\uFEFF/, "")), file);
console.log(JSON.stringify({ checked, findings }, null, 2));
if (findings.length) process.exitCode = 1;
