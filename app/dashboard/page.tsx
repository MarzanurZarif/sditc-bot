import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions, getManageableGuilds } from "@/lib/auth";
import { SignOut } from "@/components/AuthButtons";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const session = await getServerSession(authOptions);
  const token = (session as any)?.accessToken;
  if (!token) redirect("/");
  const guilds = await getManageableGuilds(token);
  const invite = `https://discord.com/oauth2/authorize?client_id=${process.env.DISCORD_CLIENT_ID}&scope=bot+applications.commands&permissions=8`;

  return (
    <>
      <header className="top">
        <Link href="/dashboard" className="brand">GuildKeeper</Link>
        <SignOut />
      </header>
      <main className="wrap">
        <h1>Choose a server</h1>
        <p className="muted">Servers where you have Manage Server or Administrator.</p>
        {guilds.length === 0 && <div className="panel">You don't manage any servers yet.</div>}
        <div className="grid">
          {guilds.map((g) => {
            const icon = g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96` : null;
            const inner = (
              <>
                {icon ? <img src={icon} alt="" /> : <div className="ico">{g.name[0]}</div>}
                <div>
                  <strong>{g.name}</strong>
                  <div className="muted">{g.botIn ? "Open settings" : "Add the bot"}</div>
                </div>
              </>
            );
            return g.botIn ? (
              <Link key={g.id} href={`/dashboard/${g.id}`} className="panel guild" style={{ marginBottom: 0 }}>{inner}</Link>
            ) : (
              <a key={g.id} href={`${invite}&guild_id=${g.id}&disable_guild_select=true`} className="panel guild" style={{ marginBottom: 0 }}>{inner}</a>
            );
          })}
        </div>
      </main>
    </>
  );
}
