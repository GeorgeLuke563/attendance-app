"use server";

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

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await verifyAdminPassword(str(fd, "email"), String(fd.get("password") ?? ""));
  if (!admin) return { error: "Incorrect email or password." };
  await startAdminSession(admin.id);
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
  const admin = await verifyAdminPassword(str(fd, "email"), String(fd.get("password") ?? ""));
  if (!admin) return { error: "Incorrect email or password." };
  await endKioskSession();
  await startAdminSession(admin.id);
  redirect("/admin");
}
