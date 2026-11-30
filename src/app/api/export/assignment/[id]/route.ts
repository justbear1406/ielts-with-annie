import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { bestPerStudent, csv, durationMin, rank } from "@/lib/reports";
import { fmtDate, pct } from "@/lib/utils";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (s?.role !== "TUTOR") return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const a = await prisma.assignment.findUnique({ where: { id }, include: { attempts: { include: { student: { include: { class: true } } } } } });
  if (!a) return new Response("Not found", { status: 404 });
  const ranked = rank(bestPerStudent(a.attempts).map((t) => ({ t, percent: pct(t.score, t.maxScore), minutes: durationMin(t) })));
  const body = csv([
    ["Hạng", "Học viên", "Tên đăng nhập", "Lớp", "Điểm", "Tối đa", "%", "Band Writing", "Phút", "Rời màn hình", "Điểm nghi vấn", "Nộp lúc", "Cách nộp"],
    ...ranked.map((r) => [r.rank, r.t.student.name, r.t.student.username, r.t.student.class?.name, r.t.score, r.t.maxScore, r.percent, r.t.band, r.minutes, r.t.violations, r.t.suspicion, fmtDate(r.t.submittedAt), r.t.submitReason]),
  ]);
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ket-qua-${a.id}.csv"` },
  });
}
