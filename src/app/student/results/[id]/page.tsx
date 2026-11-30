import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { Pill, ScoreBar } from "@/components/ui";
import { QTYPE_LABEL, fmtDate, isWriting, pct, wordCount } from "@/lib/utils";
import { asArr } from "@/lib/grading";
import { WritingFeedback } from "@/components/WritingFeedback";
import { AutoRefresh } from "./AutoRefresh";
import { kickStaleGrading } from "@/lib/kick";

export const dynamic = "force-dynamic";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireStudent();
  const t = await prisma.attempt.findUnique({
    where: { id },
    include: { assignment: { include: { exercise: { include: { questions: true } } } }, results: true },
  });
  if (!t || t.studentId !== s.uid || t.status === "IN_PROGRESS") notFound();
  kickStaleGrading(t);

  const a = t.assignment;
  // Answer keys stay hidden until the deadline so they cannot be passed to classmates.
  const keysVisible = a.showAnswers && (!a.dueAt || a.dueAt < new Date());
  const qMap = new Map(a.exercise.questions.map((q) => [q.id, q]));
  const resMap = new Map(t.results.map((r) => [r.questionId, r]));
  const order = (t.questionOrder as string[]).filter((q) => qMap.has(q));
  const objective = t.results.filter((r) => !isWriting(qMap.get(r.questionId)?.type ?? ""));
  const correct = objective.filter((r) => r.correct).length;

  return (
    <div className="mx-auto max-w-3xl">
      <AutoRefresh active={t.pendingManual} />
      <Link href="/student" className="text-sm text-muted hover:text-ink">← Bài tập của tôi</Link>
      <div className="card mt-3 p-6">
        <div className="eyebrow">Kết quả</div>
        <h1 className="mt-1 text-2xl font-semibold">{a.title}</h1>
        <div className="mt-1 text-sm text-muted">Nộp lúc {fmtDate(t.submittedAt)}{t.submitReason === "TIMEOUT" && " · tự nộp khi hết giờ"}{t.submitReason === "VIOLATIONS" && " · tự nộp do rời màn hình quá nhiều"}</div>
        <div className="mt-5 flex flex-wrap items-end gap-8">
          {objective.length > 0 && (
            <div>
              <div className="eyebrow">Câu đúng</div>
              <div className="num font-display text-4xl font-bold">{correct}<span className="text-xl text-muted">/{objective.length}</span></div>
            </div>
          )}
          {t.band != null && (
            <div>
              <div className="eyebrow">Band Writing</div>
              <div className="num font-display text-4xl font-bold text-accent">{t.band.toFixed(1)}</div>
            </div>
          )}
          <div className="min-w-[10rem]">
            <div className="eyebrow mb-1">Tổng điểm</div>
            {t.pendingManual ? <Pill tone="warn">Bài Writing đang được chấm…</Pill> : <ScoreBar value={pct(t.score, t.maxScore)} />}
          </div>
        </div>
        {!keysVisible && a.showAnswers && <p className="mt-4 rounded-lg bg-sunken px-3 py-2 text-sm text-muted">Đáp án chi tiết sẽ hiện sau hạn nộp ({fmtDate(a.dueAt)}).</p>}
      </div>

      <div className="mt-6 space-y-3">
        {order.map((qid, i) => {
          const q = qMap.get(qid)!;
          const r = resMap.get(qid);
          const writing = isWriting(q.type);
          return (
            <div key={qid} className="card p-5">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                <span className="num font-semibold text-muted">Câu {i + 1}</span>
                <span className="text-muted">{QTYPE_LABEL[q.type]}</span>
                {!writing && r && (r.correct ? <Pill tone="ok">Đúng</Pill> : <Pill tone="bad">Sai</Pill>)}
              </div>
              <div className="whitespace-pre-wrap text-sm">{q.prompt}</div>
              {writing ? (
                <>
                  <div className="mt-3 whitespace-pre-wrap rounded-lg border border-line p-3 text-sm leading-relaxed">{r?.response || <i className="text-muted">(bỏ trống)</i>}</div>
                  <div className="mt-1 text-xs text-muted">{wordCount(r?.response ?? "")} từ</div>
                  <WritingFeedback fb={r?.feedback as never} gradedBy={r?.gradedBy ?? ""} />
                  {keysVisible && q.explanation && <div className="mt-3 rounded-lg bg-sunken p-3 text-sm"><b>Ghi chú / bài mẫu:</b> <span className="whitespace-pre-wrap">{q.explanation}</span></div>}
                </>
              ) : (
                <div className="mt-2 space-y-1 text-sm">
                  <div>Bạn trả lời: <b className={r?.correct ? "text-ok" : "text-bad"}>{r?.response || "(bỏ trống)"}</b></div>
                  {keysVisible && !r?.correct && <div>Đáp án: <b className="text-ok">{asArr(q.answer).join(" / ")}</b></div>}
                  {keysVisible && q.explanation && <div className="text-muted">{q.explanation}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
