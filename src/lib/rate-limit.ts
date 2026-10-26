import "server-only";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";

// Failures are stored in the database (not memory) so limits hold across all
// server instances.

export const KIOSK_LIMIT = { max: 5, minutes: 5 };
export const LOGIN_LIMIT = { max: 10, minutes: 15 };
// Higher, because a whole school usually shares one network address.
export const LOGIN_IP_LIMIT = { max: 30, minutes: 15 };

export async function isLockedOut(key: string, limit: { max: number; minutes: number }) {
  const since = new Date(Date.now() - limit.minutes * 60_000);
  const [row] = await db
    .select({ n: count() })
    .from(schema.failedAttempts)
    .where(and(eq(schema.failedAttempts.key, key), gte(schema.failedAttempts.createdAt, since)));
  return row.n >= limit.max;
}

export async function recordFailure(key: string, kind: "kiosk" | "login") {
  await db.insert(schema.failedAttempts).values({ key, kind });
  // Keep a month of history for the dashboard; drop anything older.
  await db
    .delete(schema.failedAttempts)
    .where(lt(schema.failedAttempts.createdAt, new Date(Date.now() - 30 * 24 * 60 * 60_000)));
}

export async function clearFailures(key: string) {
  await db.delete(schema.failedAttempts).where(eq(schema.failedAttempts.key, key));
}

/** Number of failed kiosk codes on the given school-local date. */
export async function countKioskFailures(day: string, timeZone: string) {
  const [row] = await db
    .select({ n: count() })
    .from(schema.failedAttempts)
    .where(
      and(
        eq(schema.failedAttempts.kind, "kiosk"),
        sql`(${schema.failedAttempts.createdAt} at time zone ${timeZone})::date = ${day}`,
      ),
    );
  return row.n;
}
