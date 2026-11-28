import { MongoClient, Db } from "mongodb";

const globalForMongo = globalThis as unknown as { _mongo?: Promise<MongoClient> };

export async function getDb(): Promise<Db> {
  if (!globalForMongo._mongo) {
    globalForMongo._mongo = new MongoClient(process.env.MONGODB_URI!, { maxPoolSize: 5 }).connect();
  }
  const client = await globalForMongo._mongo;
  return client.db(process.env.MONGODB_DB || "guildkeeper");
}

export type GuildSettings = {
  logChannelId?: string;
  modLogChannelId?: string;
  antiSpam: { enabled: boolean; maxMessages: number; perSeconds: number; timeoutMinutes: number };
  antiRaid: { enabled: boolean; maxJoins: number; perSeconds: number; action: "kick" | "ban" | "alert" };
  invites: {
    enabled: boolean;
    channelId?: string;
    minAccountAgeDays: number;
    leaveWithinMinutes: number;
  };
};

export const defaultSettings: GuildSettings = {
  antiSpam: { enabled: false, maxMessages: 6, perSeconds: 5, timeoutMinutes: 10 },
  antiRaid: { enabled: false, maxJoins: 8, perSeconds: 10, action: "alert" },
  invites: { enabled: true, minAccountAgeDays: 7, leaveWithinMinutes: 10 },
};

export async function getSettings(guildId: string): Promise<GuildSettings> {
  const db = await getDb();
  const doc = await db.collection("guilds").findOne({ _id: guildId as any });
  const s = doc?.settings ?? {};
  return {
    ...defaultSettings,
    ...s,
    antiSpam: { ...defaultSettings.antiSpam, ...s.antiSpam },
    antiRaid: { ...defaultSettings.antiRaid, ...s.antiRaid },
    invites: { ...defaultSettings.invites, ...s.invites },
  };
}
