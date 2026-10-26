import {
  boolean,
  date,
  index,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  integer,
} from "drizzle-orm/pg-core";

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const students = pgTable(
  "students",
  {
    id: serial("id").primaryKey(),
    // The school ID number; this is what the barcode on the student card encodes.
    studentNumber: text("student_number").notNull().unique(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    className: text("class_name").notNull().default(""),
    // Optional short code students can type at the kiosk instead of scanning.
    pin: text("pin").unique(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("students_class_idx").on(t.className)],
);

export const attendanceStatus = pgEnum("attendance_status", [
  "present",
  "late",
  "absent",
  "excused",
]);

export const attendanceMethod = pgEnum("attendance_method", ["kiosk", "manual"]);

export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    // The school-local calendar date (in the configured time zone).
    date: date("date", { mode: "string" }).notNull(),
    status: attendanceStatus("status").notNull(),
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    method: attendanceMethod("method").notNull(),
    note: text("note"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_student_date_idx").on(t.studentId, t.date),
    index("attendance_date_idx").on(t.date),
  ],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Student = typeof students.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type AttendanceStatus = (typeof attendanceStatus.enumValues)[number];

// Failed kiosk codes and admin logins, used for lockouts and the dashboard.
export const failedAttempts = pgTable(
  "failed_attempts",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull(),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("failed_attempts_key_idx").on(t.key, t.createdAt)],
);
