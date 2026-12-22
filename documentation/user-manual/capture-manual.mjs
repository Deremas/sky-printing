import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = "http://localhost:3010";
const ROOT = path.resolve("documentation/user-manual");
const SHOTS = path.join(ROOT, "screenshots");
const ART = path.join(ROOT, "demo-artwork.png");
const LOG = { shots: [], steps: [], errors: [], ids: {} };

function note(step, detail = "") {
  LOG.steps.push({ step, detail, at: new Date().toISOString() });
  console.log(step, detail);
}

async function ready(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(700);
}

async function shot(page, folder, name, fullPage = true) {
  const dir = path.join(SHOTS, folder);
  fs.mkdirSync(dir, { recursive: true });
  await ready(page);
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  LOG.shots.push(`${folder}/${name}.png`);
}

async function go(page, href) {
  await page.goto(BASE + href, { waitUntil: "domcontentloaded" });
  await ready(page);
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

async function fillLoose(page, label, value) {
  await fill(page, label, value);
}

async function click(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
}

async function login(page) {
  await go(page, "/login");
  await shot(page, "01-getting-started", "login-screen", false);
  await page.locator("form input").nth(0).fill("admin");
  await page.locator("form input").nth(1).fill("2456");
  await shot(page, "01-getting-started", "login-filled-masked", false);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard", { timeout: 20000 });
  await ready(page);
}

async function textExists(page, text) {
  return (await page.getByText(text, { exact: false }).count()) > 0;
}

async function openNav(page, group) {
  const button = page.getByRole("button", { name: group });
  if (await button.count()) {
    const expanded = await button.getAttribute("aria-expanded");
    if (expanded !== "true") await button.click();
  }
}

async function ensureListItem(page, listHref, name) {
  await go(page, listHref);
  return textExists(page, name);
}

async function db() {
  const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
  await client.connect();
  const current = await client.query("select current_database() as db");
  if (current.rows[0].db !== "sky_printing_test") throw new Error("Refusing to continue: not the test database.");
  return client;
}

async function lookup(sql, params = []) {
  const client = await db();
  const result = await client.query(sql, params);
  await client.end();
  return result.rows;
}

async function createIfMissing(page, listHref, name, createHref, filler) {
  if (await ensureListItem(page, listHref, name)) {
    note("exists", name);
    return false;
  }
  await go(page, createHref);
  await filler();
  await ready(page);
  note("created", name);
  return true;
}

async function selectServiceLine(page, index, service, spec, qty, price) {
  const card = page.locator("h2", { hasText: "Requested services" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]");
  const row = card.locator(".grid").nth(index + 1);
  await row.locator("select").selectOption({ label: service });
  await row.locator("input").nth(0).fill(spec);
  await row.locator("input").nth(1).fill(String(qty));
  await row.locator("input").nth(2).fill(String(price));
}

async function fillOrderBasics(page, customer, lines, options) {
  await fill(page, "Find customer", customer);
  await page.waitForTimeout(500);
  const select = control(page, "Customer");
  const optionsList = await select.locator("option").allTextContents();
  const match = optionsList.find((item) => item.includes(customer));
  if (!match) throw new Error(`Customer option not found for ${customer}: ${optionsList.join(" | ")}`);
  await select.selectOption({ label: match });
  if (options.date) await fill(page, "Expected completion", options.date);
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) await page.getByRole("button", { name: "Add service line" }).click();
    await selectServiceLine(page, i, lines[i].service, lines[i].spec, lines[i].qty, lines[i].price);
  }
  await fill(page, "Design required", options.design ? "Yes" : "No, use existing artwork");
  await fill(page, "Approval policy", options.approval || "Internal");
  await fillLoose(page, "Customer specifications", options.instructions || "");
  await fill(page, "Advance", options.advance || "40% advance");
  if (options.delivery) await page.locator("label").filter({ hasText: "Delivery" }).locator("input").check();
  else await page.locator("label").filter({ hasText: "Customer pickup" }).locator("input").check();
}

async function confirmOrderFromPage(page) {
  await page.getByRole("button", { name: "Confirm order" }).click();
  await page.waitForURL(/\/orders\/(?!create|new)/, { timeout: 20000 });
  await ready(page);
}

async function recordPayment(page, orderRef, amount, shotFolder, shotName) {
  await go(page, "/finance/payments/create");
  const select = control(page, "Customer order");
  await select.selectOption({ label: orderRef });
  await ready(page);
  await fill(page, "Amount *", amount);
  if (shotName) await shot(page, shotFolder, shotName);
  await click(page, "Save Payment");
  await page.waitForURL(/\/finance\/payments\/(?!create)/, { timeout: 20000 });
  await ready(page);
}

async function completeSimpleProduction(page, orderRef) {
  await go(page, "/production");
  await page.getByRole("button", { name: "Pending Review" }).click().catch(() => undefined);
  await ready(page);
  const jobLink = page.locator("table a").filter({ hasText: /PRD|JOB|PROD/ }).first();
  await go(page, "/orders");
  await page.getByPlaceholder("Search orders...").fill(orderRef);
  await ready(page);
  await page.getByRole("link", { name: orderRef }).click();
  await ready(page);
  await page.getByRole("button", { name: "Production" }).click();
  await ready(page);
  await page.locator("table a").first().click();
  await ready(page);
  if (await page.getByRole("button", { name: "Start production" }).count()) {
    await click(page, "Start production");
    await ready(page);
  }
  await fillLoose(page, "Quality check notes", "Demonstration quality check passed.");
  await click(page, "Complete production");
  await ready(page);
  await click(page, "Send complete order to Store");
  await ready(page);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(20000);

try {
  const client = await db();
  await client.end();
  note("database", "sky_printing_test");

  await login(page);
  await shot(page, "01-getting-started", "dashboard", false);
  await openNav(page, "Customer Service");
  await shot(page, "01-getting-started", "sidebar-customer-service", false);
  await page.getByRole("button", { name: "Notifications" }).click();
  await shot(page, "01-getting-started", "notifications", false);
  await page.getByRole("button", { name: "Notifications" }).click();
  await page.locator("header button").filter({ hasText: "Sky" }).click();
  await shot(page, "01-getting-started", "account-menu", false);
  await page.keyboard.press("Escape");

  await go(page, "/settings");
  await shot(page, "12-settings", "settings");
  await go(page, "/stock/units");
  await shot(page, "02-configuration", "units-list");
  await go(page, "/stock/units/create");
  await shot(page, "02-configuration", "unit-create");
  await go(page, "/stock/categories");
  await shot(page, "02-configuration", "categories-list");
  await go(page, "/stock/categories/create");
  await shot(page, "02-configuration", "category-create");
  await go(page, "/services");
  await shot(page, "03-customer-service", "services-list");
  await page.getByRole("button", { name: "Categories" }).click();
  await shot(page, "03-customer-service", "service-categories");
  await go(page, "/services/categories/create");
  await shot(page, "03-customer-service", "service-category-create");

  await createIfMissing(page, "/services", "Business Card Printing", "/services/create", async () => {
    await shot(page, "03-customer-service", "service-create-empty");
    await fill(page, "Service code *", "SVC-BC");
    await fill(page, "Service name *", "Business Card Printing");
    await fill(page, "Category *", "Printing");
    await fill(page, "Pricing unit *", "Piece");
    await fill(page, "Standard price *", "10");
    await fill(page, "Design requirement", "Normally required");
    await fill(page, "Default approval policy", "Internal");
    await fillLoose(page, "Description", "Demonstration business card printing service.");
    await shot(page, "03-customer-service", "service-create-filled");
    await click(page, "Save Service");
    await page.waitForURL(/\/services\/(?!create|categories)/);
  });
  await createIfMissing(page, "/services", "Brochure Printing", "/services/create", async () => {
    await fill(page, "Service code *", "SVC-BR");
    await fill(page, "Service name *", "Brochure Printing");
    await fill(page, "Category *", "Printing");
    await fill(page, "Pricing unit *", "Piece");
    await fill(page, "Standard price *", "50");
    await fill(page, "Default approval policy", "Internal");
    await click(page, "Save Service");
    await page.waitForURL(/\/services\/(?!create|categories)/);
  });
  await go(page, "/services");
  await page.getByPlaceholder("Search services...").fill("Business Card");
  await shot(page, "03-customer-service", "services-search");
  await page.getByRole("link", { name: "SVC-BC" }).click();
  await shot(page, "03-customer-service", "service-detail");

  await createIfMissing(page, "/stock/items", "A4 Printing Paper", "/stock/items/create", async () => {
    await shot(page, "09-stock", "item-create-empty");
    await fill(page, "Item code *", "MAT-A4");
    await fill(page, "Item name *", "A4 Printing Paper");
    await fill(page, "Category *", "Paper");
    await fillLoose(page, "Description", "Demonstration A4 printing paper.");
    await fill(page, "Base unit *", "Sheet");
    await fill(page, "Purchase unit", "Sheet");
    await fill(page, "Usage unit", "Sheet");
    await fill(page, "Minimum stock", "100");
    await fill(page, "Standard cost", "5");
    await shot(page, "09-stock", "item-create-filled");
    await click(page, "Save Item");
    await page.waitForURL(/\/stock\/items\/(?!create)/);
  });
  await createIfMissing(page, "/stock/items", "Demo Toner", "/stock/items/create", async () => {
    await fill(page, "Item code *", "MAT-TONER");
    await fill(page, "Item name *", "Demo Toner");
    await fill(page, "Category *", "Ink and Toner");
    await fill(page, "Base unit *", "Piece");
    await fill(page, "Minimum stock", "2");
    await fill(page, "Standard cost", "800");
    await click(page, "Save Item");
    await page.waitForURL(/\/stock\/items\/(?!create)/);
  });
  await go(page, "/stock/items");
  await shot(page, "09-stock", "items-list");
  await page.getByRole("link", { name: "MAT-A4" }).click();
  await shot(page, "09-stock", "item-detail");

  await createIfMissing(page, "/suppliers", "ABC Printing Supplies", "/suppliers/create", async () => {
    await shot(page, "08-purchases", "supplier-create-empty");
    await fill(page, "Supplier name *", "ABC Printing Supplies");
    await fillLoose(page, "Contact person", "Demo Contact");
    await fillLoose(page, "Phone", "0911555099");
    await fillLoose(page, "Email", "supplies@example.test");
    await fillLoose(page, "Address", "Demonstration supplier address");
    await shot(page, "08-purchases", "supplier-create-filled");
    await click(page, "Save Supplier");
    await page.waitForURL(/\/suppliers\/(?!create)/);
  });
  await go(page, "/suppliers");
  await shot(page, "08-purchases", "suppliers-list");

  await go(page, "/store/shelves");
  await shot(page, "07-store", "shelves-list");
  if (!(await textExists(page, "Shelf 2"))) {
    await go(page, "/store/shelves/create");
    await fill(page, "Shelf code *", "SH-2");
    await fill(page, "Shelf name *", "Shelf 2");
    await click(page, "Save Shelf");
  }
  await go(page, "/store/shelves/create");
  await shot(page, "07-store", "shelf-create");
  await go(page, "/store/shelves");
  await page.getByRole("link", { name: /SH-|Shelf/ }).first().click().catch(() => undefined);

  const existingOrder = await lookup(`select o.id, o.reference, o."orderStatus" from "CustomerOrder" o join "Customer" c on c.id = o."customerId" where c.name = 'Abel Trading PLC' order by o."createdAt" desc limit 1`);
  LOG.ids.existingOrder = existingOrder[0] || null;

  if (!existingOrder[0] || existingOrder[0].orderStatus !== "COMPLETED") {
    const paper = await lookup(`select i.id, coalesce(sum(b."remainingBase"),0) as balance from "Item" i left join "InventoryBatch" b on b."itemId" = i.id where i.name = 'A4 Printing Paper' group by i.id`);
    if (!paper[0] || Number(paper[0].balance) < 1000) {
      await go(page, "/purchases");
      await shot(page, "08-purchases", "purchases-list");
      await go(page, "/purchases/create");
      await shot(page, "08-purchases", "purchase-create-empty");
      await fill(page, "Supplier *", "ABC Printing Supplies");
      await fillLoose(page, "Supplier invoice", "ABC-DEMO-1000");
      await fillLoose(page, "Notes", "Fictional demonstration purchase of A4 Printing Paper.");
      const itemSelect = page.locator("h2", { hasText: "Purchase items" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("select").nth(0);
      await itemSelect.selectOption({ label: "A4 Printing Paper" });
      const unitSelect = page.locator("h2", { hasText: "Purchase items" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("select").nth(1);
      await unitSelect.selectOption({ label: "Sheet" });
      const inputs = page.locator("h2", { hasText: "Purchase items" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("input");
      await inputs.nth(0).fill("1000");
      await inputs.nth(1).fill("5");
      await fill(page, "Receipt option", "Purchase and receive now");
      await shot(page, "08-purchases", "purchase-create-filled");
      await click(page, "Save Purchase");
      await page.waitForURL(/\/purchases\/(?!create)/);
      await shot(page, "08-purchases", "purchase-received");
      await shot(page, "13-complete-workflow", "purchase-received");
    }

    await go(page, "/stock/balances");
    await shot(page, "09-stock", "stock-balances-after-receipt");
    await shot(page, "13-complete-workflow", "stock-after-purchase");
    await go(page, "/stock/receipts");
    await shot(page, "09-stock", "stock-receipts");

    const pending = await lookup(`select id from "Purchase" where notes = 'Fictional pending receipt demonstration' limit 1`);
    if (!pending[0]) {
      await go(page, "/purchases/create");
      await fill(page, "Supplier *", "ABC Printing Supplies");
      await fillLoose(page, "Supplier invoice", "ABC-PENDING-01");
      await fillLoose(page, "Notes", "Fictional pending receipt demonstration");
      const itemSelect = page.locator("h2", { hasText: "Purchase items" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("select").nth(0);
      await itemSelect.selectOption({ label: "Demo Toner" });
      const inputs = page.locator("h2", { hasText: "Purchase items" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("input");
      await inputs.nth(0).fill("2");
      await inputs.nth(1).fill("800");
      await fill(page, "Receipt option", "Purchase pending receipt");
      await shot(page, "08-purchases", "purchase-pending-form");
      await click(page, "Save Purchase");
      await page.waitForURL(/\/purchases\/(?!create)/);
      await shot(page, "08-purchases", "purchase-pending-detail");
      await page.getByRole("link", { name: "Receive stock" }).click();
      await shot(page, "08-purchases", "purchase-receive-later");
      await click(page, "Post receipt");
      await ready(page);
    }

    const purchase = await lookup(`select id, reference, "debtAmount" from "Purchase" where "supplierInvoice" = 'ABC-DEMO-1000' order by "createdAt" desc limit 1`);
    if (purchase[0] && Number(purchase[0].debtAmount) > 0) {
      await go(page, "/finance/purchase-payments");
      await shot(page, "04-finance", "purchase-payments-list");
      await go(page, `/finance/purchase-payments/create?purchaseId=${purchase[0].id}`);
      await fill(page, "Amount *", "2000");
      await shot(page, "04-finance", "purchase-payment-form");
      await click(page, "Save Payment");
      await ready(page);
      await go(page, `/purchases/${purchase[0].id}`);
      await shot(page, "08-purchases", "purchase-partial-payment");
      await shot(page, "13-complete-workflow", "supplier-partial-payment");
    }

    await go(page, "/leads");
    await shot(page, "03-customer-service", "lead-list");
    const lead = await lookup(`select id, reference, status from "Lead" where "contactName" = 'Abel Trading PLC' order by "createdAt" desc limit 1`);
    if (!lead[0]) {
      await go(page, "/leads/create");
      await shot(page, "03-customer-service", "create-lead-empty");
      await fill(page, "Contact name *", "Abel Trading PLC");
      await fillLoose(page, "Phone number", "0911555001");
      await fillLoose(page, "Business name", "Abel Trading PLC");
      await fillLoose(page, "Email", "abel.demo@example.test");
      await fill(page, "Lead source *", "Website");
      await fill(page, "Requested service", "Business Card Printing");
      await fill(page, "Follow-up date", "2026-12-24");
      await fillLoose(page, "Inquiry details", "Website inquiry entered manually. Needs 500 business cards and 300 brochures.");
      await shot(page, "03-customer-service", "create-lead-filled");
      await click(page, "Save Lead");
      await page.waitForURL(/\/leads\/(?!create)/, { timeout: 20000 });
    }
    const savedLead = (await lookup(`select id, reference, status from "Lead" where "contactName" = 'Abel Trading PLC' order by "createdAt" desc limit 1`))[0];
    LOG.ids.lead = savedLead;
    await go(page, `/leads/${savedLead.id}`);
    await shot(page, "03-customer-service", "lead-detail");
    if (savedLead.status === "NEW") {
      await click(page, "Mark contacted");
      await ready(page);
      await shot(page, "03-customer-service", "lead-contacted");
      await click(page, "Mark in discussion");
      await ready(page);
    }
    await go(page, `/follow-ups/create?leadId=${savedLead.id}`);
    await fillLoose(page, "Notes", "Customer confirmed the brochure and business card quantities.");
    await shot(page, "03-customer-service", "lead-communication");
    await click(page, "Save communication");
    await ready(page);

    await createIfMissing(page, "/customers", "Abel Trading PLC", "/customers/create", async () => {
      await shot(page, "03-customer-service", "customer-create-empty");
      await fill(page, "Customer type *", "Business");
      await fill(page, "Customer name *", "Abel Trading PLC");
      await fill(page, "Business name *", "Abel Trading PLC");
      await fillLoose(page, "Contact person", "Abel Demo");
      await fillLoose(page, "Phone number", "0911555001");
      await fillLoose(page, "Email", "abel.demo@example.test");
      await fillLoose(page, "Address", "Demonstration customer address");
      await shot(page, "03-customer-service", "customer-create-filled");
      await click(page, "Save Customer");
      await page.waitForURL(/\/customers\/(?!create)/);
    });
    await go(page, "/customers");
    await page.getByPlaceholder("Search customers...").fill("Abel");
    await shot(page, "03-customer-service", "customers-search");

    if (!existingOrder[0]) {
      await go(page, `/leads/${savedLead.id}`);
      await shot(page, "03-customer-service", "lead-convert-action");
      await page.getByRole("link", { name: "Convert to Order" }).click();
      await ready(page);
      await shot(page, "03-customer-service", "order-from-lead");
      await fillOrderBasics(page, "Abel Trading PLC", [
        { service: "Business Card Printing", spec: "Standard 90x50 mm cards", qty: 500, price: 10 },
        { service: "Brochure Printing", spec: "A4 tri-fold brochure", qty: 300, price: 50 },
      ], { design: true, approval: "Internal", advance: "40% advance", date: "2026-12-30", instructions: "Use the customer brand colours. Demonstration order." });
      await shot(page, "03-customer-service", "order-create-services");
      await shot(page, "13-complete-workflow", "order-create");
      await page.getByRole("button", { name: "Save draft" }).click();
      await page.waitForURL(/\/orders\/(?!create|new)/, { timeout: 20000 });
      await ready(page);
      await shot(page, "03-customer-service", "order-draft");
      await click(page, "Confirm order");
      await ready(page);
      await shot(page, "03-customer-service", "order-confirmed");
      await shot(page, "13-complete-workflow", "order-confirmed");
    }
  }

  const order = (await lookup(`select o.id, o.reference, o."orderStatus", o."designStatus", o."productionStatus", o."storeStatus", o."fulfillmentStatus" from "CustomerOrder" o join "Customer" c on c.id = o."customerId" where c.name = 'Abel Trading PLC' order by o."createdAt" desc limit 1`))[0];
  if (!order) throw new Error("Demonstration order was not created.");
  LOG.ids.order = order;
  note("order", `${order.reference} ${order.orderStatus}`);

  await go(page, `/orders/${order.id}`);
  await shot(page, "03-customer-service", "order-detail");
  await go(page, `/leads/${LOG.ids.lead?.id || (await lookup(`select id from "Lead" where "contactName" = 'Abel Trading PLC' order by "createdAt" desc limit 1`))[0].id}`);
  await shot(page, "03-customer-service", "lead-conversion");

  const paid = await lookup(`select coalesce(sum(amount),0) as paid from "CustomerPayment" where "orderId" = $1 and "reversedAt" is null`, [order.id]);
  if (Number(paid[0].paid) < 5000) {
    await go(page, "/finance/balances");
    await shot(page, "04-finance", "balances-awaiting-advance");
    await recordPayment(page, order.reference, "5000", "04-finance", "advance-payment-first");
    await shot(page, "04-finance", "advance-payment-receipt");
    await go(page, `/orders/${order.id}`);
    await shot(page, "13-complete-workflow", "advance-shortfall");
    await go(page, "/design");
    await shot(page, "05-design", "design-blocked-before-full-advance");
  }
  const paid2 = await lookup(`select coalesce(sum(amount),0) as paid from "CustomerPayment" where "orderId" = $1 and "reversedAt" is null`, [order.id]);
  if (Number(paid2[0].paid) < 8000) {
    await recordPayment(page, order.reference, "3000", "04-finance", "advance-payment-second");
    await go(page, `/orders/${order.id}`);
    await shot(page, "13-complete-workflow", "advance-satisfied");
    await go(page, "/finance/payments");
    await shot(page, "04-finance", "payments-list");
  }

  const design = (await lookup(`select id, reference, status from "DesignJob" where "orderId" = $1`, [order.id]))[0];
  if (design && design.status !== "APPROVED") {
    LOG.ids.design = design;
    await go(page, "/design");
    await shot(page, "05-design", "design-jobs");
    await go(page, `/design/${design.id}`);
    await shot(page, "05-design", "design-job-detail");
    let status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    if (["PENDING_ASSIGNMENT", "ASSIGNED"].includes(status)) {
      await page.locator("select").first().waitFor();
      await page.waitForTimeout(500);
      const designer = page.locator("select").first();
      const values = await designer.locator("option").evaluateAll((options) => options.map((option) => ({ value: option.value, label: option.textContent || "" })));
      const chosen = values.find((item) => item.label.includes("Dana") && item.value) || values.find((item) => item.value);
      if (!chosen) throw new Error("No designer option was available.");
      await designer.selectOption(chosen.value);
      await click(page, "Assign designer");
      await ready(page);
      await shot(page, "05-design", "design-assigned");
    }
    status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    if (["PENDING_ASSIGNMENT", "ASSIGNED", "REVISION_REQUIRED"].includes(status) && await page.getByRole("button", { name: "Start design" }).count()) {
      await click(page, "Start design");
      await page.getByRole("link", { name: "Upload completed design" }).waitFor();
    }
    status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    const versions = await lookup(`select id, "versionNo" from "DesignVersion" where "jobId" = $1 order by "versionNo"`, [design.id]);
    if (versions.length === 0) {
      await page.getByRole("link", { name: "Upload completed design" }).click();
      await fillLoose(page, "Notes", "First demonstration design version.");
      await page.locator('input[type="file"]').setInputFiles(ART);
      await shot(page, "05-design", "design-version-upload");
      await click(page, "Submit for Approval");
      await page.waitForURL(new RegExp(`/design/${design.id}$`));
      await ready(page);
    }
    status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    if (status === "AWAITING_APPROVAL" && (await lookup(`select count(*)::int as n from "DesignVersion" where "jobId" = $1`, [design.id]))[0].n === 1) {
      await go(page, "/design/approvals");
      await shot(page, "05-design", "design-approvals");
      await page.getByRole("link", { name: "Review" }).first().click();
      await ready(page);
      await fillLoose(page, "Approval comments", "Please enlarge the company name.");
      await shot(page, "05-design", "design-review");
      await click(page, "Request revision");
      await ready(page);
    }
    status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    if (status === "REVISION_REQUIRED") {
      await go(page, `/design/${design.id}`);
      await shot(page, "05-design", "design-revision-required");
      if (await page.getByRole("button", { name: "Start design" }).count()) {
        await click(page, "Start design");
        await page.getByRole("link", { name: "Upload completed design" }).waitFor();
      }
      await page.getByRole("link", { name: "Upload completed design" }).click();
      await fillLoose(page, "Notes", "Revised demonstration design with larger company name.");
      await page.locator('input[type="file"]').setInputFiles(ART);
      await shot(page, "05-design", "design-version-revised");
      await click(page, "Submit for Approval");
      await ready(page);
    }
    status = (await lookup(`select status from "DesignJob" where id = $1`, [design.id]))[0].status;
    if (status === "AWAITING_APPROVAL") {
      await go(page, "/design/approvals");
      await page.getByRole("link", { name: "Review" }).first().click();
      await ready(page);
      await fill(page, "Approval method", "Record customer approval");
      await fillLoose(page, "Customer contact name", "Abel Demo");
      await fillLoose(page, "Approval comments", "Customer confirmed the revised artwork by phone.");
      await shot(page, "05-design", "design-customer-approval");
      await click(page, "Record customer approval");
      await ready(page);
    }
    await go(page, `/design/${design.id}`);
    await shot(page, "05-design", "design-approved");
    await shot(page, "13-complete-workflow", "design-approved");
  }

  const job = (await lookup(`select id, reference, status from "ProductionJob" where "orderId" = $1`, [order.id]))[0];
  if (job && !["COMPLETED", "SENT_TO_STORE"].includes(job.status)) {
    LOG.ids.job = job;
    await go(page, "/production");
    await shot(page, "06-production", "production-queue");
    await go(page, `/production/${job.id}`);
    await shot(page, "06-production", "production-job-detail");
    const assign = page.locator("select").first();
    if (await assign.count()) {
      const labels = await assign.locator("option").allTextContents();
      const person = labels.find((item) => item && item !== "Assign employee");
      if (person) await assign.selectOption({ label: person });
      await click(page, "Assign production");
      await ready(page);
    }
    if (await page.getByRole("button", { name: "Start production" }).count()) {
      await click(page, "Start production");
      await ready(page);
      await shot(page, "06-production", "production-started");
    }
    const issues = await lookup(`select id from "MaterialIssue" where "productionJobId" = $1`, [job.id]);
    if (!issues[0]) {
      await page.getByRole("link", { name: "Issue materials" }).click();
      await ready(page);
      const itemSelect = page.locator("h2", { hasText: "Material lines" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("select").first();
      await itemSelect.selectOption({ label: "A4 Printing Paper" });
      await page.locator("h2", { hasText: "Material lines" }).locator("xpath=ancestor::div[contains(@class,'space-y-4')][1]").locator("input").first().fill("100");
      await shot(page, "06-production", "production-material-issue");
      await click(page, "Issue materials");
      await ready(page);
      await shot(page, "06-production", "material-usage-list");
    }
    const issue = (await lookup(`select id, "consumedBase", "wastedBase", "returnedBase" from "MaterialIssue" where "productionJobId" = $1`, [job.id]))[0];
    if (issue && Number(issue.consumedBase) + Number(issue.wastedBase) + Number(issue.returnedBase) < 100) {
      await go(page, `/production/materials/${issue.id}/reconcile`);
      await fill(page, "Consumed", "85");
      await fill(page, "Wasted", "5");
      await fill(page, "Returned", "10");
      await shot(page, "06-production", "material-reconciliation");
      await click(page, "Post reconciliation");
      await ready(page);
      await shot(page, "06-production", "material-reconciled");
      await shot(page, "13-complete-workflow", "material-reconciliation");
    }
    await go(page, `/production/${job.id}`);
    await fillLoose(page, "Quality check notes", "Demonstration print quality accepted.");
    await shot(page, "06-production", "production-complete-form");
    await click(page, "Complete production");
    await ready(page);
    await shot(page, "06-production", "production-completed");
    await click(page, "Send complete order to Store");
    await ready(page);
    await go(page, "/production/completed");
    await shot(page, "06-production", "completed-jobs");
  }

  const afterProd = (await lookup(`select "storeStatus", "fulfillmentStatus", "orderStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  if (["INCOMING", "RETURNED"].includes(afterProd.storeStatus) || afterProd.storeStatus === "NONE") {
    await go(page, "/store/incoming");
    await shot(page, "07-store", "incoming-orders");
    await go(page, `/store/incoming/${order.id}/receive`);
    await fill(page, "Assign shelf *", "Shelf 2");
    await fillLoose(page, "Receipt notes", "Complete demonstration order received.");
    await shot(page, "07-store", "store-receipt");
    await click(page, "Confirm receipt");
    await ready(page);
    await shot(page, "13-complete-workflow", "store-receipt");
  }

  await go(page, "/store/stored");
  await page.getByPlaceholder("Search order, customer, phone, or shelf...").fill("Abel");
  await shot(page, "07-store", "stored-order-shelf");
  await go(page, "/follow-ups");
  await shot(page, "03-customer-service", "follow-ups");
  await page.getByRole("button", { name: "Notifications" }).click();
  await shot(page, "13-complete-workflow", "ready-notification");
  await page.getByRole("button", { name: "Notifications" }).click();

  const comms = await lookup(`select id from "CustomerCommunication" where "orderId" = $1`, [order.id]);
  if (!comms[0]) {
    await go(page, `/follow-ups/create?orderId=${order.id}`);
    await fill(page, "Outcome", "Customer contacted");
    await fillLoose(page, "Notes", "Called Abel Trading PLC and confirmed the order is ready.");
    await shot(page, "03-customer-service", "follow-up-call");
    await click(page, "Save communication");
    await ready(page);
    await go(page, `/follow-ups/create?orderId=${order.id}`);
    await fill(page, "Outcome", "Pickup scheduled");
    await fill(page, "Next follow-up", "2026-12-23");
    await fillLoose(page, "Notes", "Customer will collect the complete order.");
    await click(page, "Save communication");
    await ready(page);
  }

  await go(page, `/store/fulfillment/${order.id}/pickup`);
  await shot(page, "07-store", "pickup-blocked-unpaid");
  await shot(page, "13-complete-workflow", "pickup-blocked");
  await fill(page, "Collected by *", "Abel Demo");
  await fill(page, "Collector phone *", "0911555001");
  await click(page, "Confirm pickup");
  await ready(page);
  await shot(page, "07-store", "pickup-rejected-unpaid");

  const paid3 = await lookup(`select coalesce(sum(amount),0) as paid from "CustomerPayment" where "orderId" = $1 and "reversedAt" is null`, [order.id]);
  if (Number(paid3[0].paid) < 20000) {
    await go(page, "/finance/balances");
    await page.getByRole("button", { name: "Ready Orders Awaiting Final Payment" }).click();
    await shot(page, "04-finance", "ready-awaiting-final-payment");
    await recordPayment(page, order.reference, "12000", "04-finance", "final-payment-form");
    await shot(page, "04-finance", "final-payment");
    await shot(page, "13-complete-workflow", "final-payment");
  }

  const current = (await lookup(`select "orderStatus", "fulfillmentStatus" from "CustomerOrder" where id = $1`, [order.id]))[0];
  if (current.orderStatus !== "COMPLETED") {
    await go(page, `/store/fulfillment/${order.id}/pickup`);
    await shot(page, "07-store", "pickup-ready");
    await fill(page, "Collected by *", "Marta Collector");
    await fill(page, "Collector phone *", "0911555002");
    await shot(page, "07-store", "confirm-pickup");
    await click(page, "Confirm pickup");
    await ready(page);
    await shot(page, "07-store", "completed-order");
    await shot(page, "13-complete-workflow", "completed-order");
  }

  await go(page, `/orders/${order.id}`);
  await shot(page, "13-complete-workflow", "completed-order-detail");
  await go(page, "/stock/bin-cards");
  const itemSelect = page.locator("select").first();
  await itemSelect.selectOption({ label: "A4 Printing Paper" });
  await ready(page);
  await shot(page, "09-stock", "bin-card-a4");
  await shot(page, "13-complete-workflow", "bin-card");
  await go(page, "/stock/balances");
  await shot(page, "09-stock", "stock-balances-final");
  await go(page, "/store/shelves");
  await shot(page, "07-store", "shelves-after-pickup");

  const pages = [
    ["/orders", "03-customer-service", "orders-list"],
    ["/customers", "03-customer-service", "customers-list"],
    ["/finance/payments", "04-finance", "payments-list-final"],
    ["/finance/balances", "04-finance", "balances-final"],
    ["/design/approvals", "05-design", "approvals-history"],
    ["/production/materials", "06-production", "material-usage"],
    ["/stock/issues", "09-stock", "stock-issues"],
    ["/stock/returns", "09-stock", "stock-returns"],
    ["/stock/adjustments", "09-stock", "stock-adjustments"],
    ["/stock/adjustments/create", "09-stock", "adjustment-create"],
    ["/stock/adjustments/opening", "09-stock", "opening-stock"],
    ["/stock/returns/create", "09-stock", "return-create"],
    ["/purchases", "08-purchases", "purchases-history"],
    ["/admin/users", "11-administration", "users-list"],
    ["/admin/users/create", "11-administration", "user-create"],
    ["/admin/roles", "11-administration", "roles-list"],
    ["/admin/roles/create", "11-administration", "role-create"],
    ["/admin/activity", "11-administration", "activity-logs"],
    ["/reports", "10-reports", "reports-directory"],
    ["/reports/customer-service?report=orders", "10-reports", "report-orders"],
    ["/reports/finance?report=collections", "10-reports", "report-collections"],
    ["/reports/finance?report=outstanding", "10-reports", "report-outstanding"],
    ["/reports/finance?report=order-value", "10-reports", "report-order-value"],
    ["/reports/stock?report=inventory-balance", "10-reports", "report-inventory"],
    ["/reports/production?report=material-reconciliation", "10-reports", "report-reconciliation"],
    ["/reports/store?report=pickups", "10-reports", "report-pickups"],
    ["/reports/purchases?report=purchases", "10-reports", "report-purchases"],
    ["/reports/design?report=design-jobs", "10-reports", "report-design"],
    ["/reports/customer-service?report=leads", "10-reports", "report-leads"],
    ["/reports/store?report=shelf-occupancy", "10-reports", "report-shelves"],
  ];
  for (const [href, folder, name] of pages) {
    await go(page, href);
    await shot(page, folder, name);
  }

  await go(page, `/print/order/${order.id}`);
  await shot(page, "03-customer-service", "print-order");
  const payment = (await lookup(`select id from "CustomerPayment" where "orderId" = $1 order by "createdAt" desc limit 1`, [order.id]))[0];
  if (payment) {
    await go(page, `/finance/payments/${payment.id}`);
    await shot(page, "04-finance", "payment-detail");
    await go(page, `/print/receipt/${payment.id}`);
    await shot(page, "04-finance", "print-receipt");
  }
  const paperItem = (await lookup(`select id from "Item" where name = 'A4 Printing Paper'`))[0];
  await go(page, `/print/bin-card?itemId=${paperItem.id}`);
  await shot(page, "09-stock", "print-bin-card");

  const customer = (await lookup(`select id from "Customer" where name = 'Abel Trading PLC'`))[0];
  await go(page, `/customers/${customer.id}`);
  await shot(page, "03-customer-service", "customer-detail");
  await page.getByRole("button", { name: "Payments" }).click();
  await shot(page, "03-customer-service", "customer-payments");
  const supplier = (await lookup(`select id from "Supplier" where name = 'ABC Printing Supplies'`))[0];
  await go(page, `/suppliers/${supplier.id}`);
  await shot(page, "08-purchases", "supplier-detail");

  await page.locator("header button").filter({ hasText: "Sky" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await shot(page, "01-getting-started", "signed-out", false);

  const verify = await lookup(`
    select
      (select coalesce(sum(b."remainingBase"),0) from "InventoryBatch" b join "Item" i on i.id = b."itemId" where i.name = 'A4 Printing Paper') as paper,
      (select "orderStatus" from "CustomerOrder" where id = $1) as status,
      (select "totalPaid" from "CustomerOrder" where id = $1) as paid,
      (select count(*) from "ShelfAssignment" where "orderId" = $1 and "isActive" = true) as shelves
  `, [order.id]);
  LOG.verify = verify[0];
  note("verified", JSON.stringify(verify[0]));
} catch (error) {
  LOG.errors.push(String(error?.stack || error));
  console.error(error);
  try { await page.screenshot({ path: path.join(ROOT, "output", "capture-failure.png"), fullPage: true }); } catch {}
  process.exitCode = 1;
} finally {
  fs.mkdirSync(path.join(ROOT, "output"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "output", "capture-log.json"), JSON.stringify(LOG, null, 2));
  await browser.close();
}
