import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createEditorialTestDatabase } from "./lib/editorial-test-db.mjs";
const runtime = createRequire(
  resolve(
    process.env.ADMIN_BROWSER_RUNTIME ?? "../.legal-test-runtime",
    "package.json",
  ),
);
const { chromium } = runtime("playwright");
const fixture = await createEditorialTestDatabase();
const { db, admin, course, rpc, login } = fixture;
await db.exec("update private.editorial_settings set enforce_review=true");
await login(admin);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    sessionStorage.setItem("scholau.launch.session", "active"),
  );
  await page.route("**/__admin-editorial-fixture/*", async (route) => {
    const action = route.request().url().split("/").at(-1),
      a = route.request().postDataJSON();
    try {
      const result = await {
        context: () => rpc("admin_editorial_context_v1"),
        list: () => rpc("admin_editorial_list_v1", [a]),
        item: () => rpc("admin_editorial_item_v1", [a.type, a.id]),
        mutate: () =>
          rpc("admin_editorial_mutate_v1", [
            a.type,
            a.id,
            a.revision,
            a.action,
            a.data,
            a.requestKey,
          ]),
        bulk: () =>
          rpc("admin_editorial_bulk_publish_v1", [
            a.type,
            a.items,
            a.requestKey,
          ]),
        view: () =>
          rpc("admin_saved_view_v1", [
            a.id ?? null,
            a.name,
            a.filters,
            a.remove ?? false,
          ]),
        retire: () =>
          rpc("admin_retire_v1", [a.entityType, a.id, a.reason, a.requestKey]),
      }[action]();
      await route.fulfill({ json: result });
    } catch (e) {
      console.error("FIXTURE", action, e.message);
      await route.fulfill({ status: 400, json: { message: e.message } });
    }
  });
  const origin = process.env.ADMIN_TEST_ORIGIN ?? "http://127.0.0.1:3102";
  await page.goto(
    `${origin}/design-preview/admin?screen=review&course=${course}`,
    { timeout: 120000 },
  );
  await page.getByText("131 results · Page 1", { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      `No horizontal overflow at ${width}`,
    );
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByText("131 results · Page 2", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: /Editorial lesson/ })
    .first()
    .click();
  const panel = page.getByRole("dialog");
  await panel.waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const box = await panel.boundingBox();
    assert.ok(
      box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1,
      "Detail panel remains within viewport at " + width,
    );
  }
  await panel
    .getByLabel("Title", { exact: true })
    .fill("A corrected lesson for browser review");
  assert.equal(
    await panel
      .getByRole("button", { name: "Approve revision", exact: true })
      .isDisabled(),
    true,
  );
  await panel
    .getByRole("button", { name: "Preview changes", exact: true })
    .click();
  await panel.getByRole("button", { name: "Save draft", exact: true }).click();
  await panel
    .getByText("Draft saved. Review approval has been cleared.", {
      exact: true,
    })
    .waitFor();
  await panel.getByLabel("Assigned administrator").selectOption(admin);
  await panel
    .getByLabel("Review note", { exact: true })
    .fill("Verified source and teaching content.");
  await panel
    .getByRole("button", { name: "Approve revision", exact: true })
    .click();
  await panel.getByRole("button", { name: "Publish", exact: true }).click();
  await page
    .getByRole("dialog")
    .filter({
      has: page.getByRole("heading", {
        name: "Publish this revision?",
        exact: true,
      }),
    })
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Create revised draft", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByText("130 results · Page 2", { exact: true }).waitFor();
  await page.locator(".admin-saved-views > summary").click();
  await page.getByLabel("View name", { exact: true }).fill("Course drafts");
  await page.getByRole("button", { name: "Save view", exact: true }).click();
  await page.getByLabel("Your views").selectOption({ label: "Course drafts" });
  await page.reload();
  await page.getByText("130 results · Page 2", { exact: true }).waitFor();
  console.log(
    "PASS: responsive layouts, server pagination, URL restoration, structured draft editing, preview, assignment, approval, publication and saved views against the migrated database.",
  );
  assert.deepEqual(errors, []);
  await page.goto(`${origin}/design-preview/admin?screen=dashboard`);
  await page
    .getByRole("heading", { name: "Attention needed", exact: true })
    .waitFor();
  await page.screenshot({
    path: resolve("apps/web/.next/admin-dashboard-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: resolve("apps/web/.next/admin-dashboard-mobile.png"),
    fullPage: true,
  });
} finally {
  await browser.close();
  await db.close();
}
