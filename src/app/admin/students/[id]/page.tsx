import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/action-form";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { StudentFields } from "@/components/student-fields";
import { SubmitButton } from "@/components/submit-button";
import {
  deleteStudentAction,
  regeneratePinAction,
  setStudentActiveAction,
  updateStudentAction,
} from "@/app/actions/students";
import { getStudentHistory, getStudentRates } from "@/lib/attendance";
import { param } from "@/lib/params";
import { getSettings } from "@/lib/settings";
import { addDays, formatDate, formatTime, isValidDate, localDate } from "@/lib/time";

export default async function StudentPage({ params, searchParams }: PageProps<"/admin/students/[id]">) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const id = Number(rawId);
  if (!Number.isInteger(id)) notFound();

  const [student] = await db.select().from(schema.students).where(eq(schema.students.id, id));
  if (!student) notFound();

  const { timeZone } = await getSettings();
  const today = localDate(timeZone);
  const to = isValidDate(param(sp, "to")) ? param(sp, "to") : today;
  const from = isValidDate(param(sp, "from")) ? param(sp, "from") : addDays(to, -89);

  const [[stats], history] = await Promise.all([
    getStudentRates(from, to, { studentId: id }),
    getStudentHistory(id, from, to),
  ]);

  const exportHref = `/api/export?${new URLSearchParams({ type: "student", student: String(id), from, to })}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/students" className="text-sm text-brand-600 hover:underline">← All students</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">
            {student.firstName} {student.lastName}
          </h1>
          {!student.active && <span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-semibold text-gray-700">Inactive</span>}
        </div>
        <p className="text-sm text-gray-500">
          ID {student.studentNumber}
          {student.className && ` · Class ${student.className}`}
        </p>
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label" htmlFor="from">From</label>
          <input id="from" type="date" name="from" defaultValue={from} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="to">To</label>
          <input id="to" type="date" name="to" defaultValue={to} className="input" />
        </div>
        <button className="btn">Update</button>
        <a href={exportHref} className="btn-secondary ml-auto">Export CSV</a>
      </form>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Attendance rate" value={stats && stats.rate !== null ? `${stats.rate}%` : "—"} hint={`${stats?.schoolDays ?? 0} school days`} />
        <StatCard label="Present" value={stats?.present ?? 0} accent="text-green-700" />
        <StatCard label="Late" value={stats?.late ?? 0} accent="text-amber-600" />
        <StatCard label="Absent" value={stats?.absent ?? 0} accent="text-red-600" />
        <StatCard label="Excused" value={stats?.excused ?? 0} accent="text-sky-700" />
      </div>

      <section className="card overflow-x-auto p-0">
        <h2 className="px-5 pt-5 pb-2 font-semibold">History</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Status</th>
              <th>Check-in time</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-gray-500">No school days in this range.</td>
              </tr>
            )}
            {history.map((h) => (
              <tr key={h.date}>
                <td className="whitespace-nowrap">
                  <Link href={`/admin/attendance?date=${h.date}`} className="hover:underline">{formatDate(h.date)}</Link>
                </td>
                <td><StatusBadge status={h.status} /></td>
                <td className="text-gray-600 tabular-nums">
                  {formatTime(h.checkInAt, timeZone)}
                  {h.method === "manual" && <span className="ml-1 text-xs text-gray-400">(manual)</span>}
                </td>
                <td className="text-gray-600">{h.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Edit details</h2>
        <ActionForm action={updateStudentAction}>
          <input type="hidden" name="id" value={student.id} />
          <StudentFields student={student} />
          <div className="mt-3">
            <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section className="card flex flex-wrap items-center gap-3">
        <form action={regeneratePinAction}>
          <input type="hidden" name="id" value={student.id} />
          <SubmitButton
            className="btn-secondary"
            confirm={student.pin ? "Replace this student's PIN with a new random one? The old PIN will stop working." : undefined}
          >
            {student.pin ? "Generate new PIN" : "Create a PIN"}
          </SubmitButton>
        </form>
        <form action={setStudentActiveAction}>
          <input type="hidden" name="id" value={student.id} />
          <input type="hidden" name="active" value={String(!student.active)} />
          <SubmitButton className="btn-secondary">{student.active ? "Mark as inactive (left school)" : "Reactivate student"}</SubmitButton>
        </form>
        <form action={deleteStudentAction}>
          <input type="hidden" name="id" value={student.id} />
          <SubmitButton className="btn-danger" confirm={`Permanently delete ${student.firstName} ${student.lastName} and all of their attendance records?`}>
            Delete student
          </SubmitButton>
        </form>
        <p className="w-full text-xs text-gray-500">
          Generate a new PIN if a student has shared theirs. Inactive students can’t check in and are left out of lists and reports, but their history is kept.
        </p>
      </section>
    </div>
  );
}
