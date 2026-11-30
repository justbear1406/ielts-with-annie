export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sample<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

/** Normalize a free-text answer for comparison. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[.,!?;:"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(s: string): number {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: TZ });
}

export function pct(score: number | null | undefined, max: number | null | undefined): number | null {
  if (score == null || !max) return null;
  return Math.round((score / max) * 1000) / 10;
}

/** IELTS Academic Reading raw score (out of 40) → band. */
export function readingBand(correctOf40: number): number {
  const t: [number, number][] = [
    [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5],
  ];
  for (const [min, band] of t) if (correctOf40 >= min) return band;
  return correctOf40 > 0 ? 2 : 0;
}

export function roundBand(x: number): number {
  return Math.round(x * 2) / 2;
}

export const QTYPE_LABEL: Record<string, string> = {
  MCQ: "Trắc nghiệm",
  TFNG: "True / False / Not Given",
  YNNG: "Yes / No / Not Given",
  FILL: "Điền vào chỗ trống",
  SPELLING: "Viết từ (chính tả)",
  SHORT: "Trả lời ngắn",
  WRITING_T1: "Writing Task 1",
  WRITING_T2: "Writing Task 2",
};

export const SKILL_LABEL: Record<string, string> = {
  VOCAB: "Từ vựng",
  READING: "Reading",
  GRAMMAR: "Ngữ pháp",
  WRITING: "Writing",
  LISTENING: "Listening",
  MIXED: "Tổng hợp",
};

export const isWriting = (t: string) => t === "WRITING_T1" || t === "WRITING_T2";

/** Timezone used to interpret dates the tutor types in (deadlines). */
export const TZ = process.env.APP_TIMEZONE || "Asia/Ho_Chi_Minh";

function tzOffsetMinutes(date: Date, tz: string) {
  const local = new Date(date.toLocaleString("en-US", { timeZone: tz }));
  const utc = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
  return (local.getTime() - utc.getTime()) / 60000;
}

/** "2026-12-01T20:00" typed in TZ → Date. */
export function parseLocalDateTime(v: string): Date | null {
  if (!v) return null;
  const asUtc = new Date(`${v}:00Z`);
  if (isNaN(asUtc.getTime())) return null;
  return new Date(asUtc.getTime() - tzOffsetMinutes(asUtc, TZ) * 60000);
}

export function assignmentState(a: { openAt: Date | null; dueAt: Date | null }) {
  const now = new Date();
  if (a.openAt && a.openAt > now) return { label: "Chưa mở", tone: "mute" as const };
  if (a.dueAt && a.dueAt < now) return { label: "Đã đóng", tone: "mute" as const };
  return { label: "Đang mở", tone: "ok" as const };
}

