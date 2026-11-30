import { runScheduledWork } from "@/lib/automation";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Daily job (Vercel Cron, see vercel.json). Safe to call more often: each rule runs at most once a day.
 * If CRON_SECRET is set, the caller must send "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const log = await runScheduledWork();
  return Response.json({ ok: true, at: new Date(), log });
}
