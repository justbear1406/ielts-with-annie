"use client";
import { useActionState } from "react";
import { importSamples, saveSample } from "../actions";

const BANDS = Array.from({ length: 19 }, (_, i) => i / 2);
type S = { id: string; taskType: string; prompt: string; essay: string; tr: number; cc: number; lr: number; gra: number; overall: number; feedback: string };

export function SampleForm({ s }: { s?: S }) {
  const [err, action, pending] = useActionState(saveSample, null);
  const k = s?.id ?? "new";
  return (
    <form action={action} className="space-y-3">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="flex flex-wrap gap-3">
        <div>
          <label className="label" htmlFor={`tt-${k}`}>Task</label>
          <select id={`tt-${k}`} name="taskType" className="select" defaultValue={s?.taskType ?? "WRITING_T2"}>
            <option value="WRITING_T1">Task 1</option>
            <option value="WRITING_T2">Task 2</option>
          </select>
        </div>
        {(["tr", "cc", "lr", "gra"] as const).map((c) => (
          <div key={c}>
            <label className="label" htmlFor={`${c}-${k}`}>{{ tr: "TR/TA", cc: "CC", lr: "LR", gra: "GRA" }[c]}</label>
            <select id={`${c}-${k}`} name={c} className="select" defaultValue={String(s?.[c] ?? 6)}>
              {BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
            </select>
          </div>
        ))}
        <div>
          <label className="label" htmlFor={`ov-${k}`}>Overall</label>
          <select id={`ov-${k}`} name="overall" className="select" defaultValue={s ? String(s.overall) : ""}>
            <option value="">Tự tính</option>
            {BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor={`p-${k}`}>Đề bài</label>
        <textarea id={`p-${k}`} name="prompt" rows={2} className="textarea text-sm" defaultValue={s?.prompt} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div>
          <label className="label" htmlFor={`e-${k}`}>Bài viết của học viên</label>
          <textarea id={`e-${k}`} name="essay" rows={10} className="textarea text-sm" defaultValue={s?.essay} required />
        </div>
        <div>
          <label className="label" htmlFor={`f-${k}`}>Nhận xét & chữa bài của bạn (giữ nguyên cách bạn viết)</label>
          <textarea id={`f-${k}`} name="feedback" rows={10} className="textarea text-sm" defaultValue={s?.feedback} required />
        </div>
      </div>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Đang lưu…" : s ? "Lưu thay đổi" : "Thêm bài mẫu"}</button>
    </form>
  );
}

export function ImportSamplesForm({ aiOn }: { aiOn: boolean }) {
  const [msg, action, pending] = useActionState(importSamples, null);
  return (
    <form action={action} className="card space-y-3 p-4">
      <p className="text-sm text-muted">Tải file Word/PDF chứa các bài bạn đã chấm (đề, bài làm, điểm, nhận xét). AI sẽ tách thành từng bài mẫu, giữ nguyên lời nhận xét của bạn.</p>
      <input name="file" type="file" accept=".docx,.pdf,.txt,.md" className="input" aria-label="File bài đã chấm" />
      <textarea name="text" rows={4} className="textarea text-sm" placeholder="…hoặc dán nội dung vào đây" aria-label="Dán bài đã chấm" />
      {msg && <p className="text-sm">{msg}</p>}
      <button className="btn btn-primary" disabled={pending || !aiOn}>{pending ? "AI đang đọc tài liệu (≈1 phút)…" : "Tách thành bài mẫu"}</button>
    </form>
  );
}
