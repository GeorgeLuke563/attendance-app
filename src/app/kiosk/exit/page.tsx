import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AuthShell } from "@/components/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { exitKioskAction } from "@/app/actions/auth";

export default function KioskExitPage() {
  return (
    <AuthShell title="Exit kiosk mode" subtitle="An admin must sign in to leave kiosk mode.">
      <ActionForm action={exitKioskAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Admin email</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="off" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required className="input" autoComplete="off" />
        </div>
        <div className="flex gap-2">
          <Link href="/kiosk" className="btn-secondary flex-1">Back to kiosk</Link>
          <SubmitButton className="btn flex-1" pendingText="Checking…">Exit kiosk</SubmitButton>
        </div>
      </ActionForm>
    </AuthShell>
  );
}
