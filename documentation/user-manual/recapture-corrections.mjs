import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = "http://localhost:3010";
const SHOTS = path.resolve("documentation/user-manual/screenshots");

async function ready(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
}

async function shot(page, folder, name) {
  const dir = path.join(SHOTS, folder);
  fs.mkdirSync(dir, { recursive: true });
  await ready(page);
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
  console.log("shot", folder, name);
}

function control(page, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.locator("label").filter({ hasText: new RegExp(`^\\s*${escaped}`) }).locator("input, select, textarea").first();
}

const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
const db = await client.query("select current_database() as db");
console.log("database", db.rows[0].db);
if (db.rows[0].db !== "sky_printing_test") throw new Error("Refusing to write outside the test database");
await client.end();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
await page.locator("form input").nth(0).fill("admin");
await page.locator("form input").nth(1).fill("2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard", { timeout: 20000 });

await page.setViewportSize({ width: 1440, height: 1800 });
await page.goto(BASE + "/orders/create", { waitUntil: "domcontentloaded" });
await ready(page);
const customer = control(page, "Customer");
const options = await customer.locator("option").allTextContents();
const match = options.find((text) => text.includes("Abel Trading PLC"));
if (!match) throw new Error("Abel customer option missing: " + options.join(" | "));
await customer.selectOption({ label: match });
const rows = page.locator("div.grid.md\\:grid-cols-5.gap-2");
await rows.nth(0).locator("select").selectOption({ label: "Business Card Printing" });
await rows.nth(0).locator("input").nth(0).fill("Standard 90x50 mm cards");
await rows.nth(0).locator("input").nth(1).fill("500");
await rows.nth(0).locator("input").nth(2).fill("10");
await page.getByRole("button", { name: "Add service line" }).click();
await rows.nth(1).waitFor({ timeout: 10000 });
await rows.nth(1).locator("select").selectOption({ label: "Brochure Printing" });
await rows.nth(1).locator("input").nth(0).fill("A4 tri-fold brochure");
await rows.nth(1).locator("input").nth(1).fill("300");
await rows.nth(1).locator("input").nth(2).fill("50");
await control(page, "Design required").selectOption({ label: "Yes" });
await control(page, "Approval policy").selectOption({ label: "Internal" });
await control(page, "Customer specifications").fill("Use the customer brand colours. Demonstration order.");
await control(page, "Advance").selectOption({ label: "40% advance" });
await page.getByText("Customer pickup").click();
await ready(page);
const summary = await page.locator("body").innerText();
if (!summary.includes("20,000.00") || !summary.includes("8,000.00")) {
  console.log(summary.slice(0, 1500));
  throw new Error("Order form totals did not match the demonstration amounts");
}
await shot(page, "03-customer-service", "order-form-full");
await shot(page, "13-complete-workflow", "order-form-full");
await control(page, "Design required").selectOption({ label: "No, use existing artwork" });
await ready(page);
await shot(page, "16-alternatives", "order-without-design");
await control(page, "Design required").selectOption({ label: "Yes" });
await control(page, "Advance").selectOption({ label: "Full payment in advance" });
await ready(page);
await shot(page, "16-alternatives", "fully-prepaid-order");

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(BASE + "/reports/finance?report=collections", { waitUntil: "domcontentloaded" });
await ready(page);
const dates = page.locator('input[type="date"]');
await dates.nth(0).fill("2026-12-21");
await dates.nth(1).fill("2026-12-22");
await ready(page);
await page.waitForTimeout(1000);
const reportText = await page.locator("body").innerText();
console.log("collections has Abel", reportText.includes("Abel Trading PLC"), "has PAY-0058", reportText.includes("PAY-0058"));
await shot(page, "13-complete-workflow", "report-collections-abel");
await shot(page, "10-reports", "finance-collections-demo");

await browser.close();
console.log("done");
