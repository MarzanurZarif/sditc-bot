"use client";
import { useState } from "react";

type Post = {
  id: string; message: string; created_time: string;
  permalink_url: string | null; full_picture: string | null; alreadySent: boolean;
};

export function ManualSender({ guildId, pageId, defaultChannelId }: { guildId: string; pageId: string; defaultChannelId: string }) {
  const url = `/api/guilds/${guildId}/fb-pages/${pageId}/posts`;
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [channelId, setChannelId] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    setLoading(true); setStatus(null);
    const r = await fetch(url);
    const j = await r.json().catch(() => ({}));
    setLoading(false);
    if (!r.ok) return setStatus({ ok: false, text: j.error || "Couldn't load posts." });
    setPosts(j);
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && posts === null) await load();
  }

  async function send(post: Post) {
    if (post.alreadySent && !confirm("This post was already sent. Send it again?")) return;
    setSendingId(post.id); setStatus(null);
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id, channelId: channelId.trim() || undefined }),
    });
    const j = await r.json().catch(() => ({}));
    setSendingId(null);
    if (!r.ok) return setStatus({ ok: false, text: j.error || "Couldn't send the post." });
    setPosts((p) => p && p.map((x) => (x.id === post.id ? { ...x, alreadySent: true } : x)));
    setStatus({ ok: true, text: `Sent to <#${j.channelId}>`.replace(/<#(\d+)>/, "channel $1") + "." });
  }

  return (
    <div style={{ marginTop: "1.2rem", borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
      <button onClick={toggle} aria-expanded={open}>{open ? "Hide manual sender" : "Send a post manually"}</button>

      {open && (
        <div style={{ marginTop: ".8rem" }}>
          <div className="row" style={{ alignItems: "end" }}>
            <div>
              <label htmlFor={`ch-${pageId}`}>Send to channel ID</label>
              <input id={`ch-${pageId}`} type="text" inputMode="numeric" placeholder={`${defaultChannelId} (page default)`}
                value={channelId} onChange={(e) => setChannelId(e.target.value)} />
            </div>
            <div><button onClick={load} disabled={loading}>{loading ? "Loading…" : "Reload posts"}</button></div>
          </div>
          <p className="muted">Uses this page's saved template and style. Save any template changes first.</p>

          {status && <p className={status.ok ? "ok" : "err"} role="status">{status.text}</p>}
          {loading && posts === null && <p className="muted">Fetching the latest posts from Facebook…</p>}
          {posts && posts.length === 0 && <p>This Page has no posts available.</p>}

          {posts && posts.map((p) => (
            <div key={p.id} className="panel" style={{ display: "flex", gap: ".9rem", alignItems: "flex-start", marginBottom: ".6rem" }}>
              {p.full_picture && (
                <img src={p.full_picture} alt="" width={84} height={84} style={{ objectFit: "cover", borderRadius: 6, flex: "none" }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="muted">
                  {new Date(p.created_time).toLocaleString()}{" "}
                  {p.alreadySent && <span className="tag">Already sent</span>}
                </div>
                <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {p.message || <em className="muted">No text (photo, link or story)</em>}
                </div>
                {p.permalink_url && <a className="muted" href={p.permalink_url} target="_blank" rel="noreferrer">View on Facebook</a>}
              </div>
              <button className="primary" onClick={() => send(p)} disabled={sendingId !== null}>
                {sendingId === p.id ? "Sending…" : "Send"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
