import { ObjectId } from "mongodb";
import { requireGuildAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { decrypt } from "@/lib/crypto";
import { FbPage, fetchRecentPosts, postToDiscord } from "@/lib/facebook";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

type Ctx = { params: { guildId: string; pageId: string } };

async function loadPage(ctx: Ctx) {
  if (!ObjectId.isValid(ctx.params.pageId)) return null;
  const db = await getDb();
  const doc = await db.collection("fb_pages").findOne({
    _id: new ObjectId(ctx.params.pageId),
    guildId: ctx.params.guildId,
  });
  return doc as unknown as FbPage | null;
}

/** Lists the latest posts on the Facebook Page so one can be chosen and sent. */
export async function GET(_: Request, ctx: Ctx) {
  if (!(await requireGuildAdmin(ctx.params.guildId))) return new Response("Forbidden", { status: 403 });
  const page = await loadPage(ctx);
  if (!page) return Response.json({ error: "Page not found." }, { status: 404 });
  try {
    const posts = await fetchRecentPosts(page.pageId, decrypt(page.accessTokenEnc), 25);
    const sent = new Set(page.sentPostIds ?? []);
    return Response.json(
      posts.map((p) => ({
        id: p.id,
        message: (p.message || p.story || "").slice(0, 400),
        created_time: p.created_time,
        permalink_url: p.permalink_url ?? null,
        full_picture: p.full_picture ?? null,
        alreadySent: sent.has(p.id),
      }))
    );
  } catch (e: any) {
    return Response.json({ error: `Facebook said: ${e.message}` }, { status: 502 });
  }
}

/** Sends one chosen post to Discord now, using the page's saved template and style. */
export async function POST(req: Request, ctx: Ctx) {
  if (!(await requireGuildAdmin(ctx.params.guildId))) return new Response("Forbidden", { status: 403 });
  const page = await loadPage(ctx);
  if (!page) return Response.json({ error: "Page not found." }, { status: 404 });

  const b = await req.json().catch(() => ({}));
  if (typeof b.postId !== "string" || !b.postId) return Response.json({ error: "Choose a post to send." }, { status: 400 });
  const channelId = /^\d{15,25}$/.test(b.channelId || "") ? b.channelId : page.channelId;

  try {
    // Re-fetch from Facebook so the content always comes from the Page, not the browser.
    const posts = await fetchRecentPosts(page.pageId, decrypt(page.accessTokenEnc), 25);
    const post = posts.find((p) => p.id === b.postId);
    if (!post) return Response.json({ error: "That post is no longer in the latest 25. Reload the list." }, { status: 404 });

    await postToDiscord({ ...page, channelId }, post);

    const db = await getDb();
    await db.collection("fb_pages").updateOne(
      { _id: page._id },
      { $push: { sentPostIds: { $each: [post.id], $slice: -100 } } } as any
    );
    return Response.json({ ok: true, channelId });
  } catch (e: any) {
    return Response.json({ error: String(e.message).slice(0, 300) }, { status: 502 });
  }
}
