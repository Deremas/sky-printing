import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(root, "screenshots");
const base = "http://localhost:3010";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function shot(rel, fullPage = false) {
  const target = path.join(shots, rel);
  await page.screenshot({ path: target, fullPage });
  console.log("saved", rel);
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
const inputs = page.locator("form input");
await inputs.nth(0).fill("admin");
await inputs.nth(1).fill(process.env.DOC_PASSWORD || "2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard", { timeout: 20000 });

await page.goto(`${base}/orders`, { waitUntil: "networkidle" });
const ordersText = await page.locator("main").innerText();
if (!ordersText.includes("ORD-0047")) {
  throw new Error("Test order ORD-0047 was not found. Refusing to continue.");
}
console.log("verified test order ORD-0047");

await page.goto(`${base}/leads`, { waitUntil: "networkidle" });
await page.getByPlaceholder("Search leads...").fill("Abel");
await page.waitForTimeout(800);
await shot("03-customer-service/lead-list.png");

await page.goto(`${base}/customers`, { waitUntil: "networkidle" });
await page.getByPlaceholder("Search customers...").fill("Abel");
await page.waitForTimeout(800);
await shot("03-customer-service/customers-list.png");

await page.goto(`${base}/orders/create`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const customerSelect = page.locator("label", { hasText: "Customer" }).locator("select").first();
if (await customerSelect.count()) {
  const options = await customerSelect.locator("option").allTextContents();
  const match = options.find((text) => text.includes("Abel Trading PLC"));
  if (match) await customerSelect.selectOption({ label: match });
}
await page.waitForTimeout(500);
const serviceSelects = page.locator("select").filter({ hasText: "Business Card Printing" });
if (await serviceSelects.count()) {
  await serviceSelects.nth(0).selectOption({ label: "Business Card Printing" });
}
const qty = page.locator("input").nth(0);
await shot("03-customer-service/direct-order-create.png");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(400);
await shot("03-customer-service/order-payment-arrangement.png");
await shot("13-complete-workflow/order-payment-arrangement.png");

await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await shot("12-settings/settings.png", true);
await shot("12-settings/settings-top.png");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(300);
await shot("12-settings/settings-lower.png");

await page.goto(`${base}/orders`, { waitUntil: "networkidle" });
await page.getByPlaceholder(/Search/i).fill("ORD-0047");
await page.waitForTimeout(800);
await page.getByRole("link", { name: "ORD-0047" }).first().click();
await page.waitForURL(/\/orders\/(?!create)/);
await page.getByRole("button", { name: "Payments" }).click();
await page.waitForTimeout(500);
await shot("13-complete-workflow/order-payments-tab.png");
await shot("04-finance/order-payments-tab.png");

await page.goto(`${base}/reports/finance`, { waitUntil: "networkidle" }).catch(() => null);
await page.goto(`${base}/reports`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "Customer Payment Collections Report" }).click();
await page.waitForTimeout(1000);
await shot("13-complete-workflow/report-collections.png");
await shot("10-reports/finance-collections.png");

await page.goto(`${base}/reports`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "Confirmed Order Value Report" }).click();
await page.waitForTimeout(1000);
await shot("13-complete-workflow/report-order-value.png");
await shot("10-reports/finance-order-value.png");

await page.goto(`${base}/reports`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "Outstanding Customer Balance Report" }).click();
await page.waitForTimeout(1000);
await shot("13-complete-workflow/report-outstanding.png");

await page.goto(`${base}/reports`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "Inventory Balance Report" }).click();
await page.waitForTimeout(1000);
await shot("13-complete-workflow/report-inventory.png");
await shot("10-reports/stock-inventory-balance.png");

await page.goto(`${base}/purchases`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "PUR-0007" }).first().click();
await page.waitForTimeout(800);
await shot("08-purchases/purchase-partial-payment.png");
await shot("13-complete-workflow/supplier-partial-payment.png");

await page.goto(`${base}/store/stored`, { waitUntil: "networkidle" });
const storedSearch = page.getByPlaceholder(/Search/i);
if (await storedSearch.count()) {
  await storedSearch.fill("ORD-0036");
  await page.waitForTimeout(800);
}
await shot("07-store/stored-unpaid-search.png");
const unpaidLink = page.getByRole("link", { name: "ORD-0036" });
if (await unpaidLink.count()) {
  await unpaidLink.first().click();
  await page.waitForTimeout(800);
  await shot("07-store/stored-unpaid-detail.png");
}

await page.goto(`${base}/store/fulfillment`, { waitUntil: "networkidle" });
await shot("07-store/pickup-queue.png");
const pickupSearch = page.getByPlaceholder(/Search/i);
if (await pickupSearch.count()) {
  await pickupSearch.fill("ORD-0036");
  await page.waitForTimeout(800);
}
const pickupAction = page.getByRole("link", { name: "Confirm pickup" }).first();
if (await pickupAction.count()) {
  await pickupAction.click();
  await page.waitForTimeout(800);
  await shot("07-store/pickup-blocked-ready-unpaid.png");
  await shot("13-complete-workflow/pickup-blocked-ready.png");
}

await browser.close();
console.log("recapture complete");
