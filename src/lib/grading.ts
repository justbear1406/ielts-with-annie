import type { Question } from "@prisma/client";
import { prisma } from "./db";
import { aiEnabled, gradeWriting } from "./ai";
import { isWriting, norm, roundBand } from "./utils";
import { computeSuspicion } from "./integrity";

export function asArr(j: unknown): string[] {
  return Array.isArray(j) ? j.map(String) : [];
}

/** Grades one objective question. Returns null for questions that need manual/AI grading. */
export function autoGrade(q: Question, response: string): boolean | null {
  if (isWriting(q.type)) return null;
  const accepted = asArr(q.answer).flatMap((a) => a.split(/\s*\|\s*/));
  if (!response.trim()) return false;
  if (q.type === "MCQ") return accepted.some((a) => a === response);
  if (q.type === "TFNG" || q.type === "YNNG") return accepted.some((a) => norm(a) === norm(response));
  const r = norm(response);
  return accepted.some((a) => norm(a) === r);
}

/** Finalises an attempt: grades objective questions, queues writing for AI/tutor. */
export async function finalizeAttempt(attemptId: string, reason: "MANUAL" | "TIMEOUT" | "VIOLATIONS") {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: { assignment: { include: { exercise: { include: { questions: true } } } }, events: true },
  });
  if (!attempt || attempt.status !== "IN_PROGRESS") return attempt;

  const answers = (attempt.answers ?? {}) as Record<string, string>;
  const questions = attempt.assignment.exercise.questions;
  let score = 0;
  let max = 0;
  let pending = false;

  for (const q of questions) {
    const response = String(answers[q.id] ?? "");
    const correct = autoGrade(q, response);
    max += q.points;
    const writing = isWriting(q.type);
    if (writing) pending = true;
    const pts = correct ? q.points : 0;
    score += pts;
    await prisma.questionResult.upsert({
      where: { attemptId_questionId: { attemptId, questionId: q.id } },
      create: { attemptId, questionId: q.id, response, correct, points: pts, maxPoints: q.points, gradedBy: writing ? "PENDING" : "AUTO" },
      update: { response, correct, points: pts, maxPoints: q.points, gradedBy: writing ? "PENDING" : "AUTO" },
    });
  }

  const submittedAt = new Date();
  const suspicion = computeSuspicion({
    events: attempt.events,
    startedAt: attempt.startedAt,
    submittedAt,
    questionCount: questions.filter((q) => !isWriting(q.type)).length,
  });

  return prisma.attempt.update({
    where: { id: attemptId },
    data: {
      status: pending ? "SUBMITTED" : "GRADED",
      submittedAt,
      submitReason: reason,
      score,
      maxScore: max,
      pendingManual: pending,
      suspicion,
    },
  });
}

/** Runs AI grading for every pending writing answer of an attempt (no-op without API key). */
export async function aiGradeAttempt(attemptId: string) {
  if (!aiEnabled()) return;
  const results = await prisma.questionResult.findMany({ where: { attemptId, gradedBy: "PENDING" } });
  for (const r of results) {
    const q = await prisma.question.findUnique({ where: { id: r.questionId } });
    if (!q || !isWriting(q.type)) continue;
    if (!r.response.trim()) {
      await prisma.questionResult.update({ where: { id: r.id }, data: { gradedBy: "AI", points: 0, feedback: { overall: 0, summary: "Không có bài làm." } } });
      continue;
    }
    try {
      const g = await gradeWriting({ taskType: q.type as "WRITING_T1" | "WRITING_T2", prompt: q.prompt, essay: r.response });
      g.overall = roundBand((g.task_response + g.coherence_cohesion + g.lexical_resource + g.grammatical_range_accuracy) / 4);
      await prisma.questionResult.update({
        where: { id: r.id },
        data: { gradedBy: "AI", feedback: g, points: (g.overall / 9) * r.maxPoints },
      });
    } catch (e) {
      console.error("AI grading failed", attemptId, e);
    }
  }
  await recomputeAttempt(attemptId);
}

/** Recomputes totals after AI or tutor grading. */
export async function recomputeAttempt(attemptId: string) {
  const results = await prisma.questionResult.findMany({ where: { attemptId } });
  const score = results.reduce((s, r) => s + r.points, 0);
  const maxScore = results.reduce((s, r) => s + r.maxPoints, 0);
  const pending = results.some((r) => r.gradedBy === "PENDING");
  const bands = results
    .map((r) => (r.feedback as { overall?: number } | null)?.overall)
    .filter((b): b is number => typeof b === "number");
  const band = bands.length ? roundBand(bands.reduce((a, b) => a + b, 0) / bands.length) : null;
  await prisma.attempt.update({
    where: { id: attemptId },
    data: { score, maxScore, pendingManual: pending, status: pending ? "SUBMITTED" : "GRADED", band },
  });
}

/** Grades writing answers that are still pending (e.g. the server stopped mid-grading). */
export async function retryPendingGrading(limit = 5): Promise<number> {
  if (!aiEnabled()) return 0;
  const stale = new Date(Date.now() - 3 * 60_000);
  const pending = await prisma.attempt.findMany({
    where: { pendingManual: true, status: "SUBMITTED", submittedAt: { lt: stale }, results: { some: { gradedBy: "PENDING" } } },
    select: { id: true },
    take: limit,
  });
  for (const a of pending) await aiGradeAttempt(a.id);
  return pending.length;
}
