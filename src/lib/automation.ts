import type { AutoRule } from "@prisma/client";
import { prisma } from "./db";
import { syncVocabSet } from "./vocabSync";
import { generateFromVocab, type VocabGenOptions } from "./generate";
import { TZ, sample } from "./utils";
import { sweepExpired } from "./access";
import { retryPendingGrading } from "./grading";

export const WEEKDAY_LABEL = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** Calendar date and weekday in the tutor's timezone. */
function localDay(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday: wd, label: `${get("day")}/${get("month")}` };
}

export function isDue(rule: Pick<AutoRule, "active" | "weekdays" | "lastRunAt">, now = new Date()) {
  if (!rule.active) return false;
  const today = localDay(now);
  if (!rule.weekdays.includes(today.weekday)) return false;
  return !rule.lastRunAt || localDay(rule.lastRunAt).date !== today.date;
}

/** Runs one rule: sync the sheet, pick words, build an exercise, assign it. */
export async function runRule(ruleId: string): Promise<string> {
  const rule = await prisma.autoRule.findUniqueOrThrow({ where: { id: ruleId }, include: { vocabSet: true } });
  const now = new Date();
  let note = "";
  try {
    if (rule.vocabSet.sourceUrl) {
      try {
        const r = await syncVocabSet(rule.vocabSetId);
        note = `Đồng bộ Sheet: +${r.added} từ mới. `;
      } catch (e) {
        note = `Không đồng bộ được Sheet (${e instanceof Error ? e.message : "lỗi"}), dùng dữ liệu cũ. `;
      }
    }
    let items = await prisma.vocabItem.findMany({ where: { setId: rule.vocabSetId, ...(rule.topic ? { topic: rule.topic } : {}) } });
    if (items.length < 4) throw new Error("Bộ từ có ít hơn 4 từ.");
    if (rule.freshFirst) {
      // unused words first (newest rows first), then the ones used longest ago
      items = [...items].sort((a, b) => {
        if (!a.lastUsedAt && !b.lastUsedAt) return b.createdAt.getTime() - a.createdAt.getTime();
        if (!a.lastUsedAt) return -1;
        if (!b.lastUsedAt) return 1;
        return a.lastUsedAt.getTime() - b.lastUsedAt.getTime();
      });
    }
    const pick = rule.freshFirst ? items.slice(0, rule.wordCount) : sample(items, rule.wordCount);
    const pool = await prisma.vocabItem.findMany({ where: { setId: rule.vocabSetId } });
    // generate from the picked words, but draw distractors from the whole set
    const qs = generateFromVocab(pick, { count: rule.wordCount, types: rule.types as VocabGenOptions["types"] }, pool);
    if (!qs.length) throw new Error("Không tạo được câu hỏi nào.");
    const usedWords = new Set(pick.map((i) => i.id));

    const day = localDay(now);
    const ex = await prisma.exercise.create({
      data: {
        title: `${rule.vocabSet.title} – ${day.label}`,
        skill: "VOCAB",
        description: "Bài tập tự động từ bộ từ vựng của lớp.",
        vocabSetId: rule.vocabSetId,
        questions: { create: qs.map((q, i) => ({ ...q, order: i, options: q.options ?? undefined, points: 1 })) },
      },
    });
    const a = await prisma.assignment.create({
      data: {
        title: ex.title,
        exerciseId: ex.id,
        classId: rule.classId,
        dueAt: new Date(now.getTime() + rule.dueDays * 864e5),
        timeLimitMin: rule.timeLimitMin,
        maxViolations: rule.maxViolations,
        auto: true,
      },
    });
    await prisma.vocabItem.updateMany({ where: { id: { in: [...usedWords] } }, data: { lastUsedAt: now } });
    note += `Đã giao “${a.title}” (${qs.length} câu).`;
  } catch (e) {
    note += `Lỗi: ${e instanceof Error ? e.message : "không rõ"}`;
  }
  await prisma.autoRule.update({ where: { id: ruleId }, data: { lastRunAt: now, lastResult: note } });
  return note;
}

/** Everything the server does on its own: called daily by the cron job. */
export async function runScheduledWork() {
  const log: string[] = [];
  const rules = await prisma.autoRule.findMany({ where: { active: true } });
  for (const r of rules) if (isDue(r)) log.push(`${r.name}: ${await runRule(r.id)}`);

  // keep sheets that have no rule fresh as well
  const sets = await prisma.vocabSet.findMany({ where: { autoSync: true, sourceUrl: { not: null }, rules: { none: { active: true } } } });
  for (const s of sets) {
    try {
      const r = await syncVocabSet(s.id);
      log.push(`Sheet “${s.title}”: +${r.added} / ~${r.updated} / -${r.removed}`);
    } catch (e) {
      log.push(`Sheet “${s.title}”: ${e instanceof Error ? e.message : "lỗi"}`);
    }
  }
  await sweepExpired();
  const graded = await retryPendingGrading();
  if (graded) log.push(`Chấm lại ${graded} bài Writing còn chờ.`);
  return log;
}
