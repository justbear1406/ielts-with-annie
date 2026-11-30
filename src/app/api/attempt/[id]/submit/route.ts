import { after } from "next/server";
import { prisma } from "@/lib/db";
import { json, loadOwnAttempt } from "@/lib/attemptApi";
import { aiGradeAttempt, finalizeAttempt } from "@/lib/grading";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await loadOwnAttempt(req, id);
  if ("error" in r) return r.error;
  const { attempt, body, expired } = r;
  if (!expired && body.answers && typeof body.answers === "object") {
    const allowed = attempt.questionOrder as string[];
    const clean = Object.fromEntries(Object.entries(body.answers as Record<string, unknown>).filter(([k, v]) => allowed.includes(k) && typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 20_000)]));
    await prisma.attempt.update({ where: { id }, data: { answers: { ...(attempt.answers as Record<string, string>), ...clean } } });
  }
  await finalizeAttempt(id, expired ? "TIMEOUT" : "MANUAL");
  after(() => aiGradeAttempt(id));
  return json({ ok: true, attemptId: id });
}

export const maxDuration = 300;
