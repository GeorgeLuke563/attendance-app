import Link from "next/link";
import { ClassSelect } from "@/components/class-select";
import { TrendChart } from "@/components/charts";
import { StatCard } from "@/components/stat-card";
import { getClasses, getStudentRates, getTrend } from "@/lib/attendance";
import { param } from "@/lib/params";
import { getSettings } from "@/lib/settings";
import { addDays, formatDate, isValidDate, localDate } from "@/lib/time";

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const sp = await searchParams;
  const { timeZone } = await getSettings();
  const today = localDate(timeZone);
  const to = isValidDate(param(sp, "to")) ? param(sp, "to") : today;
  const from = isValidDate(param(sp, "from")) ? param(sp, "from") : addDays(to, -29);
  const className = param(sp, "class");
  const sort = param(sp, "sort") === "rate" ? "rate" : "name";

  const [trend, rates, classes] = await Promise.all([
    getTrend(from, to, className || undefined),
    getStudentRates(from, to, { className: className || undefined }),
    getClasses(),
  ]);

  const sum = (k: "present" | "late" | "absent" | "excused") => trend.reduce((n, d) => n + d[k], 0);
  const totals = { present: sum("present"), late: sum("late"), absent: sum("absent"), excused: sum("excused") };
  const counted = totals.present + totals.late + totals.absent;
  const overall = counted ? Math.round(((totals.present + totals.late) / counted) * 1000) / 10 : null;

  const sorted =
    sort === "rate" ? [...rates].sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)) : rates;

  const qs = (extra: Record<string, string>) =>
    new URLSearchParams({ from, to, ...(className ? { class: className } : {}), ...extra }).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Reports</h1>
          <p className="text-sm text-gray-500">
            {formatDate(from)} – {formatDate(to)} · {trend.length} school day{trend.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/export?${qs({ type: "summary" })}`} className="btn-secondary">Export summary CSV</a>
          <a href={`/api/export?${qs({ type: "detail" })}`} className="btn-secondary">Export all records CSV</a>
        </div>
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
        <div>
          <label className="label">Class</label>
          <ClassSelect classes={classes} value={className} />
        </div>
        <input type="hidden" name="sort" value={sort} />
        <button className="btn">Update</button>
      </form>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Overall attendance" value={overall === null ? "—" : `${overall}%`} />
        <StatCard label="Present" value={totals.present} accent="text-green-700" />
        <StatCard label="Late" value={totals.late} accent="text-amber-600" />
        <StatCard label="Absent" value={totals.absent} accent="text-red-600" />
        <StatCard label="Excused" value={totals.excused} accent="text-sky-700" />
      </div>

      <section className="card">
        <h2 className="mb-4 font-semibold">Daily attendance</h2>
        <TrendChart data={trend} />
      </section>

      <section className="card overflow-x-auto p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-2">
          <h2 className="font-semibold">By student</h2>
          <div className="flex gap-1 text-sm">
            <span className="text-gray-500">Sort:</span>
            <Link href={`/admin/reports?${qs({ sort: "name" })}`} className={sort === "name" ? "font-medium text-brand-700" : "text-gray-500 hover:underline"}>Name</Link>
            <span className="text-gray-300">|</span>
            <Link href={`/admin/reports?${qs({ sort: "rate" })}`} className={sort === "rate" ? "font-medium text-brand-700" : "text-gray-500 hover:underline"}>Lowest attendance</Link>
          </div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Class</th>
              <th className="text-right">Days</th>
              <th className="text-right">Present</th>
              <th className="text-right">Late</th>
              <th className="text-right">Absent</th>
              <th className="text-right">Excused</th>
              <th className="w-48">Attendance</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-gray-500">No students.</td>
              </tr>
            )}
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">
                  <Link href={`/admin/students/${r.id}?${new URLSearchParams({ from, to })}`} className="hover:underline">
                    {r.lastName}, {r.firstName}
                  </Link>
                </td>
                <td className="text-gray-600">{r.className}</td>
                <td className="text-right tabular-nums">{r.schoolDays}</td>
                <td className="text-right tabular-nums">{r.present}</td>
                <td className="text-right tabular-nums">{r.late}</td>
                <td className="text-right tabular-nums">{r.absent}</td>
                <td className="text-right tabular-nums">{r.excused}</td>
                <td>
                  {r.rate === null ? (
                    <span className="text-gray-400">—</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className={`h-full rounded-full ${r.rate >= 95 ? "bg-green-500" : r.rate >= 90 ? "bg-amber-400" : "bg-red-500"}`}
                          style={{ width: `${r.rate}%` }}
                        />
                      </div>
                      <span className="w-12 text-right tabular-nums">{r.rate}%</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
