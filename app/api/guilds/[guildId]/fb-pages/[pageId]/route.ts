import { ObjectId } from "mongodb";
import { requireGuildAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { encrypt } from "@/lib/crypto";

type Ctx = { params: { guildId: string; pageId: string } };

export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  const b = await req.json();
  const set: Record<string, any> = {};
  if (typeof b.enabled === "boolean") set.enabled = b.enabled;
  if (typeof b.template === "string") set.template = b.template.slice(0, 2000);
  if (typeof b.useEmbed === "boolean") set.useEmbed = b.useEmbed;
  if (typeof b.includeImage === "boolean") set.includeImage = b.includeImage;
  if (typeof b.embedColor === "string" && /^#[0-9a-fA-F]{6}$/.test(b.embedColor)) set.embedColor = b.embedColor;
  if (typeof b.channelId === "string" && /^\d{15,25}$/.test(b.channelId)) set.channelId = b.channelId;
  if (typeof b.mentionRoleId === "string") set.mentionRoleId = /^\d{15,25}$/.test(b.mentionRoleId) ? b.mentionRoleId : null;
  if (typeof b.accessToken === "string" && b.accessToken) set.accessTokenEnc = encrypt(b.accessToken);
  const db = await getDb();
  await db.collection("fb_pages").updateOne(
    { _id: new ObjectId(params.pageId), guildId: params.guildId },
    { $set: set }
  );
  return Response.json({ ok: true });
}

export async function DELETE(_: Request, { params }: Ctx) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  const db = await getDb();
  await db.collection("fb_pages").deleteOne({ _id: new ObjectId(params.pageId), guildId: params.guildId });
  return Response.json({ ok: true });
}
