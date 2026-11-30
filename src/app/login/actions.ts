"use server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";

export async function login(_: string | null, fd: FormData): Promise<string | null> {
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) return "Sai tên đăng nhập hoặc mật khẩu.";
  if (!user.active) return "Tài khoản đã bị khoá. Liên hệ giáo viên.";
  await createSession({ uid: user.id, role: user.role, name: user.name });
  redirect(user.role === "TUTOR" ? "/teacher" : "/student");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function setupTutor(_: string | null, fd: FormData): Promise<string | null> {
  if ((await prisma.user.count({ where: { role: "TUTOR" } })) > 0) return "Đã có tài khoản giáo viên.";
  const name = String(fd.get("name") ?? "").trim();
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name || !/^[a-z0-9._-]{3,}$/.test(username)) return "Tên đăng nhập tối thiểu 3 ký tự, chỉ gồm chữ thường, số, . _ -";
  if (password.length < 8) return "Mật khẩu tối thiểu 8 ký tự.";
  const user = await prisma.user.create({ data: { name, username, role: "TUTOR", passwordHash: await hashPassword(password) } });
  await createSession({ uid: user.id, role: "TUTOR", name });
  redirect("/teacher");
}
