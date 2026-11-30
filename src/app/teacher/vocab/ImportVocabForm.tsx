"use client";
import { useActionState, useState } from "react";
import { importVocab } from "../actions";

export function ImportVocabForm() {
  const [err, action, pending] = useActionState(importVocab, null);
  const [tab, setTab] = useState<"sheet" | "file" | "paste">("sheet");
  return (
    <form action={action} className="card space-y-4 p-4">
      <div>
        <label className="label" htmlFor="title">Tên bộ từ</label>
        <input id="title" name="title" className="input" placeholder="vd. Cambridge 18 – Environment" />
      </div>
      <div className="flex gap-1 rounded-lg bg-sunken p-1 text-sm" role="tablist">
        {([["sheet", "Google Sheet"], ["file", "File Excel/CSV"], ["paste", "Dán bảng"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-md px-2 py-1.5 font-medium ${tab === k ? "bg-surface shadow-sm" : "text-muted"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === "sheet" && (
        <div>
          <label className="label" htmlFor="url">Link Google Sheet</label>
          <input id="url" name="url" className="input" placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0" />
          <p className="mt-2 text-xs text-muted">
            Chia sẻ sheet ở chế độ <b>Bất kỳ ai có đường liên kết → Người xem</b>. Mở đúng tab (gid) muốn lấy rồi copy link. Sau này sửa sheet, bấm “Đồng bộ lại” để cập nhật.
          </p>
        </div>
      )}
      {tab === "file" && (
        <div>
          <label className="label" htmlFor="file">File .xlsx, .xls hoặc .csv</label>
          <input id="file" name="file" type="file" accept=".xlsx,.xls,.csv,.tsv,.txt" className="input" />
        </div>
      )}
      {tab === "paste" && (
        <div>
          <label className="label" htmlFor="pasted">Copy các ô trong Excel/Sheets rồi dán vào đây (kèm dòng tiêu đề)</label>
          <textarea id="pasted" name="pasted" rows={6} className="textarea font-mono text-xs" placeholder={"word,meaning,example\nmitigate,giảm nhẹ,Governments must mitigate the effects of climate change."} />
        </div>
      )}
      <div className="rounded-lg bg-sunken p-3 text-xs text-muted">
        <b className="text-ink">Cột được nhận diện:</b> word/từ · meaning/nghĩa · example/ví dụ · ipa/phiên âm · pos/loại từ · synonyms/đồng nghĩa · topic/chủ đề. Chỉ bắt buộc hai cột đầu.
      </div>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Đang đọc dữ liệu…" : "Nhập bộ từ"}</button>
    </form>
  );
}
