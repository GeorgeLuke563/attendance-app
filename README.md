# School Attendance

A web app for taking school attendance. Students check in at a kiosk (a tablet or
computer at the entrance) by **scanning the barcode on their ID card** or **typing a
PIN**. Admins see who is in, fix records, and get reports.

## Features

- **Kiosk check-in**: works with any USB or Bluetooth barcode scanner (it types the
  student ID and presses Enter) or the on-screen PIN keypad. Shows a full-screen
  green / amber / red confirmation with a beep. Check-ins after the "late after" time
  are marked **Late**.
- **Kiosk mode**: lock a device so it can only check students in. Leaving kiosk mode
  needs an admin password.
- **Daily list**: everyone's status for any day. Mark students Present / Late /
  Absent / Excused, or mark everyone who hasn't checked in as absent.
- **Students**: add, edit, deactivate, or import from a CSV. Print ID cards with
  barcodes.
- **Per-student history**: attendance rate and a day-by-day record.
- **Reports and dashboard**: charts, totals per student, and the lowest attendance.
- **CSV export** (opens in Excel): daily list, summary per student, every record, or
  one student's history.
- **Admins only**: students don't need accounts or passwords. Add more admins in Settings.

## Security

- **Check-ins only work on kiosk devices** that an admin has set up (or while an admin
  is signed in), so nobody can check in from home.
- **Scanned card or PIN.** Student ID numbers aren't secret, so a *typed* code must be
  the student's PIN; only a *scanned* card is accepted as a student ID. (The kiosk tells
  them apart by speed: scanners enter a code in milliseconds.) This can be relaxed in
  Settings.
- **PINs are 6–8 digits.** Use **Students → Create PINs** to give everyone a random,
  unique PIN, and **Export list with PINs** to hand them out. If a PIN is shared,
  generate a new one from the student's page.
- **Lockouts.** 5 wrong codes on a kiosk locks it for 5 minutes. 10 wrong passwords for
  an admin email (or 30 from one network) blocks sign-in for 15 minutes.
- The dashboard shows how many wrong codes were entered at the kiosk today.
- Admin passwords are stored hashed (bcrypt); sign-in cookies are signed and HTTP-only.

## Data storage

All data is stored in Postgres. Neon's free plan holds 0.5 GB, enough for millions of
check-ins (a school of 1,000 students uses roughly 20–30 MB per year). Neon keeps
point-in-time backups; CSV exports from Reports make a handy extra copy.

## Deploying to Vercel

You need a free [Vercel](https://vercel.com) account and a Postgres database.

1. In Vercel, click **Add New → Project** and import this GitHub repository.
2. Before deploying, add a database. In the project, open the **Storage** tab, choose
   **Neon** (Postgres), and connect it to the project. This sets `DATABASE_URL`
   automatically. Any Postgres works, such as Supabase. Just set `DATABASE_URL` under
   **Settings → Environment Variables**.
3. Deploy. The database tables are created automatically during the build.
4. Open the site. You'll be asked to create the first admin account and set your
   school name, time zone and late time.

Every push to the `main` branch redeploys automatically.

## Setting up the kiosk

1. On the tablet or computer at the entrance, open the site and sign in as an admin.
2. Go to **Settings → Turn this device into a kiosk**.
3. Plug in a barcode scanner (optional). Students scan their card or type their PIN.

Student IDs on the cards must match the **Student ID** saved in the app. If students
don't have cards yet, use **Students → Print ID cards**.

## Importing students

Use **Students → Import CSV**. The first row must be headers:

```
Student ID,First Name,Last Name,Class,PIN
100234,Ava,Johnson,5B,482193
100235,Liam,Smith,5B,
```

`Class` and `PIN` are optional. PINs are 6–8 digits; leave them blank and use
**Create PINs** to generate them. Importing an existing Student ID
updates that student.

## How attendance is counted

- A **school day** is any day on which at least one student has a record.
- On a school day, a student with no record counts as **absent**.
- **Attendance %** = (present + late) ÷ (school days − excused days).

## Running locally (for developers)

Requires Node.js 20+ and Postgres.

```bash
cp .env.example .env.local   # then set DATABASE_URL
npm install
npm run db:migrate
npm run dev                  # http://localhost:3000
```

Tech: Next.js 16 (App Router, Server Actions), Postgres with Drizzle ORM, Tailwind
CSS, Recharts. Database schema changes: edit `src/db/schema.ts`, then run
`npm run db:generate` to create a migration in `drizzle/`.
