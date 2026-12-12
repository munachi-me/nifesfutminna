import { PrismaClient } from "@prisma/client/wasm";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

async function main() {
  const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  const client = new PrismaClient({ adapter: new PrismaPg(new Pool({ connectionString: url, max: 4 })) } as never);
  const users = await client.user.count();
  const campuses = await client.campus.findMany({ select: { key: true } });
  console.log("OK users:", users, "campuses:", JSON.stringify(campuses));
  await client.$disconnect();
}
main().then(() => process.exit(0)).catch((e) => { console.error(String(e).slice(0, 700)); process.exit(1); });
