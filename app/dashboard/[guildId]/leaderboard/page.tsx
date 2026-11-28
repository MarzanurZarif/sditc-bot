import { getDb } from "@/lib/mongodb";

export default async function Leaderboard({ params }: { params: { guildId: string } }) {
  const db = await getDb();
  const rows = await db.collection("invite_stats").find({ guildId: params.guildId }).toArray();
  const top = rows
    .map((r) => ({
      id: r.inviterId as string, real: r.real ?? 0, fake: r.fake ?? 0, left: r.left ?? 0, bonus: r.bonus ?? 0,
      total: (r.real ?? 0) + (r.bonus ?? 0) - (r.left ?? 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 50);

  return (
    <>
      <h1>Invite leaderboard</h1>
      <p className="muted">Total = joined + bonus − left. Fake joins are counted separately and not included in the total.</p>
      <div className="panel" style={{ overflowX: "auto" }}>
        {top.length === 0 ? (
          <p>No invites tracked yet. Once the worker is running, joins will show up here.</p>
        ) : (
          <table>
            <thead><tr><th>#</th><th>Inviter ID</th><th className="n">Total</th><th className="n">Joined</th><th className="n">Left</th><th className="n">Fake</th><th className="n">Bonus</th></tr></thead>
            <tbody>
              {top.map((r, i) => (
                <tr key={r.id}><td>{i + 1}</td><td>{r.id}</td><td className="n"><strong>{r.total}</strong></td><td className="n">{r.real}</td><td className="n">{r.left}</td><td className="n">{r.fake}</td><td className="n">{r.bonus}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
