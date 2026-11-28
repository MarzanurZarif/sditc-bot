import Link from "next/link";
import { redirect } from "next/navigation";
import { requireGuildAdmin } from "@/lib/auth";
import { GuildNav } from "@/components/GuildNav";
import { SignOut } from "@/components/AuthButtons";

export const dynamic = "force-dynamic";

export default async function GuildLayout({ children, params }: { children: React.ReactNode; params: { guildId: string } }) {
  const access = await requireGuildAdmin(params.guildId);
  if (!access) redirect("/dashboard");
  return (
    <>
      <header className="top">
        <Link href="/dashboard" className="brand">GuildKeeper</Link>
        <span>{access.guild.name}</span>
        <SignOut />
      </header>
      <main className="wrap">
        <GuildNav guildId={params.guildId} />
        {children}
      </main>
    </>
  );
}
