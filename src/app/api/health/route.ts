import { sql } from "drizzle-orm";
import { db } from "@/db";
import { findDatabaseUrl } from "@/db/url";

/** Reports whether the database is configured and set up, for troubleshooting. */
export async function GET() {
  const found = findDatabaseUrl();
  if (!found) {
    return Response.json(
      { ok: false, problem: "No database connected. Set DATABASE_URL in Vercel and redeploy." },
      { status: 500 },
    );
  }
  try {
    const [row] = await db.execute<{ ready: boolean }>(
      sql`select to_regclass('public.students') is not null as ready`,
    );
    if (!row.ready) {
      return Response.json(
        { ok: false, problem: "Database connected, but its tables haven't been created yet. Redeploy." },
        { status: 500 },
      );
    }
    return Response.json({ ok: true, message: "Database connected and ready.", variable: found.name });
  } catch (error) {
    return Response.json(
      { ok: false, problem: "Could not connect to the database.", detail: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
