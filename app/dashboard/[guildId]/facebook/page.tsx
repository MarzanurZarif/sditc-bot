import { FacebookManager } from "@/components/FacebookManager";

export default function Facebook({ params }: { params: { guildId: string } }) {
  return (
    <>
      <h1>Facebook pages</h1>
      <p className="muted">New posts from each connected Page are sent to the channel you choose. Checked about every 5 minutes.</p>
      <FacebookManager guildId={params.guildId} />
    </>
  );
}
