import pg from "pg";
const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
console.log("sslmode in url:", /sslmode=(\w+)/.exec(url)?.[1]);
const c = new pg.Client({ connectionString: url });
try {
  await c.connect();
  const r = await c.query("select count(*)::int as n from \"User\"");
  console.log("OK", r.rows);
} catch (e) {
  console.error("FAIL", e.message);
  // retry with explicit ssl
  try {
    const c2 = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    await c2.connect();
    const r2 = await c2.query("select count(*)::int as n from \"User\"");
    console.log("OK-ssl", r2.rows);
    await c2.end();
  } catch (e2) { console.error("FAIL2", e2.message); }
}
await c.end().catch(() => {});
