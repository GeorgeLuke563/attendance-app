import "server-only";
import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, schema } from "@/db";
import { getAdminId, getKioskId } from "./session";

export type Admin = { id: number; name: string; email: string };

/** Returns the signed-in admin, or null. */
export async function getCurrentAdmin(): Promise<Admin | null> {
  const id = await getAdminId();
  if (!id) return null;
  const [admin] = await db
    .select({ id: schema.admins.id, name: schema.admins.name, email: schema.admins.email })
    .from(schema.admins)
    .where(eq(schema.admins.id, id));
  return admin ?? null;
}

/** Use at the top of every admin page and server action. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect((await hasAnyAdmin()) ? "/login" : "/setup");
  }
  return admin;
}

/**
 * The kiosk accepts check-ins from a kiosk device or a signed-in admin.
 * Returns a key identifying the device (for lockouts), or null if not allowed.
 */
export async function getKioskDevice(): Promise<string | null> {
  const kioskId = await getKioskId();
  if (kioskId) return `kiosk:${kioskId}`;
  const adminId = await getAdminId();
  return adminId ? `admin:${adminId}` : null;
}

export async function hasAnyAdmin(): Promise<boolean> {
  const [row] = await db.select({ n: count() }).from(schema.admins);
  return row.n > 0;
}

export async function verifyAdminPassword(email: string, password: string) {
  const [admin] = await db
    .select()
    .from(schema.admins)
    .where(eq(schema.admins.email, email.trim().toLowerCase()));
  if (!admin) {
    // Spend the same time as a real check so timing doesn't reveal valid emails.
    await bcrypt.compare(password, "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
    return null;
  }
  return (await bcrypt.compare(password, admin.passwordHash)) ? admin : null;
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}
