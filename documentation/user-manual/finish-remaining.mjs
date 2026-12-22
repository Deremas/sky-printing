import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = "http://localhost:3010";
const ROOT = path.resolve("documentation/user-manual");
const SHOTS = path.join(ROOT, "screenshots");

async function lookup(sql, params = []) {
  const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
  await client.connect();
  const current = await client.query("select current_database() as db");
  if (current.rows[0].db !== "sky_printing_test") throw new Error("Not the test database.");
  const result = await client.query(sql, params);
  await client.end();
  return result.rows;
}
async function ready(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
}
async function go(page, href) {
  await page.goto(BASE + href, { waitUntil: "domcontentloaded" });
  await ready(page);
}
async function shot(page, folder, name) {
  fs.mkdirSync(path.join(SHOTS, folder), { recursive: true });
  await ready(page);
  await page.screenshot({ path: path.join(SHOTS, folder, `${name}.png`), fullPage: true });
}
function control(page, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.locator("label").filter({ hasText: new RegExp(`^\\s*${escaped}`) }).locator("input, select, textarea").first();
}
async function fill(page, label, value) {
  const field = control(page, label);
  const tag = await field.evaluate((el) => el.tagName);
  if (tag === "SELECT") await field.selectOption({ label: String(value) });
  else await field.fill(String(value));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(20000);
try {
  await go(page, "/login");
  await page.locator("form input").nth(0).fill("admin");
  await page.locator("form input").nth(1).fill("2456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");

  const order = (await lookup(`select id, reference, "storeStatus", "orderStatus" from "CustomerOrder" where reference = 'ORD-0047'`))[0];
  const jobs = await lookup(`select id, reference, status from "ProductionJob" where "orderId" = $1 order by reference`, [order.id]);
  console.log("jobs", jobs);

  for (const job of jobs) {
    if (["COMPLETED", "SENT_TO_STORE"].includes(job.status)) continue;
    await go(page, `/production/${job.id}`);
    if (await page.getByRole("button", { name: "Start production" }).count()) {
      await page.getByRole("button", { name: "Start production" }).click();
      await page.waitForTimeout(1500);
      await go(page, `/production/${job.id}`);
    }
    await page.getByPlaceholder("Quality check notes").fill("Demonstration print quality accepted.");
    await page.getByRole("button", { name: "Complete production" }).click();
    await page.waitForTimeout(1500);
    await go(page, `/production/${job.id}`);
    const message = await page.locator("main").innerText();
    if (message.includes("Unable") || message.includes("Reconcile") || message.includes("not valid")) {
      throw new Error(`Could not complete ${job.reference}: ${message.slice(0, 300)}`);
    }
  }

  await go(page, "/production/completed");
  await shot(page, "06-production", "completed-jobs");
  const send = page.getByRole("button", { name: "Send to Store" }).first();
  if (await send.count()) {
    await send.click();
    await ready(page);
  }

  const store = (await lookup(`select "storeStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  console.log("store", store);
  if (!["STORED", "RELEASED"].includes(store.storeStatus)) {
    await go(page, "/store/incoming");
    await shot(page, "07-store", "incoming-orders");
    await go(page, `/store/incoming/${order.id}/receive`);
    await fill(page, "Assign shelf", "Shelf 2");
    await fill(page, "Receipt notes", "Complete demonstration order received.");
    await shot(page, "07-store", "store-receipt");
    await page.getByRole("button", { name: "Confirm receipt" }).click();
    await page.waitForURL(new RegExp(`/orders/${order.id}`), { timeout: 20000 });
    await shot(page, "13-complete-workflow", "store-receipt");
  }

  await go(page, "/store/stored");
  await page.getByPlaceholder("Search order, customer, phone, or shelf...").fill("Abel");
  await shot(page, "07-store", "stored-order-shelf");
  await go(page, `/store/stored/${order.id}`);
  await shot(page, "07-store", "stored-order-detail");
  await go(page, "/follow-ups");
  await shot(page, "03-customer-service", "follow-ups");

  const current = (await lookup(`select "orderStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  if (current.orderStatus !== "COMPLETED") {
    await go(page, `/store/fulfillment/${order.id}/pickup`);
    await shot(page, "07-store", "pickup-ready");
    await fill(page, "Collected by", "Marta Collector");
    await fill(page, "Collector phone", "0911555002");
    await shot(page, "07-store", "confirm-pickup");
    await page.getByRole("button", { name: "Confirm pickup" }).click();
    await page.waitForURL(new RegExp(`/orders/${order.id}`), { timeout: 20000 });
    await shot(page, "07-store", "completed-order");
    await shot(page, "13-complete-workflow", "completed-order");
  }

  await go(page, `/orders/${order.id}`);
  await shot(page, "13-complete-workflow", "completed-order-detail");
  await page.getByRole("button", { name: "Production" }).click();
  await shot(page, "03-customer-service", "order-production-tab");
  await page.getByRole("button", { name: "Materials" }).click();
  await shot(page, "03-customer-service", "order-materials-tab");
  await go(page, "/stock/bin-cards");
  await page.locator("select").first().selectOption({ label: "A4 Printing Paper" });
  await ready(page);
  await shot(page, "09-stock", "bin-card-a4");
  await shot(page, "13-complete-workflow", "bin-card");
  await go(page, "/stock/balances");
  await shot(page, "09-stock", "stock-balances-final");
  await go(page, "/store/shelves");
  await shot(page, "07-store", "shelves-after-pickup");
  await go(page, "/stock/issues");
  await shot(page, "09-stock", "stock-issues");
  await go(page, "/stock/returns");
  await shot(page, "09-stock", "stock-returns");

  for (const [href, name] of [
    ["/reports/customer-service?report=orders", "report-orders"],
    ["/reports/finance?report=collections", "report-collections"],
    ["/reports/finance?report=outstanding", "report-outstanding"],
    ["/reports/finance?report=order-value", "report-order-value"],
    ["/reports/stock?report=inventory-balance", "report-inventory"],
    ["/reports/production?report=material-reconciliation", "report-reconciliation"],
    ["/reports/production?report=wastage", "report-wastage"],
    ["/reports/store?report=pickups", "report-pickups"],
    ["/reports/store?report=shelf-occupancy", "report-shelves"],
  ]) {
    await go(page, href);
    await shot(page, "10-reports", name);
    await shot(page, "13-complete-workflow", name);
  }

  const verify = (await lookup(`
    select
      (select coalesce(sum(b."remainingBase"),0) from "InventoryBatch" b join "Item" i on i.id = b."itemId" where i.name = 'A4 Printing Paper') as paper,
      (select "orderStatus" from "CustomerOrder" where id = $1) as status,
      (select "totalPaid" from "CustomerOrder" where id = $1) as paid,
      (select count(*) from "ShelfAssignment" where "orderId" = $1 and "isActive" = true) as shelves
  `, [order.id]))[0];
  console.log("verify", verify);
  fs.writeFileSync(path.join(ROOT, "output", "finish-remaining.json"), JSON.stringify({ jobs, verify }, null, 2));
} catch (error) {
  console.error(error);
  await page.screenshot({ path: path.join(ROOT, "output", "finish-failure.png"), fullPage: true }).catch(() => undefined);
  process.exitCode = 1;
} finally {
  await browser.close();
}
