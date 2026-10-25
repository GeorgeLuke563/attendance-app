import "server-only";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { findDatabaseUrl } from "./url";

/**
 * Creates or updates the database tables. Safe to run repeatedly: migrations
 * that already ran are skipped. Runs at build time and again when the server
 * starts, so a database connected after the first deploy still gets its tables.
 */
export async function runMigrations() {
  const url = findDatabaseUrl()?.url;
  if (!url) return;
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  } finally {
    await client.end();
  }
}
