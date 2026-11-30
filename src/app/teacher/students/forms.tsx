"use client";
import { useActionState, useState } from "react";
import { createStudents, resetPassword } from "../actions";

export function CreateStudentsForm({ classes }: { classes: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createStudents, null);
  const [copied, setCopied] = useState(false);
  const text = state?.created.map((c) => `${c.name}\t${c.username}\t${c.password}`).join("\n") ?? "";
  return (
    <div className="card p-4">
      <form action={action} className="space-y-3">
        <div>
          <label className="label" htmlFor="lines">Mỗi dòng một học viên: “Họ tên” hoặc “Họ tên, tên đăng nhập”</label>
          <textarea id="lines" name="lines" rows={5} className="textarea font-mono text-sm" placeholder={"Nguyễn Minh Anh\nTrần Bảo Ngọc, ngoc.tran"} required />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor="classId">Vào lớp</label>
            <select id="classId" name="classId" className="select">
              <option value="">— Không lớp —</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" disabled={pending}>{pending ? "Đang tạo…" : "Tạo tài khoản"}</button>
        </div>
      </form>
      {state?.error && <p className="mt-3 text-sm text-warn">{state.error}</p>}
      {state && state.created.length > 0 && (
        <div className="mt-4 rounded-lg bg-ok-soft p-3 text-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <b className="text-ok">Đã tạo {state.created.length} tài khoản. Mật khẩu chỉ hiện một lần — hãy lưu lại.</b>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}
            >
              {copied ? "Đã chép" : "Chép tất cả"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Họ tên</th><th>Tên đăng nhập</th><th>Mật khẩu</th></tr></thead>
              <tbody>
                {state.created.map((c) => (
                  <tr key={c.username}><td>{c.name}</td><td className="font-mono">{c.username}</td><td className="font-mono">{c.password}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ResetPasswordButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resetPassword, null);
  if (state?.password)
    return <span className="pill pill-ok font-mono" title="Mật khẩu mới">{state.password}</span>;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-sm" disabled={pending}>Đặt lại MK</button>
    </form>
  );
}
