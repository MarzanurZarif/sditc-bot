import { requireGuildAdmin } from "@/lib/auth";
import { getDb, getSettings } from "@/lib/mongodb";

const num = (v: any, min: number, max: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : d;
};
const id = (v: any) => (typeof v === "string" && /^\d{15,25}$/.test(v) ? v : undefined);

export async function GET(_: Request, { params }: { params: { guildId: string } }) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  return Response.json(await getSettings(params.guildId));
}

export async function PUT(req: Request, { params }: { params: { guildId: string } }) {
  if (!(await requireGuildAdmin(params.guildId))) return new Response("Forbidden", { status: 403 });
  const b = await req.json();
  const settings = {
    logChannelId: id(b.logChannelId),
    modLogChannelId: id(b.modLogChannelId),
    antiSpam: {
      enabled: !!b.antiSpam?.enabled,
      maxMessages: num(b.antiSpam?.maxMessages, 2, 50, 6),
      perSeconds: num(b.antiSpam?.perSeconds, 1, 60, 5),
      timeoutMinutes: num(b.antiSpam?.timeoutMinutes, 1, 10080, 10),
    },
    antiRaid: {
      enabled: !!b.antiRaid?.enabled,
      maxJoins: num(b.antiRaid?.maxJoins, 2, 100, 8),
      perSeconds: num(b.antiRaid?.perSeconds, 2, 120, 10),
      action: ["kick", "ban", "alert"].includes(b.antiRaid?.action) ? b.antiRaid.action : "alert",
    },
    invites: {
      enabled: !!b.invites?.enabled,
      channelId: id(b.invites?.channelId),
      minAccountAgeDays: num(b.invites?.minAccountAgeDays, 0, 365, 7),
      leaveWithinMinutes: num(b.invites?.leaveWithinMinutes, 0, 1440, 10),
    },
  };
  const db = await getDb();
  await db.collection("guilds").updateOne(
    { _id: params.guildId as any },
    { $set: { settings, updatedAt: new Date() } },
    { upsert: true }
  );
  return Response.json({ ok: true });
}
