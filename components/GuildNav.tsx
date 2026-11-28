"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function GuildNav({ guildId }: { guildId: string }) {
  const path = usePathname();
  const items = [
    { href: `/dashboard/${guildId}`, label: "Protection & logs" },
    { href: `/dashboard/${guildId}/facebook`, label: "Facebook pages" },
    { href: `/dashboard/${guildId}/leaderboard`, label: "Invite leaderboard" },
  ];
  return (
    <nav className="tabs" aria-label="Server sections">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}
