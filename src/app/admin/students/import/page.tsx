import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { importStudentsAction } from "@/app/actions/students";

const EXAMPLE = `Student ID,First Name,Last Name,Class,PIN
100234,Ava,Johnson,5B,4821
100235,Liam,Smith,5B,
100301,Noah,Williams,6A,7310`;

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/admin/students" className="text-sm text-brand-600 hover:underline">← All students</Link>
        <h1 className="mt-2 text-2xl font-semibold">Import students</h1>
        <p className="mt-1 text-sm text-gray-600">
          Upload a CSV file (you can save one from Excel or Google Sheets with <em>File → Download → CSV</em>). Students
          whose ID already exists are updated; new IDs are added.
        </p>
      </div>

      <section className="card">
        <h2 className="font-semibold">Expected columns</h2>
        <p className="mt-1 text-sm text-gray-600">
          The first row must be headers. <strong>Student ID</strong>, <strong>First Name</strong> and{" "}
          <strong>Last Name</strong> are required; <strong>Class</strong> and <strong>PIN</strong> are optional.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-50 p-3 text-xs text-gray-700">{EXAMPLE}</pre>
      </section>

      <section className="card">
        <ActionForm action={importStudentsAction} className="space-y-4">
          <div>
            <label className="label" htmlFor="file">CSV file</label>
            <input id="file" name="file" type="file" accept=".csv,text/csv" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="csv">…or paste CSV text</label>
            <textarea id="csv" name="csv" rows={8} className="input font-mono text-xs" placeholder={EXAMPLE} />
          </div>
          <SubmitButton pendingText="Importing…">Import</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
