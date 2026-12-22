import pg from "pg";

const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
const db = await client.query("select current_database() as db");
console.log("db", db.rows[0]);

const order = await client.query(`
  select o.reference, o."orderStatus", o.total, o."advanceRequired", o."totalPaid",
         o."fulfillmentMethod", o."storeStatus", o."fulfillmentStatus", c.name as customer
  from "CustomerOrder" o
  join "Customer" c on c.id = o."customerId"
  where o.reference = 'ORD-0047'
`);
console.log("order", order.rows[0]);

const payments = await client.query(`
  select p.reference, p.amount, p.method, p."verificationStatus"
  from "CustomerPayment" p
  join "CustomerOrder" o on o.id = p."orderId"
  where o.reference = 'ORD-0047'
  order by p.reference
`);
console.log("payments", payments.rows);

const purchase = await client.query(`
  select p.reference, p."supplierInvoice", p."totalAmount", p."paidAmount", p."debtAmount",
         p."paymentStatus", p."receiptStatus", s.name as supplier
  from "Purchase" p
  join "Supplier" s on s.id = p."supplierId"
  where p.reference in ('PUR-0007', 'PUR-0008')
`);
console.log("purchases", purchase.rows);

const supplierPays = await client.query(`
  select sp.amount, sp.method, p.reference
  from "SupplierPayment" sp
  join "Purchase" p on p.id = sp."purchaseId"
  where p.reference = 'PUR-0007'
`);
console.log("supplierPayments", supplierPays.rows);

const stock = await client.query(`
  select i.code, i.name, sum(b."remainingBase") as remaining
  from "InventoryBatch" b
  join "Item" i on i.id = b."itemId"
  where i.code = 'MAT-A4'
  group by i.code, i.name
`);
console.log("stock", stock.rows);

const issue = await client.query(`
  select reference, "issuedBase", "consumedBase", "wastedBase", "returnedBase"
  from "MaterialIssue"
  where reference = 'ISS-0010'
`);
console.log("issue", issue.rows[0]);

const shelf = await client.query(`
  select count(*)::int as active
  from "ShelfAssignment" a
  join "CustomerOrder" o on o.id = a."orderId"
  where o.reference = 'ORD-0047' and a."isActive" = true
`);
console.log("activeShelf", shelf.rows[0]);

const readyUnpaid = await client.query(`
  select o.reference, c.name, (o.total - o."totalPaid") as outstanding, o."orderStatus", o."storeStatus"
  from "CustomerOrder" o
  join "Customer" c on c.id = o."customerId"
  where o."orderStatus" = 'READY' and (o.total - o."totalPaid") > 0
  order by o.reference desc
  limit 8
`);
console.log("readyUnpaid", readyUnpaid.rows);

const fulfillment = await client.query(`
  select f.status, f."collectorName", f."collectorPhone", f.type
  from "Fulfillment" f
  join "CustomerOrder" o on o.id = f."orderId"
  where o.reference = 'ORD-0047'
`);
console.log("fulfillment", fulfillment.rows);

await client.end();
