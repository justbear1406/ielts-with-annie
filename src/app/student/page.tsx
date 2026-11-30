import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { sweepExpired, windowState } from "@/lib/access";
import { Empty, PageHeader, Pill, ScoreBar, Section } from "@/components/ui";
import { SKILL_LABEL, fmtDate, pct } from "@/lib/utils";
import { bestPerStudent } from "@/lib/reports";

export const dynamic = "force-dynamic";

export default async function StudentHome() {
  const s = await requireStudent();
  await sweepExpired({ studentId: s.uid });
  const me = await prisma.user.findUniqueOrThrow({ where: { id: s.uid } });
  const assignments = await prisma.assignment.findMany({
    where: { OR: [{ classId: null }, ...(me.classId ? [{ classId: me.classId }] : [])] },
    orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    include: { exercise: { select: { skill: true, _count: { select: { questions: true } } } }, attempts: { where: { studentId: s.uid } } },
  });

  const todo: typeof assignments = [];
  const finished: typeof assignments = [];
  const upcoming: typeof assignments = [];
  const missed: typeof assignments = [];
  for (const a of assignments) {
    const st = windowState(a);
    const inProg = a.attempts.some((t) => t.status === "IN_PROGRESS");
    const doneCount = a.attempts.filter((t) => t.status !== "IN_PROGRESS").length;
    if (st === "UPCOMING") upcoming.push(a);
    else if (inProg || (st === "OPEN" && doneCount < a.maxAttempts && doneCount === 0)) todo.push(a);
    else if (doneCount > 0) finished.push(a);
    else missed.push(a);
  }

  return (
    <>
      <PageHeader title={`Chào ${s.name.split(" ").slice(-1)[0]}!`} sub="Các bài giáo viên đã giao cho bạn." />
      <Section title={`Cần làm (${todo.length})`}>
        {todo.length === 0 ? (
          <Empty title="Bạn đã làm hết bài được giao" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {todo.map((a) => {
              const inProg = a.attempts.some((t) => t.status === "IN_PROGRESS");
              const soon = a.dueAt && a.dueAt.getTime() - Date.now() < 864e5;
              return (
                <div key={a.id} className="card flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{a.title}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {SKILL_LABEL[a.exercise.skill]} · {a.exercise._count.questions} câu · {a.timeLimitMin ? `${a.timeLimitMin} phút` : "không giới hạn giờ"}
                      </div>
                    </div>
                    {inProg && <Pill tone="info">Đang làm dở</Pill>}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs ${soon ? "font-semibold text-bad" : "text-muted"}`}>Hạn: {fmtDate(a.dueAt)}</span>
                    <Link href={`/student/take/${a.id}`} className="btn btn-primary btn-sm">{inProg ? "Tiếp tục" : "Làm bài"}</Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Đã hoàn thành">
        {finished.length === 0 ? (
          <Empty title="Chưa có bài nào hoàn thành" />
        ) : (
          <div className="card divide-y divide-line">
            {finished.map((a) => {
              const best = bestPerStudent(a.attempts)[0];
              const left = a.maxAttempts - a.attempts.length;
              return (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/student/results/${best.id}`} className="font-medium text-accent hover:underline">{a.title}</Link>
                    <div className="text-xs text-muted">Nộp {fmtDate(best.submittedAt)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    {best.pendingManual ? <Pill tone="warn">Đang chấm</Pill> : <ScoreBar value={pct(best.score, best.maxScore)} />}
                    {best.band != null && <Pill tone="info">Band {best.band.toFixed(1)}</Pill>}
                    {left > 0 && windowState(a) === "OPEN" && <Link href={`/student/take/${a.id}`} className="btn btn-sm">Làm lại ({left})</Link>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {(upcoming.length > 0 || missed.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          {upcoming.length > 0 && (
            <Section title="Sắp mở">
              <div className="card divide-y divide-line text-sm">
                {upcoming.map((a) => <div key={a.id} className="flex justify-between px-4 py-2.5"><span>{a.title}</span><span className="text-muted">{fmtDate(a.openAt)}</span></div>)}
              </div>
            </Section>
          )}
          {missed.length > 0 && (
            <Section title="Đã quá hạn">
              <div className="card divide-y divide-line text-sm">
                {missed.map((a) => <div key={a.id} className="flex justify-between px-4 py-2.5"><span>{a.title}</span><Pill tone="bad">Không nộp</Pill></div>)}
              </div>
            </Section>
          )}
        </div>
      )}
    </>
  );
}
