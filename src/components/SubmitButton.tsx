"use client";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, pending, className = "btn btn-primary" }: { children: React.ReactNode; pending?: string; className?: string }) {
  const { pending: p } = useFormStatus();
  return (
    <button className={className} disabled={p}>
      {p ? pending ?? "Đang xử lý…" : children}
    </button>
  );
}
