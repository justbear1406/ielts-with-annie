"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refreshes the page while AI grading is still running. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 10_000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}
