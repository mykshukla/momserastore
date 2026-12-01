"use server";

import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { removeHeroImage, setHeroImage, updateHomeContent, updatePage, type PageSlug } from "@/modules/content/content";
import { getStorage } from "@/modules/media/storage";
import { run, text, type ActionState } from "./action-helpers";

// Thin layer: login is checked here, content.edit inside the module.

export async function saveHomeContentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() =>
    updateHomeContent(db, actor, {
      announcement: text(fd, "announcement"),
      heroKicker: text(fd, "heroKicker"),
      heroHeadline: text(fd, "heroHeadline"),
      heroText: text(fd, "heroText"),
      bulkTitle: text(fd, "bulkTitle"),
      bulkText: text(fd, "bulkText"),
      whyTitle: text(fd, "whyTitle"),
      whyPoints: text(fd, "whyPoints"),
    }),
  );
}

export async function setHeroImageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image to upload." };
  return run(async () => {
    const bytes = Buffer.from(await file.arrayBuffer());
    await setHeroImage(db, getStorage(), actor, { name: file.name, type: file.type, size: file.size, bytes }, text(fd, "altText"));
    return { notice: "Banner image saved." };
  });
}

export async function removeHeroImageAction(): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await removeHeroImage(db, getStorage(), actor);
    return { notice: "Banner image removed." };
  });
}

export async function savePageAction(slug: PageSlug, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updatePage(db, actor, slug, { title: text(fd, "title"), body: text(fd, "body") }));
}
