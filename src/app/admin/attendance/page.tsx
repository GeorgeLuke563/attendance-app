import Link from "next/link";
import { ClassSelect } from "@/components/class-select";
import { StatusBadge } from "@/components/status-badge";
import { SubmitButton } from "@/components/submit-button";
import { markRemainingAbsentAction, markStatusAction } from "@/app/actions/attendance";
import { getClasses, getRoster } from "@/lib/attendance";
import { param } from "@/lib/params";
import { getSettings } from "@/lib/settings";
import { addDays, formatDate, formatTime, isValidDate, localDate } from "@/lib/time";

const FILTERS = [
  { value: "", label: "Everyone" },
  { value: "in", label: "Checked in" },
  { value: "late", label: "Late" },
  { value: "out", label: "Not in / absent" },
] as const;

const ACTIONS = [
  { value: "present", label: "Present", cls: "hover:bg-green-50 hover:text-green-700" },
  { value: "late", label: "Late", cls: "hover:bg-amber-50 hover:text-amber-700" },
  { value: "absent", label: "Absent", cls: "hover:bg-red-50 hover:text-red-700" },
  { value: "excused", label: "Excused", cls: "hover:bg-sky-50 hover:text-sky-700" },
];

export default async function AttendancePage({ searchParams }: PageProps<"/admin/attendance">) {
  const sp = await searchParams;
  const { timeZone } = await getSettings();
  const today = localDate(timeZone);
  const date = isValidDate(param(sp, "date")) ? param(sp, "date") : today;
  const className = param(sp, "class");
  const filter = param(sp, "filter");

  const [roster, classes] = await Promise.all([getRoster(date, className || undefined), getClasses()]);

  const count = (pred: (s: (typeof roster)[number]["status"]) => boolean) => roster.filter((r) => pred(r.status)).length;
  const totals = {
    in: count((s) => s === "present" || s === "late"),
    late: count((s) => s === "late"),
    out: count((s) => s === null || s === "absent"),
    excused: count((s) => s === "excused"),
  };

  const rows = roster.filter((r) => {
    if (filter === "in") return r.status === "present" || r.status === "late";
    if (filter === "late") return r.status === "late";
    if (filter === "out") return r.status === null || r.status === "absent";
    return true;
  });

  const link = (changes: Record<string, string>) => {
    const q = new URLSearchParams({ date, class: className, filter, ...changes });
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k);
    return `/admin/attendance?${q}`;
  };
  const exportHref = `/api/export?${new URLSearchParams({ type: "day", date, ...(className ? { class: className } : {}) })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Daily list</h1>
          <p className="text-sm text-gray-500">
            {formatDate(date, { weekday: "long" })}
            {date === today && " · Today"}
          </p>
        </div>
        <a href={exportHref} className="btn-secondary">Export CSV</a>
      </div>

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <Link href={link({ date: addDays(date, -1) })} className="btn-secondary px-3" aria-label="Previous day">←</Link>
        <form className="flex flex-wrap items-end gap-3">
          <input type="date" name="date" defaultValue={date} className="input w-auto" />
          <ClassSelect classes={classes} value={className} />
          {filter && <input type="hidden" name="filter" value={filter} />}
          <button className="btn">Show</button>
        </form>
        <Link href={link({ date: addDays(date, 1) })} className="btn-secondary px-3" aria-label="Next day">→</Link>
        {date !== today && <Link href={link({ date: today })} className="text-sm text-brand-600 hover:underline">Today</Link>}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const n = f.value === "" ? roster.length : totals[f.value];
          return (
            <Link
              key={f.value}
              href={link({ filter: f.value })}
              className={`rounded-full border px-3 py-1 text-sm ${
                filter === f.value ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {f.label} <span className="ml-1 font-semibold tabular-nums">{n}</span>
            </Link>
          );
        })}
        {totals.excused > 0 && (
          <span className="rounded-full border border-gray-200 bg-white px-3 py-1 text-sm text-gray-600">
            Excused <span className="ml-1 font-semibold">{totals.excused}</span>
          </span>
        )}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              <th>ID</th>
              <th>Class</th>
              <th>Status</th>
              <th>Time</th>
              <th className="text-right">Mark as</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-500">No students to show.</td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.student.id}>
                <td className="font-medium">
                  <Link href={`/admin/students/${r.student.id}`} className="hover:underline">
                    {r.student.lastName}, {r.student.firstName}
                  </Link>
                  {r.note && <p className="text-xs font-normal text-gray-500">{r.note}</p>}
                </td>
                <td className="text-gray-600 tabular-nums">{r.student.studentNumber}</td>
                <td className="text-gray-600">{r.student.className}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="text-gray-600 tabular-nums whitespace-nowrap">
                  {formatTime(r.checkInAt, timeZone)}
                  {r.method === "manual" && <span className="ml-1 text-xs text-gray-400">(manual)</span>}
                </td>
                <td>
                  <form action={markStatusAction} className="flex justify-end gap-1">
                    <input type="hidden" name="studentId" value={r.student.id} />
                    <input type="hidden" name="date" value={date} />
                    {ACTIONS.filter((a) => a.value !== r.status).map((a) => (
                      <button
                        key={a.value}
                        name="status"
                        value={a.value}
                        className={`rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 ${a.cls}`}
                      >
                        {a.label}
                      </button>
                    ))}
                    {r.status && (
                      <button name="status" value="clear" className="rounded-md px-2 py-1 text-xs text-gray-400 hover:text-gray-700" title="Remove this record">
                        Clear
                      </button>
                    )}
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {roster.some((r) => r.status === null && r.student.active) && (
        <form action={markRemainingAbsentAction} className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="class" value={className} />
          <SubmitButton
            className="btn-secondary"
            pendingText="Saving…"
            confirm="Mark every student who hasn't checked in as absent for this day?"
          >
            Mark everyone not in as absent
          </SubmitButton>
          <span>Students without a record already count as absent in reports; this makes it explicit.</span>
        </form>
      )}
    </div>
  );
}
