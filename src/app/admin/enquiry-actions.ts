"use server";

import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { updateEnquiry, type EnquiryStatus } from "@/modules/enquiries/admin";
import { run, text, type ActionState } from "./action-helpers";

// Thin layer: login is checked here, the specific permission inside the module.

export async function changeEnquiryStatusAction(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateEnquiry(db, actor, id, { status: text(fd, "status") as EnquiryStatus });
    return { notice: "Status saved." };
  });
}

export async function addRemarkAction(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateEnquiry(db, actor, id, { remark: text(fd, "remark") });
    return { notice: "Remark added." };
  });
}
