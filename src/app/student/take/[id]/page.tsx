import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { canSee, sweepExpired, windowState } from "@/lib/access";
import { TestRunner } from "./TestRunner";

export const dynamic = "force-dynamic";

export default async function TakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireStudent();
  const a = await prisma.assignment.findUnique({ where: { id }, include: { exercise: { select: { _count: { select: { questions: true } } } } } });
  if (!a || !(await canSee(s.uid, a))) notFound();
  await sweepExpired({ studentId: s.uid, assignmentId: a.id });
  const attempts = await prisma.attempt.findMany({ where: { assignmentId: a.id, studentId: s.uid } });
  const resuming = attempts.some((t) => t.status === "IN_PROGRESS");
  const st = windowState(a);
  const blocked = !resuming && (st !== "OPEN" || attempts.length >= a.maxAttempts);

  if (blocked) {
    const last = attempts.filter((t) => t.status !== "IN_PROGRESS").at(-1);
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="card p-8">
          <h1 className="text-lg font-semibold">{st === "UPCOMING" ? "Bài chưa mở" : st === "CLOSED" ? "Bài đã hết hạn" : "Bạn đã dùng hết lượt làm bài"}</h1>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/student" className="btn">Về danh sách bài</Link>
            {last && <Link href={`/student/results/${last.id}`} className="btn btn-primary">Xem kết quả</Link>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <TestRunner
      assignmentId={a.id}
      title={a.title}
      studentName={s.name}
      timeLimitMin={a.timeLimitMin}
      questionCount={a.exercise._count.questions}
      rules={{ blockCopyPaste: a.blockCopyPaste, requireFullscreen: a.requireFullscreen, maxViolations: a.maxViolations }}
      resuming={resuming}
    />
  );
}
