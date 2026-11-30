import { prisma } from "@/lib/db";
import { A, Empty, LinkBtn, PageHeader, Pill, ScoreBar, Section, Stat, TableWrap } from "@/components/ui";
import { fmtDate, pct } from "@/lib/utils";
import { suspicionLevel } from "@/lib/integrity";
import { aiEnabled } from "@/lib/ai";
import { sweepExpired } from "@/lib/access";

export const dynamic = "force-dynamic";

export default async function TeacherHome() {
  await sweepExpired();
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const [students, openAssignments, weekSubs, pending, recent, flagged] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT", active: true } }),
    prisma.assignment.count({ where: { OR: [{ dueAt: null }, { dueAt: { gt: new Date() } }] } }),
    prisma.attempt.findMany({ where: { submittedAt: { gte: weekAgo } }, select: { score: true, maxScore: true } }),
    prisma.attempt.count({ where: { pendingManual: true, status: "SUBMITTED" } }),
    prisma.attempt.findMany({
      where: { status: { not: "IN_PROGRESS" } },
      orderBy: { submittedAt: "desc" },
      take: 10,
      include: { student: true, assignment: true },
    }),
    prisma.attempt.findMany({
      where: { suspicion: { gte: 20 }, submittedAt: { gte: new Date(Date.now() - 14 * 864e5) } },
      orderBy: { suspicion: "desc" },
      take: 6,
      include: { student: true, assignment: true },
    }),
  ]);
  const avg = weekSubs.length ? Math.round(weekSubs.reduce((s, a) => s + (pct(a.score, a.maxScore) ?? 0), 0) / weekSubs.length) : null;

  return (
    <>
      <PageHeader title="Tổng quan" sub="Tình hình lớp học trong tuần này." actions={<LinkBtn href="/teacher/assignments/new" primary>+ Giao bài mới</LinkBtn>} />
      {!aiEnabled() && (
        <div className="mb-6 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">
          Chấm Writing bằng AI và tạo câu hỏi từ tài liệu đang tắt. Thêm <code>ANTHROPIC_API_KEY</code> vào file <code>.env</code> để bật. Bài Writing vẫn chấm tay được.
        </div>
      )}
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Học viên" value={students} />
        <Stat label="Bài đang mở" value={openAssignments} />
        <Stat label="Lượt nộp 7 ngày" value={weekSubs.length} hint={avg != null ? `Điểm TB ${avg}%` : undefined} />
        <Stat label="Chờ chấm" value={pending} hint="Bài Writing chưa có điểm" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Section title="Bài nộp gần đây">
          {recent.length === 0 ? (
            <Empty title="Chưa có bài nộp">Giao bài cho học viên ở mục “Giao bài & kết quả”.</Empty>
          ) : (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>Học viên</th><th>Bài</th><th>Điểm</th><th>Nộp lúc</th></tr></thead>
                <tbody>
                  {recent.map((a) => (
                    <tr key={a.id}>
                      <td><A href={`/teacher/attempts/${a.id}`}>{a.student.name}</A></td>
                      <td className="max-w-[14rem] truncate">{a.assignment.title}</td>
                      <td>{a.pendingManual ? <Pill tone="warn">Chờ chấm</Pill> : <ScoreBar value={pct(a.score, a.maxScore)} />}</td>
                      <td className="whitespace-nowrap text-muted">{fmtDate(a.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Section>
        <Section title="Cảnh báo gian lận (14 ngày)">
          {flagged.length === 0 ? (
            <Empty title="Không có bài đáng ngờ" />
          ) : (
            <div className="card divide-y divide-line">
              {flagged.map((a) => {
                const lv = suspicionLevel(a.suspicion);
                return (
                  <a key={a.id} href={`/teacher/attempts/${a.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sunken">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{a.student.name}</div>
                      <div className="truncate text-xs text-muted">{a.assignment.title} · {a.violations} lần rời màn hình</div>
                    </div>
                    <Pill tone={lv.tone}>{a.suspicion}</Pill>
                  </a>
                );
              })}
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
