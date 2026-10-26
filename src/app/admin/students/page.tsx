import Link from "next/link";
import { and, asc, count, eq, ilike, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/action-form";
import { ClassSelect } from "@/components/class-select";
import { StudentFields } from "@/components/student-fields";
import { SubmitButton } from "@/components/submit-button";
import { addStudentAction, generateMissingPinsAction } from "@/app/actions/students";
import { getClasses } from "@/lib/attendance";
import { param } from "@/lib/params";

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  const sp = await searchParams;
  const q = param(sp, "q").trim();
  const className = param(sp, "class");
  const showInactive = param(sp, "show") === "inactive";

  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const [students, classes, [{ missingPins }]] = await Promise.all([
    db
      .select()
      .from(schema.students)
      .where(
        and(
          eq(schema.students.active, !showInactive),
          className ? eq(schema.students.className, className) : undefined,
          q
            ? or(
                ilike(schema.students.firstName, like),
                ilike(schema.students.lastName, like),
                ilike(schema.students.studentNumber, like),
              )
            : undefined,
        ),
      )
      .orderBy(asc(schema.students.className), asc(schema.students.lastName), asc(schema.students.firstName)),
    getClasses(),
    db
      .select({ missingPins: count() })
      .from(schema.students)
      .where(and(eq(schema.students.active, true), isNull(schema.students.pin))),
  ]);

  const cardsHref = `/admin/students/cards${className ? `?class=${encodeURIComponent(className)}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Students</h1>
          <p className="text-sm text-gray-500">
            {students.length} {showInactive ? "inactive" : "active"} student{students.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export?type=students" className="btn-secondary">Export list with PINs</a>
          <Link href={cardsHref} className="btn-secondary">Print ID cards</Link>
          <Link href="/admin/students/import" className="btn-secondary">Import CSV</Link>
        </div>
      </div>

      <section className="card">
        <h2 className="mb-3 font-semibold">Add a student</h2>
        <ActionForm action={addStudentAction} resetOnSuccess>
          <StudentFields />
          <div className="mt-3">
            <SubmitButton pendingText="Adding…">Add student</SubmitButton>
          </div>
        </ActionForm>
      </section>

      {!showInactive && (
        <section className={`card ${missingPins ? "border-amber-200 bg-amber-50" : ""}`}>
          <ActionForm action={generateMissingPinsAction}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className={`text-sm ${missingPins ? "text-amber-900" : "text-gray-600"}`}>
                {missingPins
                  ? `${missingPins} student${missingPins === 1 ? " doesn’t" : "s don’t"} have a PIN yet. Without one they can only check in by scanning their ID card.`
                  : "Every student has a PIN. Use “Export list with PINs” to hand them out."}
              </p>
              {missingPins > 0 && <SubmitButton pendingText="Creating…">Create PINs for them</SubmitButton>}
            </div>
          </ActionForm>
        </section>
      )}

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name or ID…" className="input w-full sm:w-64" />
        <ClassSelect classes={classes} value={className} />
        <select name="show" defaultValue={showInactive ? "inactive" : ""} className="input w-auto">
          <option value="">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button className="btn-secondary">Filter</button>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              <th>Class</th>
              <th>PIN</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 && (
              <tr>
                <td colSpan={4} className="py-10 text-center text-gray-500">
                  {q || className ? "No students match." : "No students yet. Add one above or import a CSV."}
                </td>
              </tr>
            )}
            {students.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="font-medium">
                  <Link href={`/admin/students/${s.id}`} className="hover:underline">
                    {s.lastName}, {s.firstName}
                  </Link>
                </td>
                <td className="text-gray-600 tabular-nums">{s.studentNumber}</td>
                <td className="text-gray-600">{s.className}</td>
                <td className="text-gray-600 tabular-nums">{s.pin ? s.pin : <span className="text-gray-300">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
