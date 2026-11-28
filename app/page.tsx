import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SignIn } from "@/components/AuthButtons";

export default async function Home() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");
  return (
    <main className="wrap" style={{ maxWidth: 560, paddingTop: "12vh" }}>
      <h1>GuildKeeper</h1>
      <p className="muted" style={{ fontSize: "1.05rem" }}>
        Moderate your server, track who invites real members, and send new Facebook Page posts to the channels you choose.
      </p>
      <div className="actions"><SignIn /></div>
    </main>
  );
}
