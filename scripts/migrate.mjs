// Applies the SQL migrations in ./drizzle to the database.
// Runs automatically before `next build`, so deploys keep the schema current.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Same lookup as src/db/url.ts: DATABASE_URL, POSTGRES_URL, or a prefixed name.
const env = process.env;
const name = [
  "DATABASE_URL",
  "POSTGRES_URL",
  ...Object.keys(env).filter((k) => /_DATABASE_URL$/.test(k)).sort(),
  ...Object.keys(env).filter((k) => /_POSTGRES_URL$/.test(k)).sort(),
].find((k) => env[k] && /^postgres(ql)?:\/\//.test(env[k]));
if (!name) {
  console.warn("[migrate] No database connection string found (DATABASE_URL); skipping migrations.");
  process.exit(0);
}
const url = env[name];
console.log(`[migrate] Using ${name}.`);

const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("[migrate] Database is up to date.");
} finally {
  await client.end();
}
