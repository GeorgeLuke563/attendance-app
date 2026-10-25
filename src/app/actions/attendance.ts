"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AttendanceStatus } from "@/db/schema";
import { setStatus } from "@/lib/attendance";
import { requireAdmin } from "@/lib/auth";
import { isValidDate } from "@/lib/time";

const STATUSES: AttendanceStatus[] = ["present", "late", "absent", "excused"];

export async function markStatusAction(fd: FormData) {
  await requireAdmin();
  const studentId = Number(fd.get("studentId"));
  const date = String(fd.get("date"));
  const raw = String(fd.get("status"));
  if (!studentId || !isValidDate(date)) return;
  const status = raw === "clear" ? null : STATUSES.includes(raw as AttendanceStatus) ? (raw as AttendanceStatus) : undefined;
  if (status === undefined) return;
  await setStatus(studentId, date, status, String(fd.get("note") ?? "").trim() || undefined);
  revalidatePath("/admin", "layout");
}

/** Records every active student without a record that day as absent. */
export async function markRemainingAbsentAction(fd: FormData) {
  await requireAdmin();
  const date = String(fd.get("date"));
  const className = String(fd.get("class") ?? "");
  if (!isValidDate(date)) return;

  const missing = await db
    .select({ id: schema.students.id })
    .from(schema.students)
    .leftJoin(
      schema.attendance,
      and(eq(schema.attendance.studentId, schema.students.id), eq(schema.attendance.date, date)),
    )
    .where(
      and(
        eq(schema.students.active, true),
        isNull(schema.attendance.id),
        className ? eq(schema.students.className, className) : undefined,
      ),
    );
  if (missing.length) {
    await db
      .insert(schema.attendance)
      .values(missing.map((m) => ({ studentId: m.id, date, status: "absent" as const, method: "manual" as const })))
      .onConflictDoNothing();
  }
  revalidatePath("/admin", "layout");
}
