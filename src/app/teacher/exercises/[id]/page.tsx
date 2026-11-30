import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, LinkBtn, PageHeader, Pill, Section } from "@/components/ui";
import { QTYPE_LABEL, SKILL_LABEL, isWriting } from "@/lib/utils";
import { asArr } from "@/lib/grading";
import { deleteExercise, deleteQuestion, updateExercise } from "../../actions";
import { EditableQuestion, QuestionForm } from "../QuestionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ex = await prisma.exercise.findUnique({
    where: { id },
    include: { questions: { orderBy: { order: "asc" } }, assignments: { orderBy: { createdAt: "desc" } } },
  });
  if (!ex) notFound();
  const total = ex.questions.reduce((s, q) => s + q.points, 0);
  return (
    <>
      <PageHeader
        title={ex.title}
        sub={`${SKILL_LABEL[ex.skill] ?? ex.skill} · ${ex.questions.length} câu · tổng ${total} điểm`}
        actions={
          <>
            <LinkBtn href={`/teacher/assignments/new?exercise=${ex.id}`} primary>Giao bài này</LinkBtn>
            <form action={deleteExercise}>
              <input type="hidden" name="id" value={ex.id} />
              <ConfirmButton className="btn btn-danger" confirm="Xoá cả kết quả đã giao?">Xoá</ConfirmButton>
            </form>
          </>
        }
      />

      {ex.assignments.length > 0 && (
        <p className="mb-4 text-sm text-muted">
          Đã giao: {ex.assignments.map((a, i) => <span key={a.id}>{i > 0 && ", "}<A href={`/teacher/assignments/${a.id}`}>{a.title}</A></span>)}. Sửa câu hỏi sẽ áp dụng cho lượt làm mới; bài đã chấm giữ nguyên điểm.
        </p>
      )}

      <details className="card mb-6 p-4">
        <summary className="cursor-pointer font-semibold">Thông tin bài & đoạn văn đọc hiểu</summary>
        <form action={updateExercise} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={ex.id} />
          <div className="flex flex-wrap gap-3">
            <div className="min-w-[12rem] flex-1">
              <label className="label" htmlFor="title">Tên bài</label>
              <input id="title" name="title" className="input" defaultValue={ex.title} />
            </div>
            <div>
              <label className="label" htmlFor="skill">Kỹ năng</label>
              <select id="skill" name="skill" className="select" defaultValue={ex.skill}>
                {Object.entries(SKILL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="description">Hướng dẫn cho học viên</label>
            <textarea id="description" name="description" rows={2} className="textarea" defaultValue={ex.description ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="passage">Đoạn văn (Reading) – hiển thị cạnh câu hỏi</label>
            <textarea id="passage" name="passage" rows={8} className="textarea" defaultValue={ex.passage ?? ""} />
          </div>
          <SubmitButton pending="Đang lưu…">Lưu</SubmitButton>
        </form>
      </details>

      <Section title="Câu hỏi">
        <div className="card divide-y divide-line">
          {ex.questions.length === 0 && <div className="p-6 text-center text-sm text-muted">Chưa có câu hỏi. Thêm câu đầu tiên ở bên dưới.</div>}
          {ex.questions.map((q, i) => {
            const options = asArr(q.options);
            const answer = asArr(q.answer);
            return (
              <EditableQuestion key={q.id} exerciseId={ex.id} q={{ id: q.id, type: q.type, prompt: q.prompt, options, answer, explanation: q.explanation, points: q.points, minWords: q.minWords }}>
                <div className="p-4 pr-20">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="num font-semibold text-muted">Câu {i + 1}</span>
                    <Pill tone="info">{QTYPE_LABEL[q.type]}</Pill>
                    <span className="text-muted">{q.points} điểm</span>
                  </div>
                  <div className="whitespace-pre-wrap">{q.prompt}</div>
                  {options.length > 0 && (
                    <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                      {options.map((o, k) => (
                        <li key={k} className={answer.includes(o) ? "font-semibold text-ok" : "text-muted"}>
                          {String.fromCharCode(65 + k)}. {o}
                        </li>
                      ))}
                    </ol>
                  )}
                  {!options.length && !isWriting(q.type) && <div className="mt-1 text-sm text-ok">Đáp án: {answer.join(" / ")}</div>}
                  <form action={deleteQuestion} className="mt-2">
                    <input type="hidden" name="id" value={q.id} />
                    <ConfirmButton confirm="Xoá câu này?">Xoá</ConfirmButton>
                  </form>
                </div>
              </EditableQuestion>
            );
          })}
        </div>
      </Section>
      <Section title="Thêm câu hỏi">
        <div className="card p-4">
          <QuestionForm exerciseId={ex.id} />
        </div>
      </Section>
    </>
  );
}
