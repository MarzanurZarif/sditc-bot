import { getSettings } from "@/lib/mongodb";
import { SettingsForm } from "@/components/SettingsForm";

export default async function Settings({ params }: { params: { guildId: string } }) {
  const settings = await getSettings(params.guildId);
  return (
    <>
      <h1>Protection & logs</h1>
      <p className="muted">Channel IDs: turn on Developer Mode in Discord, then right-click a channel and choose Copy Channel ID.</p>
      <SettingsForm guildId={params.guildId} initial={JSON.parse(JSON.stringify(settings))} />
    </>
  );
}
