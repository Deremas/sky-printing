import pg from "pg";
const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
console.log((await client.query('select current_database() as db')).rows[0]);
console.log("purchases", (await client.query('select reference, "supplierInvoice", notes, "receiptStatus", "debtAmount", "totalAmount" from "Purchase" order by "createdAt" desc limit 8')).rows);
console.log("paper", (await client.query(`select i.name, coalesce(sum(b."remainingBase"),0) as balance from "Item" i left join "InventoryBatch" b on b."itemId" = i.id where i.name in ('A4 Printing Paper','Demo Toner') group by i.name`)).rows);
await client.end();
