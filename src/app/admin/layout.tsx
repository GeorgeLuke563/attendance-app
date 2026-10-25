import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { logoutAction } from "@/app/actions/auth";
import { NavLinks } from "./nav-links";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  const { schoolName } = await getSettings();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">✓</span>
            <span className="max-w-[12rem] truncate">{schoolName}</span>
          </Link>
          <NavLinks />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/kiosk" className="btn-secondary py-1.5">Open kiosk</Link>
            <span className="hidden text-gray-500 md:inline">{admin.name}</span>
            <form action={logoutAction}>
              <button className="text-gray-500 hover:text-gray-900">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
