import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AuthCard } from "./AuthCard";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if ((await prisma.user.count({ where: { role: "TUTOR" } })) === 0) redirect("/setup");
  return (
    <AuthCard title="Đăng nhập" sub="Học viên dùng tài khoản do giáo viên cấp.">
      <LoginForm mode="login" />
    </AuthCard>
  );
}
