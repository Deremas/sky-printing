import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(root, "screenshots");
const base = "http://localhost:3010";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1800 } });

await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
const inputs = page.locator("form input");
await inputs.nth(0).fill("admin");
await inputs.nth(1).fill(process.env.DOC_PASSWORD || "2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard", { timeout: 20000 });

await page.goto(`${base}/orders/create`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const customer = page.locator("select").filter({ hasText: "Abel Trading PLC" }).first();
const label = (await customer.locator("option").allTextContents()).find((text) => text.includes("Abel Trading PLC"));
if (label) await customer.selectOption({ label });
const service = page.locator("select").filter({ hasText: "Select service" }).first();
if (await service.count()) await service.selectOption({ label: "Business Card Printing" });
await page.getByRole("button", { name: "Add service line" }).click();
await page.waitForTimeout(300);
const brochure = page.locator("select").filter({ hasText: "Brochure Printing" });
if (await brochure.count() > 1) await brochure.nth(1).selectOption({ label: "Brochure Printing" });
await page.screenshot({ path: path.join(shots, "03-customer-service/order-form-full.png"), fullPage: true });
await page.screenshot({ path: path.join(shots, "13-complete-workflow/order-form-full.png"), fullPage: true });
console.log("order form", await page.getByRole("button", { name: "Confirm order" }).count());

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${base}/store/fulfillment`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const row = page.locator("tr", { hasText: "ORD-0036" });
await row.getByRole("link", { name: "Confirm pickup" }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(shots, "07-store/pickup-blocked-ready-unpaid.png") });
console.log(page.url());
console.log((await page.locator("main").innerText()).slice(0, 450));

await browser.close();
