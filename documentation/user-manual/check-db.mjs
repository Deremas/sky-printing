import pg from "pg";

const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
const db = await client.query("select current_database() as db");
const accounts = await client.query('select "displayName", "accountType", "currentBalance" from "BankAccount"');
console.log(db.rows[0]);
console.log(accounts.rows);
await client.end();
