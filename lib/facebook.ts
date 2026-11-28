import { getDb } from "./mongodb";
import { decrypt } from "./crypto";
import { bot } from "./discord";

const GRAPH = "https://graph.facebook.com/v21.0";

export type FbPage = {
  _id: any;
  guildId: string;
  pageId: string;
  pageName: string;
  accessTokenEnc: string;
  channelId: string;
  enabled: boolean;
  template: string;
  useEmbed: boolean;
  embedColor: string;
  includeImage: boolean;
  mentionRoleId?: string;
  lastPostTime?: string; // ISO time of the newest post already handled
  lastError?: string | null;
  sentPostIds?: string[]; // recent post IDs already sent (auto or manual), used to avoid duplicates
};

export const DEFAULT_TEMPLATE = "**{page_name}** posted on Facebook\n\n{message}\n\n{post_url}";

export type FbPost = {
  id: string;
  message?: string;
  story?: string;
  created_time: string;
  permalink_url?: string;
  full_picture?: string;
};

export function renderTemplate(tpl: string, post: FbPost, page: { pageName: string }) {
  const vars: Record<string, string> = {
    message: post.message || post.story || "",
    link: post.permalink_url || "",
    post_url: post.permalink_url || "",
    image: post.full_picture || "",
    page_name: page.pageName,
    created_time: `<t:${Math.floor(new Date(post.created_time).getTime() / 1000)}:F>`,
    post_id: post.id,
  };
  return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "").trim().slice(0, 4000);
}

export async function fetchPageInfo(pageId: string, token: string) {
  const res = await fetch(`${GRAPH}/${pageId}?fields=name&access_token=${encodeURIComponent(token)}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || "Facebook rejected the Page ID or token");
  return json as { id: string; name: string };
}

export async function fetchRecentPosts(pageId: string, token: string, limit = 5): Promise<FbPost[]> {
  const fields = "id,message,story,created_time,permalink_url,full_picture";
  const res = await fetch(
    `${GRAPH}/${pageId}/posts?fields=${fields}&limit=${limit}&access_token=${encodeURIComponent(token)}`,
    { cache: "no-store" }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || "Graph API error");
  return json.data as FbPost[];
}

export async function postToDiscord(page: FbPage, post: FbPost) {
  const content = renderTemplate(page.template || DEFAULT_TEMPLATE, post, page);
  const mention = page.mentionRoleId ? `<@&${page.mentionRoleId}>` : "";
  const body: any = { allowed_mentions: { roles: page.mentionRoleId ? [page.mentionRoleId] : [] } };

  if (page.useEmbed) {
    body.content = mention || undefined;
    body.embeds = [
      {
        description: content.slice(0, 4000),
        color: parseInt((page.embedColor || "#1877f2").replace("#", ""), 16),
        url: post.permalink_url,
        timestamp: post.created_time,
        image: page.includeImage && post.full_picture ? { url: post.full_picture } : undefined,
        footer: { text: page.pageName },
      },
    ];
  } else {
    body.content = `${mention} ${content}`.trim().slice(0, 2000);
    if (page.includeImage && post.full_picture) body.embeds = [{ image: { url: post.full_picture } }];
  }
  await bot(`/channels/${page.channelId}/messages`, { method: "POST", body: JSON.stringify(body) });
}

/** Polls every enabled page. Safe to call repeatedly: dedupes by created_time. */
export async function pollAllPages() {
  const db = await getDb();
  const col = db.collection<FbPage>("fb_pages");
  const pages = await col.find({ enabled: true }).toArray();

  return Promise.all(
    pages.map(async (page) => {
      try {
        const token = decrypt(page.accessTokenEnc);
        const posts = (await fetchRecentPosts(page.pageId, token)).sort(
          (a, b) => +new Date(a.created_time) - +new Date(b.created_time)
        );
        if (!posts.length) return { page: page.pageName, posted: 0 };

        // First run: remember the newest post instead of flooding the channel with old ones.
        if (!page.lastPostTime) {
          await col.updateOne({ _id: page._id }, { $set: { lastPostTime: posts[posts.length - 1].created_time } });
          return { page: page.pageName, posted: 0, initialised: true };
        }

        const fresh = posts.filter((p) => +new Date(p.created_time) > +new Date(page.lastPostTime!));
        let posted = 0;
        for (const p of fresh) {
          // Skip posts that were already sent manually from the dashboard.
          if (!page.sentPostIds?.includes(p.id)) {
            await postToDiscord(page, p);
            posted++;
          }
          await col.updateOne(
            { _id: page._id },
            {
              $set: { lastPostTime: p.created_time, lastError: null },
              $push: { sentPostIds: { $each: [p.id], $slice: -100 } },
            } as any
          );
        }
        return { page: page.pageName, posted };
      } catch (e: any) {
        await col.updateOne({ _id: page._id }, { $set: { lastError: String(e.message).slice(0, 300) } });
        return { page: page.pageName, error: e.message };
      }
    })
  );
}
