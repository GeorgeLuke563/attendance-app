import "server-only";
import { and, asc, eq, isNotNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AttendanceStatus, Student } from "@/db/schema";
import { KIOSK_LIMIT, isLockedOut, recordFailure } from "./rate-limit";
import { getSettings } from "./settings";
import { formatTime, localDate, localTime } from "./time";

// A "school day" is any date on which at least one attendance record exists.
// On a school day, an active student with no record counts as absent.

export type CheckInResult =
  | { ok: true; name: string; status: "present" | "late"; time: string; already: boolean }
  | { ok: false; error: string };

/**
 * Checks a student in. A scanned ID card may match the student ID or PIN; a
 * typed code must be a PIN, because student IDs aren't secret (unless the
 * school allows typed IDs). Repeated wrong codes lock the kiosk for a while.
 */
export async function checkIn(
  code: string,
  source: "scan" | "typed",
  deviceKey: string,
): Promise<CheckInResult> {
  const value = code.trim();
  if (!value) return { ok: false, error: "Please enter your PIN." };

  if (await isLockedOut(deviceKey, KIOSK_LIMIT)) {
    return {
      ok: false,
      error: `Too many incorrect codes. Please wait ${KIOSK_LIMIT.minutes} minutes or ask a teacher.`,
    };
  }

  const { timeZone, lateAfter, allowTypedId } = await getSettings();
  const matchId = source === "scan" || allowTypedId === "true";

  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(
        eq(schema.students.active, true),
        matchId
          ? or(eq(schema.students.studentNumber, value), eq(schema.students.pin, value))
          : eq(schema.students.pin, value),
      ),
    )
    .limit(1);
  if (!student) {
    await recordFailure(deviceKey, "kiosk");
    return {
      ok: false,
      error: matchId
        ? "Card or PIN not recognised. Please see a teacher."
        : "PIN not recognised. Please try again or scan your ID card.",
    };
  }

  const now = new Date();
  const today = localDate(timeZone, now);
  const time = localTime(timeZone, now);
  const name = `${student.firstName} ${student.lastName}`;

  const [existing] = await db
    .select()
    .from(schema.attendance)
    .where(and(eq(schema.attendance.studentId, student.id), eq(schema.attendance.date, today)));

  if (existing && (existing.status === "present" || existing.status === "late")) {
    return {
      ok: true,
      name,
      status: existing.status,
      time: formatTime(existing.checkInAt ?? now, timeZone),
      already: true,
    };
  }

  const status = time > lateAfter ? "late" : "present";
  await db
    .insert(schema.attendance)
    .values({ studentId: student.id, date: today, status, checkInAt: now, method: "kiosk" })
    .onConflictDoUpdate({
      target: [schema.attendance.studentId, schema.attendance.date],
      set: { status, checkInAt: now, method: "kiosk", updatedAt: now },
    });

  return { ok: true, name, status, time: formatTime(now, timeZone), already: false };
}

export type RosterRow = {
  student: Student;
  status: AttendanceStatus | null;
  checkInAt: Date | null;
  method: "kiosk" | "manual" | null;
  note: string | null;
};

/** Every active student with their attendance record (if any) for one day. */
export async function getRoster(day: string, className?: string): Promise<RosterRow[]> {
  const rows = await db
    .select({ student: schema.students, record: schema.attendance })
    .from(schema.students)
    .leftJoin(
      schema.attendance,
      and(eq(schema.attendance.studentId, schema.students.id), eq(schema.attendance.date, day)),
    )
    .where(
      and(
        or(eq(schema.students.active, true), isNotNull(schema.attendance.id)),
        className ? eq(schema.students.className, className) : undefined,
      ),
    )
    .orderBy(asc(schema.students.className), asc(schema.students.lastName), asc(schema.students.firstName));

  return rows.map(({ student, record }) => ({
    student,
    status: record?.status ?? null,
    checkInAt: record?.checkInAt ?? null,
    method: record?.method ?? null,
    note: record?.note ?? null,
  }));
}

export async function getClasses(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ name: schema.students.className })
    .from(schema.students)
    .where(and(eq(schema.students.active, true), ne(schema.students.className, "")))
    .orderBy(asc(schema.students.className));
  return rows.map((r) => r.name);
}

/** Sets (or clears, when status is null) a student's record for a day. */
export async function setStatus(
  studentId: number,
  day: string,
  status: AttendanceStatus | null,
  note?: string,
) {
  if (status === null) {
    await db
      .delete(schema.attendance)
      .where(and(eq(schema.attendance.studentId, studentId), eq(schema.attendance.date, day)));
    return;
  }
  const now = new Date();
  const attended = status === "present" || status === "late";
  await db
    .insert(schema.attendance)
    .values({ studentId, date: day, status, method: "manual", note: note || null })
    .onConflictDoUpdate({
      target: [schema.attendance.studentId, schema.attendance.date],
      set: {
        status,
        method: "manual",
        note: note || null,
        updatedAt: now,
        // Keep the original kiosk time if they were in; clear it if marked absent.
        ...(attended ? {} : { checkInAt: null }),
      },
    });
}

// SQL fragment: does a student count on school day `d`? They must be active and
// either enrolled by that day or have a record for it (e.g. back-filled).
function enrolledOn(tz: string) {
  return sql`s.active and (
    (s.created_at at time zone ${tz})::date <= d.date
    or exists (select 1 from attendance x where x.student_id = s.id and x.date = d.date)
  )`;
}

export type DayTotals = {
  date: string;
  present: number;
  late: number;
  excused: number;
  absent: number;
};

/** Per-school-day totals between two dates (inclusive). */
export async function getTrend(from: string, to: string, className?: string): Promise<DayTotals[]> {
  const { timeZone } = await getSettings();
  const rows = await db.execute<DayTotals>(sql`
    with days as (
      select distinct date from attendance where date between ${from} and ${to}
    )
    select d.date::text as date,
      (count(a.id) filter (where a.status = 'present'))::int as present,
      (count(a.id) filter (where a.status = 'late'))::int as late,
      (count(a.id) filter (where a.status = 'excused'))::int as excused,
      (count(s.id) filter (where a.id is null or a.status = 'absent'))::int as absent
    from days d
    join students s on ${enrolledOn(timeZone)}
      ${className ? sql`and s.class_name = ${className}` : sql``}
    left join attendance a on a.student_id = s.id and a.date = d.date
    group by d.date
    order by d.date
  `);
  return [...rows];
}

export type StudentRate = {
  id: number;
  studentNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  schoolDays: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  /** Share of (non-excused) school days attended, 0–100, or null with no days. */
  rate: number | null;
};

/** Attendance totals per student between two dates (inclusive). */
export async function getStudentRates(
  from: string,
  to: string,
  opts: { className?: string; studentId?: number } = {},
): Promise<StudentRate[]> {
  const { timeZone } = await getSettings();
  const rows = await db.execute<Omit<StudentRate, "rate">>(sql`
    with days as (
      select distinct date from attendance where date between ${from} and ${to}
    )
    select s.id, s.student_number as "studentNumber", s.first_name as "firstName",
      s.last_name as "lastName", s.class_name as "className",
      count(d.date)::int as "schoolDays",
      (count(a.id) filter (where a.status = 'present'))::int as present,
      (count(a.id) filter (where a.status = 'late'))::int as late,
      (count(a.id) filter (where a.status = 'excused'))::int as excused,
      (count(d.date) filter (where a.id is null or a.status = 'absent'))::int as absent
    from students s
    left join days d on ${enrolledOn(timeZone)}
    left join attendance a on a.student_id = s.id and a.date = d.date
    where ${opts.studentId ? sql`s.id = ${opts.studentId}` : sql`s.active`}
      ${opts.className ? sql`and s.class_name = ${opts.className}` : sql``}
    group by s.id
    order by s.last_name, s.first_name
  `);
  return [...rows].map((r) => {
    const counted = r.schoolDays - r.excused;
    return { ...r, rate: counted > 0 ? Math.round(((r.present + r.late) / counted) * 1000) / 10 : null };
  });
}

export type HistoryRow = {
  date: string;
  status: AttendanceStatus | "absent";
  checkInAt: Date | null;
  method: "kiosk" | "manual" | null;
  note: string | null;
};

/** One student's day-by-day record over a date range, newest first. */
export async function getStudentHistory(studentId: number, from: string, to: string): Promise<HistoryRow[]> {
  const { timeZone } = await getSettings();
  const rows = await db.execute<HistoryRow & { checkInAt: string | null }>(sql`
    with days as (
      select distinct date from attendance where date between ${from} and ${to}
    )
    select d.date::text as date, coalesce(a.status::text, 'absent') as status,
      a.check_in_at as "checkInAt", a.method, a.note
    from students s
    join days d on (s.created_at at time zone ${timeZone})::date <= d.date
      or exists (select 1 from attendance x where x.student_id = s.id and x.date = d.date)
    left join attendance a on a.student_id = s.id and a.date = d.date
    where s.id = ${studentId}
    order by d.date desc
  `);
  return [...rows].map((r) => ({ ...r, checkInAt: r.checkInAt ? new Date(r.checkInAt) : null }));
}

export type DetailRow = {
  date: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  status: AttendanceStatus;
  checkInAt: Date | null;
  method: "kiosk" | "manual" | null;
  note: string | null;
};

/** Every student × school day in the range, including implied absences. */
export async function getDetailed(from: string, to: string, className?: string): Promise<DetailRow[]> {
  const { timeZone } = await getSettings();
  const rows = await db.execute<DetailRow & { checkInAt: string | null }>(sql`
    with days as (
      select distinct date from attendance where date between ${from} and ${to}
    )
    select d.date::text as date, s.student_number as "studentNumber", s.first_name as "firstName",
      s.last_name as "lastName", s.class_name as "className",
      coalesce(a.status::text, 'absent') as status, a.check_in_at as "checkInAt", a.method, a.note
    from days d
    join students s on ${enrolledOn(timeZone)}
      ${className ? sql`and s.class_name = ${className}` : sql``}
    left join attendance a on a.student_id = s.id and a.date = d.date
    order by d.date, s.class_name, s.last_name, s.first_name
  `);
  return [...rows].map((r) => ({ ...r, checkInAt: r.checkInAt ? new Date(r.checkInAt) : null }));
}
