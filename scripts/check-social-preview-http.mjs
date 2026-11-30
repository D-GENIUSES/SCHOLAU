import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const root = path.resolve(import.meta.dirname, "..");
const base = process.argv[2] ?? "http://localhost:3000";
const catalog = JSON.parse(fs.readFileSync(path.join(root, "apps/web/lib/public-courses/catalog.json"), "utf8"));
const course = catalog.courses[0];
let sample;
for (const topic of course.topics) {
  const question = topic.questions.find(q => q.editorial_status !== "flagged" && q.answer_format === "standard"
    && q.usage.some(v => v === "practice" || v === "review") && !q.usage.some(v => v === "mock" || v === "battle")
    && q.options?.some(o => o.label === q.correct_option));
  if (!question) continue;
  const key = JSON.stringify(["catalog", course.slug, topic.slug, question.logical_question_key]);
  const entry = {
    courseCode: course.code, key: question.logical_question_key,
    question: { topic: topic.title, prompt: question.prompt, options: question.options.map(o => ({ id: o.label, body: o.body })), report: { targetType: "technical", reference: `${course.code} / ${topic.slug} / ${question.logical_question_key}` } },
    correctId: question.correct_option, gapAnswers: question.gaps?.[0]?.accepted_answers, explanation: question.explanation,
  };
  sample = { token: `c-${createHash("sha256").update(JSON.stringify([key, entry])).digest("hex")}`, topic };
  break;
}
assert.ok(sample, "Need a public shareable sample question");
const headers = { "User-Agent": "facebookexternalhit/1.1" };
for (const url of ["/", "/home", `/courses/${course.slug}`, `/courses/${course.slug}/${sample.topic.slug}`,
  `/courses/${course.slug}/${sample.topic.slug}/${sample.topic.lessons[0].slug}`, `/q/${sample.token}`, "/q/invalid"]) {
  const response = await fetch(`${base}${url}`, { headers });
  // Next.js can return 200 when notFound() occurs after streaming starts.
  if (url === "/q/invalid") assert.ok([200, 404].includes(response.status), url);
  else assert.equal(response.status, 200, url);
  const html = await response.text();
  if (url === "/q/invalid") assert.match(html, /noindex/);
  const image = html.match(/<meta property="og:image" content="([^"]+)"/);
  assert.ok(image, `${url}: missing OG image`);
  assert.match(image[1], /^https:\/\/scholau.com\//);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  if (url === `/q/${sample.token}`) assert.ok(image[1].includes(`/q/${sample.token}/preview`));
  console.log(`Metadata OK: ${url}`);
}
const output = path.join(root, "test-results/social-previews");
fs.mkdirSync(output, { recursive: true });
for (const [name, url] of [["http-brand", "/opengraph-image?v=2"], ["http-twitter", "/twitter-image"],
  ["http-question", `/q/${sample.token}/preview?v=2`], ["http-invalid", "/q/invalid/preview?v=2"]]) {
  const response = await fetch(`${base}${url}`, { headers });
  assert.equal(response.status, 200, url);
  assert.match(response.headers.get("content-type"), /image\/png/);
  assert.ok(!response.headers.has("set-cookie"), "Public image should not set authentication cookies");
  assert.match(response.headers.get("cache-control"), /public/);
  fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(await response.arrayBuffer()));
  console.log(`Public PNG OK: ${url}`);
}
