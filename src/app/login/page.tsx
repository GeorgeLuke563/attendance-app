import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { loginAction } from "@/app/actions/auth";
import { getCurrentAdmin, hasAnyAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function LoginPage() {
  await connection();
  if (!(await hasAnyAdmin())) redirect("/setup");
  if (await getCurrentAdmin()) redirect("/admin");
  const { schoolName } = await getSettings();

  return (
    <AuthShell title={schoolName} subtitle="Sign in to manage attendance.">
      <ActionForm action={loginAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required className="input" autoComplete="current-password" />
        </div>
        <SubmitButton className="btn w-full" pendingText="Signing in…">Sign in</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
