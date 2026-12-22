import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = "http://localhost:3010";
const SHOTS = path.resolve("documentation/user-manual/screenshots");

async function lookup(sql, params = []) {
  const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
  await client.connect();
  const db = await client.query("select current_database() as db");
  if (db.rows[0].db !== "sky_printing_test") throw new Error("Not the test database.");
  const result = await client.query(sql, params);
  await client.end();
  return result.rows;
}
async function ready(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(900);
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

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(20000);
page.on("response", async (response) => {
  if (response.url().includes("/api/sky/mutate")) {
    console.log("mutate", response.status(), (await response.text().catch(() => "")).slice(0, 250));
  }
});

try {
  await go(page, "/login");
  await page.locator("form input").nth(0).fill("admin");
  await page.locator("form input").nth(1).fill("2456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");

  const order = (await lookup(`select id, "storeStatus", "orderStatus" from "CustomerOrder" where reference = 'ORD-0047'`))[0];
  console.log("before", order);
  if (order.storeStatus !== "STORED" && order.storeStatus !== "RELEASED") {
    await go(page, `/store/incoming/${order.id}/receive`);
    await control(page, "Assign shelf").selectOption({ label: "Shelf 2" });
    await control(page, "Receipt notes").fill("Complete demonstration order received.");
    await page.getByRole("button", { name: "Confirm receipt" }).click();
    await page.waitForTimeout(2000);
    console.log("after click", await page.locator("main").innerText());
  }
  const stored = (await lookup(`select "storeStatus", "orderStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  console.log("stored", stored);
  if (stored.storeStatus !== "STORED" && stored.orderStatus !== "COMPLETED") throw new Error("Store receipt did not complete.");

  await go(page, "/store/stored");
  await page.getByPlaceholder("Search order, customer, phone, or shelf...").fill("Abel");
  await shot(page, "07-store", "stored-order-shelf");
  await go(page, `/store/stored/${order.id}`);
  await shot(page, "07-store", "stored-order-detail");
  await go(page, "/follow-ups");
  await shot(page, "03-customer-service", "follow-ups");
  await go(page, "/production/completed");
  await shot(page, "06-production", "completed-jobs");
  await go(page, "/store/incoming");
  await shot(page, "07-store", "incoming-after-receipt");

  if (stored.orderStatus !== "COMPLETED") {
    await go(page, `/store/fulfillment/${order.id}/pickup`);
    await shot(page, "07-store", "pickup-ready");
    await control(page, "Collected by").fill("Marta Collector");
    await control(page, "Collector phone").fill("0911555002");
    await shot(page, "07-store", "confirm-pickup");
    await page.getByRole("button", { name: "Confirm pickup" }).click();
    await page.waitForTimeout(2000);
  }
  const done = (await lookup(`select "orderStatus", "fulfillmentStatus", "totalPaid" from "CustomerOrder" where id = $1`, [order.id]))[0];
  console.log("done", done);
  await go(page, `/orders/${order.id}`);
  await shot(page, "07-store", "completed-order");
  await shot(page, "13-complete-workflow", "completed-order");
  await shot(page, "13-complete-workflow", "completed-order-detail");
  await go(page, "/stock/bin-cards");
  await page.locator("select").first().selectOption({ label: "A4 Printing Paper" });
  await ready(page);
  await shot(page, "09-stock", "bin-card-a4");
  await shot(page, "13-complete-workflow", "bin-card");
  await go(page, "/stock/balances");
  await shot(page, "09-stock", "stock-balances-final");
  await go(page, "/store/shelves");
  await shot(page, "07-store", "shelves-after-pickup");
  for (const [href, name] of [
    ["/reports/customer-service?report=orders", "report-orders"],
    ["/reports/finance?report=collections", "report-collections"],
    ["/reports/finance?report=outstanding", "report-outstanding"],
    ["/reports/finance?report=order-value", "report-order-value"],
    ["/reports/stock?report=inventory-balance", "report-inventory"],
    ["/reports/production?report=material-reconciliation", "report-reconciliation"],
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
      (select count(*) from "ShelfAssignment" where "orderId" = $1 and "isActive" = true) as shelves
  `, [order.id]))[0];
  console.log("verify", verify, done);
} catch (error) {
  console.error(error);
  await page.screenshot({ path: "documentation/user-manual/output/finish-failure.png", fullPage: true }).catch(() => undefined);
  process.exitCode = 1;
} finally {
  await browser.close();
}
