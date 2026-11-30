import type { Attempt } from "@prisma/client";
import { pct } from "./utils";

/** Keeps the highest-scoring finished attempt per student. */
export function bestPerStudent<T extends Attempt>(attempts: T[]): T[] {
  const best = new Map<string, T>();
  for (const a of attempts) {
    if (a.status === "IN_PROGRESS") continue;
    const cur = best.get(a.studentId);
    if (!cur || (pct(a.score, a.maxScore) ?? -1) > (pct(cur.score, cur.maxScore) ?? -1)) best.set(a.studentId, a);
  }
  return [...best.values()];
}

export function durationMin(a: Pick<Attempt, "startedAt" | "submittedAt">): number | null {
  if (!a.submittedAt) return null;
  return Math.round(((a.submittedAt.getTime() - a.startedAt.getTime()) / 60000) * 10) / 10;
}

/** Ranks by percentage desc, then by time taken asc. Ties share a rank. */
export function rank<T extends { percent: number | null; minutes: number | null }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || (a.minutes ?? 1e9) - (b.minutes ?? 1e9));
  let last: number | null = null;
  let r = 0;
  return sorted.map((row, i) => {
    if (row.percent !== last) {
      r = i + 1;
      last = row.percent;
    }
    return { ...row, rank: r };
  });
}

export function csv(rows: (string | number | null | undefined)[][]): string {
  return "﻿" + rows.map((r) => r.map((c) => {
    const v = c == null ? "" : String(c);
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(",")).join("\n");
}
