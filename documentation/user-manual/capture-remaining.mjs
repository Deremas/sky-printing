import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://localhost:3010";
const SHOTS = path.resolve("documentation/user-manual/screenshots");
const reports = {
  "customer-service": ["leads", "lead-conversion", "customers", "orders", "orders-by-service", "orders-by-status", "overdue-orders", "follow-ups"],
  design: ["design-jobs", "designer-workload", "pending-approvals", "approval-history", "revisions", "design-completion"],
  production: ["production-orders", "production-progress", "completed-production", "overdue-production", "material-usage", "wastage", "material-reconciliation"],
  store: ["incoming-orders", "stored-orders", "shelf-occupancy", "uncollected-orders", "storage-duration", "pickups", "deliveries", "failed-deliveries"],
  finance: ["order-value", "collections", "advances", "outstanding", "final-payment-pending", "purchase-payments", "supplier-outstanding", "payment-reversals"],
  purchases: ["purchases", "purchases-by-supplier", "purchases-by-item", "pending-receipt", "purchase-payment-status", "supplier-history"],
  stock: ["inventory-balance", "inventory-movement", "stock-receipts", "stock-issues", "stock-returns", "stock-adjustments", "opening-stock", "low-stock", "out-of-stock", "bin-card", "material-wastage"],
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
async function go(href) {
  await page.goto(BASE + href, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
}
async function shot(folder, name) {
  fs.mkdirSync(path.join(SHOTS, folder), { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, folder, `${name}.png`), fullPage: true });
}

await go("/login");
await page.locator("form input").nth(0).fill("admin");
await page.locator("form input").nth(1).fill("2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard");

await go("/orders/create");
await shot("03-customer-service", "direct-order-create");
await go("/follow-ups");
await page.getByRole("button", { name: "Communication History" }).click();
await page.waitForTimeout(500);
await shot("03-customer-service", "communication-history");
await go("/orders");
await page.getByPlaceholder("Search orders...").fill("ORD-0044");
await page.waitForTimeout(500);
await shot("16-alternatives", "out-for-delivery-order");
await go("/store/fulfillment");
await page.getByRole("button", { name: "Out for Delivery" }).click();
await page.waitForTimeout(500);
await shot("16-alternatives", "out-for-delivery-queue");
await page.getByRole("button", { name: "Awaiting Delivery" }).click();
await page.waitForTimeout(500);
await shot("16-alternatives", "awaiting-delivery");
await page.getByRole("button", { name: "Failed or Returned" }).click();
await page.waitForTimeout(500);
await shot("16-alternatives", "failed-deliveries");
await go("/orders");
await page.getByPlaceholder("Search orders...").fill("ORD-0047");
await page.waitForTimeout(400);
await page.getByRole("link", { name: "ORD-0047" }).click();
await page.waitForTimeout(700);
await page.getByRole("button", { name: "Fulfillment" }).click();
await page.waitForTimeout(400);
await shot("13-complete-workflow", "completed-fulfillment-tab");
await page.getByRole("button", { name: "History" }).click();
await page.waitForTimeout(400);
await shot("13-complete-workflow", "completed-history-tab");

for (const [module, ids] of Object.entries(reports)) {
  for (const id of ids) {
    await go(`/reports/${module}?report=${id}`);
    await shot("10-reports", `${module}-${id}`);
  }
}
await browser.close();
console.log("remaining screenshots captured");
