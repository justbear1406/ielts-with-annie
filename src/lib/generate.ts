import type { VocabItem } from "@prisma/client";
import { sample, shuffle } from "./utils";

export type GenQuestion = {
  type: string;
  prompt: string;
  options?: string[];
  answer: string[];
  explanation?: string;
  points?: number;
};

export type VocabGenOptions = {
  count: number; // number of words to use
  types: ("MEANING" | "WORD" | "FILL" | "SPELLING" | "SYNONYM")[];
};

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Finds the word (or a simple inflection of it) inside the example sentence. */
function findInSentence(word: string, sentence: string): string | null {
  const w = word.trim();
  const stem = w.length > 4 ? w.replace(/(e|y|s)$/i, "") : w;
  const re = new RegExp(`\\b(${escapeRe(w)}|${escapeRe(stem)}[a-z]{0,4})\\b`, "i");
  return sentence.match(re)?.[0] ?? null;
}

function distractors(pool: string[], correct: string, n = 3): string[] {
  const uniq = Array.from(new Set(pool.filter((p) => p && p.toLowerCase() !== correct.toLowerCase())));
  return sample(uniq, n);
}

/**
 * `items` are the words to test; `pool` (default: the same words) supplies distractors.
 */
export function generateFromVocab(items: VocabItem[], opt: VocabGenOptions, pool: VocabItem[] = items): GenQuestion[] {
  const chosen = sample(items, Math.min(opt.count, items.length));
  const meanings = pool.map((i) => i.meaning);
  const words = pool.map((i) => i.word);
  const out: GenQuestion[] = [];
  const types = opt.types.length ? opt.types : ["MEANING"];

  chosen.forEach((it, idx) => {
    // rotate through the selected types so each word is tested once
    let tries = 0;
    while (tries < types.length) {
      const t = types[(idx + tries) % types.length];
      tries++;
      const hint = [it.pos, it.ipa].filter(Boolean).join(" ");
      if (t === "MEANING" && meanings.length >= 4) {
        out.push({
          type: "MCQ",
          prompt: `Nghĩa đúng của từ “${it.word}”${hint ? ` (${hint})` : ""} là gì?`,
          options: shuffle([it.meaning, ...distractors(meanings, it.meaning)]),
          answer: [it.meaning],
          explanation: it.example ? `Ví dụ: ${it.example}` : undefined,
        });
        break;
      }
      if (t === "WORD" && words.length >= 4) {
        out.push({
          type: "MCQ",
          prompt: `Từ nào có nghĩa: “${it.meaning}”?`,
          options: shuffle([it.word, ...distractors(words, it.word)]),
          answer: [it.word],
        });
        break;
      }
      if (t === "FILL" && it.example) {
        const found = findInSentence(it.word, it.example);
        if (!found) continue;
        out.push({
          type: "FILL",
          prompt: `${it.example.replace(found, "_____")}\n(Gợi ý: ${it.meaning})`,
          answer: found.toLowerCase() === it.word.toLowerCase() ? [it.word] : [found, it.word],
          explanation: it.example,
        });
        break;
      }
      if (t === "SPELLING") {
        out.push({
          type: "SPELLING",
          prompt: `Viết từ tiếng Anh có nghĩa: “${it.meaning}”${it.ipa ? ` — phiên âm ${it.ipa}` : ""}${it.pos ? ` (${it.pos})` : ""}`,
          answer: [it.word],
        });
        break;
      }
      if (t === "SYNONYM" && it.synonyms) {
        const syn = it.synonyms.split(/[,;/]/).map((s) => s.trim()).filter(Boolean);
        if (!syn.length) continue;
        const correct = syn[0];
        const others = pool.flatMap((o) => (o.id === it.id ? [] : [o.word]));
        out.push({
          type: "MCQ",
          prompt: `Từ nào đồng nghĩa / gần nghĩa nhất với “${it.word}”?`,
          options: shuffle([correct, ...distractors(others, correct)]),
          answer: [correct],
        });
        break;
      }
    }
  });
  return out;
}
