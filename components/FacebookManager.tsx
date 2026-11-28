"use client";
import { useEffect, useState } from "react";
import { ManualSender } from "./ManualSender";

const DEFAULT_TEMPLATE = "**{page_name}** posted on Facebook\n\n{message}\n\n{post_url}";
const VARS = ["message", "post_url", "image", "page_name", "created_time", "post_id"];
const SAMPLE: Record<string, string> = {
  message: "We're open late this Friday! Come by for the new menu.",
  post_url: "https://facebook.com/yourpage/posts/123", link: "https://facebook.com/yourpage/posts/123",
  image: "https://example.com/photo.jpg", page_name: "Your Page", created_time: "Friday, 28 November 2026 at 6:30 PM", post_id: "123_456",
};
const render = (t: string) => t.replace(/\{(\w+)\}/g, (_, k) => SAMPLE[k] ?? "");

type Page = { _id: string; pageId: string; pageName: string; channelId: string; enabled: boolean; template: string; useEmbed: boolean; embedColor: string; includeImage: boolean; mentionRoleId?: string; lastError?: string | null };

export function FacebookManager({ guildId }: { guildId: string }) {
  const base = `/api/guilds/${guildId}/fb-pages`;
  const [pages, setPages] = useState<Page[]>([]);
  const [form, setForm] = useState({ pageId: "", accessToken: "", channelId: "", mentionRoleId: "", template: DEFAULT_TEMPLATE, useEmbed: true, embedColor: "#1877f2", includeImage: true });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  async function load() { const r = await fetch(base); if (r.ok) setPages(await r.json()); }
  useEffect(() => { load(); }, []);

  async function add() {
    setBusy(true); setErr("");
    const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error || "Couldn't add the page.");
    setForm({ ...form, pageId: "", accessToken: "" }); load();
  }
  async function patch(id: string, body: object) {
    await fetch(`${base}/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); load();
  }
  async function remove(id: string) {
    if (!confirm("Remove this page? Posts will stop being sent.")) return;
    await fetch(`${base}/${id}`, { method: "DELETE" }); load();
  }
  const upd = (id: string, k: keyof Page, v: any) => setPages((p) => p.map((x) => (x._id === id ? { ...x, [k]: v } : x)));

  return (
    <>
      {pages.map((p) => (
        <section key={p._id} className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
            <h2>{p.pageName} <span className="tag">{p.pageId}</span></h2>
            <label className="check" style={{ margin: 0 }}>
              <input type="checkbox" checked={p.enabled} onChange={(e) => patch(p._id, { enabled: e.target.checked })} />Enabled
            </label>
          </div>
          {p.lastError && <p className="err" role="alert">Last error: {p.lastError}</p>}
          <div className="row">
            <div><label>Channel ID</label><input type="text" value={p.channelId} onChange={(e) => upd(p._id, "channelId", e.target.value)} /></div>
            <div><label>Ping role ID (optional)</label><input type="text" value={p.mentionRoleId ?? ""} onChange={(e) => upd(p._id, "mentionRoleId", e.target.value)} /></div>
            <div><label>Embed colour</label><input type="color" value={p.embedColor} onChange={(e) => upd(p._id, "embedColor", e.target.value)} /></div>
          </div>
          <label className="check"><input type="checkbox" checked={p.useEmbed} onChange={(e) => upd(p._id, "useEmbed", e.target.checked)} />Send as an embed</label>
          <label className="check"><input type="checkbox" checked={p.includeImage} onChange={(e) => upd(p._id, "includeImage", e.target.checked)} />Include the post image</label>
          <label>Message template</label>
          <textarea value={p.template} onChange={(e) => upd(p._id, "template", e.target.value)} />
          <p className="muted">Variables: {VARS.map((v) => `{${v}}`).join("  ")}</p>
          <div className="preview" aria-label="Preview">{render(p.template)}</div>
          <div className="actions">
            <button className="primary" onClick={() => patch(p._id, { channelId: p.channelId, mentionRoleId: p.mentionRoleId ?? "", embedColor: p.embedColor, useEmbed: p.useEmbed, includeImage: p.includeImage, template: p.template })}>Save page</button>
            <button className="danger" onClick={() => remove(p._id)}>Remove page</button>
          </div>
          <ManualSender guildId={guildId} pageId={p._id} defaultChannelId={p.channelId} />
        </section>
      ))}

      <section className="panel">
        <h2>Connect a Facebook Page</h2>
        <div className="row">
          <div><label htmlFor="pid">Facebook Page ID</label><input id="pid" type="text" inputMode="numeric" value={form.pageId} onChange={(e) => setForm({ ...form, pageId: e.target.value.trim() })} /></div>
          <div><label htmlFor="tok">Page access token</label><input id="tok" type="password" autoComplete="off" value={form.accessToken} onChange={(e) => setForm({ ...form, accessToken: e.target.value.trim() })} /></div>
          <div><label htmlFor="ch">Discord channel ID</label><input id="ch" type="text" inputMode="numeric" value={form.channelId} onChange={(e) => setForm({ ...form, channelId: e.target.value.trim() })} /></div>
        </div>
        <label htmlFor="tpl">Message template</label>
        <textarea id="tpl" value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })} />
        <p className="muted">Variables: {VARS.map((v) => `{${v}}`).join("  ")}</p>
        <div className="preview" aria-label="Preview">{render(form.template)}</div>
        <div className="actions">
          <button className="primary" onClick={add} disabled={busy || !form.pageId || !form.accessToken || !form.channelId}>{busy ? "Checking with Facebook…" : "Connect page"}</button>
          {err && <span className="err" role="alert">{err}</span>}
        </div>
        <p className="muted">The token is encrypted before it is stored and is never shown again.</p>
      </section>
    </>
  );
}
