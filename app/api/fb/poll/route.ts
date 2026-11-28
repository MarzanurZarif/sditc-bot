import { pollAllPages } from "@/lib/facebook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

// Called every few minutes by the worker (or any cron). Protected by CRON_SECRET.
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const results = await pollAllPages();
  return Response.json({ ok: true, results });
}
