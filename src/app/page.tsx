import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const tutors = await prisma.user.count({ where: { role: "TUTOR" } });
  if (tutors === 0) redirect("/setup");
  const s = await getSession();
  if (!s) redirect("/login");
  redirect(s.role === "TUTOR" ? "/teacher" : "/student");
}
