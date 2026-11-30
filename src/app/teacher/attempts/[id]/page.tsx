import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, PageHeader, Pill, ScoreBar, Section } from "@/components/ui";
import { QTYPE_LABEL, fmtDate, isWriting, pct, wordCount } from "@/lib/utils";
import { asArr } from "@/lib/grading";
import { EVENT_LABEL, suspicionLevel } from "@/lib/integrity";
import { durationMin } from "@/lib/reports";
import { aiEnabled } from "@/lib/ai";
import { gradeWritingManually, overridePoints, rerunAi, resetAttempt } from "../../actions";
import { WritingFeedback } from "@/components/WritingFeedback";
import { kickStaleGrading } from "@/lib/kick";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

const BANDS = Array.from({ length: 19 }, (_, i) => i / 2);

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await prisma.attempt.findUnique({
    where: { id },
    include: { student: true, assignment: { include: { exercise: { include: { questions: true } } } }, results: true, events: { orderBy: { at: "asc" } } },
  });
  if (!t) notFound();
  kickStaleGrading(t);
  const qMap = new Map(t.assignment.exercise.questions.map((q) => [q.id, q]));
  const order = (t.questionOrder as string[]).filter((qid) => qMap.has(qid));
  const resMap = new Map(t.results.map((r) => [r.questionId, r]));
  const lv = suspicionLevel(t.suspicion);
  const eventCounts = t.events.reduce<Record<string, number>>((m, e) => ((m[e.type] = (m[e.type] ?? 0) + 1), m), {});

  return (
    <>
      <PageHeader
        title={t.student.name}
        sub={`${t.assignment.title} · nộp ${fmtDate(t.submittedAt)} · ${durationMin(t) ?? "?"} phút`}
        actions={
          <>
            <A href={`/teacher/assignments/${t.assignmentId}`} className="btn">← Kết quả bài</A>
            {aiEnabled() && t.results.some((r) => isWriting(qMap.get(r.questionId)?.type ?? "")) && (
              <form action={rerunAi}>
                <input type="hidden" name="attemptId" value={t.id} />
                <SubmitButton className="btn" pending="Đã gửi AI…">Chấm lại bằng AI</SubmitButton>
              </form>
            )}
            <form action={resetAttempt}>
              <input type="hidden" name="attemptId" value={t.id} />
              <ConfirmButton className="btn btn-danger" confirm="Xoá để HV làm lại?">Cho làm lại</ConfirmButton>
            </form>
          </>
        }
      />
      <div className="mb-6 grid gap-3 md:grid-cols-[1fr_1fr_1.4fr]">
        <div className="card p-4">
          <div className="eyebrow">Điểm</div>
          <div className="mt-1"><ScoreBar value={pct(t.score, t.maxScore)} /></div>
          <div className="num mt-1 text-sm text-muted">{t.score?.toFixed(1) ?? "—"} / {t.maxScore ?? "—"}{t.band != null && ` · Writing ${t.band.toFixed(1)}`}</div>
          {t.pendingManual && <div className="mt-2"><Pill tone="warn">Còn câu Writing chờ chấm</Pill></div>}
        </div>
        <div className="card p-4">
          <div className="eyebrow">Độ tin cậy</div>
          <div className="mt-1"><Pill tone={lv.tone}>{lv.label} · {t.suspicion}/100</Pill></div>
          <div className="mt-2 text-xs text-muted">IP {t.ip ?? "?"}<br />{t.userAgent?.slice(0, 80)}</div>
        </div>
        <div className="card p-4">
          <div className="eyebrow mb-1">Nhật ký giám sát</div>
          {t.events.length === 0 ? (
            <div className="text-sm text-ok">Không ghi nhận hành vi bất thường.</div>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap gap-1">
                {Object.entries(eventCounts).map(([k, v]) => <Pill key={k} tone="warn">{EVENT_LABEL[k] ?? k} × {v}</Pill>)}
              </div>
              <details className="text-xs text-muted">
                <summary className="cursor-pointer">Chi tiết theo thời gian ({t.events.length})</summary>
                <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">
                  {t.events.map((e) => (
                    <li key={e.id} className="num">{new Date(e.at).toLocaleTimeString("vi-VN")} — {EVENT_LABEL[e.type] ?? e.type}{e.detail ? `: ${e.detail}` : ""}</li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      </div>

      <Section title="Bài làm">
        <div className="space-y-3">
          {order.map((qid, i) => {
            const q = qMap.get(qid)!;
            const r = resMap.get(qid);
            const answer = asArr(q.answer);
            const writing = isWriting(q.type);
            return (
              <div key={qid} className="card p-4">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="num font-semibold text-muted">Câu {i + 1}</span>
                  <Pill tone="info">{QTYPE_LABEL[q.type]}</Pill>
                  {!writing && r && (r.correct ? <Pill tone="ok">Đúng</Pill> : <Pill tone="bad">Sai</Pill>)}
                  {r?.gradedBy === "TUTOR" && <Pill>GV đã sửa</Pill>}
                  <span className="num text-muted">{r?.points.toFixed(1) ?? 0}/{q.points} điểm</span>
                </div>
                <div className="whitespace-pre-wrap text-sm">{q.prompt}</div>
                {writing ? (
                  <>
                    <div className="mt-3 whitespace-pre-wrap rounded-lg border border-line p-3 text-sm leading-relaxed">{r?.response || <i className="text-muted">(bỏ trống)</i>}</div>
                    <div className="mt-1 text-xs text-muted">{wordCount(r?.response ?? "")} từ{q.minWords ? ` / tối thiểu ${q.minWords}` : ""}</div>
                    {r?.gradedBy === "PENDING" && <div className="mt-2"><Pill tone="warn">{aiEnabled() ? "AI đang chấm… tải lại trang sau ít phút" : "Chờ giáo viên chấm"}</Pill></div>}
                    <WritingFeedback fb={r?.feedback as never} gradedBy={r?.gradedBy ?? ""} />
                    {r && (
                      <details className="mt-3" open={r.gradedBy === "PENDING" && !aiEnabled()}>
                        <summary className="cursor-pointer text-sm font-semibold text-accent">Chấm / sửa điểm thủ công</summary>
                        <form action={gradeWritingManually} className="mt-3 space-y-3">
                          <input type="hidden" name="resultId" value={r.id} />
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {[["task_response", "TA/TR"], ["coherence_cohesion", "CC"], ["lexical_resource", "LR"], ["grammatical_range_accuracy", "GRA"]].map(([k, l]) => (
                              <div key={k}>
                                <label className="label" htmlFor={`${r.id}-${k}`}>{l}</label>
                                <select id={`${r.id}-${k}`} name={k} className="select" defaultValue={String((r.feedback as Record<string, number> | null)?.[k] ?? 6)}>
                                  {BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
                                </select>
                              </div>
                            ))}
                          </div>
                          <textarea name="tutorNote" rows={3} className="textarea" placeholder="Nhận xét của giáo viên (học viên sẽ thấy)" defaultValue={(r.feedback as { tutorNote?: string } | null)?.tutorNote ?? ""} />
                          <label className="flex items-start gap-2 text-sm">
                            <input type="checkbox" name="saveSample" defaultChecked={r.gradedBy === "AI"} className="mt-1" />
                            <span>Lưu làm bài mẫu để AI học cách chấm này (dùng nhận xét ở trên)</span>
                          </label>
                          <SubmitButton pending="Đang lưu…">Lưu điểm</SubmitButton>
                        </form>
                      </details>
                    )}
                  </>
                ) : (
                  <div className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                    <div>Trả lời: <b className={r?.correct ? "text-ok" : "text-bad"}>{r?.response || "(bỏ trống)"}</b></div>
                    <div>Đáp án: <b>{answer.join(" / ")}</b></div>
                    {r && (
                      <form action={overridePoints} className="sm:col-span-2">
                        <input type="hidden" name="resultId" value={r.id} />
                        <input type="hidden" name="correct" value={r.correct ? "0" : "1"} />
                        <button className="btn btn-sm mt-1">{r.correct ? "Đổi thành Sai" : "Chấp nhận là Đúng"}</button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}
