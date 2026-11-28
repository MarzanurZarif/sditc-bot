// Usage: node --env-file=.env.local scripts/register-commands.mjs
const { DISCORD_CLIENT_ID: app, DISCORD_BOT_TOKEN: token } = process.env;
const USER = 6, STRING = 3, INT = 4;
const opt = (type, name, description, required = false, extra = {}) => ({ type, name, description, required, ...extra });
const perm = (bit) => String(BigInt(1) << BigInt(bit));

const commands = [
  { name: "ban", description: "Ban a member", default_member_permissions: perm(2), dm_permission: false,
    options: [opt(USER, "user", "Member to ban", true), opt(STRING, "reason", "Reason"), opt(INT, "delete_days", "Delete message history (days, 0-7)", false, { min_value: 0, max_value: 7 })] },
  { name: "unban", description: "Unban a user by ID", default_member_permissions: perm(2), dm_permission: false,
    options: [opt(STRING, "user_id", "User ID", true), opt(STRING, "reason", "Reason")] },
  { name: "kick", description: "Kick a member", default_member_permissions: perm(1), dm_permission: false,
    options: [opt(USER, "user", "Member to kick", true), opt(STRING, "reason", "Reason")] },
  { name: "timeout", description: "Time out a member", default_member_permissions: perm(40), dm_permission: false,
    options: [opt(USER, "user", "Member", true), opt(STRING, "duration", "e.g. 30m, 2h, 1d", true), opt(STRING, "reason", "Reason")] },
  { name: "untimeout", description: "Remove a timeout", default_member_permissions: perm(40), dm_permission: false,
    options: [opt(USER, "user", "Member", true), opt(STRING, "reason", "Reason")] },
  { name: "warn", description: "Warn a member", default_member_permissions: perm(40), dm_permission: false,
    options: [opt(USER, "user", "Member", true), opt(STRING, "reason", "Reason", true)] },
  { name: "warnings", description: "Show a member's mod cases", default_member_permissions: perm(40), dm_permission: false,
    options: [opt(USER, "user", "Member", true)] },
  { name: "purge", description: "Bulk delete recent messages", default_member_permissions: perm(13), dm_permission: false,
    options: [opt(INT, "amount", "1-100", true, { min_value: 1, max_value: 100 }), opt(USER, "user", "Only this user's messages")] },
  { name: "slowmode", description: "Set channel slowmode", default_member_permissions: perm(4), dm_permission: false,
    options: [opt(INT, "seconds", "0 turns it off", true, { min_value: 0, max_value: 21600 })] },
  { name: "lock", description: "Stop @everyone sending messages here", default_member_permissions: perm(4), dm_permission: false },
  { name: "unlock", description: "Let @everyone send messages here again", default_member_permissions: perm(4), dm_permission: false },
  { name: "invites", description: "Show invite stats", dm_permission: false, options: [opt(USER, "user", "Member (default: you)")] },
  { name: "leaderboard", description: "Top inviters", dm_permission: false },
];

const res = await fetch(`https://discord.com/api/v10/applications/${app}/commands`, {
  method: "PUT",
  headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(commands),
});
console.log(res.status, res.ok ? `Registered ${commands.length} commands` : await res.text());
