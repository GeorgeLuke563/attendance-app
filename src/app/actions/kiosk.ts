"use server";

import { revalidatePath } from "next/cache";
import { checkIn, type CheckInResult } from "@/lib/attendance";
import { getKioskDevice } from "@/lib/auth";

export async function checkInAction(code: string, source: "scan" | "typed"): Promise<CheckInResult> {
  const device = await getKioskDevice();
  if (!device) {
    return { ok: false, error: "This device is not set up as a kiosk. Ask an admin to sign in." };
  }
  const result = await checkIn(String(code ?? "").slice(0, 64), source === "scan" ? "scan" : "typed", device);
  if (result.ok && !result.already) revalidatePath("/admin", "layout");
  return result;
}
