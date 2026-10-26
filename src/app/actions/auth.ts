"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { FormState } from "@/components/action-form";
import { hasAnyAdmin, hashPassword, requireAdmin, verifyAdminPassword } from "@/lib/auth";
import {
  endAdminSession,
  endKioskSession,
  startAdminSession,
  startKioskSession,
} from "@/lib/session";
import { LOGIN_IP_LIMIT, LOGIN_LIMIT, clearFailures, isLockedOut, recordFailure } from "@/lib/rate-limit";
import { saveSettings } from "@/lib/settings";
import { isValidTimeZone } from "@/lib/time";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/** First-run: creates the first admin account and the school settings. */
export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  if (await hasAnyAdmin()) redirect("/login");

  const schoolName = str(fd, "schoolName");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const timeZone = str(fd, "timeZone");
  const lateAfter = str(fd, "lateAfter");

  if (!schoolName || !name || !email) return { error: "Please fill in every field." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Please enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!isValidTimeZone(timeZone)) return { error: "Please choose a valid time zone." };
  if (!/^\d{2}:\d{2}$/.test(lateAfter)) return { error: "Please enter a valid late time." };

  const [admin] = await db
    .insert(schema.admins)
    .values({ name, email, passwordHash: await hashPassword(password) })
    .returning({ id: schema.admins.id });
  await saveSettings({ schoolName, timeZone, lateAfter });
  await startAdminSession(admin.id);
  redirect("/admin/students");
}

/**
 * Checks an admin's email and password, locking out an email or network
 * address after repeated failures to stop password guessing.
 */
async function checkLogin(fd: FormData) {
  const email = str(fd, "email").toLowerCase();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const keys = [`login:email:${email}`, `login:ip:${ip}`];
  const limits = [LOGIN_LIMIT, LOGIN_IP_LIMIT];
  for (const [i, key] of keys.entries()) {
    if (await isLockedOut(key, limits[i])) {
      return { error: `Too many failed sign-in attempts. Please wait ${LOGIN_LIMIT.minutes} minutes and try again.` };
    }
  }
  const admin = await verifyAdminPassword(email, String(fd.get("password") ?? ""));
  if (!admin) {
    for (const key of keys) await recordFailure(key, "login");
    return { error: "Incorrect email or password." };
  }
  await clearFailures(keys[0]);
  return { admin };
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const result = await checkLogin(fd);
  if ("error" in result) return result;
  await startAdminSession(result.admin.id);
  redirect("/admin");
}

export async function logoutAction() {
  await endAdminSession();
  redirect("/login");
}

/** Turns the current browser into a kiosk and signs the admin out of it. */
export async function startKioskAction() {
  await requireAdmin();
  await startKioskSession();
  await endAdminSession();
  redirect("/kiosk");
}

/** Leaves kiosk mode; needs an admin's password so students can't do it. */
export async function exitKioskAction(_: FormState, fd: FormData): Promise<FormState> {
  const result = await checkLogin(fd);
  if ("error" in result) return result;
  await endKioskSession();
  await startAdminSession(result.admin.id);
  redirect("/admin");
}
