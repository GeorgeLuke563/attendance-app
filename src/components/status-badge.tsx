import type { AttendanceStatus } from "@/db/schema";

const STYLES: Record<AttendanceStatus | "none", string> = {
  present: "bg-green-100 text-green-800",
  late: "bg-amber-100 text-amber-800",
  absent: "bg-red-100 text-red-800",
  excused: "bg-sky-100 text-sky-800",
  none: "bg-gray-100 text-gray-600",
};

const LABELS: Record<AttendanceStatus | "none", string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
  none: "Not in",
};

export function StatusBadge({ status }: { status: AttendanceStatus | null }) {
  const key = status ?? "none";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[key]}`}>
      {LABELS[key]}
    </span>
  );
}
