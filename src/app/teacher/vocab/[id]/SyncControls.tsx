"use client";
import { useActionState } from "react";
import { resyncVocab } from "../../actions";

export function ResyncButton({ id }: { id: string }) {
  const [msg, action, pending] = useActionState(resyncVocab, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {msg && <span className="text-xs text-muted">{msg}</span>}
      <button className="btn" disabled={pending}>{pending ? "Đang đồng bộ…" : "Đồng bộ ngay"}</button>
    </form>
  );
}
