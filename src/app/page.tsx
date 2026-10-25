import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminId, hasKioskSession } from "@/lib/session";
import { hasAnyAdmin } from "@/lib/auth";

export default async function Home() {
  await connection();
  if (!(await hasAnyAdmin())) redirect("/setup");
  if (await getAdminId()) redirect("/admin");
  if (await hasKioskSession()) redirect("/kiosk");
  redirect("/login");
}
