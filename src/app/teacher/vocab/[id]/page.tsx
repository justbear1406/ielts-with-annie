import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, PageHeader, Section, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { deleteVocabSet, generateVocabExercise, toggleAutoSync } from "../../actions";
import { ResyncButton } from "./SyncControls";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

const TYPES = [
  ["MEANING", "Chọn nghĩa đúng của từ", true],
  ["WORD", "Chọn từ đúng theo nghĩa", true],
  ["FILL", "Điền từ vào câu ví dụ", true],
  ["SPELLING", "Nghe nghĩa – viết đúng chính tả", false],
  ["SYNONYM", "Chọn từ đồng nghĩa", false],
] as const;

export default async function VocabSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const set = await prisma.vocabSet.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } }, exercises: { orderBy: { createdAt: "desc" } } } });
  if (!set) notFound();
  const topics = Array.from(new Set(set.items.map((i) => i.topic).filter(Boolean))) as string[];
  return (
    <>
      <PageHeader
        title={set.title}
        sub={`${set.items.length} từ · cập nhật ${fmtDate(set.syncedAt ?? set.createdAt)}`}
        actions={
          <>
            {set.sourceUrl && <ResyncButton id={set.id} />}
            <form action={deleteVocabSet}>
              <input type="hidden" name="id" value={set.id} />
              <ConfirmButton className="btn btn-danger" confirm="Xoá bộ từ?">Xoá</ConfirmButton>
            </form>
          </>
        }
      />
      {set.sourceUrl && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="min-w-0">
            <div className="font-semibold">Kết nối Google Sheet</div>
            <a href={set.sourceUrl} target="_blank" rel="noreferrer" className="block truncate text-xs text-accent hover:underline">{set.sourceUrl}</a>
            <div className="mt-1 text-xs text-muted">
              {set.autoSync ? "Tự đồng bộ mỗi sáng: bạn chỉ cần thêm dòng mới vào Sheet." : "Đang tắt tự đồng bộ."} Để tự tạo và giao bài, vào <a className="text-accent hover:underline" href="/teacher/automation">Tự động hoá</a>.
            </div>
          </div>
          <form action={toggleAutoSync}>
            <input type="hidden" name="id" value={set.id} />
            <button className="btn btn-sm">{set.autoSync ? "Tắt tự đồng bộ" : "Bật tự đồng bộ"}</button>
          </form>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Section title="Tạo bài tập tự động">
          <form action={generateVocabExercise} className="card space-y-4 p-4">
            <input type="hidden" name="setId" value={set.id} />
            <div>
              <label className="label" htmlFor="title">Tên bài tập</label>
              <input id="title" name="title" className="input" placeholder={set.title} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="count">Số câu</label>
                <input id="count" name="count" type="number" min={4} max={200} defaultValue={Math.min(20, set.items.length)} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="topic">Chủ đề</label>
                <select id="topic" name="topic" className="select">
                  <option value="">Tất cả</option>
                  {topics.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <fieldset>
              <legend className="label">Dạng câu hỏi (xoay vòng giữa các dạng đã chọn)</legend>
              <div className="space-y-1.5">
                {TYPES.map(([v, l, on]) => (
                  <label key={v} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="types" value={v} defaultChecked={on} /> {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-muted">Từ được chọn ngẫu nhiên. Phương án nhiễu lấy từ chính bộ từ này. Bạn có thể sửa từng câu sau khi tạo.</p>
            <SubmitButton pending="Đang tạo…">Tạo bài tập</SubmitButton>
          </form>
          {set.exercises.length > 0 && (
            <div className="mt-4 card divide-y divide-line">
              {set.exercises.map((e) => (
                <div key={e.id} className="px-4 py-2.5 text-sm"><A href={`/teacher/exercises/${e.id}`}>{e.title}</A></div>
              ))}
            </div>
          )}
        </Section>
        <Section title="Danh sách từ">
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Từ</th><th>Nghĩa</th><th>Ví dụ</th></tr></thead>
              <tbody>
                {set.items.slice(0, 300).map((i) => (
                  <tr key={i.id}>
                    <td className="whitespace-nowrap"><b>{i.word}</b>{i.pos && <span className="text-xs text-muted"> ({i.pos})</span>}{i.ipa && <div className="text-xs text-muted">{i.ipa}</div>}</td>
                    <td>{i.meaning}</td>
                    <td className="text-muted">{i.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          {set.items.length > 300 && <p className="mt-2 text-xs text-muted">Hiển thị 300/{set.items.length} từ.</p>}
        </Section>
      </div>
    </>
  );
}
