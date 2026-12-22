import pg from "pg";
const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
console.log((await client.query(`select id, reference, status, "createdAt" from "ProductionJob" where "orderId" = 'cmxykdlyi001494vhni59pfcu' order by "createdAt"`)).rows);
console.log((await client.query(`select reference, status, "issuedBase", "consumedBase", "wastedBase", "returnedBase" from "MaterialIssue" where "productionJobId" in (select id from "ProductionJob" where "orderId" = 'cmxykdlyi001494vhni59pfcu')`)).rows);
console.log((await client.query(`select coalesce(sum("remainingBase"),0) as paper from "InventoryBatch" b join "Item" i on i.id = b."itemId" where i.name = 'A4 Printing Paper'`)).rows);
await client.end();
