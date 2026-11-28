import { verifyKey } from "discord-interactions";
import { bot } from "@/lib/discord";
import { getDb, getSettings } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EPHEMERAL = 64;
const reply = (content: string, ephemeral = true) =>
  Response.json({ type: 4, data: { content, flags: ephemeral ? EPHEMERAL : 0, allowed_mentions: { parse: [] } } });

// Permission bits
const P = {
  KICK: BigInt(1) << BigInt(1),
  BAN: BigInt(1) << BigInt(2),
  MANAGE_CHANNELS: BigInt(1) << BigInt(4),
  MANAGE_MESSAGES: BigInt(1) << BigInt(13),
  MODERATE: BigInt(1) << BigInt(40),
  ADMIN: BigInt(8),
};
const has = (perms: string, bit: bigint) => {
  const p = BigInt(perms);
  return (p & P.ADMIN) === P.ADMIN || (p & bit) === bit;
};

const REQUIRED: Record<string, bigint> = {
  ban: P.BAN, unban: P.BAN, kick: P.KICK, timeout: P.MODERATE, untimeout: P.MODERATE,
  warn: P.MODERATE, warnings: P.MODERATE, purge: P.MANAGE_MESSAGES,
  slowmode: P.MANAGE_CHANNELS, lock: P.MANAGE_CHANNELS, unlock: P.MANAGE_CHANNELS,
};

function opts(interaction: any): Record<string, any> {
  const o: Record<string, any> = {};
  for (const x of interaction.data.options ?? []) o[x.name] = x.value;
  return o;
}

async function logCase(interaction: any, action: string, targetId: string | null, reason: string, extra: object = {}) {
  const db = await getDb();
  const guildId = interaction.guild_id;
  const last = await db.collection("mod_cases").find({ guildId }).sort({ caseId: -1 }).limit(1).toArray();
  const caseId = (last[0]?.caseId ?? 0) + 1;
  const modId = interaction.member.user.id;
  await db.collection("mod_cases").insertOne({
    guildId, caseId, action, targetId, moderatorId: modId, reason, createdAt: new Date(), ...extra,
  });
  const settings = await getSettings(guildId);
  const ch = settings.modLogChannelId || settings.logChannelId;
  if (ch) {
    await bot(`/channels/${ch}/messages`, {
      method: "POST",
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{
          title: `Case #${caseId} · ${action}`,
          color: 0xe67e22,
          fields: [
            ...(targetId ? [{ name: "User", value: `<@${targetId}> (${targetId})`, inline: true }] : []),
            { name: "Moderator", value: `<@${modId}>`, inline: true },
            { name: "Reason", value: reason || "No reason given" },
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
    }).catch(() => {});
  }
  return caseId;
}

function parseDuration(s: string): number | null {
  const m = /^(\d+)\s*(s|m|h|d)$/i.exec(s.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2].toLowerCase() as "s"];
  return n * mult;
}

async function handleCommand(interaction: any) {
  const name = interaction.data.name as string;
  const o = opts(interaction);
  const guildId = interaction.guild_id as string | undefined;
  if (!guildId) return reply("Use this command inside a server.");

  const need = REQUIRED[name];
  if (need && !has(interaction.member.permissions, need)) return reply("You don't have permission to use this command.");

  const reason = (o.reason as string) || "No reason given";
  const modTag = `${interaction.member.user.username}: ${reason}`;

  try {
    switch (name) {
      case "ban": {
        await bot(`/guilds/${guildId}/bans/${o.user}`, {
          method: "PUT", reason: modTag,
          body: JSON.stringify({ delete_message_seconds: Math.min(Number(o.delete_days ?? 0), 7) * 86400 }),
        });
        const id = await logCase(interaction, "ban", o.user, reason);
        return reply(`Banned <@${o.user}>. Case #${id}`, false);
      }
      case "unban": {
        await bot(`/guilds/${guildId}/bans/${o.user_id}`, { method: "DELETE", reason: modTag });
        const id = await logCase(interaction, "unban", o.user_id, reason);
        return reply(`Unbanned <@${o.user_id}>. Case #${id}`, false);
      }
      case "kick": {
        await bot(`/guilds/${guildId}/members/${o.user}`, { method: "DELETE", reason: modTag });
        const id = await logCase(interaction, "kick", o.user, reason);
        return reply(`Kicked <@${o.user}>. Case #${id}`, false);
      }
      case "timeout": {
        const ms = parseDuration(o.duration);
        if (!ms || ms > 28 * 86400000) return reply("Duration must look like `30m`, `2h` or `1d` (max 28d).");
        await bot(`/guilds/${guildId}/members/${o.user}`, {
          method: "PATCH", reason: modTag,
          body: JSON.stringify({ communication_disabled_until: new Date(Date.now() + ms).toISOString() }),
        });
        const id = await logCase(interaction, "timeout", o.user, reason, { duration: o.duration });
        return reply(`Timed out <@${o.user}> for ${o.duration}. Case #${id}`, false);
      }
      case "untimeout": {
        await bot(`/guilds/${guildId}/members/${o.user}`, {
          method: "PATCH", reason: modTag, body: JSON.stringify({ communication_disabled_until: null }),
        });
        const id = await logCase(interaction, "untimeout", o.user, reason);
        return reply(`Removed timeout from <@${o.user}>. Case #${id}`, false);
      }
      case "warn": {
        const id = await logCase(interaction, "warn", o.user, reason);
        return reply(`Warned <@${o.user}>. Case #${id}`, false);
      }
      case "warnings": {
        const db = await getDb();
        const rows = await db.collection("mod_cases")
          .find({ guildId, targetId: o.user }).sort({ caseId: -1 }).limit(10).toArray();
        if (!rows.length) return reply("No cases for this user.");
        return reply(rows.map((r) => `#${r.caseId} **${r.action}** — ${r.reason} (<t:${Math.floor(+new Date(r.createdAt) / 1000)}:R>)`).join("\n"));
      }
      case "purge": {
        const amount = Math.min(Math.max(Number(o.amount), 1), 100);
        const channelId = interaction.channel_id;
        const msgs = (await bot(`/channels/${channelId}/messages?limit=${amount}`)) as any[];
        const cutoff = Date.now() - 14 * 86400000; // bulk delete only works for < 14 days
        const ids = msgs
          .filter((m) => (!o.user || m.author.id === o.user) && +new Date(m.timestamp) > cutoff)
          .map((m) => m.id);
        if (ids.length === 0) return reply("Nothing to delete (messages older than 14 days can't be bulk deleted).");
        if (ids.length === 1) await bot(`/channels/${channelId}/messages/${ids[0]}`, { method: "DELETE", reason: modTag });
        else await bot(`/channels/${channelId}/messages/bulk-delete`, { method: "POST", reason: modTag, body: JSON.stringify({ messages: ids }) });
        await logCase(interaction, "purge", o.user ?? null, `${ids.length} messages in <#${channelId}>`);
        return reply(`Deleted ${ids.length} messages.`);
      }
      case "slowmode": {
        await bot(`/channels/${interaction.channel_id}`, {
          method: "PATCH", reason: modTag, body: JSON.stringify({ rate_limit_per_user: Math.min(Number(o.seconds), 21600) }),
        });
        return reply(o.seconds > 0 ? `Slowmode set to ${o.seconds}s.` : "Slowmode off.", false);
      }
      case "lock":
      case "unlock": {
        // @everyone role id == guild id
        await bot(`/channels/${interaction.channel_id}/permissions/${guildId}`, {
          method: "PUT", reason: modTag,
          body: JSON.stringify({
            type: 0,
            allow: name === "unlock" ? "0" : "0",
            deny: name === "lock" ? String(BigInt(1) << BigInt(11)) : "0", // SEND_MESSAGES
          }),
        });
        return reply(name === "lock" ? "Channel locked." : "Channel unlocked.", false);
      }
      case "invites": {
        const db = await getDb();
        const uid = o.user ?? interaction.member.user.id;
        const s = await db.collection("invite_stats").findOne({ guildId, inviterId: uid });
        const real = s?.real ?? 0, fake = s?.fake ?? 0, left = s?.left ?? 0, bonus = s?.bonus ?? 0;
        return reply(`<@${uid}> has **${real + bonus - left}** invites — ${real} joined, ${left} left, ${fake} fake, ${bonus} bonus.`, false);
      }
      case "leaderboard": {
        const db = await getDb();
        const rows = await db.collection("invite_stats").find({ guildId }).toArray();
        const top = rows
          .map((r) => ({ id: r.inviterId, total: (r.real ?? 0) + (r.bonus ?? 0) - (r.left ?? 0), fake: r.fake ?? 0 }))
          .sort((a, b) => b.total - a.total).slice(0, 10);
        if (!top.length) return reply("No invite data yet.");
        return reply("**Invite leaderboard**\n" + top.map((t, i) => `${i + 1}. <@${t.id}> — ${t.total} (${t.fake} fake)`).join("\n"), false);
      }
      default:
        return reply("Unknown command.");
    }
  } catch (e: any) {
    console.error(e);
    return reply(`Failed: ${String(e.message).slice(0, 300)}`);
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get("x-signature-ed25519");
  const ts = req.headers.get("x-signature-timestamp");
  const ok = sig && ts && (await verifyKey(body, sig, ts, process.env.DISCORD_PUBLIC_KEY!));
  if (!ok) return new Response("Bad signature", { status: 401 });

  const interaction = JSON.parse(body);
  if (interaction.type === 1) return Response.json({ type: 1 }); // PING
  if (interaction.type === 2) return handleCommand(interaction);
  return new Response("Unsupported", { status: 400 });
}
