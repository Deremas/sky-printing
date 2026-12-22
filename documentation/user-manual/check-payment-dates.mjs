import pg from "pg";

const client = new pg.Client({ connectionString: "postgresql://sky:sky_local_dev@localhost:54329/sky_printing_test" });
await client.connect();
const rows = await client.query(`
  select reference, amount, "paymentDate", "reversedAt", "verificationStatus"
  from "CustomerPayment"
  where reference in ('PAY-0057','PAY-0058','PAY-0059','PAY-0060')
  order by reference
`);
console.log(rows.rows);
const count = await client.query(`select count(*)::int as n from "CustomerPayment" where "reversedAt" is null`);
console.log("active payments", count.rows[0]);
const newest = await client.query(`
  select reference, "paymentDate"
  from "CustomerPayment"
  where "reversedAt" is null
  order by "paymentDate" desc, reference desc
  limit 8
`);
console.log("newest", newest.rows);
await client.end();
