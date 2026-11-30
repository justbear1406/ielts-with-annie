import { requireStudent } from "@/lib/auth";
import { Shell } from "@/components/Shell";

const links = [
  { href: "/student", label: "Bài tập của tôi" },
  { href: "/student/ranking", label: "Bảng xếp hạng" },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStudent();
  return (
    <Shell name={s.name} role="Học viên" links={links}>
      {children}
    </Shell>
  );
}

export const maxDuration = 300;
