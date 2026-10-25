"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const STATUS_COLORS = {
  present: "#16a34a",
  late: "#f59e0b",
  excused: "#0ea5e9",
  absent: "#dc2626",
};

type Point = { date: string; present: number; late: number; excused: number; absent: number };

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

/** Stacked bars of present / late / excused / absent for each school day. */
export function TrendChart({ data }: { data: Point[] }) {
  if (!data.length) {
    return <p className="py-16 text-center text-sm text-gray-500">No attendance recorded in this period yet.</p>;
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} />
          <Tooltip labelFormatter={(d) => shortDate(String(d))} cursor={{ fill: "#f3f4f6" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
          <Bar dataKey="present" name="Present" stackId="a" fill={STATUS_COLORS.present} />
          <Bar dataKey="late" name="Late" stackId="a" fill={STATUS_COLORS.late} />
          <Bar dataKey="excused" name="Excused" stackId="a" fill={STATUS_COLORS.excused} />
          <Bar dataKey="absent" name="Absent" stackId="a" fill={STATUS_COLORS.absent} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars of attendance rate (%) per class. */
export function ClassRateChart({ data }: { data: { name: string; rate: number }[] }) {
  if (!data.length) {
    return <p className="py-16 text-center text-sm text-gray-500">Add classes to students to see this chart.</p>;
  }
  return (
    <div className="w-full" style={{ height: Math.max(160, data.length * 36 + 40) }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
          <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12, fill: "#374151" }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [`${v}%`, "Attendance"]} cursor={{ fill: "#f3f4f6" }} />
          <Bar dataKey="rate" fill="#3b6cf6" radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
