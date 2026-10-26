import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { TimeZoneSelect } from "@/components/timezone-select";
import { startKioskAction } from "@/app/actions/auth";
import {
  addAdminAction,
  changePasswordAction,
  removeAdminAction,
  saveSettingsAction,
} from "@/app/actions/settings";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { allTimeZones } from "@/lib/zones";

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [settings, admins] = await Promise.all([
    getSettings(),
    db
      .select({ id: schema.admins.id, name: schema.admins.name, email: schema.admins.email })
      .from(schema.admins)
      .orderBy(asc(schema.admins.name)),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <section className="card">
        <h2 className="font-semibold">School</h2>
        <ActionForm action={saveSettingsAction} className="mt-4 space-y-4">
          <div>
            <label className="label" htmlFor="schoolName">School name</label>
            <input id="schoolName" name="schoolName" defaultValue={settings.schoolName} required className="input" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Time zone</label>
              <TimeZoneSelect zones={allTimeZones()} value={settings.timeZone} />
            </div>
            <div>
              <label className="label" htmlFor="lateAfter">Mark late after</label>
              <input id="lateAfter" name="lateAfter" type="time" defaultValue={settings.lateAfter} required className="input" />
            </div>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="allowTypedId" defaultChecked={settings.allowTypedId === "true"} className="mt-0.5 h-4 w-4" />
            <span>
              <span className="font-medium">Let students type their student ID at the kiosk</span>
              <span className="block text-gray-500">
                Off by default. Student IDs aren’t secret, so with this off, typed codes must be a PIN and only a
                scanned ID card is accepted as an ID.
              </span>
            </span>
          </label>
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="font-semibold">Kiosk device</h2>
        <p className="mt-1 text-sm text-gray-600">
          Use this on the tablet or computer at the entrance. It switches this browser into kiosk mode and signs you
          out here, so students can only check in. To leave kiosk mode, tap <em>Exit kiosk</em> and sign in with an
          admin account. Plug a USB or Bluetooth barcode scanner into the device to scan ID cards.
        </p>
        <form action={startKioskAction} className="mt-4">
          <SubmitButton confirm="Turn this device into a check-in kiosk? You will be signed out on this device.">
            Turn this device into a kiosk
          </SubmitButton>
        </form>
      </section>

      <section className="card">
        <h2 className="font-semibold">Admin accounts</h2>
        <ul className="mt-3 divide-y divide-gray-100">
          {admins.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{a.name}</span> <span className="text-gray-500">{a.email}</span>
                {a.id === me.id && <span className="ml-2 text-xs text-gray-400">(you)</span>}
              </span>
              {a.id !== me.id && (
                <form action={removeAdminAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="text-sm text-red-600 hover:underline" confirm={`Remove ${a.name}'s admin access?`}>
                    Remove
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        <h3 className="mt-5 text-sm font-semibold">Add an admin</h3>
        <ActionForm action={addAdminAction} resetOnSuccess className="mt-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input name="name" placeholder="Name" required className="input" />
            <input name="email" type="email" placeholder="Email" required className="input" />
            <input name="password" type="password" placeholder="Password (8+ chars)" minLength={8} required className="input" autoComplete="new-password" />
          </div>
          <div className="mt-3">
            <SubmitButton pendingText="Adding…">Add admin</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="font-semibold">Change your password</h2>
        <ActionForm action={changePasswordAction} resetOnSuccess className="mt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input name="current" type="password" placeholder="Current password" required className="input" autoComplete="current-password" />
            <input name="next" type="password" placeholder="New password (8+ chars)" minLength={8} required className="input" autoComplete="new-password" />
          </div>
          <div className="mt-3">
            <SubmitButton pendingText="Saving…">Change password</SubmitButton>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
