"use client";
import { useState } from "react";

/** Two-step button: first click arms it, second click submits the surrounding form. */
export function ConfirmButton({ children, confirm = "Bấm lần nữa để xác nhận", className = "btn btn-sm btn-danger" }: { children: React.ReactNode; confirm?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      className={className}
      type={armed ? "submit" : "button"}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          setTimeout(() => setArmed(false), 4000);
        }
      }}
    >
      {armed ? confirm : children}
    </button>
  );
}
