import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

import { findDatabaseUrl } from "./url";

const url = findDatabaseUrl()?.url;

function connect() {
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Connect a Postgres database (see README) and redeploy.",
    );
  }
  // Reuse one connection pool across hot reloads in development.
  const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
  const client =
    globalForDb.pg ??
    postgres(url, {
      max: 5,
      // Required for transaction-mode poolers (Supabase, Neon pooled URLs).
      prepare: false,
    });
  if (process.env.NODE_ENV !== "production") globalForDb.pg = client;
  return drizzle(client, { schema });
}

let instance: ReturnType<typeof connect> | undefined;

// Connect on first use, so the app still builds before a database is attached.
export const db = new Proxy({} as ReturnType<typeof connect>, {
  get(_, prop) {
    instance ??= connect();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
export { schema };
