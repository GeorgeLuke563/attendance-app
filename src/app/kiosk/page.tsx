import { redirect } from "next/navigation";
import { getKioskDevice } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { KioskClient } from "./kiosk-client";

export const metadata = { title: "Check in" };

export default async function KioskPage() {
  if (!(await getKioskDevice())) redirect("/login");
  const { schoolName } = await getSettings();
  return <KioskClient schoolName={schoolName} />;
}
