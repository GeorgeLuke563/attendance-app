import "server-only";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export type AppSettings = {
  schoolName: string;
  timeZone: string;
  /** Check-ins after this local time (HH:MM) are marked late. */
  lateAfter: string;
  /** "true" lets students type their ID number at the kiosk instead of a PIN. */
  allowTypedId: string;
};

const DEFAULTS: AppSettings = {
  schoolName: "My School",
  timeZone: "UTC",
  lateAfter: "08:30",
  allowTypedId: "false",
};

const KEYS = Object.keys(DEFAULTS) as (keyof AppSettings)[];

export async function getSettings(): Promise<AppSettings> {
  const rows = await db
    .select()
    .from(schema.settings)
    .where(inArray(schema.settings.key, KEYS));
  const out = { ...DEFAULTS };
  for (const row of rows) out[row.key as keyof AppSettings] = row.value;
  return out;
}

export async function saveSettings(values: Partial<AppSettings>) {
  const entries = Object.entries(values).filter(([k]) => KEYS.includes(k as keyof AppSettings));
  for (const [key, value] of entries) {
    await db
      .insert(schema.settings)
      .values({ key, value: String(value) })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: String(value) } });
  }
}
