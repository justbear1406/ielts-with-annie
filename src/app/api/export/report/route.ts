import { getSession } from "@/lib/auth";
import { leaderboard } from "@/lib/leaderboard";
import { csv } from "@/lib/reports";

export async function GET(req: Request) {
  const s = await getSession();
  if (s?.role !== "TUTOR") return new Response("Forbidden", { status: 403 });
  const u = new URL(req.url);
  const days = u.searchParams.get("days");
  const rows = await leaderboard({ classId: u.searchParams.get("class") || undefined, sinceDays: days ? Number(days) : undefined });
  const body = csv([
    ["Hạng", "Học viên", "Lớp", "Đã làm", "Được giao", "Điểm TB %", "Band Writing TB", "Số bài nghi vấn cao"],
    ...rows.map((r) => [r.rank, r.name, r.className, r.done, r.assigned, r.avg, r.band, r.flags]),
  ]);
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="xep-hang.csv"' } });
}
