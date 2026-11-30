import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AuthCard } from "../login/AuthCard";
import { LoginForm } from "../login/LoginForm";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if ((await prisma.user.count({ where: { role: "TUTOR" } })) > 0) redirect("/login");
  return (
    <AuthCard title="Thiết lập lần đầu" sub="Tạo tài khoản giáo viên quản lý trang. Trang này chỉ xuất hiện một lần.">
      <LoginForm mode="setup" />
    </AuthCard>
  );
}
