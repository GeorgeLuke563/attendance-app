"use server";

import { revalidatePath } from "next/cache";
import { checkIn, type CheckInResult } from "@/lib/attendance";
import { canUseKiosk } from "@/lib/auth";

export async function checkInAction(code: string): Promise<CheckInResult> {
  if (!(await canUseKiosk())) {
    return { ok: false, error: "This device is not set up as a kiosk. Ask an admin to sign in." };
  }
  const result = await checkIn(String(code ?? "").slice(0, 64));
  if (result.ok && !result.already) revalidatePath("/admin", "layout");
  return result;
}
