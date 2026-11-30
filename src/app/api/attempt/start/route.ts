import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { attemptDeadline, canSee, sweepExpired, windowState } from "@/lib/access";
import { clientIp, json } from "@/lib/attemptApi";
import { asArr } from "@/lib/grading";
import { shuffle } from "@/lib/utils";

/** Starts (or resumes) an attempt. Never returns answer keys. */
export async function POST(req: Request) {
  const s = await getSession();
  if (!s || s.role !== "STUDENT") return json({ error: "Bạn cần đăng nhập." }, 401);
  const { assignmentId } = await req.json().catch(() => ({}));
  const a = await prisma.assignment.findUnique({ where: { id: String(assignmentId) }, include: { exercise: { include: { questions: { orderBy: { order: "asc" } } } } } });
  if (!a || !(await canSee(s.uid, a))) return json({ error: "Không tìm thấy bài." }, 404);

  await sweepExpired({ studentId: s.uid, assignmentId: a.id });
  const sessionKey = randomBytes(16).toString("hex");
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");

  let attempt = await prisma.attempt.findFirst({ where: { assignmentId: a.id, studentId: s.uid, status: "IN_PROGRESS" } });
  if (attempt) {
    // Resuming: the newest tab takes over, the old one gets locked on its next save.
    await prisma.attemptEvent.create({ data: { attemptId: attempt.id, type: "MULTI_SESSION", detail: `Mở lại bài${ip && ip !== attempt.ip ? ` từ IP khác (${ip})` : ""}` } });
    attempt = await prisma.attempt.update({ where: { id: attempt.id }, data: { sessionKey } });
  } else {
    const state = windowState(a);
    if (state === "UPCOMING") return json({ error: "Bài chưa mở." }, 403);
    if (state === "CLOSED") return json({ error: "Bài đã hết hạn nộp." }, 403);
    const used = await prisma.attempt.count({ where: { assignmentId: a.id, studentId: s.uid } });
    if (used >= a.maxAttempts) return json({ error: "Bạn đã dùng hết số lần làm bài." }, 403);
    const qs = a.exercise.questions;
    const order = a.shuffleQuestions ? shuffle(qs.map((q) => q.id)) : qs.map((q) => q.id);
    const optionOrders = Object.fromEntries(qs.filter((q) => q.type === "MCQ").map((q) => [q.id, a.shuffleOptions ? shuffle(asArr(q.options)) : asArr(q.options)]));
    attempt = await prisma.attempt.create({
      data: {
        assignmentId: a.id,
        studentId: s.uid,
        questionOrder: order,
        optionOrders,
        deadlineAt: attemptDeadline(a),
        sessionKey,
        ip,
        userAgent: ua,
      },
    });
  }

  const qMap = new Map(a.exercise.questions.map((q) => [q.id, q]));
  const opts = attempt.optionOrders as Record<string, string[]>;
  const questions = (attempt.questionOrder as string[])
    .map((id) => qMap.get(id))
    .filter((q) => q != null)
    .map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      points: q.points,
      minWords: q.minWords,
      options: q.type === "MCQ" ? opts[q.id] ?? asArr(q.options) : q.type === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : q.type === "YNNG" ? ["YES", "NO", "NOT GIVEN"] : null,
    }));

  return json({
    attemptId: attempt.id,
    sessionKey,
    deadlineAt: attempt.deadlineAt,
    serverNow: new Date(),
    answers: attempt.answers,
    violations: attempt.violations,
    passage: a.exercise.passage,
    description: a.exercise.description,
    questions,
    rules: {
      blockCopyPaste: a.blockCopyPaste,
      requireFullscreen: a.requireFullscreen,
      maxViolations: a.maxViolations,
    },
  });
}

export const maxDuration = 300;
