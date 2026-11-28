import { requireGuildAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { encrypt } from "@/lib/crypto";
import { DEFAULT_TEMPLATE, fetchPageInfo } from "@/lib/facebook";

export async function GET(_: Request, { params }: { params: { guildId: string } }) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  const db = await getDb();
  const pages = await db.collection("fb_pages").find({ guildId: params.guildId }).toArray();
  // never send tokens back to the browser
  return Response.json(pages.map(({ accessTokenEnc, ...p }) => ({ ...p, _id: String(p._id) })));
}

export async function POST(req: Request, { params }: { params: { guildId: string } }) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  const b = await req.json();
  if (!/^\d+$/.test(b.pageId || "") || !b.accessToken || !/^\d{15,25}$/.test(b.channelId || "")) {
    return Response.json({ error: "Page ID, access token and channel ID are required." }, { status: 400 });
  }
  let info;
  try {
    info = await fetchPageInfo(b.pageId, b.accessToken);
  } catch (e: any) {
    return Response.json({ error: `Facebook said: ${e.message}` }, { status: 400 });
  }
  const db = await getDb();
  await db.collection("fb_pages").insertOne({
    guildId: params.guildId,
    pageId: b.pageId,
    pageName: info.name,
    accessTokenEnc: encrypt(b.accessToken),
    channelId: b.channelId,
    enabled: true,
    template: b.template || DEFAULT_TEMPLATE,
    useEmbed: b.useEmbed ?? true,
    embedColor: b.embedColor || "#1877f2",
    includeImage: b.includeImage ?? true,
    mentionRoleId: /^\d{15,25}$/.test(b.mentionRoleId || "") ? b.mentionRoleId : undefined,
    createdAt: new Date(),
  } as any);
  return Response.json({ ok: true, pageName: info.name });
}
