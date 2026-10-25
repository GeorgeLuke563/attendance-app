import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ClassSelect } from "@/components/class-select";
import { getClasses } from "@/lib/attendance";
import { param } from "@/lib/params";
import { getSettings } from "@/lib/settings";
import { Barcode, PrintButton } from "./barcode";

export default async function CardsPage({ searchParams }: PageProps<"/admin/students/cards">) {
  const sp = await searchParams;
  const className = param(sp, "class");
  const [students, classes, { schoolName }] = await Promise.all([
    db
      .select()
      .from(schema.students)
      .where(and(eq(schema.students.active, true), className ? eq(schema.students.className, className) : undefined))
      .orderBy(asc(schema.students.className), asc(schema.students.lastName), asc(schema.students.firstName)),
    getClasses(),
    getSettings(),
  ]);

  return (
    <div className="space-y-6">
      <div className="no-print space-y-3">
        <Link href="/admin/students" className="text-sm text-brand-600 hover:underline">← All students</Link>
        <h1 className="text-2xl font-semibold">Print ID cards</h1>
        <p className="text-sm text-gray-600">
          Each card has a barcode of the student’s ID that the kiosk scanner can read. Print on card stock and cut out,
          or use these alongside existing school ID cards.
        </p>
        <div className="flex flex-wrap gap-2">
          <form className="flex gap-2">
            <ClassSelect classes={classes} value={className} />
            <button className="btn-secondary">Show</button>
          </form>
          <PrintButton />
        </div>
      </div>

      {students.length === 0 ? (
        <p className="text-gray-500">No active students.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-2">
          {students.map((s) => (
            <div key={s.id} className="break-inside-avoid rounded-xl border border-gray-300 bg-white p-4 text-center">
              <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">{schoolName}</p>
              <p className="mt-1 text-lg font-semibold">
                {s.firstName} {s.lastName}
              </p>
              {s.className && <p className="text-sm text-gray-600">Class {s.className}</p>}
              <Barcode value={s.studentNumber} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
