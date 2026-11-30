import { prisma } from "@/lib/db";
import { A, Empty, PageHeader, Pill, Section, TableWrap } from "@/components/ui";
import { SKILL_LABEL, fmtDate } from "@/lib/utils";
import { createExercise } from "../actions";

export const dynamic = "force-dynamic";

export default async function ExercisesPage() {
  const list = await prisma.exercise.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { questions: true, assignments: true } }, vocabSet: { select: { title: true } }, material: { select: { title: true } } },
  });
  return (
    <>
      <PageHeader title="Ngân hàng bài tập" sub="Bài tập sinh từ Sheet từ vựng, từ tài liệu, hoặc tự soạn (gồm cả đề Writing)." />
      <Section title="Tạo bài tập thủ công">
        <form action={createExercise} className="card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[12rem] flex-1">
            <label className="label" htmlFor="title">Tên bài</label>
            <input id="title" name="title" className="input" placeholder="vd. Writing Task 2 – Technology" required />
          </div>
          <div>
            <label className="label" htmlFor="skill">Kỹ năng</label>
            <select id="skill" name="skill" className="select">
              {Object.entries(SKILL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <button className="btn btn-primary">Tạo & soạn câu hỏi</button>
        </form>
      </Section>
      <Section title={`Tất cả bài tập (${list.length})`}>
        {list.length === 0 ? (
          <Empty title="Chưa có bài tập" />
        ) : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Bài tập</th><th>Kỹ năng</th><th>Số câu</th><th>Đã giao</th><th>Nguồn</th><th>Ngày tạo</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id}>
                    <td><A href={`/teacher/exercises/${e.id}`}>{e.title}</A></td>
                    <td><Pill tone="info">{SKILL_LABEL[e.skill] ?? e.skill}</Pill></td>
                    <td className="num">{e._count.questions}</td>
                    <td className="num">{e._count.assignments}</td>
                    <td className="max-w-[12rem] truncate text-muted">{e.vocabSet?.title ?? e.material?.title ?? "Tự soạn"}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Section>
    </>
  );
}
