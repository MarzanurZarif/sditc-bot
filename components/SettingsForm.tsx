"use client";
import { useState } from "react";

export function SettingsForm({ guildId, initial }: { guildId: string; initial: any }) {
  const [s, setS] = useState<any>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (path: string[], value: any) =>
    setS((prev: any) => {
      const next = structuredClone(prev);
      let o = next;
      path.slice(0, -1).forEach((k) => (o = o[k] ??= {}));
      o[path[path.length - 1]] = value;
      return next;
    });

  async function save() {
    setBusy(true); setMsg(null);
    const res = await fetch(`/api/guilds/${guildId}/settings`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    setBusy(false);
    setMsg(res.ok ? { ok: true, text: "Saved. The worker picks this up within 30 seconds." } : { ok: false, text: "Couldn't save. Check your login and try again." });
  }

  return (
    <>
      <section className="panel">
        <h2>Log channels</h2>
        <div className="row">
          <div><label htmlFor="log">Server log channel ID</label>
            <input id="log" type="text" inputMode="numeric" value={s.logChannelId ?? ""} onChange={(e) => set(["logChannelId"], e.target.value.trim())} /></div>
          <div><label htmlFor="mod">Mod action log channel ID</label>
            <input id="mod" type="text" inputMode="numeric" value={s.modLogChannelId ?? ""} onChange={(e) => set(["modLogChannelId"], e.target.value.trim())} /></div>
        </div>
      </section>

      <section className="panel">
        <h2>Anti-spam</h2>
        <label className="check"><input type="checkbox" checked={s.antiSpam.enabled} onChange={(e) => set(["antiSpam", "enabled"], e.target.checked)} />Time out members who send messages too fast</label>
        <div className="row">
          <div><label htmlFor="sm">Messages</label><input id="sm" type="number" value={s.antiSpam.maxMessages} onChange={(e) => set(["antiSpam", "maxMessages"], e.target.value)} /></div>
          <div><label htmlFor="ss">Within (seconds)</label><input id="ss" type="number" value={s.antiSpam.perSeconds} onChange={(e) => set(["antiSpam", "perSeconds"], e.target.value)} /></div>
          <div><label htmlFor="st">Timeout (minutes)</label><input id="st" type="number" value={s.antiSpam.timeoutMinutes} onChange={(e) => set(["antiSpam", "timeoutMinutes"], e.target.value)} /></div>
        </div>
      </section>

      <section className="panel">
        <h2>Anti-raid</h2>
        <label className="check"><input type="checkbox" checked={s.antiRaid.enabled} onChange={(e) => set(["antiRaid", "enabled"], e.target.checked)} />React when many accounts join at once</label>
        <div className="row">
          <div><label htmlFor="rj">Joins</label><input id="rj" type="number" value={s.antiRaid.maxJoins} onChange={(e) => set(["antiRaid", "maxJoins"], e.target.value)} /></div>
          <div><label htmlFor="rs">Within (seconds)</label><input id="rs" type="number" value={s.antiRaid.perSeconds} onChange={(e) => set(["antiRaid", "perSeconds"], e.target.value)} /></div>
          <div><label htmlFor="ra">Action</label>
            <select id="ra" value={s.antiRaid.action} onChange={(e) => set(["antiRaid", "action"], e.target.value)}>
              <option value="alert">Alert only</option><option value="kick">Kick the new accounts</option><option value="ban">Ban the new accounts</option>
            </select></div>
        </div>
      </section>

      <section className="panel">
        <h2>Invite tracking</h2>
        <label className="check"><input type="checkbox" checked={s.invites.enabled} onChange={(e) => set(["invites", "enabled"], e.target.checked)} />Track which invite each member used</label>
        <div className="row">
          <div><label htmlFor="ic">Join announcement channel ID</label><input id="ic" type="text" inputMode="numeric" value={s.invites.channelId ?? ""} onChange={(e) => set(["invites", "channelId"], e.target.value.trim())} /></div>
          <div><label htmlFor="ia">Fake if account is younger than (days)</label><input id="ia" type="number" value={s.invites.minAccountAgeDays} onChange={(e) => set(["invites", "minAccountAgeDays"], e.target.value)} /></div>
          <div><label htmlFor="il">Fake if they leave within (minutes)</label><input id="il" type="number" value={s.invites.leaveWithinMinutes} onChange={(e) => set(["invites", "leaveWithinMinutes"], e.target.value)} /></div>
        </div>
      </section>

      <div className="actions">
        <button className="primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        {msg && <span className={msg.ok ? "ok" : "err"} role="status">{msg.text}</span>}
      </div>
    </>
  );
}
