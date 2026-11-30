import { requireTutor } from "@/lib/auth";
import { Shell } from "@/components/Shell";

const links = [
  { href: "/teacher", label: "Tổng quan" },
  { href: "/teacher/students", label: "Học viên & lớp" },
  { href: "/teacher/vocab", label: "Từ vựng (Sheet)" },
  { href: "/teacher/materials", label: "Tài liệu lý thuyết" },
  { href: "/teacher/exercises", label: "Ngân hàng bài tập" },
  { href: "/teacher/assignments", label: "Giao bài & kết quả" },
  { href: "/teacher/automation", label: "Tự động hoá" },
  { href: "/teacher/style", label: "Phong cách chấm" },
  { href: "/teacher/reports", label: "Báo cáo & xếp hạng" },
];

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const s = await requireTutor();
  return (
    <Shell name={s.name} role="Giáo viên" links={links}>
      {children}
    </Shell>
  );
}

export const maxDuration = 300;
