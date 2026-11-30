"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { hashPassword, requireTutor } from "@/lib/auth";
import { fetchSheet, parseCsv, parseWorkbook, type VocabRow } from "@/lib/vocab";
import { extractText } from "@/lib/extract";
import { syncVocabSet } from "@/lib/vocabSync";
import { runRule } from "@/lib/automation";
import { setSetting } from "@/lib/settings";
import { generateFromVocab, type VocabGenOptions } from "@/lib/generate";
import { aiEnabled, extractSamples, generateFromMaterial } from "@/lib/ai";
import { aiGradeAttempt, recomputeAttempt } from "@/lib/grading";
import { parseLocalDateTime, roundBand } from "@/lib/utils";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v === "" ? null : Number(v);
};
const bool = (fd: FormData, k: string) => fd.get(k) === "on";

function genPassword() {
  // readable 8-char password, no ambiguous characters
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function slug(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "");
}

// ---------------- Classes & students ----------------

export async function createClass(fd: FormData) {
  await requireTutor();
  const name = str(fd, "name");
  if (name) await prisma.class.create({ data: { name, note: str(fd, "note") || null } });
  revalidatePath("/teacher/students");
}

export async function deleteClass(fd: FormData) {
  await requireTutor();
  await prisma.class.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/teacher/students");
}

export type CreatedAccount = { name: string; username: string; password: string };

/** Each line: "Họ tên" or "Họ tên, username". Passwords are generated and shown once. */
export async function createStudents(_: { created: CreatedAccount[]; error?: string } | null, fd: FormData) {
  await requireTutor();
  const classId = str(fd, "classId") || null;
  const lines = str(fd, "lines").split("\n").map((l) => l.trim()).filter(Boolean);
  const created: CreatedAccount[] = [];
  const skipped: string[] = [];
  for (const line of lines) {
    const [rawName, rawUser] = line.split(/[,;\t]/).map((x) => x.trim());
    if (!rawName) continue;
    let username = (rawUser || slug(rawName)).toLowerCase();
    if (!rawUser) {
      const base = username;
      let i = 1;
      while (await prisma.user.findUnique({ where: { username } })) username = `${base}${++i}`;
    } else if (await prisma.user.findUnique({ where: { username } })) {
      skipped.push(`${rawName} (${username} đã tồn tại)`);
      continue;
    }
    const password = genPassword();
    await prisma.user.create({ data: { name: rawName, username, classId, role: "STUDENT", passwordHash: await hashPassword(password) } });
    created.push({ name: rawName, username, password });
  }
  revalidatePath("/teacher/students");
  return { created, error: skipped.length ? `Bỏ qua: ${skipped.join("; ")}` : undefined };
}

export async function resetPassword(_: { password?: string } | null, fd: FormData) {
  await requireTutor();
  const password = genPassword();
  await prisma.user.update({ where: { id: str(fd, "id") }, data: { passwordHash: await hashPassword(password) } });
  return { password };
}

export async function updateStudent(fd: FormData) {
  await requireTutor();
  const id = str(fd, "id");
  await prisma.user.update({
    where: { id, role: "STUDENT" },
    data: { name: str(fd, "name") || undefined, classId: str(fd, "classId") || null, active: fd.get("active") !== null ? bool(fd, "active") : undefined },
  });
  revalidatePath("/teacher/students");
}

export async function toggleStudent(fd: FormData) {
  await requireTutor();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: str(fd, "id") } });
  await prisma.user.update({ where: { id: u.id }, data: { active: !u.active } });
  revalidatePath("/teacher/students");
}

export async function deleteStudent(fd: FormData) {
  await requireTutor();
  await prisma.user.delete({ where: { id: str(fd, "id"), role: "STUDENT" } });
  revalidatePath("/teacher/students");
}

// ---------------- Vocabulary ----------------

export async function importVocab(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const title = str(fd, "title");
  const url = str(fd, "url");
  const file = fd.get("file") as File | null;
  let rows: VocabRow[] = [];
  let source = "MANUAL";
  try {
    if (url) {
      rows = await fetchSheet(url);
      source = "SHEET";
    } else if (file && file.size > 0) {
      source = "FILE";
      const n = file.name.toLowerCase();
      rows = n.endsWith(".csv") || n.endsWith(".tsv") || n.endsWith(".txt") ? parseCsv(await file.text()) : parseWorkbook(await file.arrayBuffer());
    } else {
      const pasted = str(fd, "pasted");
      if (pasted) rows = parseCsv(pasted.includes("\t") && !pasted.includes(",") ? pasted.replace(/\t/g, ",") : pasted);
    }
  } catch (e) {
    return e instanceof Error ? e.message : "Không đọc được dữ liệu.";
  }
  if (!rows.length) return "Không tìm thấy dòng nào có đủ cột Từ và Nghĩa. Dòng đầu nên là tiêu đề: word, meaning, example, ipa, pos…";
  const set = await prisma.vocabSet.create({
    data: {
      title: title || (file?.name ?? "Bộ từ vựng mới"),
      source,
      sourceUrl: url || null,
      syncedAt: new Date(),
      items: { create: rows },
    },
  });
  redirect(`/teacher/vocab/${set.id}`);
}

export async function resyncVocab(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const id = str(fd, "id");
  try {
    const r = await syncVocabSet(id);
    revalidatePath(`/teacher/vocab/${id}`);
    return `Đã đồng bộ: ${r.added} từ mới, ${r.updated} từ cập nhật, ${r.removed} từ bị xoá khỏi Sheet.`;
  } catch (e) {
    return e instanceof Error ? e.message : "Không đồng bộ được.";
  }
}

export async function toggleAutoSync(fd: FormData) {
  await requireTutor();
  const set = await prisma.vocabSet.findUniqueOrThrow({ where: { id: str(fd, "id") } });
  await prisma.vocabSet.update({ where: { id: set.id }, data: { autoSync: !set.autoSync } });
  revalidatePath(`/teacher/vocab/${set.id}`);
}

export async function deleteVocabSet(fd: FormData) {
  await requireTutor();
  await prisma.vocabSet.delete({ where: { id: str(fd, "id") } });
  redirect("/teacher/vocab");
}

export async function generateVocabExercise(fd: FormData) {
  await requireTutor();
  const set = await prisma.vocabSet.findUniqueOrThrow({ where: { id: str(fd, "setId") }, include: { items: true } });
  const topic = str(fd, "topic");
  const items = topic ? set.items.filter((i) => i.topic === topic) : set.items;
  const opt: VocabGenOptions = {
    count: num(fd, "count") ?? 20,
    types: fd.getAll("types").map(String) as VocabGenOptions["types"],
  };
  const qs = generateFromVocab(items, opt);
  const ex = await prisma.exercise.create({
    data: {
      title: str(fd, "title") || `${set.title}${topic ? ` – ${topic}` : ""}`,
      skill: "VOCAB",
      vocabSetId: set.id,
      questions: { create: qs.map((q, i) => ({ ...q, order: i, options: q.options ?? undefined, points: 1 })) },
    },
  });
  redirect(`/teacher/exercises/${ex.id}`);
}

// ---------------- Theory materials ----------------

export async function uploadMaterial(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const file = fd.get("file") as File | null;
  if (!file || file.size === 0) return "Chọn một file.";
  if (file.size > 20 * 1024 * 1024) return "File tối đa 20MB.";
  let text = "";
  try {
    text = await extractText(file);
  } catch (e) {
    return e instanceof Error ? e.message : "Không đọc được file.";
  }
  if (text.length < 50) return "File gần như không có chữ (có thể là PDF dạng ảnh scan). Hãy dùng PDF có chữ chọn được hoặc DOCX.";
  const m = await prisma.material.create({ data: { title: str(fd, "title") || file.name, filename: file.name, text } });
  redirect(`/teacher/materials/${m.id}`);
}

export async function deleteMaterial(fd: FormData) {
  await requireTutor();
  await prisma.material.delete({ where: { id: str(fd, "id") } });
  redirect("/teacher/materials");
}

export async function generateMaterialExercise(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  if (!aiEnabled()) return "Chưa cấu hình ANTHROPIC_API_KEY nên chưa tạo câu hỏi tự động được. Bạn vẫn có thể tạo bài và nhập câu hỏi thủ công.";
  const m = await prisma.material.findUniqueOrThrow({ where: { id: str(fd, "materialId") } });
  const types = fd.getAll("types").map(String);
  let qs;
  try {
    qs = await generateFromMaterial({ text: m.text, count: num(fd, "count") ?? 10, types: types.length ? types : ["MCQ"], focus: str(fd, "focus"), level: str(fd, "level") });
  } catch (e) {
    return e instanceof Error ? e.message : "AI gặp lỗi, thử lại sau.";
  }
  const asPassage = bool(fd, "asPassage");
  const ex = await prisma.exercise.create({
    data: {
      title: str(fd, "title") || `Bài tập: ${m.title}`,
      skill: str(fd, "skill") || "GRAMMAR",
      materialId: m.id,
      passage: asPassage ? m.text : null,
      questions: { create: qs.map((q, i) => ({ type: q.type, prompt: q.prompt, options: q.options, answer: q.answer, explanation: q.explanation, order: i, points: 1 })) },
    },
  });
  redirect(`/teacher/exercises/${ex.id}`);
}

// ---------------- Exercises & questions ----------------

export async function createExercise(fd: FormData) {
  await requireTutor();
  const ex = await prisma.exercise.create({
    data: { title: str(fd, "title") || "Bài tập mới", skill: str(fd, "skill") || "MIXED", description: str(fd, "description") || null },
  });
  redirect(`/teacher/exercises/${ex.id}`);
}

export async function updateExercise(fd: FormData) {
  await requireTutor();
  const id = str(fd, "id");
  await prisma.exercise.update({
    where: { id },
    data: { title: str(fd, "title"), skill: str(fd, "skill"), description: str(fd, "description") || null, passage: str(fd, "passage") || null },
  });
  revalidatePath(`/teacher/exercises/${id}`);
}

export async function deleteExercise(fd: FormData) {
  await requireTutor();
  await prisma.exercise.delete({ where: { id: str(fd, "id") } });
  redirect("/teacher/exercises");
}

function questionData(fd: FormData) {
  const type = str(fd, "type");
  const options = type === "MCQ" ? str(fd, "options").split("\n").map((s) => s.trim()).filter(Boolean) : undefined;
  let answer = str(fd, "answer").split("\n").map((s) => s.trim()).filter(Boolean);
  if (type === "MCQ" && options) {
    // allow "B" or "2" as the answer for convenience
    answer = answer.map((a) => {
      const letter = a.match(/^[A-Ha-h]$/) ? a.toUpperCase().charCodeAt(0) - 65 : a.match(/^\d$/) ? Number(a) - 1 : -1;
      return letter >= 0 && options[letter] ? options[letter] : a;
    });
  }
  if (type === "TFNG" || type === "YNNG") answer = answer.map((a) => a.toUpperCase());
  return {
    type,
    prompt: str(fd, "prompt"),
    options,
    answer,
    explanation: str(fd, "explanation") || null,
    points: num(fd, "points") ?? 1,
    minWords: num(fd, "minWords"),
  };
}

export async function saveQuestion(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const exerciseId = str(fd, "exerciseId");
  const id = str(fd, "id");
  const data = questionData(fd);
  if (!data.prompt) return "Thiếu nội dung câu hỏi.";
  if (data.type === "MCQ" && (data.options?.length ?? 0) < 2) return "Trắc nghiệm cần ít nhất 2 lựa chọn (mỗi dòng một lựa chọn).";
  if (data.type === "MCQ" && !data.answer.every((a) => data.options!.includes(a))) return "Đáp án phải trùng với một lựa chọn (hoặc ghi A/B/C/D).";
  if (!data.type.startsWith("WRITING") && data.answer.length === 0) return "Thiếu đáp án.";
  if (id) {
    await prisma.question.update({ where: { id }, data: { ...data, options: data.options ?? undefined } });
  } else {
    const count = await prisma.question.count({ where: { exerciseId } });
    await prisma.question.create({ data: { ...data, options: data.options ?? undefined, exerciseId, order: count } });
  }
  revalidatePath(`/teacher/exercises/${exerciseId}`);
  return null;
}

export async function deleteQuestion(fd: FormData) {
  await requireTutor();
  const q = await prisma.question.delete({ where: { id: str(fd, "id") } });
  revalidatePath(`/teacher/exercises/${q.exerciseId}`);
}

// ---------------- Assignments ----------------

export async function createAssignment(fd: FormData) {
  await requireTutor();
  const exerciseId = str(fd, "exerciseId");
  const ex = await prisma.exercise.findUniqueOrThrow({ where: { id: exerciseId } });
  const toDate = (k: string) => parseLocalDateTime(str(fd, k));
  const a = await prisma.assignment.create({
    data: {
      title: str(fd, "title") || ex.title,
      exerciseId,
      classId: str(fd, "classId") || null,
      openAt: toDate("openAt"),
      dueAt: toDate("dueAt"),
      timeLimitMin: num(fd, "timeLimitMin"),
      maxAttempts: num(fd, "maxAttempts") ?? 1,
      shuffleQuestions: bool(fd, "shuffleQuestions"),
      shuffleOptions: bool(fd, "shuffleOptions"),
      requireFullscreen: bool(fd, "requireFullscreen"),
      blockCopyPaste: bool(fd, "blockCopyPaste"),
      maxViolations: num(fd, "maxViolations") ?? 0,
      showAnswers: bool(fd, "showAnswers"),
    },
  });
  redirect(`/teacher/assignments/${a.id}`);
}

export async function deleteAssignment(fd: FormData) {
  await requireTutor();
  await prisma.assignment.delete({ where: { id: str(fd, "id") } });
  redirect("/teacher/assignments");
}

export async function closeAssignment(fd: FormData) {
  await requireTutor();
  const id = str(fd, "id");
  await prisma.assignment.update({ where: { id }, data: { dueAt: new Date() } });
  revalidatePath(`/teacher/assignments/${id}`);
}

// ---------------- Grading ----------------

export async function gradeWritingManually(fd: FormData) {
  await requireTutor();
  const resultId = str(fd, "resultId");
  const r = await prisma.questionResult.findUniqueOrThrow({ where: { id: resultId } });
  const crit = ["task_response", "coherence_cohesion", "lexical_resource", "grammatical_range_accuracy"] as const;
  const prev = (r.feedback ?? {}) as Record<string, unknown>;
  const scores = Object.fromEntries(crit.map((c) => [c, num(fd, c) ?? 0]));
  const overall = roundBand(crit.reduce((s, c) => s + (scores[c] as number), 0) / 4);
  await prisma.questionResult.update({
    where: { id: resultId },
    data: {
      gradedBy: "TUTOR",
      points: (overall / 9) * r.maxPoints,
      feedback: { ...prev, ...scores, overall, tutorNote: str(fd, "tutorNote") || null },
    },
  });
  await recomputeAttempt(r.attemptId);
  if (bool(fd, "saveSample")) {
    const q = await prisma.question.findUnique({ where: { id: r.questionId } });
    if (q && str(fd, "tutorNote")) {
      await prisma.gradingSample.create({
        data: {
          taskType: q.type,
          prompt: q.prompt,
          essay: r.response,
          tr: scores.task_response as number,
          cc: scores.coherence_cohesion as number,
          lr: scores.lexical_resource as number,
          gra: scores.grammatical_range_accuracy as number,
          overall,
          feedback: str(fd, "tutorNote"),
        },
      });
    }
  }
  revalidatePath(`/teacher/attempts/${r.attemptId}`);
}

export async function overridePoints(fd: FormData) {
  await requireTutor();
  const r = await prisma.questionResult.findUniqueOrThrow({ where: { id: str(fd, "resultId") } });
  const correct = str(fd, "correct") === "1";
  await prisma.questionResult.update({ where: { id: r.id }, data: { correct, points: correct ? r.maxPoints : 0, gradedBy: "TUTOR" } });
  await recomputeAttempt(r.attemptId);
  revalidatePath(`/teacher/attempts/${r.attemptId}`);
}

export async function rerunAi(fd: FormData) {
  await requireTutor();
  const attemptId = str(fd, "attemptId");
  await prisma.questionResult.updateMany({ where: { attemptId, gradedBy: { in: ["AI", "PENDING"] } }, data: { gradedBy: "PENDING" } });
  await prisma.attempt.update({ where: { id: attemptId }, data: { pendingManual: true, status: "SUBMITTED" } });
  after(() => aiGradeAttempt(attemptId));
  revalidatePath(`/teacher/attempts/${attemptId}`);
}

/** Deletes an attempt so the student can take the assignment again. */
export async function resetAttempt(fd: FormData) {
  await requireTutor();
  const a = await prisma.attempt.delete({ where: { id: str(fd, "attemptId") } });
  redirect(`/teacher/assignments/${a.assignmentId}`);
}

// ---------------- Automation ----------------

function ruleData(fd: FormData) {
  return {
    name: str(fd, "name") || "Bài từ vựng tự động",
    vocabSetId: str(fd, "vocabSetId"),
    classId: str(fd, "classId") || null,
    weekdays: fd.getAll("weekdays").map(Number).filter((n) => n >= 0 && n <= 6),
    wordCount: num(fd, "wordCount") ?? 15,
    types: fd.getAll("types").map(String),
    freshFirst: bool(fd, "freshFirst"),
    topic: str(fd, "topic") || null,
    dueDays: num(fd, "dueDays") ?? 2,
    timeLimitMin: num(fd, "timeLimitMin"),
    maxViolations: num(fd, "maxViolations") ?? 5,
  };
}

export async function saveRule(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const data = ruleData(fd);
  if (!data.vocabSetId) return "Chọn bộ từ vựng.";
  if (!data.weekdays.length) return "Chọn ít nhất một ngày trong tuần.";
  if (!data.types.length) return "Chọn ít nhất một dạng câu hỏi.";
  const id = str(fd, "id");
  if (id) await prisma.autoRule.update({ where: { id }, data });
  else await prisma.autoRule.create({ data });
  revalidatePath("/teacher/automation");
  return null;
}

export async function toggleRule(fd: FormData) {
  await requireTutor();
  const r = await prisma.autoRule.findUniqueOrThrow({ where: { id: str(fd, "id") } });
  await prisma.autoRule.update({ where: { id: r.id }, data: { active: !r.active } });
  revalidatePath("/teacher/automation");
}

export async function deleteRule(fd: FormData) {
  await requireTutor();
  await prisma.autoRule.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/teacher/automation");
}

export async function runRuleNow(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const note = await runRule(str(fd, "id"));
  revalidatePath("/teacher/automation");
  revalidatePath("/teacher/assignments");
  return note;
}

// ---------------- Grading style ----------------

export async function saveGradingStyle(fd: FormData) {
  await requireTutor();
  await setSetting("grading_style", str(fd, "style"));
  revalidatePath("/teacher/style");
}

const band = (fd: FormData, k: string) => Math.max(0, Math.min(9, num(fd, k) ?? 0));

export async function saveSample(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  const data = {
    taskType: str(fd, "taskType") === "WRITING_T1" ? "WRITING_T1" : "WRITING_T2",
    prompt: str(fd, "prompt"),
    essay: str(fd, "essay"),
    tr: band(fd, "tr"),
    cc: band(fd, "cc"),
    lr: band(fd, "lr"),
    gra: band(fd, "gra"),
    overall: num(fd, "overall") ?? roundBand((band(fd, "tr") + band(fd, "cc") + band(fd, "lr") + band(fd, "gra")) / 4),
    feedback: str(fd, "feedback"),
  };
  if (!data.essay || !data.feedback) return "Cần có bài viết và nhận xét của bạn.";
  const id = str(fd, "id");
  if (id) await prisma.gradingSample.update({ where: { id }, data });
  else await prisma.gradingSample.create({ data });
  revalidatePath("/teacher/style");
  return null;
}

export async function toggleSample(fd: FormData) {
  await requireTutor();
  const s = await prisma.gradingSample.findUniqueOrThrow({ where: { id: str(fd, "id") } });
  await prisma.gradingSample.update({ where: { id: s.id }, data: { active: !s.active } });
  revalidatePath("/teacher/style");
}

export async function deleteSample(fd: FormData) {
  await requireTutor();
  await prisma.gradingSample.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/teacher/style");
}

export async function importSamples(_: string | null, fd: FormData): Promise<string | null> {
  await requireTutor();
  if (!aiEnabled()) return "Cần cấu hình ANTHROPIC_API_KEY để AI tách bài mẫu từ file.";
  const file = fd.get("file") as File | null;
  let text = str(fd, "text");
  try {
    if (file && file.size > 0) text = await extractText(file);
  } catch (e) {
    return e instanceof Error ? e.message : "Không đọc được file.";
  }
  if (text.length < 100) return "Chưa có nội dung. Tải file hoặc dán bài đã chấm.";
  try {
    const samples = await extractSamples(text);
    if (!samples.length) return "Không tìm thấy bài viết đã chấm nào trong tài liệu.";
    await prisma.gradingSample.createMany({
      data: samples.map(({ bandsGiven, ...s }) => ({ ...s, feedback: bandsGiven ? s.feedback : `${s.feedback}\n\n[Band do AI ước lượng – hãy kiểm tra lại]` })),
    });
    revalidatePath("/teacher/style");
    const est = samples.filter((s) => !s.bandsGiven).length;
    return `Đã thêm ${samples.length} bài mẫu.${est ? ` ${est} bài không ghi điểm trong file nên band do AI ước lượng, hãy kiểm tra lại.` : ""}`;
  } catch (e) {
    return e instanceof Error ? e.message : "AI gặp lỗi, thử lại sau.";
  }
}
