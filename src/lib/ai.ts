import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "./db";
import { getSetting } from "./settings";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

function client() {
  return new Anthropic();
}

// ---------- Writing grading ----------

export const WritingGradeSchema = z.object({
  task_response: z.number().describe("Band 0-9 in 0.5 steps. Task Achievement for Task 1, Task Response for Task 2"),
  coherence_cohesion: z.number(),
  lexical_resource: z.number(),
  grammatical_range_accuracy: z.number(),
  overall: z.number().describe("Mean of the four criteria rounded to the nearest 0.5 using IELTS rounding"),
  feedback_text: z
    .string()
    .describe("The full written feedback for the student, written exactly the way the tutor writes hers in the examples: same language, tone, structure, length and correction notation"),
  summary: z.string().describe("1-2 sentence overview in Vietnamese"),
  strengths: z.array(z.string()).describe("Vietnamese"),
  improvements: z.array(z.string()).describe("Concrete, actionable suggestions in Vietnamese"),
  corrections: z
    .array(z.object({ original: z.string(), corrected: z.string(), note: z.string() }))
    .describe("Up to 8 of the most important language errors, quoting the student's exact text"),
});
export type WritingGrade = z.infer<typeof WritingGradeSchema>;

const RUBRIC = `You grade IELTS Academic Writing on behalf of an IELTS tutor named Annie. Her students will read your feedback as if she wrote it.
Grade according to the official public IELTS Writing band descriptors (Task Achievement/Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy):
- Score each criterion in 0.5 steps from 0 to 9. Be calibrated, not generous.
- Penalise responses under the minimum word count (150 for Task 1, 250 for Task 2) under Task Achievement/Response; penalise off-topic or memorised responses heavily.
- Overall = average of the four criteria, rounded to the nearest 0.5 (x.25 rounds up to x.5, x.75 rounds up to the next whole band).
- Quote the student's English text exactly when correcting it.`;

const STYLE_INTRO = `Annie's graded examples follow. They are the most important part of these instructions. Match her:
- calibration: if she scores a criterion lower or higher than the public descriptors would suggest for a similar essay, follow her standard;
- feedback style: language (Vietnamese/English mix as she does), tone, structure, headings, length, and how she marks corrections.
Never copy sentences from the example feedback that do not apply to the essay you are grading.`;

async function styleBlocks(taskType: string): Promise<Anthropic.TextBlockParam[]> {
  const [guide, samples] = await Promise.all([
    getSetting("grading_style"),
    prisma.gradingSample.findMany({ where: { active: true }, orderBy: { createdAt: "asc" } }),
  ]);
  // same task type first, at most 12 examples
  const chosen = [...samples.filter((s) => s.taskType === taskType), ...samples.filter((s) => s.taskType !== taskType)].slice(0, 12);
  const blocks: Anthropic.TextBlockParam[] = [{ type: "text", text: RUBRIC }];
  if (guide?.trim()) blocks.push({ type: "text", text: `<tutor_grading_notes>\n${guide.trim()}\n</tutor_grading_notes>` });
  if (chosen.length) {
    const ex = chosen
      .map(
        (s, i) => `<example index="${i + 1}" task="${s.taskType === "WRITING_T1" ? "Task 1" : "Task 2"}">
<task_prompt>${s.prompt}</task_prompt>
<student_essay>${s.essay}</student_essay>
<annie_scores>TR/TA ${s.tr} · CC ${s.cc} · LR ${s.lr} · GRA ${s.gra} · Overall ${s.overall}</annie_scores>
<annie_feedback>${s.feedback}</annie_feedback>
</example>`,
      )
      .join("\n");
    blocks.push({ type: "text", text: `${STYLE_INTRO}\n<examples>\n${ex}\n</examples>` });
  } else {
    blocks.push({ type: "text", text: "No graded examples yet. Write feedback_text in Vietnamese: a short overview, then notes per criterion, then the key corrections." });
  }
  // the instructions and examples are identical across essays, so cache them
  blocks[blocks.length - 1] = { ...blocks[blocks.length - 1], cache_control: { type: "ephemeral" } };
  return blocks;
}

export async function gradeWriting(params: { taskType: "WRITING_T1" | "WRITING_T2"; prompt: string; essay: string }): Promise<WritingGrade> {
  const words = params.essay.trim().split(/\s+/).filter(Boolean).length;
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(WritingGradeSchema) },
    system: await styleBlocks(params.taskType),
    messages: [
      {
        role: "user",
        content: `Grade this essay.
Task type: IELTS Academic ${params.taskType === "WRITING_T1" ? "Writing Task 1" : "Writing Task 2"}
Word count: ${words}

<task_prompt>
${params.prompt}
</task_prompt>

<student_essay>
${params.essay}
</student_essay>`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("AI không trả về kết quả chấm.");
  return res.parsed_output;
}

// ---------- Splitting a document of graded essays into samples ----------

const SamplesSchema = z.object({
  samples: z.array(
    z.object({
      taskType: z.enum(["WRITING_T1", "WRITING_T2"]),
      prompt: z.string().describe("The task question; empty string if not present in the document"),
      essay: z.string().describe("The student's essay exactly as written, without the tutor's comments"),
      tr: z.number(),
      cc: z.number(),
      lr: z.number(),
      gra: z.number(),
      overall: z.number(),
      feedback: z.string().describe("All of the tutor's comments and corrections for this essay, verbatim, keeping her formatting"),
      bandsGiven: z.boolean().describe("true if the tutor's document states the band scores; false if you had to estimate them"),
    }),
  ),
});

export async function extractSamples(text: string) {
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 64000,
    output_config: { effort: "low", format: zodOutputFormat(SamplesSchema) },
    system:
      "You split a tutor's document of graded IELTS Writing essays into separate records. Copy the essay and the tutor's feedback verbatim; never rewrite or summarise them. If band scores for a criterion are not stated, estimate them from the tutor's comments and set bandsGiven to false.",
    messages: [{ role: "user", content: `<document>\n${text}\n</document>` }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("AI không đọc được tài liệu.");
  return res.parsed_output.samples;
}

// ---------- Question generation from a theory file ----------

const GenSchema = z.object({
  questions: z.array(
    z.object({
      type: z.enum(["MCQ", "TFNG", "FILL", "SHORT"]),
      prompt: z.string(),
      options: z.array(z.string()).describe("4 options for MCQ; empty array for other types"),
      answer: z.array(z.string()).describe("Accepted answers. MCQ: the exact text of the correct option. TFNG: one of TRUE, FALSE, NOT GIVEN. FILL/SHORT: every acceptable spelling/variant"),
      explanation: z.string().describe("Short explanation in Vietnamese citing the material"),
    }),
  ),
});

export async function generateFromMaterial(params: { text: string; count: number; types: string[]; focus?: string; level?: string }) {
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(GenSchema) },
    system:
      "You are an IELTS tutor's assistant who writes practice exercises from the tutor's own teaching material. Every question must be answerable from the material alone. Write question prompts in the language the material is mostly written in; keep English example sentences in English. FILL prompts must contain a blank written as _____. Avoid ambiguous answers.",
    messages: [
      {
        role: "user",
        content: `<material>
${params.text}
</material>

Write exactly ${params.count} questions using only these types: ${params.types.join(", ")}.
Target level: ${params.level || "IELTS band 5.0-6.5"}.
${params.focus ? `Focus on: ${params.focus}` : ""}`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("AI không tạo được câu hỏi.");
  return res.parsed_output.questions.map((q) => ({
    ...q,
    options: q.type === "MCQ" ? q.options : undefined,
    answer: q.type === "TFNG" ? [q.answer[0]?.toUpperCase() ?? "NOT GIVEN"] : q.answer,
  }));
}
