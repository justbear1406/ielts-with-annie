import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, Empty, PageHeader, Pill, ScoreBar, Section, TableWrap } from "@/components/ui";
import { assignmentState, fmtDate, isWriting, pct } from "@/lib/utils";
import { bestPerStudent, durationMin, rank } from "@/lib/reports";
import { crossCheck, suspicionLevel } from "@/lib/integrity";
import { closeAssignment, deleteAssignment } from "../../actions";
import { sweepExpired } from "@/lib/access";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await sweepExpired({ assignmentId: id });
  const a = await prisma.assignment.findUnique({
    where: { id },
    include: {
      class: true,
      exercise: { include: { questions: { orderBy: { order: "asc" } } } },
      attempts: { include: { student: true, results: true }, orderBy: { startedAt: "desc" } },
    },
  });
  if (!a) notFound();
  const students = await prisma.user.findMany({ where: { role: "STUDENT", active: true, ...(a.classId ? { classId: a.classId } : {}) }, orderBy: { name: "asc" } });

  const best = bestPerStudent(a.attempts);
  const ranked = rank(best.map((t) => ({ t, percent: pct(t.score, t.maxScore), minutes: durationMin(t) })));
  const submittedIds = new Set(best.map((b) => b.studentId));
  const inProgress = a.attempts.filter((t) => t.status === "IN_PROGRESS");
  const missing = students.filter((s) => !submittedIds.has(s.id) && !inProgress.some((t) => t.studentId === s.id));
  const avg = ranked.length ? Math.round(ranked.reduce((s, r) => s + (r.percent ?? 0), 0) / ranked.length) : null;

  const qs = a.exercise.questions;
  const itemStats = qs.map((q, i) => {
    const rs = best.flatMap((b) => b.results.filter((r) => r.questionId === q.id));
    const correct = rs.filter((r) => r.correct).length;
    const wrongAnswers = new Map<string, number>();
    rs.filter((r) => r.correct === false && r.response.trim()).forEach((r) => wrongAnswers.set(r.response.trim(), (wrongAnswers.get(r.response.trim()) ?? 0) + 1));
    const topWrong = [...wrongAnswers.entries()].sort((x, y) => y[1] - x[1])[0];
    return { q, i, n: rs.length, rate: rs.length ? Math.round((correct / rs.length) * 100) : null, topWrong };
  });

  const writingIds = new Set(qs.filter((q) => isWriting(q.type)).map((q) => q.id));
  const flags = crossCheck(best.map((b) => ({ studentName: b.student.name, results: b.results.map((r) => ({ questionId: r.questionId, response: r.response, correct: r.correct, writing: writingIds.has(r.questionId) })) })));
  const st = assignmentState(a);
  const hasWriting = writingIds.size > 0;

  return (
    <>
      <PageHeader
        title={a.title}
        sub={`${a.class?.name ?? "Tất cả học viên"} · ${a.dueAt ? `hạn ${fmtDate(a.dueAt)}` : "không có hạn nộp"} · ${a.timeLimitMin ? `${a.timeLimitMin} phút` : "không giới hạn giờ"} · ${a.maxAttempts} lần làm`}
        actions={
          <>
            <Pill tone={st.tone}>{st.label}</Pill>
            <a className="btn" href={`/api/export/assignment/${a.id}`}>Xuất CSV</a>
            {st.label === "Đang mở" && (
              <form action={closeAssignment}>
                <input type="hidden" name="id" value={a.id} />
                <ConfirmButton className="btn" confirm="Đóng bài ngay?">Đóng bài</ConfirmButton>
              </form>
            )}
            <form action={deleteAssignment}>
              <input type="hidden" name="id" value={a.id} />
              <ConfirmButton className="btn btn-danger" confirm="Xoá cả kết quả?">Xoá</ConfirmButton>
            </form>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card p-4"><div className="eyebrow">Đã nộp</div><div className="num font-display text-2xl font-semibold">{best.length}<span className="text-base text-muted">/{students.length}</span></div></div>
        <div className="card p-4"><div className="eyebrow">Điểm trung bình</div><div className="num font-display text-2xl font-semibold">{avg != null ? `${avg}%` : "—"}</div></div>
        <div className="card p-4"><div className="eyebrow">Đang làm</div><div className="num font-display text-2xl font-semibold">{inProgress.length}</div></div>
        <div className="card p-4"><div className="eyebrow">Nghi vấn</div><div className="num font-display text-2xl font-semibold">{best.filter((b) => b.suspicion >= 20).length + flags.length}</div></div>
      </div>

      <Section title="Bảng xếp hạng">
        {ranked.length === 0 ? (
          <Empty title="Chưa có ai nộp bài" />
        ) : (
          <TableWrap>
            <table className="tbl">
              <thead>
                <tr><th>#</th><th>Học viên</th><th>Điểm</th>{hasWriting && <th>Band Writing</th>}<th>Thời gian</th><th>Rời màn hình</th><th>Độ tin cậy</th><th></th></tr>
              </thead>
              <tbody>
                {ranked.map(({ t, percent, minutes, rank: r }) => {
                  const lv = suspicionLevel(t.suspicion);
                  return (
                    <tr key={t.id}>
                      <td className="num font-semibold">{r}</td>
                      <td className="font-medium">{t.student.name}</td>
                      <td>{t.pendingManual && !hasWriting ? <Pill tone="warn">Chờ chấm</Pill> : <ScoreBar value={percent} />}<div className="num text-xs text-muted">{t.score?.toFixed(1)}/{t.maxScore}</div></td>
                      {hasWriting && <td>{t.pendingManual ? <Pill tone="warn">Chờ chấm</Pill> : t.band != null ? <b className="num">{t.band.toFixed(1)}</b> : "—"}</td>}
                      <td className="num whitespace-nowrap">{minutes} ph{t.submitReason === "TIMEOUT" && <div className="text-xs text-warn">Hết giờ</div>}{t.submitReason === "VIOLATIONS" && <div className="text-xs text-bad">Bị tự nộp</div>}</td>
                      <td className="num">{t.violations}</td>
                      <td><Pill tone={lv.tone}>{lv.label} · {t.suspicion}</Pill></td>
                      <td><A href={`/teacher/attempts/${t.id}`}>Xem bài</A></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Section>

      {flags.length > 0 && (
        <Section title="So sánh chéo – nghi chép bài của nhau">
          <div className="card divide-y divide-line">
            {flags.map((f, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span><b>{f.a}</b> ↔ <b>{f.b}</b></span>
                <span className="flex items-center gap-2">
                  <span className="text-muted">{f.detail}</span>
                  <Pill tone={f.kind === "WRITING" ? "bad" : "warn"}>{f.kind === "WRITING" ? "Bài viết giống nhau" : "Sai giống nhau"}</Pill>
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Chưa nộp">
          {missing.length === 0 && inProgress.length === 0 ? (
            <Empty title="Tất cả đã nộp" />
          ) : (
            <div className="card divide-y divide-line text-sm">
              {inProgress.map((t) => (
                <div key={t.id} className="flex justify-between px-4 py-2.5"><span>{t.student.name}</span><Pill tone="info">Đang làm · bắt đầu {fmtDate(t.startedAt)}</Pill></div>
              ))}
              {missing.map((s) => (
                <div key={s.id} className="flex justify-between px-4 py-2.5"><span>{s.name}</span><Pill>Chưa làm</Pill></div>
              ))}
            </div>
          )}
        </Section>
        <Section title="Phân tích từng câu">
          {best.length === 0 ? (
            <Empty title="Chưa có dữ liệu" />
          ) : (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>Câu</th><th>Tỉ lệ đúng</th><th>Sai phổ biến</th></tr></thead>
                <tbody>
                  {itemStats.filter((s) => !isWriting(s.q.type)).sort((x, y) => (x.rate ?? 101) - (y.rate ?? 101)).map((s) => (
                    <tr key={s.q.id}>
                      <td className="max-w-[16rem]"><span className="num font-semibold">{s.i + 1}.</span> <span className="line-clamp-2">{s.q.prompt}</span></td>
                      <td><ScoreBar value={s.rate} /></td>
                      <td className="text-muted">{s.topWrong ? `“${s.topWrong[0]}” (${s.topWrong[1]})` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Section>
      </div>
    </>
  );
}
