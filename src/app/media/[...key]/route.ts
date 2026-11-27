import { getStorage } from "@/modules/media/storage";

// Serves uploaded images from the storage adapter. Keys are random and never reused, so they cache forever.
// shortcut: draft products' images are reachable by anyone who has the exact random URL; fine for photos, revisit if private files are ever stored.
export async function GET(_req: Request, ctx: RouteContext<"/media/[...key]">) {
  const bytes = await getStorage().get((await ctx.params).key.join("/"));
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
