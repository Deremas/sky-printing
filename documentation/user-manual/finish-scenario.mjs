import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = "http://localhost:3010";
const ROOT = path.resolve("documentation/user-manual");
const SHOTS = path.join(ROOT, "screenshots");
const LOG = { shots: [], errors: [] };

async function db() {
  const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
  await client.connect();
  const current = await client.query("select current_database() as db");
  if (current.rows[0].db !== "sky_printing_test") throw new Error("Not the test database.");
  return client;
}
async function lookup(sql, params = []) {
  const client = await db();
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
  const dir = path.join(SHOTS, folder);
  fs.mkdirSync(dir, { recursive: true });
  await ready(page);
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
  LOG.shots.push(`${folder}/${name}.png`);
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

  const order = (await lookup(`select o.id, o.reference from "CustomerOrder" o join "Customer" c on c.id = o."customerId" where c.name = 'Abel Trading PLC' order by o."createdAt" desc limit 1`))[0];
  const design = (await lookup(`select id, status from "DesignJob" where "orderId" = $1`, [order.id]))[0];
  if (design.status !== "APPROVED") {
    const version = (await lookup(`select id from "DesignVersion" where "jobId" = $1 order by "versionNo" desc limit 1`, [design.id]))[0];
    await go(page, `/design/approvals/${version.id}`);
    await fill(page, "Approval method", "Internal approval");
    await fill(page, "Approval comments", "Internal review accepted the revised artwork.");
    await shot(page, "05-design", "design-internal-approval");
    await page.getByRole("button", { name: "Approve design" }).click();
    await ready(page);
    await go(page, `/design/${design.id}`);
    await shot(page, "05-design", "design-approved");
    await shot(page, "13-complete-workflow", "design-approved");
  }

  let job = (await lookup(`select id, reference, status from "ProductionJob" where "orderId" = $1`, [order.id]))[0];
  if (!job) throw new Error("Production job was not opened after design approval.");
  await go(page, "/production");
  await page.getByRole("button", { name: "Pending Review" }).click();
  await shot(page, "06-production", "production-queue");
  await go(page, `/production/${job.id}`);
  await shot(page, "06-production", "production-job-detail");
  if (["PENDING_REVIEW", "SCHEDULED"].includes(job.status)) {
    await page.locator("select").first().waitFor();
    const options = await page.locator("select").first().locator("option").evaluateAll((nodes) => nodes.map((node) => ({ value: node.value, label: node.textContent || "" })));
    const person = options.find((item) => item.value);
    if (person) await page.locator("select").first().selectOption(person.value);
    await page.getByRole("button", { name: "Assign production" }).click();
    await ready(page);
    await shot(page, "06-production", "production-assigned");
  }
  job = (await lookup(`select id, reference, status from "ProductionJob" where id = $1`, [job.id]))[0];
  if (["PENDING_REVIEW", "SCHEDULED"].includes(job.status)) {
    await page.getByRole("button", { name: "Start production" }).click();
    await ready(page);
    await shot(page, "06-production", "production-started");
  }

  let issue = (await lookup(`select id, "issuedBase", "consumedBase", "wastedBase", "returnedBase" from "MaterialIssue" where "productionJobId" = $1`, [job.id]))[0];
  if (!issue) {
    await go(page, `/production/materials/issue?jobId=${job.id}`);
    const itemSelect = page.locator("h2", { hasText: "Material lines" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("select").first();
    await itemSelect.selectOption({ label: "A4 Printing Paper" });
    await page.locator("h2", { hasText: "Material lines" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("input").first().fill("100");
    await shot(page, "06-production", "production-material-issue");
    await page.getByRole("button", { name: "Issue materials" }).click();
    await page.waitForURL("**/production/materials");
    await shot(page, "06-production", "material-usage-list");
    issue = (await lookup(`select id, "issuedBase", "consumedBase", "wastedBase", "returnedBase" from "MaterialIssue" where "productionJobId" = $1`, [job.id]))[0];
  }
  if (Number(issue.consumedBase) + Number(issue.wastedBase) + Number(issue.returnedBase) < Number(issue.issuedBase)) {
    await go(page, `/production/materials/${issue.id}/reconcile`);
    await fill(page, "Consumed", "85");
    await fill(page, "Wasted", "5");
    await fill(page, "Returned", "10");
    await shot(page, "06-production", "material-reconciliation");
    await shot(page, "13-complete-workflow", "material-reconciliation");
    await page.getByRole("button", { name: "Post reconciliation" }).click();
    await ready(page);
    await shot(page, "06-production", "material-reconciled");
  }

  job = (await lookup(`select id, status from "ProductionJob" where id = $1`, [job.id]))[0];
  if (!["COMPLETED", "SENT_TO_STORE"].includes(job.status)) {
    await go(page, `/production/${job.id}`);
    await page.getByPlaceholder("Quality check notes").fill("Demonstration print quality accepted.");
    await shot(page, "06-production", "production-complete-form");
    await page.getByRole("button", { name: "Complete production" }).click();
    await ready(page);
    await shot(page, "06-production", "production-completed");
    await page.getByRole("button", { name: "Send complete order to Store" }).click();
    await ready(page);
  }
  await go(page, "/production/completed");
  await shot(page, "06-production", "completed-jobs");

  const store = (await lookup(`select "storeStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  if (store.storeStatus !== "STORED" && store.storeStatus !== "RELEASED") {
    await go(page, "/store/incoming");
    await shot(page, "07-store", "incoming-orders");
    await go(page, `/store/incoming/${order.id}/receive`);
    await fill(page, "Assign shelf", "Shelf 2");
    await fill(page, "Receipt notes", "Complete demonstration order received.");
    await shot(page, "07-store", "store-receipt");
    await page.getByRole("button", { name: "Confirm receipt" }).click();
    await page.waitForURL(new RegExp(`/orders/${order.id}`));
    await shot(page, "13-complete-workflow", "store-receipt");
  }

  await go(page, "/store/stored");
  await page.getByPlaceholder("Search order, customer, phone, or shelf...").fill("Abel");
  await shot(page, "07-store", "stored-order-shelf");
  await go(page, `/store/stored/${order.id}`);
  await shot(page, "07-store", "stored-order-detail");
  await go(page, "/follow-ups");
  await shot(page, "03-customer-service", "follow-ups");
  await page.getByRole("button", { name: "Notifications" }).click();
  await shot(page, "13-complete-workflow", "ready-notification");

  const current = (await lookup(`select "orderStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  if (current.orderStatus !== "COMPLETED") {
    await go(page, `/store/fulfillment/${order.id}/pickup`);
    await shot(page, "07-store", "pickup-ready");
    await fill(page, "Collected by", "Marta Collector");
    await fill(page, "Collector phone", "0911555002");
    await shot(page, "07-store", "confirm-pickup");
    await page.getByRole("button", { name: "Confirm pickup" }).click();
    await page.waitForURL(new RegExp(`/orders/${order.id}`));
    await shot(page, "07-store", "completed-order");
    await shot(page, "13-complete-workflow", "completed-order");
  }

  await go(page, `/orders/${order.id}`);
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
  await go(page, "/stock/issues");
  await shot(page, "09-stock", "stock-issues");
  await go(page, "/stock/returns");
  await shot(page, "09-stock", "stock-returns");
  await go(page, "/production/materials");
  await shot(page, "06-production", "material-usage");

  const reports = [
    ["/reports/customer-service?report=orders", "report-orders"],
    ["/reports/finance?report=collections", "report-collections"],
    ["/reports/finance?report=outstanding", "report-outstanding"],
    ["/reports/finance?report=order-value", "report-order-value"],
    ["/reports/stock?report=inventory-balance", "report-inventory"],
    ["/reports/production?report=material-reconciliation", "report-reconciliation"],
    ["/reports/production?report=wastage", "report-wastage"],
    ["/reports/store?report=pickups", "report-pickups"],
    ["/reports/store?report=shelf-occupancy", "report-shelves"],
    ["/reports/purchases?report=purchases", "report-purchases"],
    ["/reports/design?report=approval-history", "report-design"],
  ];
  for (const [href, name] of reports) {
    await go(page, href);
    await shot(page, "10-reports", name);
    await shot(page, "13-complete-workflow", name);
  }

  const verify = (await lookup(`
    select
      (select coalesce(sum(b."remainingBase"),0) from "InventoryBatch" b join "Item" i on i.id = b."itemId" where i.name = 'A4 Printing Paper') as paper,
      (select "orderStatus" from "CustomerOrder" where id = $1) as status,
      (select "totalPaid" from "CustomerOrder" where id = $1) as paid,
      (select count(*) from "ShelfAssignment" where "orderId" = $1 and "isActive" = true) as shelves,
      (select "consumedBase" from "MaterialIssue" where "productionJobId" = $2) as consumed,
      (select "wastedBase" from "MaterialIssue" where "productionJobId" = $2) as wasted,
      (select "returnedBase" from "MaterialIssue" where "productionJobId" = $2) as returned
  `, [order.id, job.id]))[0];
  LOG.verify = verify;
  console.log(verify);
} catch (error) {
  LOG.errors.push(String(error?.stack || error));
  console.error(error);
  await page.screenshot({ path: path.join(ROOT, "output", "finish-failure.png"), fullPage: true }).catch(() => undefined);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(path.join(ROOT, "output", "finish-log.json"), JSON.stringify(LOG, null, 2));
  await browser.close();
}
