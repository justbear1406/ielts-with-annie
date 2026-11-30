"use client";
import { useActionState } from "react";
import { login, setupTutor } from "./actions";

export function LoginForm({ mode }: { mode: "login" | "setup" }) {
  const [err, action, pending] = useActionState(mode === "login" ? login : setupTutor, null);
  return (
    <form action={action} className="space-y-4">
      {mode === "setup" && (
        <div>
          <label className="label" htmlFor="name">Họ tên giáo viên</label>
          <input className="input" id="name" name="name" required />
        </div>
      )}
      <div>
        <label className="label" htmlFor="username">Tên đăng nhập</label>
        <input className="input" id="username" name="username" autoComplete="username" autoCapitalize="none" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Mật khẩu</label>
        <input className="input" id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
      </div>
      {err && <p className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản giáo viên"}
      </button>
    </form>
  );
}
