import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, Empty, PageHeader, Pill, ScoreBar, Section, Stat, TableWrap } from "@/components/ui";
import { SKILL_LABEL, fmtDate, pct } from "@/lib/utils";
import { suspicionLevel } from "@/lib/integrity";
import { Sparkline } from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export default async function StudentReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await prisma.user.findUnique({
    where: { id },
    include: { class: true, attempts: { where: { status: { not: "IN_PROGRESS" } }, orderBy: { submittedAt: "asc" }, include: { assignment: { include: { exercise: { select: { skill: true } } } } } } },
  });
  if (!s) notFound();
  const scores = s.attempts.map((a) => pct(a.score, a.maxScore)).filter((x): x is number => x != null);
  const bySkill = new Map<string, number[]>();
  s.attempts.forEach((a) => {
    const p = pct(a.score, a.maxScore);
    if (p == null) return;
    const k = a.assignment.exercise.skill;
    bySkill.set(k, [...(bySkill.get(k) ?? []), p]);
  });
  const bands = s.attempts.map((a) => a.band).filter((b): b is number => b != null);
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

  return (
    <>
      <PageHeader title={s.name} sub={`${s.class?.name ?? "Không lớp"} · @${s.username}`} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Bài đã nộp" value={s.attempts.length} />
        <Stat label="Điểm TB" value={avg(scores) != null ? `${avg(scores)}%` : "—"} />
        <Stat label="Band Writing TB" value={bands.length ? (Math.round(avg(bands)! * 2) / 2).toFixed(1) : "—"} />
        <div className="card p-4"><div className="eyebrow">Xu hướng</div><div className="mt-1"><Sparkline values={scores.slice(-12)} width={140} height={40} /></div></div>
      </div>
      {bySkill.size > 0 && (
        <Section title="Theo kỹ năng">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[...bySkill.entries()].map(([k, v]) => (
              <div key={k} className="card p-4">
                <div className="eyebrow">{SKILL_LABEL[k] ?? k}</div>
                <div className="mt-2"><ScoreBar value={avg(v)} /></div>
                <div className="mt-1 text-xs text-muted">{v.length} bài</div>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section title="Lịch sử làm bài">
        {s.attempts.length === 0 ? (
          <Empty title="Chưa nộp bài nào" />
        ) : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Bài</th><th>Nộp lúc</th><th>Điểm</th><th>Band</th><th>Độ tin cậy</th></tr></thead>
              <tbody>
                {[...s.attempts].reverse().map((a) => {
                  const lv = suspicionLevel(a.suspicion);
                  return (
                    <tr key={a.id}>
                      <td><A href={`/teacher/attempts/${a.id}`}>{a.assignment.title}</A></td>
                      <td className="whitespace-nowrap text-muted">{fmtDate(a.submittedAt)}</td>
                      <td>{a.pendingManual ? <Pill tone="warn">Chờ chấm</Pill> : <ScoreBar value={pct(a.score, a.maxScore)} />}</td>
                      <td className="num">{a.band?.toFixed(1) ?? "—"}</td>
                      <td><Pill tone={lv.tone}>{a.suspicion}</Pill></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Section>
    </>
  );
}
