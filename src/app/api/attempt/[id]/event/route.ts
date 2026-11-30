import { after } from "next/server";
import { prisma } from "@/lib/db";
import { json, loadOwnAttempt } from "@/lib/attemptApi";
import { aiGradeAttempt, finalizeAttempt } from "@/lib/grading";
import { EVENT_WEIGHT } from "@/lib/integrity";

/** Events that count toward the auto-submit threshold. */
const VIOLATIONS = new Set(["TAB_HIDDEN", "FULLSCREEN_EXIT"]);
const ALLOWED = new Set([...Object.keys(EVENT_WEIGHT), "FAST_TYPING"]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await loadOwnAttempt(req, id);
  if ("error" in r) return r.error;
  const { attempt, body } = r;
  const type = String(body.type ?? "");
  if (!ALLOWED.has(type)) return json({ error: "bad event" }, 400);
  // basic flood protection
  const recent = await prisma.attemptEvent.count({ where: { attemptId: id, at: { gte: new Date(Date.now() - 10_000) } } });
  if (recent > 30) return json({ ok: true });

  await prisma.attemptEvent.create({ data: { attemptId: id, type, detail: body.detail ? String(body.detail).slice(0, 300) : null } });
  let violations = attempt.violations;
  if (VIOLATIONS.has(type)) {
    violations += 1;
    await prisma.attempt.update({ where: { id }, data: { violations } });
  }
  const max = attempt.assignment.maxViolations;
  if (max > 0 && violations >= max) {
    await finalizeAttempt(id, "VIOLATIONS");
    after(() => aiGradeAttempt(id));
    return json({ forceSubmitted: true, violations });
  }
  return json({ ok: true, violations, remaining: max > 0 ? max - violations : null });
}

export const maxDuration = 300;
