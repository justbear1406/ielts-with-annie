import { after } from "next/server";
import { prisma } from "@/lib/db";
import { json, loadOwnAttempt } from "@/lib/attemptApi";
import { aiGradeAttempt, finalizeAttempt } from "@/lib/grading";

const MAX_LEN = 20_000;

function cleanAnswers(input: unknown, allowed: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (input && typeof input === "object") {
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (allowed.includes(k) && typeof v === "string") out[k] = v.slice(0, MAX_LEN);
    }
  }
  return out;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await loadOwnAttempt(req, id);
  if ("error" in r) return r.error;
  const { attempt, body, expired } = r;
  if (expired) {
    await finalizeAttempt(id, "TIMEOUT");
    after(() => aiGradeAttempt(id));
    return json({ error: "Đã hết giờ, bài được nộp tự động.", submitted: true }, 409);
  }
  const answers = { ...(attempt.answers as Record<string, string>), ...cleanAnswers(body.answers, attempt.questionOrder as string[]) };
  await prisma.attempt.update({ where: { id }, data: { answers } });
  return json({ ok: true, savedAt: new Date() });
}

export const maxDuration = 300;
