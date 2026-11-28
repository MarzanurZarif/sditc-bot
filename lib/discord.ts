const API = "https://discord.com/api/v10";

export async function bot(path: string, init: RequestInit & { reason?: string } = {}) {
  const headers: Record<string, string> = {
    Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (init.reason) headers["X-Audit-Log-Reason"] = encodeURIComponent(init.reason);
  const res = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Discord ${res.status} ${path}: ${text}`);
  }
  return res.status === 204 ? null : res.json();
}

const ADMIN = BigInt(0x8);
const MANAGE_GUILD = BigInt(0x20);

export function canManage(permissions: string | number | bigint): boolean {
  const p = BigInt(permissions);
  return (p & ADMIN) === ADMIN || (p & MANAGE_GUILD) === MANAGE_GUILD;
}
