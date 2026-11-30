import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { authSecret } from "./settings";

const COOKIE = "ielts_session";
const key = async () => new TextEncoder().encode(await authSecret());

export type Session = { uid: string; role: "TUTOR" | "STUDENT"; name: string };

export async function createSession(s: Session) {
  const token = await new SignJWT(s)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(await key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await key());
    const s = payload as unknown as Session;
    // make sure the account still exists and is active
    const u = await prisma.user.findUnique({ where: { id: s.uid }, select: { active: true, role: true, name: true } });
    if (!u || !u.active) return null;
    return { uid: s.uid, role: u.role, name: u.name };
  } catch {
    return null;
  }
}

export async function requireTutor() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role !== "TUTOR") redirect("/student");
  return s;
}

export async function requireStudent() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role !== "STUDENT") redirect("/teacher");
  return s;
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h);
