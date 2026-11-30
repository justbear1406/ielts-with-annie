import { prisma } from "./db";
import { bestPerStudent } from "./reports";
import { pct } from "./utils";

export type BoardRow = {
  id: string;
  name: string;
  className: string | null;
  assigned: number;
  done: number;
  avg: number | null;
  band: number | null;
  flags: number;
  recent: number[]; // last scores in %, oldest first
  rank: number;
};

/** Overall ranking across all assignments visible to each student. */
export async function leaderboard(opts: { classId?: string; sinceDays?: number }): Promise<BoardRow[]> {
  const since = opts.sinceDays ? new Date(Date.now() - opts.sinceDays * 864e5) : undefined;
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", active: true, ...(opts.classId ? { classId: opts.classId } : {}) },
    include: { class: true },
  });
  const assignments = await prisma.assignment.findMany({
    where: { ...(since ? { createdAt: { gte: since } } : {}), OR: [{ openAt: null }, { openAt: { lte: new Date() } }] },
    select: { id: true, classId: true },
  });
  const attempts = await prisma.attempt.findMany({
    where: { assignmentId: { in: assignments.map((a) => a.id) }, studentId: { in: students.map((s) => s.id) }, status: { not: "IN_PROGRESS" } },
    orderBy: { submittedAt: "asc" },
  });

  const rows = students.map((s) => {
    const mine = attempts.filter((a) => a.studentId === s.id);
    const best = bestPerStudent(mine).sort((a, b) => (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0));
    const scores = best.map((b) => pct(b.score, b.maxScore)).filter((x): x is number => x != null);
    const bands = best.map((b) => b.band).filter((x): x is number => x != null);
    const assigned = assignments.filter((a) => !a.classId || a.classId === s.classId).length;
    return {
      id: s.id,
      name: s.name,
      className: s.class?.name ?? null,
      assigned,
      done: best.length,
      // missing assignments count as 0 so skipping work does not inflate rank
      avg: assigned ? Math.round((scores.reduce((x, y) => x + y, 0) / Math.max(assigned, scores.length)) * 10) / 10 : null,
      band: bands.length ? Math.round((bands.reduce((x, y) => x + y, 0) / bands.length) * 2) / 2 : null,
      flags: best.filter((b) => b.suspicion >= 50).length,
      recent: scores.slice(-8),
      rank: 0,
    };
  });
  rows.sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || b.done - a.done);
  let last: number | null = null;
  let r = 0;
  rows.forEach((row, i) => {
    if (row.avg !== last) {
      r = i + 1;
      last = row.avg;
    }
    row.rank = r;
  });
  return rows;
}
