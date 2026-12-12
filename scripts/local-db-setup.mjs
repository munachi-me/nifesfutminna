// Creates the local PostgreSQL database and applies every Prisma migration in
// order. Used when the Prisma schema engine (binaries.prisma.sh) is
// unreachable; production deployments should keep using `prisma migrate deploy`.
import pg from "pg";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const admin = new pg.Client({ host: "127.0.0.1", port: 5433, user: "postgres", database: "postgres" });
await admin.connect();
const dbName = process.env.LOCAL_DB_NAME ?? "nifes";
const exists = await admin.query("select 1 from pg_database where datname = $1", [dbName]);
if (!exists.rows.length) await admin.query(`create database ${dbName}`);
await admin.end();

const db = new pg.Client({ host: "127.0.0.1", port: 5433, user: "postgres", database: dbName });
await db.connect();
await db.query(`create table if not exists _prisma_migrations (
  id varchar(36) primary key, checksum varchar(64) not null, finished_at timestamptz,
  migration_name varchar(255) not null, logs text, rolled_back_at timestamptz,
  started_at timestamptz not null default now(), applied_count int not null default 0
)`);

const root = join(process.cwd(), "prisma", "migrations");
const dirs = readdirSync(root).filter((d) => existsSync(join(root, d, "migration.sql"))).sort();
const applied = new Set((await db.query("select migration_name from _prisma_migrations")).rows.map((r) => r.migration_name));
let count = 0;
for (const dir of dirs) {
  if (applied.has(dir)) continue;
  const sql = readFileSync(join(root, dir, "migration.sql"), "utf8");
  await db.query("begin");
  try {
    await db.query(sql);
    await db.query("insert into _prisma_migrations (id, checksum, migration_name) values ($1, $2, $3)", [
      crypto.randomUUID(), "local", dir,
    ]);
    await db.query("commit");
    count++;
    console.log("applied", dir);
  } catch (error) {
    await db.query("rollback");
    console.error("FAILED", dir, error.message);
    process.exit(1);
  }
}
console.log(`done: ${count} new migration(s), ${dirs.length} total`);
await db.end();
