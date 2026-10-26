"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { FormState } from "@/components/action-form";
import { requireAdmin } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { PIN_PATTERN, newPin, usedCodes } from "@/lib/pins";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

type StudentInput = {
  studentNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  pin: string | null;
};

function readStudent(fd: FormData): StudentInput {
  return {
    studentNumber: str(fd, "studentNumber"),
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    className: str(fd, "className"),
    pin: str(fd, "pin") || null,
  };
}

/** Checks required fields and that the ID / PIN won't clash with another student. */
async function validate(s: StudentInput, excludeId?: number): Promise<string | null> {
  if (!s.studentNumber || !s.firstName || !s.lastName) {
    return "Student ID, first name and last name are required.";
  }
  if (/\s/.test(s.studentNumber)) return "Student ID can't contain spaces.";
  if (s.pin && !PIN_PATTERN.test(s.pin)) return "PIN must be 6–8 digits.";

  // At the kiosk an ID and a PIN are typed into the same box, so every ID and
  // PIN must be unique across both columns.
  const codes = [s.studentNumber, ...(s.pin ? [s.pin] : [])];
  if (s.pin && s.pin === s.studentNumber) return "PIN can't be the same as the student ID.";
  const clashes = await db
    .select({ id: schema.students.id, first: schema.students.firstName, last: schema.students.lastName })
    .from(schema.students)
    .where(
      and(
        or(inArray(schema.students.studentNumber, codes), inArray(schema.students.pin, codes)),
        excludeId ? ne(schema.students.id, excludeId) : undefined,
      ),
    )
    .limit(1);
  if (clashes.length) {
    return `That student ID or PIN is already used by ${clashes[0].first} ${clashes[0].last}.`;
  }
  return null;
}

export async function addStudentAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const s = readStudent(fd);
  const error = await validate(s);
  if (error) return { error };
  await db.insert(schema.students).values(s);
  revalidatePath("/admin", "layout");
  return { ok: `Added ${s.firstName} ${s.lastName}.` };
}

export async function updateStudentAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const s = readStudent(fd);
  const error = await validate(s, id);
  if (error) return { error };
  await db.update(schema.students).set(s).where(eq(schema.students.id, id));
  revalidatePath("/admin", "layout");
  return { ok: "Saved." };
}

export async function setStudentActiveAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const active = fd.get("active") === "true";
  await db.update(schema.students).set({ active }).where(eq(schema.students.id, id));
  revalidatePath("/admin", "layout");
}

export async function deleteStudentAction(fd: FormData) {
  await requireAdmin();
  await db.delete(schema.students).where(eq(schema.students.id, Number(fd.get("id"))));
  revalidatePath("/admin", "layout");
  redirect("/admin/students");
}

const HEADER_ALIASES: Record<keyof StudentInput, string[]> = {
  studentNumber: ["student id", "student_id", "studentid", "id", "student number", "student_number", "number", "barcode"],
  firstName: ["first name", "first_name", "firstname", "first", "given name"],
  lastName: ["last name", "last_name", "lastname", "last", "surname", "family name"],
  className: ["class", "class name", "class_name", "homeroom", "form", "grade", "group"],
  pin: ["pin", "pin code"],
};

/** Imports students from CSV. Existing student IDs are updated, new ones added. */
export async function importStudentsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const file = fd.get("file");
  let text = str(fd, "csv");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return { error: "That file is too large (max 2 MB)." };
    text = await file.text();
  }
  if (!text) return { error: "Choose a CSV file or paste CSV text." };

  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "The CSV needs a header row and at least one student." };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = {} as Record<keyof StudentInput, number>;
  for (const key of Object.keys(HEADER_ALIASES) as (keyof StudentInput)[]) {
    col[key] = header.findIndex((h) => HEADER_ALIASES[key].includes(h));
  }
  if (col.studentNumber < 0 || col.firstName < 0 || col.lastName < 0) {
    return { error: 'The header row must include "Student ID", "First Name" and "Last Name" columns.' };
  }

  const errors: string[] = [];
  let added = 0;
  let updated = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (k: keyof StudentInput) => (col[k] >= 0 ? (r[col[k]] ?? "").trim() : "");
    const s: StudentInput = {
      studentNumber: get("studentNumber"),
      firstName: get("firstName"),
      lastName: get("lastName"),
      className: get("className"),
      pin: get("pin") || null,
    };
    const [existing] = await db
      .select({ id: schema.students.id })
      .from(schema.students)
      .where(eq(schema.students.studentNumber, s.studentNumber));
    const error = await validate(s, existing?.id);
    if (error) {
      errors.push(`Row ${i + 1}: ${error}`);
      continue;
    }
    if (existing) {
      // Keep an existing PIN when the CSV doesn't have one.
      const { pin, ...rest } = s;
      await db
        .update(schema.students)
        .set(pin || col.pin >= 0 ? { ...rest, pin } : rest)
        .where(eq(schema.students.id, existing.id));
      updated++;
    } else {
      await db.insert(schema.students).values(s);
      added++;
    }
  }

  revalidatePath("/admin", "layout");
  const summary = `Imported: ${added} added, ${updated} updated.`;
  if (errors.length) {
    const shown = errors.slice(0, 10).join(" ");
    const more = errors.length > 10 ? ` (and ${errors.length - 10} more)` : "";
    return { error: `${summary} ${errors.length} row(s) skipped. ${shown}${more}` };
  }
  return { ok: summary };
}

/** Gives every active student without a PIN a random, unique 6-digit PIN. */
export async function generateMissingPinsAction(): Promise<FormState> {
  await requireAdmin();
  const missing = await db
    .select({ id: schema.students.id })
    .from(schema.students)
    .where(and(eq(schema.students.active, true), isNull(schema.students.pin)));
  if (!missing.length) return { ok: "Every active student already has a PIN." };
  const used = await usedCodes();
  for (const s of missing) {
    await db.update(schema.students).set({ pin: newPin(used) }).where(eq(schema.students.id, s.id));
  }
  revalidatePath("/admin", "layout");
  return { ok: `Created PINs for ${missing.length} student${missing.length === 1 ? "" : "s"}.` };
}

/** Replaces one student's PIN with a new random one (e.g. if it was shared). */
export async function regeneratePinAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const pin = newPin(await usedCodes());
  await db.update(schema.students).set({ pin }).where(eq(schema.students.id, id));
  revalidatePath("/admin", "layout");
}
