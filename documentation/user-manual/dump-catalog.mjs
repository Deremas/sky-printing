import pg from "pg";

const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
const db = await client.query("select current_database() as db");
console.log("db", db.rows[0].db);
for (const sql of [
  'select name, "shortName" from "Unit" order by name',
  'select name from "Category" order by name',
  'select name from "ServiceCategory" order by name',
  'select name, "standardPrice" from "Service" order by name',
  'select name, phone from "Customer" order by name',
  'select name from "Supplier" order by name',
  'select name, code from "Item" order by name',
  'select name from "Shelf" order by name',
  'select username, "firstName", "isActive", role from "User" order by username',
  'select name from "Role" order by name',
  'select key, value from "Setting" order by key',
]) {
  const result = await client.query(sql);
  console.log("\n", sql);
  console.log(result.rows);
}
await client.end();
