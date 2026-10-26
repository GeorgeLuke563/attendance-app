import "server-only";
import { randomInt } from "node:crypto";
import { db, schema } from "@/db";

export const PIN_PATTERN = /^\d{6,8}$/;

/** Every PIN and student ID in use (they share the kiosk's input box). */
export async function usedCodes(): Promise<Set<string>> {
  const rows = await db
    .select({ id: schema.students.studentNumber, pin: schema.students.pin })
    .from(schema.students);
  const used = new Set<string>();
  for (const r of rows) {
    used.add(r.id);
    if (r.pin) used.add(r.pin);
  }
  return used;
}

/** A random 6-digit PIN not in `used`; adds it to `used`. */
export function newPin(used: Set<string>): string {
  for (;;) {
    const pin = String(randomInt(100000, 1000000));
    if (!used.has(pin)) {
      used.add(pin);
      return pin;
    }
  }
}

