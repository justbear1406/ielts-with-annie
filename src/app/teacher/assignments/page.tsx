import { prisma } from "@/lib/db";
import { A, Empty, LinkBtn, PageHeader, Pill, TableWrap } from "@/components/ui";
import { assignmentState, fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AssignmentsPage() {
  const list = await prisma.assignment.findMany({
    orderBy: { createdAt: "desc" },
    include: { class: true, exercise: { select: { title: true } }, attempts: { select: { status: true, pendingManual: true, suspicion: true, studentId: true } } },
  });
  const studentCounts = await prisma.user.groupBy({ by: ["classId"], where: { role: "STUDENT", active: true }, _count: true });
  const totalStudents = studentCounts.reduce((s, c) => s + c._count, 0);
  const countFor = (classId: string | null) => (classId ? studentCounts.find((c) => c.classId === classId)?._count ?? 0 : totalStudents);

  return (
    <>
      <PageHeader title="Giao bài & kết quả" actions={<LinkBtn href="/teacher/assignments/new" primary>+ Giao bài mới</LinkBtn>} />
      {list.length === 0 ? (
        <Empty title="Chưa giao bài nào">Tạo bài tập trong “Ngân hàng bài tập”, rồi giao cho lớp hoặc toàn bộ học viên.</Empty>
      ) : (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Bài giao</th><th>Giao cho</th><th>Hạn nộp</th><th>Đã nộp</th><th>Chờ chấm</th><th>Cảnh báo</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {list.map((a) => {
                const done = new Set(a.attempts.filter((t) => t.status !== "IN_PROGRESS").map((t) => t.studentId)).size;
                const pending = a.attempts.filter((t) => t.pendingManual).length;
                const flagged = a.attempts.filter((t) => t.suspicion >= 20).length;
                const st = assignmentState(a);
                return (
                  <tr key={a.id}>
                    <td><A href={`/teacher/assignments/${a.id}`}>{a.title}</A><div className="text-xs text-muted">{a.exercise.title}</div></td>
                    <td>{a.class?.name ?? "Tất cả học viên"}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(a.dueAt)}</td>
                    <td className="num">{done}/{countFor(a.classId)}</td>
                    <td>{pending ? <Pill tone="warn">{pending}</Pill> : <span className="text-muted">0</span>}</td>
                    <td>{flagged ? <Pill tone="bad">{flagged}</Pill> : <span className="text-muted">0</span>}</td>
                    <td><Pill tone={st.tone}>{st.label}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
