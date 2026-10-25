import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { TimeZoneSelect } from "@/components/timezone-select";
import { setupAction } from "@/app/actions/auth";
import { hasAnyAdmin } from "@/lib/auth";
import { allTimeZones } from "@/lib/zones";

export default async function SetupPage() {
  await connection();
  if (await hasAnyAdmin()) redirect("/login");

  return (
    <AuthShell title="Welcome! Let's set up your school" subtitle="Create the first admin account.">
      <ActionForm action={setupAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="schoolName">School name</label>
          <input id="schoolName" name="schoolName" required className="input" placeholder="Springfield Elementary" />
        </div>
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" name="name" required className="input" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" minLength={8} required className="input" autoComplete="new-password" />
          <p className="mt-1 text-xs text-gray-500">At least 8 characters.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Time zone</label>
            <TimeZoneSelect zones={allTimeZones()} />
          </div>
          <div>
            <label className="label" htmlFor="lateAfter">Late after</label>
            <input id="lateAfter" name="lateAfter" type="time" defaultValue="08:30" required className="input" />
          </div>
        </div>
        <SubmitButton className="btn w-full" pendingText="Setting up…">Create account</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
