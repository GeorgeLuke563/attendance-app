import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { db, schema } from "@/db";

// Two kinds of signed cookie: an admin login, and a "kiosk" cookie that lets a
// shared device check students in without exposing the admin pages.
const ADMIN_COOKIE = "att_admin";
const KIOSK_COOKIE = "att_kiosk";
const ADMIN_TTL_DAYS = 7;
const KIOSK_TTL_DAYS = 365;

let cachedKey: Uint8Array | null = null;

/** Uses SESSION_SECRET if set; otherwise generates one and stores it in the DB. */
async function getKey(): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;
  let secret = process.env.SESSION_SECRET;
  if (!secret) {
    const fresh = randomBytes(32).toString("hex");
    await db
      .insert(schema.settings)
      .values({ key: "sessionSecret", value: fresh })
      .onConflictDoNothing();
    const [row] = await db
      .select()
      .from(schema.settings)
      .where(eq(schema.settings.key, "sessionSecret"));
    secret = row.value;
  }
  cachedKey = new TextEncoder().encode(secret);
  return cachedKey;
}

async function sign(payload: Record<string, unknown>, days: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(await getKey());
}

async function verify(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await getKey(), { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

const cookieOptions = (days: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: days * 24 * 60 * 60,
});

export async function startAdminSession(adminId: number) {
  const token = await sign({ sub: String(adminId), role: "admin" }, ADMIN_TTL_DAYS);
  (await cookies()).set(ADMIN_COOKIE, token, cookieOptions(ADMIN_TTL_DAYS));
}

export async function getAdminId(): Promise<number | null> {
  const payload = await verify((await cookies()).get(ADMIN_COOKIE)?.value);
  return payload?.role === "admin" ? Number(payload.sub) : null;
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function startKioskSession() {
  // Each kiosk gets its own ID so lockouts apply per device.
  const token = await sign({ role: "kiosk", kid: randomBytes(8).toString("hex") }, KIOSK_TTL_DAYS);
  (await cookies()).set(KIOSK_COOKIE, token, cookieOptions(KIOSK_TTL_DAYS));
}

export async function hasKioskSession(): Promise<boolean> {
  return (await getKioskId()) !== null;
}

/** This device's kiosk ID, or null if it isn't a kiosk. */
export async function getKioskId(): Promise<string | null> {
  const payload = await verify((await cookies()).get(KIOSK_COOKIE)?.value);
  if (payload?.role !== "kiosk") return null;
  return typeof payload.kid === "string" ? payload.kid : "legacy";
}

export async function endKioskSession() {
  (await cookies()).delete(KIOSK_COOKIE);
}
