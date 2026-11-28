import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";
import { bot, canManage } from "./discord";

export const authOptions: NextAuthOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      authorization: { params: { scope: "identify guilds" } },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account) {
        token.accessToken = account.access_token;
        token.discordId = (profile as any)?.id;
      }
      return token;
    },
    async session({ session, token }) {
      (session as any).accessToken = token.accessToken;
      (session as any).discordId = token.discordId;
      return session;
    },
  },
};

export type UserGuild = { id: string; name: string; icon: string | null; permissions: string };

export async function getUserGuilds(accessToken: string): Promise<UserGuild[]> {
  const res = await fetch("https://discord.com/api/v10/users/@me/guilds", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return [];
  return res.json();
}

/** Returns the session + guild if the signed-in user can manage this guild, otherwise null. */
export async function requireGuildAdmin(guildId: string) {
  const session = await getServerSession(authOptions);
  const token = (session as any)?.accessToken as string | undefined;
  if (!token) return null;
  const guilds = await getUserGuilds(token);
  const g = guilds.find((x) => x.id === guildId);
  if (!g || !canManage(g.permissions)) return null;
  return { session, guild: g };
}

/** Guilds the user manages, flagged by whether the bot is already in them. */
export async function getManageableGuilds(accessToken: string) {
  const guilds = (await getUserGuilds(accessToken)).filter((g) => canManage(g.permissions));
  return Promise.all(
    guilds.map(async (g) => {
      try {
        await bot(`/guilds/${g.id}`);
        return { ...g, botIn: true };
      } catch {
        return { ...g, botIn: false };
      }
    })
  );
}
