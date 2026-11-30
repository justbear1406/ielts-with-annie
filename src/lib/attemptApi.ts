import { NextResponse } from "next/server";
import { prisma } from "./db";
import { getSession } from "./auth";
import { GRACE_MS } from "./access";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Loads an in-progress attempt owned by the caller and checks its session key. */
export async function loadOwnAttempt(req: Request, id: string) {
  const s = await getSession();
  if (!s || s.role !== "STUDENT") return { error: json({ error: "Phiên đăng nhập đã hết hạn." }, 401) };
  const body = await req.json().catch(() => ({}));
  const attempt = await prisma.attempt.findUnique({ where: { id }, include: { assignment: true } });
  if (!attempt || attempt.studentId !== s.uid) return { error: json({ error: "Không tìm thấy bài làm." }, 404) };
  if (attempt.status !== "IN_PROGRESS") return { error: json({ error: "Bài đã được nộp.", submitted: true }, 409) };
  if (body.sessionKey !== attempt.sessionKey) {
    return { error: json({ error: "Bài này đang được mở ở tab hoặc thiết bị khác. Tab này đã bị khoá.", locked: true }, 409) };
  }
  const expired = attempt.deadlineAt != null && attempt.deadlineAt.getTime() + GRACE_MS < Date.now();
  return { attempt, body, expired, session: s };
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}
