import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentAdmin } from "@/lib/auth";
import { getDetailed, getRoster, getStudentHistory, getStudentRates } from "@/lib/attendance";
import { toCsv } from "@/lib/csv";
import { getSettings } from "@/lib/settings";
import { formatTime, isValidDate, localDate } from "@/lib/time";

const LABEL: Record<string, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
};

function csvResponse(name: string, rows: (string | number | null | undefined)[][]) {
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\w.-]+/g, "_")}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  if (!(await getCurrentAdmin())) return new Response("Unauthorized", { status: 401 });

  const sp = new URL(request.url).searchParams;
  const type = sp.get("type");
  const className = sp.get("class") || undefined;
  const { timeZone } = await getSettings();
  const today = localDate(timeZone);
  const from = isValidDate(sp.get("from")) ? sp.get("from")! : today;
  const to = isValidDate(sp.get("to")) ? sp.get("to")! : today;

  if (type === "day") {
    const date = isValidDate(sp.get("date")) ? sp.get("date")! : today;
    const roster = await getRoster(date, className);
    return csvResponse(`attendance-${date}${className ? `-${className}` : ""}.csv`, [
      ["Date", "Student ID", "First Name", "Last Name", "Class", "Status", "Check-in Time", "Method", "Note"],
      ...roster.map((r) => [
        date,
        r.student.studentNumber,
        r.student.firstName,
        r.student.lastName,
        r.student.className,
        r.status ? LABEL[r.status] : "Not checked in",
        formatTime(r.checkInAt, timeZone),
        r.method ?? "",
        r.note ?? "",
      ]),
    ]);
  }

  if (type === "summary") {
    const rates = await getStudentRates(from, to, { className });
    return csvResponse(`attendance-summary-${from}-to-${to}.csv`, [
      ["Student ID", "First Name", "Last Name", "Class", "School Days", "Present", "Late", "Absent", "Excused", "Attendance %"],
      ...rates.map((r) => [
        r.studentNumber,
        r.firstName,
        r.lastName,
        r.className,
        r.schoolDays,
        r.present,
        r.late,
        r.absent,
        r.excused,
        r.rate ?? "",
      ]),
    ]);
  }

  if (type === "detail") {
    const rows = await getDetailed(from, to, className);
    return csvResponse(`attendance-detail-${from}-to-${to}.csv`, [
      ["Date", "Student ID", "First Name", "Last Name", "Class", "Status", "Check-in Time", "Method", "Note"],
      ...rows.map((r) => [
        r.date,
        r.studentNumber,
        r.firstName,
        r.lastName,
        r.className,
        LABEL[r.status],
        formatTime(r.checkInAt, timeZone),
        r.method ?? "",
        r.note ?? "",
      ]),
    ]);
  }

  if (type === "student") {
    const id = Number(sp.get("student"));
    const [student] = Number.isInteger(id)
      ? await db.select().from(schema.students).where(eq(schema.students.id, id))
      : [];
    if (!student) return new Response("Student not found", { status: 404 });
    const history = await getStudentHistory(id, from, to);
    return csvResponse(`attendance-${student.lastName}-${student.firstName}-${from}-to-${to}.csv`, [
      ["Date", "Student ID", "Name", "Status", "Check-in Time", "Method", "Note"],
      ...history.map((h) => [
        h.date,
        student.studentNumber,
        `${student.firstName} ${student.lastName}`,
        LABEL[h.status],
        formatTime(h.checkInAt, timeZone),
        h.method ?? "",
        h.note ?? "",
      ]),
    ]);
  }

  if (type === "students") {
    const students = await db
      .select()
      .from(schema.students)
      .where(eq(schema.students.active, true))
      .orderBy(asc(schema.students.className), asc(schema.students.lastName), asc(schema.students.firstName));
    return csvResponse(`students-${today}.csv`, [
      ["Student ID", "First Name", "Last Name", "Class", "PIN"],
      ...students.map((s) => [s.studentNumber, s.firstName, s.lastName, s.className, s.pin ?? ""]),
    ]);
  }

  return new Response("Unknown export type", { status: 400 });
}
