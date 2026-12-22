import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(root, "screenshots");
const base = "http://localhost:3010";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1400 } });

async function shot(rel) {
  await page.screenshot({ path: path.join(shots, rel), fullPage: true });
  console.log("saved", rel, page.viewportSize());
}

await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
const inputs = page.locator("form input");
await inputs.nth(0).fill("admin");
await inputs.nth(1).fill(process.env.DOC_PASSWORD || "2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard", { timeout: 20000 });

await page.goto(`${base}/orders`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
if (!(await page.locator("main").innerText()).includes("ORD-0047")) {
  throw new Error("Test order ORD-0047 was not found.");
}

await page.goto(`${base}/orders/create`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const customer = page.locator("select").filter({ hasText: "Abel Trading PLC" }).first();
if (await customer.count()) {
  const label = (await customer.locator("option").allTextContents()).find((text) => text.includes("Abel Trading PLC"));
  if (label) await customer.selectOption({ label });
}
await page.waitForTimeout(400);
const service = page.locator("select").filter({ hasText: "Select service" }).first();
if (await service.count()) await service.selectOption({ label: "Business Card Printing" });
await page.getByRole("button", { name: "Add service line" }).click();
await page.waitForTimeout(300);
const services = page.locator("select").filter({ hasText: "Brochure Printing" });
if (await services.count() > 1) await services.nth(1).selectOption({ label: "Brochure Printing" });
const qtyInputs = page.locator('input[value="1"]');
console.log("qty-like", await qtyInputs.count());
await shot("03-customer-service/order-form-full.png");
await shot("13-complete-workflow/order-form-full.png");

await page.goto(`${base}/settings`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await shot("12-settings/settings.png");

await page.goto(`${base}/reports/finance?report=collections`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const payRow = page.getByText("PAY-0058", { exact: true });
if (await payRow.count()) {
  await payRow.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
}
await page.screenshot({ path: path.join(shots, "13-complete-workflow/report-collections-abel.png") });
console.log("collections abel visible", await payRow.count());

await page.goto(`${base}/store/stored`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const search = page.getByPlaceholder(/Search/i);
if (await search.count()) {
  await search.fill("ORD-0036");
  await page.waitForTimeout(700);
}
await page.screenshot({ path: path.join(shots, "07-store/stored-unpaid-search.png") });
const orderLink = page.getByRole("link", { name: "ORD-0036" });
if (await orderLink.count()) {
  await orderLink.first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(shots, "07-store/stored-unpaid-detail.png") });
}

await page.goto(`${base}/store/fulfillment`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(shots, "07-store/pickup-queue.png") });
const fulfillSearch = page.getByPlaceholder(/Search/i);
if (await fulfillSearch.count()) {
  await fulfillSearch.fill("ORD-0036");
  await page.waitForTimeout(700);
}
const pickup = page.getByRole("link", { name: "Confirm pickup" }).first();
if (await pickup.count()) {
  await pickup.click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(shots, "07-store/pickup-blocked-ready-unpaid.png") });
  console.log("pickup page", page.url());
  console.log((await page.locator("main").innerText()).slice(0, 400));
} else {
  console.log("pickup action missing");
  console.log((await page.locator("main").innerText()).slice(0, 500));
}

await browser.close();
