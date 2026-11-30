"use client";
import { useActionState } from "react";
import { generateMaterialExercise, uploadMaterial } from "../actions";

export function UploadMaterialForm() {
  const [err, action, pending] = useActionState(uploadMaterial, null);
  return (
    <form action={action} className="card space-y-4 p-4">
      <div>
        <label className="label" htmlFor="title">Tiêu đề</label>
        <input id="title" name="title" className="input" placeholder="vd. Relative clauses – lý thuyết & ví dụ" />
      </div>
      <div>
        <label className="label" htmlFor="file">File PDF, DOCX, TXT (tối đa 20MB)</label>
        <input id="file" name="file" type="file" accept=".pdf,.docx,.txt,.md" className="input" required />
      </div>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Đang đọc file…" : "Tải lên"}</button>
    </form>
  );
}

export function GenerateForm({ materialId, aiOn }: { materialId: string; aiOn: boolean }) {
  const [err, action, pending] = useActionState(generateMaterialExercise, null);
  return (
    <form action={action} className="card space-y-4 p-4">
      <input type="hidden" name="materialId" value={materialId} />
      <div>
        <label className="label" htmlFor="title">Tên bài tập</label>
        <input id="title" name="title" className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="count">Số câu</label>
          <input id="count" name="count" type="number" min={3} max={40} defaultValue={10} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="skill">Kỹ năng</label>
          <select id="skill" name="skill" className="select" defaultValue="GRAMMAR">
            <option value="GRAMMAR">Ngữ pháp</option>
            <option value="READING">Reading</option>
            <option value="VOCAB">Từ vựng</option>
            <option value="MIXED">Tổng hợp</option>
          </select>
        </div>
      </div>
      <fieldset>
        <legend className="label">Dạng câu hỏi</legend>
        <div className="grid grid-cols-2 gap-1.5 text-sm">
          {[["MCQ", "Trắc nghiệm", true], ["TFNG", "True/False/Not Given", false], ["FILL", "Điền chỗ trống", true], ["SHORT", "Trả lời ngắn", false]].map(([v, l, on]) => (
            <label key={v as string} className="flex items-center gap-2"><input type="checkbox" name="types" value={v as string} defaultChecked={on as boolean} /> {l}</label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="focus">Trọng tâm (không bắt buộc)</label>
        <input id="focus" name="focus" className="input" placeholder="vd. phân biệt which / that; mệnh đề rút gọn" />
      </div>
      <div>
        <label className="label" htmlFor="level">Trình độ</label>
        <input id="level" name="level" className="input" placeholder="IELTS 5.0–6.5" />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="asPassage" className="mt-1" />
        <span>Hiển thị tài liệu cho học viên như bài đọc (dùng cho bài Reading)</span>
      </label>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary w-full" disabled={pending || !aiOn}>{pending ? "AI đang soạn câu hỏi (≈30–60 giây)…" : "Tạo bài tập bằng AI"}</button>
      {!aiOn && <p className="text-xs text-warn">Cần cấu hình ANTHROPIC_API_KEY để dùng tính năng này.</p>}
    </form>
  );
}
