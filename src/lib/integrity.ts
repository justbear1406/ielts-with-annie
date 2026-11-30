import type { AttemptEvent } from "@prisma/client";

/** Weight of each client/server event in the 0-100 suspicion score. */
export const EVENT_WEIGHT: Record<string, number> = {
  TAB_HIDDEN: 8,
  WINDOW_BLUR: 3,
  FULLSCREEN_EXIT: 8,
  COPY: 5,
  PASTE: 10,
  LARGE_PASTE: 20,
  CONTEXT_MENU: 2,
  DEVTOOLS: 15,
  MULTI_SESSION: 25,
  PRINT_SCREEN: 5,
  LATE_SUBMIT: 10,
};

export const EVENT_LABEL: Record<string, string> = {
  TAB_HIDDEN: "Rời tab / chuyển ứng dụng",
  WINDOW_BLUR: "Mất focus cửa sổ",
  FULLSCREEN_EXIT: "Thoát toàn màn hình",
  COPY: "Sao chép (copy)",
  PASTE: "Dán (paste)",
  LARGE_PASTE: "Dán đoạn văn dài",
  CONTEXT_MENU: "Chuột phải",
  DEVTOOLS: "Mở DevTools",
  MULTI_SESSION: "Mở bài trên thiết bị/tab khác",
  PRINT_SCREEN: "Chụp màn hình (PrintScreen)",
  LATE_SUBMIT: "Nộp sau hạn thời gian",
  FAST_TYPING: "Văn bản xuất hiện quá nhanh",
};

export function computeSuspicion(p: { events: Pick<AttemptEvent, "type">[]; startedAt: Date; submittedAt: Date; questionCount: number }) {
  let s = 0;
  for (const e of p.events) s += EVENT_WEIGHT[e.type] ?? 5;
  const secs = (p.submittedAt.getTime() - p.startedAt.getTime()) / 1000;
  if (p.questionCount >= 5 && secs / p.questionCount < 2.5) s += 20; // answered impossibly fast
  return Math.min(100, Math.round(s));
}

export function suspicionLevel(s: number): { label: string; tone: "ok" | "warn" | "bad" } {
  if (s >= 50) return { label: "Nghi vấn cao", tone: "bad" };
  if (s >= 20) return { label: "Cần xem", tone: "warn" };
  return { label: "Bình thường", tone: "ok" };
}

// ---------- Cross-student checks ----------

function shingles(text: string, n = 5): Set<string> {
  const w = text.toLowerCase().replace(/[^a-z0-9'\s]/g, " ").split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  return out;
}

export function textSimilarity(a: string, b: string): number {
  const A = shingles(a);
  const B = shingles(b);
  if (A.size < 5 || B.size < 5) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size);
}

export type PairFlag = { a: string; b: string; kind: "WRITING" | "SAME_WRONG"; value: number; detail: string };

/**
 * Compares submissions of one assignment pairwise:
 * - essays sharing many 5-word sequences (copied writing)
 * - many identical wrong answers on objective questions (shared answer key)
 */
export function crossCheck(subs: { studentName: string; results: { questionId: string; response: string; correct: boolean | null; writing: boolean }[] }[]): PairFlag[] {
  const flags: PairFlag[] = [];
  for (let i = 0; i < subs.length; i++) {
    for (let j = i + 1; j < subs.length; j++) {
      const A = subs[i];
      const B = subs[j];
      const bMap = new Map(B.results.map((r) => [r.questionId, r]));
      let sameWrong = 0;
      let wrongBoth = 0;
      for (const ra of A.results) {
        const rb = bMap.get(ra.questionId);
        if (!rb) continue;
        if (ra.writing && rb.writing) {
          const sim = textSimilarity(ra.response, rb.response);
          if (sim >= 0.25) flags.push({ a: A.studentName, b: B.studentName, kind: "WRITING", value: sim, detail: `${Math.round(sim * 100)}% cụm 5 từ trùng nhau` });
        } else if (ra.correct === false && rb.correct === false && ra.response.trim() && rb.response.trim()) {
          wrongBoth++;
          if (ra.response.trim().toLowerCase() === rb.response.trim().toLowerCase()) sameWrong++;
        }
      }
      if (sameWrong >= 3 && sameWrong / Math.max(1, wrongBoth) >= 0.6) {
        flags.push({ a: A.studentName, b: B.studentName, kind: "SAME_WRONG", value: sameWrong / wrongBoth, detail: `${sameWrong}/${wrongBoth} câu sai giống hệt nhau` });
      }
    }
  }
  return flags.sort((x, y) => y.value - x.value);
}
