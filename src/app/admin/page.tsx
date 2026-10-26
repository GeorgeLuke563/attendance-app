import Link from "next/link";
import { ClassRateChart, TrendChart } from "@/components/charts";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { getRoster, getStudentRates, getTrend } from "@/lib/attendance";
import { countKioskFailures } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { addDays, formatDate, formatTime, localDate } from "@/lib/time";

export default async function DashboardPage() {
  const { timeZone } = await getSettings();
  const today = localDate(timeZone);
  const from = addDays(today, -29);

  const [roster, trend, rates, failures] = await Promise.all([
    getRoster(today),
    getTrend(from, today),
    getStudentRates(from, today),
    countKioskFailures(today, timeZone),
  ]);

  const active = roster.filter((r) => r.student.active);
  const present = active.filter((r) => r.status === "present").length;
  const late = active.filter((r) => r.status === "late").length;
  const excused = active.filter((r) => r.status === "excused").length;
  const notIn = active.length - present - late - excused;
  const counted = active.length - excused;
  const todayRate = counted > 0 ? Math.round(((present + late) / counted) * 100) : 0;

  // Today's attendance rate by class.
  const byClass = new Map<string, { inCount: number; total: number }>();
  for (const r of active) {
    if (!r.student.className || r.status === "excused") continue;
    const c = byClass.get(r.student.className) ?? { inCount: 0, total: 0 };
    c.total++;
    if (r.status === "present" || r.status === "late") c.inCount++;
    byClass.set(r.student.className, c);
  }
  const classData = [...byClass.entries()]
    .map(([name, c]) => ({ name, rate: Math.round((c.inCount / c.total) * 100) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const recent = active
    .filter((r) => r.checkInAt)
    .sort((a, b) => b.checkInAt!.getTime() - a.checkInAt!.getTime())
    .slice(0, 8);

  const concerns = rates
    .filter((r) => r.rate !== null && r.schoolDays >= 3)
    .sort((a, b) => a.rate! - b.rate!)
    .slice(0, 6);

  if (active.length === 0) {
    return (
      <div className="card mx-auto mt-10 max-w-lg text-center">
        <h1 className="text-xl font-semibold">Add your students to get started</h1>
        <p className="mt-2 text-sm text-gray-600">
          Add students one by one or import a CSV. Each student needs an ID number (the one on their barcode) and can
          optionally have a PIN.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/admin/students" className="btn">Add students</Link>
          <Link href="/admin/students/import" className="btn-secondary">Import CSV</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-gray-500">{formatDate(today, { weekday: "long", year: undefined })}</p>
        </div>
        <Link href="/admin/attendance" className="btn-secondary">View today’s list</Link>
      </div>

      {failures > 0 && (
        <p className={`rounded-lg px-4 py-3 text-sm ${failures >= 10 ? "bg-red-50 text-red-800" : "bg-gray-100 text-gray-700"}`}>
          {failures} incorrect code{failures === 1 ? " was" : "s were"} entered at the kiosk today.
          {failures >= 10 && " That’s a lot. Someone may be guessing PINs; consider supervising the kiosk."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Checked in today" value={present + late} hint={`of ${active.length} students`} accent="text-green-700" />
        <StatCard label="Late" value={late} accent="text-amber-600" />
        <StatCard label="Not in yet / absent" value={notIn} hint={excused ? `${excused} excused` : undefined} accent="text-red-600" />
        <StatCard label="Attendance today" value={`${todayRate}%`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-4 font-semibold">Last 30 days</h2>
          <TrendChart data={trend} />
        </section>
        <section className="card">
          <h2 className="mb-4 font-semibold">Today by class</h2>
          <ClassRateChart data={classData} />
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Latest check-ins</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-gray-500">No one has checked in yet today.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recent.map((r) => (
                <li key={r.student.id} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/admin/students/${r.student.id}`} className="font-medium hover:underline">
                    {r.student.firstName} {r.student.lastName}
                    {r.student.className && <span className="ml-2 font-normal text-gray-500">{r.student.className}</span>}
                  </Link>
                  <span className="flex items-center gap-3">
                    <span className="text-gray-500 tabular-nums">{formatTime(r.checkInAt, timeZone)}</span>
                    <StatusBadge status={r.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="mb-1 font-semibold">Lowest attendance</h2>
          <p className="mb-3 text-xs text-gray-500">Last 30 days, students with at least 3 school days</p>
          {concerns.length === 0 ? (
            <p className="text-sm text-gray-500">Not enough data yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {concerns.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">
                    {s.firstName} {s.lastName}
                    {s.className && <span className="ml-2 font-normal text-gray-500">{s.className}</span>}
                  </Link>
                  <span className="text-gray-600 tabular-nums">
                    {s.rate}% · {s.absent} absent
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
