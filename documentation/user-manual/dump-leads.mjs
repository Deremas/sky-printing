import pg from "pg";
const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
console.log((await client.query(`select reference, "contactName", status from "Lead" where "contactName" = 'Abel Trading PLC'`)).rows);
await client.end();
