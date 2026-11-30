"use client";
import { useActionState, useState } from "react";
import { saveQuestion } from "../actions";
import { QTYPE_LABEL } from "@/lib/utils";

type Q = { id?: string; type: string; prompt: string; options: string[]; answer: string[]; explanation: string | null; points: number; minWords: number | null };

const HELP: Record<string, string> = {
  MCQ: "Mỗi dòng một lựa chọn. Đáp án: ghi A/B/C… hoặc chép nguyên văn lựa chọn đúng.",
  TFNG: "Đáp án: TRUE, FALSE hoặc NOT GIVEN.",
  YNNG: "Đáp án: YES, NO hoặc NOT GIVEN.",
  FILL: "Dùng _____ cho chỗ trống. Mỗi dòng đáp án là một cách viết được chấp nhận.",
  SPELLING: "Mỗi dòng đáp án là một cách viết được chấp nhận. Không phân biệt hoa/thường.",
  SHORT: "Mỗi dòng đáp án là một cách trả lời được chấp nhận (vd. 'the 1990s', '1990s').",
  WRITING_T1: "Đề bài Task 1 (mô tả biểu đồ). Chấm theo 4 tiêu chí IELTS bằng AI hoặc chấm tay.",
  WRITING_T2: "Đề bài Task 2 (nghị luận). Chấm theo 4 tiêu chí IELTS bằng AI hoặc chấm tay.",
};

export function QuestionForm({ exerciseId, q, onDone }: { exerciseId: string; q?: Q; onDone?: () => void }) {
  const [type, setType] = useState(q?.type ?? "MCQ");
  const [err, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const r = await saveQuestion(prev, fd);
    if (!r) onDone?.();
    return r;
  }, null);
  const writing = type.startsWith("WRITING");
  return (
    <form action={action} className="space-y-3" key={q?.id ?? "new"}>
      <input type="hidden" name="exerciseId" value={exerciseId} />
      {q?.id && <input type="hidden" name="id" value={q.id} />}
      <div className="flex flex-wrap gap-3">
        <div className="min-w-[12rem] flex-1">
          <label className="label" htmlFor={`type-${q?.id ?? "new"}`}>Dạng</label>
          <select id={`type-${q?.id ?? "new"}`} name="type" className="select" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(QTYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="w-24">
          <label className="label" htmlFor={`pts-${q?.id ?? "new"}`}>Điểm</label>
          <input key={writing ? "w" : "o"} id={`pts-${q?.id ?? "new"}`} name="points" type="number" step="0.5" min="0" className="input" defaultValue={q?.points ?? (writing ? 9 : 1)} />
        </div>
        {writing && (
          <div className="w-28">
            <label className="label" htmlFor={`mw-${q?.id ?? "new"}`}>Số từ tối thiểu</label>
            <input id={`mw-${q?.id ?? "new"}`} name="minWords" type="number" className="input" defaultValue={q?.minWords ?? (type === "WRITING_T1" ? 150 : 250)} />
          </div>
        )}
      </div>
      <div>
        <label className="label" htmlFor={`prompt-${q?.id ?? "new"}`}>{writing ? "Đề bài" : "Câu hỏi"}</label>
        <textarea id={`prompt-${q?.id ?? "new"}`} name="prompt" rows={writing ? 5 : 2} className="textarea" defaultValue={q?.prompt} required />
      </div>
      {type === "MCQ" && (
        <div>
          <label className="label" htmlFor={`opt-${q?.id ?? "new"}`}>Các lựa chọn</label>
          <textarea id={`opt-${q?.id ?? "new"}`} name="options" rows={4} className="textarea" defaultValue={q?.options.join("\n")} />
        </div>
      )}
      {!writing && (
        <div>
          <label className="label" htmlFor={`ans-${q?.id ?? "new"}`}>Đáp án</label>
          {type === "TFNG" || type === "YNNG" ? (
            <select id={`ans-${q?.id ?? "new"}`} name="answer" className="select" defaultValue={q?.answer[0]}>
              {(type === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"]).map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <textarea id={`ans-${q?.id ?? "new"}`} name="answer" rows={2} className="textarea" defaultValue={q?.answer.join("\n")} />
          )}
        </div>
      )}
      <div>
        <label className="label" htmlFor={`exp-${q?.id ?? "new"}`}>{writing ? "Ghi chú / bài mẫu (học viên thấy sau khi nộp)" : "Giải thích (học viên thấy sau khi nộp)"}</label>
        <textarea id={`exp-${q?.id ?? "new"}`} name="explanation" rows={2} className="textarea" defaultValue={q?.explanation ?? ""} />
      </div>
      <p className="text-xs text-muted">{HELP[type]}</p>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Đang lưu…" : q?.id ? "Lưu câu hỏi" : "Thêm câu hỏi"}</button>
    </form>
  );
}

export function EditableQuestion({ exerciseId, q, children }: { exerciseId: string; q: Q; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <div className="p-4">
      <QuestionForm exerciseId={exerciseId} q={q} onDone={() => setEditing(false)} />
      <button className="btn btn-sm mt-2" onClick={() => setEditing(false)}>Huỷ</button>
    </div>
  ) : (
    <div className="group relative">
      {children}
      <button className="btn btn-sm absolute right-3 top-3" onClick={() => setEditing(true)}>Sửa</button>
    </div>
  );
}
