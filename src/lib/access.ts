import type { Assignment } from "@prisma/client";
import { prisma } from "./db";
import { finalizeAttempt, aiGradeAttempt } from "./grading";

export const GRACE_MS = 60_000; // network grace after a deadline

export async function canSee(studentId: string, a: Pick<Assignment, "classId">) {
  if (!a.classId) return true;
  const u = await prisma.user.findUnique({ where: { id: studentId }, select: { classId: true } });
  return u?.classId === a.classId;
}

export function windowState(a: Pick<Assignment, "openAt" | "dueAt">, now = new Date()) {
  if (a.openAt && a.openAt > now) return "UPCOMING" as const;
  if (a.dueAt && a.dueAt.getTime() + GRACE_MS < now.getTime()) return "CLOSED" as const;
  return "OPEN" as const;
}

/** Deadline for a new attempt: the earlier of time limit and assignment due date. */
export function attemptDeadline(a: Pick<Assignment, "timeLimitMin" | "dueAt">, start = new Date()): Date | null {
  const limits = [a.timeLimitMin ? start.getTime() + a.timeLimitMin * 60_000 : null, a.dueAt?.getTime() ?? null].filter((x): x is number => x != null);
  return limits.length ? new Date(Math.min(...limits)) : null;
}

/** Auto-submits attempts whose time ran out while the student was away. */
export async function sweepExpired(where: { studentId?: string; assignmentId?: string } = {}) {
  const expired = await prisma.attempt.findMany({
    where: { ...where, status: "IN_PROGRESS", deadlineAt: { lt: new Date(Date.now() - GRACE_MS) } },
    select: { id: true },
  });
  for (const e of expired) {
    await finalizeAttempt(e.id, "TIMEOUT");
    void aiGradeAttempt(e.id);
  }
}
