"use server";

import { revalidatePath } from "next/cache";
import { count, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, schema } from "@/db";
import type { FormState } from "@/components/action-form";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";
import { isValidTimeZone } from "@/lib/time";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function saveSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const schoolName = str(fd, "schoolName");
  const timeZone = str(fd, "timeZone");
  const lateAfter = str(fd, "lateAfter");
  if (!schoolName) return { error: "School name is required." };
  if (!isValidTimeZone(timeZone)) return { error: "Please choose a valid time zone." };
  if (!/^\d{2}:\d{2}$/.test(lateAfter)) return { error: "Please enter a valid late time." };
  const allowTypedId = fd.get("allowTypedId") === "on" ? "true" : "false";
  await saveSettings({ schoolName, timeZone, lateAfter, allowTypedId });
  revalidatePath("/", "layout");
  return { ok: "Settings saved." };
}

export async function addAdminAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a name and a valid email." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const [exists] = await db.select().from(schema.admins).where(eq(schema.admins.email, email));
  if (exists) return { error: "An admin with that email already exists." };
  await db.insert(schema.admins).values({ name, email, passwordHash: await hashPassword(password) });
  revalidatePath("/admin/settings");
  return { ok: `Added ${name}. They can now sign in with that email and password.` };
}

export async function removeAdminAction(fd: FormData) {
  const me = await requireAdmin();
  const id = Number(fd.get("id"));
  const [{ n }] = await db.select({ n: count() }).from(schema.admins);
  if (id === me.id || n <= 1) return;
  await db.delete(schema.admins).where(eq(schema.admins.id, id));
  revalidatePath("/admin/settings");
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.id, me.id));
  if (!(await bcrypt.compare(current, admin.passwordHash))) {
    return { error: "Your current password is incorrect." };
  }
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  await db
    .update(schema.admins)
    .set({ passwordHash: await hashPassword(next) })
    .where(eq(schema.admins.id, me.id));
  return { ok: "Password changed." };
}
