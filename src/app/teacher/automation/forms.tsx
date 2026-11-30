"use client";
import { useActionState, useState } from "react";
import { runRuleNow, saveRule } from "../actions";

const DAYS = [[1, "T2"], [2, "T3"], [3, "T4"], [4, "T5"], [5, "T6"], [6, "T7"], [0, "CN"]] as const;
const TYPES = [["MEANING", "Chọn nghĩa đúng", true], ["WORD", "Chọn từ theo nghĩa", true], ["FILL", "Điền từ vào câu", true], ["SPELLING", "Viết chính tả", false], ["SYNONYM", "Từ đồng nghĩa", false]] as const;

type SetOpt = { id: string; title: string; sheet: boolean; count: number; topics: string[] };

export function RuleForm({ sets, classes }: { sets: SetOpt[]; classes: { id: string; name: string }[] }) {
  const [err, action, pending] = useActionState(saveRule, null);
  const [setId, setSetId] = useState(sets[0]?.id ?? "");
  const cur = sets.find((s) => s.id === setId);
  return (
    <form action={action} className="card grid gap-5 p-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Tên lịch</label>
          <input id="name" name="name" className="input" placeholder="vd. Từ vựng 6.5 – thứ 2/4/6" />
        </div>
        <div>
          <label className="label" htmlFor="vocabSetId">Lấy từ bộ từ vựng</label>
          <select id="vocabSetId" name="vocabSetId" className="select" value={setId} onChange={(e) => setSetId(e.target.value)}>
            {sets.map((s) => <option key={s.id} value={s.id}>{s.title} ({s.count} từ{s.sheet ? ", Google Sheet" : ""})</option>)}
          </select>
          {cur && !cur.sheet && <p className="mt-1 text-xs text-warn">Bộ này không nối với Google Sheet nên sẽ không có từ mới tự động.</p>}
        </div>
        {cur && cur.topics.length > 0 && (
          <div>
            <label className="label" htmlFor="topic">Chỉ lấy chủ đề</label>
            <select id="topic" name="topic" className="select">
              <option value="">Tất cả</option>
              {cur.topics.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="classId">Giao cho</label>
          <select id="classId" name="classId" className="select">
            <option value="">Tất cả học viên</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="label">Giao vào các ngày</legend>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map(([v, l]) => (
              <label key={v} className="cursor-pointer">
                <input type="checkbox" name="weekdays" value={v} defaultChecked={[1, 3, 5].includes(v)} className="peer sr-only" />
                <span className="inline-grid h-9 w-11 place-items-center rounded-md border border-line text-sm font-semibold text-muted peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="wordCount">Số từ mỗi bài</label>
            <input id="wordCount" name="wordCount" type="number" min={4} max={100} defaultValue={15} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="dueDays">Hạn nộp (ngày)</label>
            <input id="dueDays" name="dueDays" type="number" min={1} max={30} defaultValue={2} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="timeLimitMin">Thời gian làm (phút)</label>
            <input id="timeLimitMin" name="timeLimitMin" type="number" min={1} placeholder="không giới hạn" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="maxViolations">Tự nộp khi rời màn hình</label>
            <input id="maxViolations" name="maxViolations" type="number" min={0} defaultValue={5} className="input" />
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="freshFirst" defaultChecked className="mt-1" />
          <span>Ưu tiên từ mới thêm / chưa từng ra đề, sau đó ôn lại từ lâu chưa gặp</span>
        </label>
        <fieldset>
          <legend className="label">Dạng câu hỏi</legend>
          <div className="grid grid-cols-2 gap-1.5 text-sm">
            {TYPES.map(([v, l, on]) => <label key={v} className="flex items-center gap-2"><input type="checkbox" name="types" value={v} defaultChecked={on} /> {l}</label>)}
          </div>
        </fieldset>
        {err && <p className="text-sm text-bad">{err}</p>}
        <button className="btn btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu lịch"}</button>
      </div>
    </form>
  );
}

export function RunNowButton({ id }: { id: string }) {
  const [msg, action, pending] = useActionState(runRuleNow, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {msg && <span className="max-w-[16rem] text-xs text-muted">{msg}</span>}
      <button className="btn btn-sm" disabled={pending}>{pending ? "Đang chạy…" : "Chạy ngay"}</button>
    </form>
  );
}
