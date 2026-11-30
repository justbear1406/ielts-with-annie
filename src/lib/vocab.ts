import Papa from "papaparse";
import * as XLSX from "xlsx";

export type VocabRow = {
  word: string;
  meaning: string;
  example?: string;
  ipa?: string;
  pos?: string;
  synonyms?: string;
  topic?: string;
};

/** Header aliases (English + Vietnamese) → field. */
const ALIASES: Record<keyof VocabRow, string[]> = {
  word: ["word", "từ", "tu", "từ vựng", "tu vung", "vocabulary", "vocab", "term", "english", "tiếng anh"],
  meaning: ["meaning", "nghĩa", "nghia", "definition", "định nghĩa", "vietnamese", "tiếng việt", "dịch", "translation"],
  example: ["example", "ví dụ", "vi du", "example sentence", "câu ví dụ", "sentence"],
  ipa: ["ipa", "phiên âm", "phien am", "pronunciation", "phonetic"],
  pos: ["pos", "loại từ", "loai tu", "part of speech", "type", "từ loại"],
  synonyms: ["synonyms", "synonym", "đồng nghĩa", "dong nghia", "collocation", "collocations"],
  topic: ["topic", "chủ đề", "chu de", "unit", "lesson", "bài"],
};

function mapHeader(h: string): keyof VocabRow | null {
  const k = h.toLowerCase().trim();
  for (const [field, list] of Object.entries(ALIASES)) {
    if (list.includes(k)) return field as keyof VocabRow;
  }
  return null;
}

export function rowsFromTable(table: string[][]): VocabRow[] {
  const rows = table.filter((r) => r.some((c) => String(c ?? "").trim()));
  if (rows.length === 0) return [];
  const header = rows[0].map((c) => mapHeader(String(c ?? "")));
  const hasHeader = header.includes("word") && header.includes("meaning");
  // Without a recognizable header: assume columns word, meaning, example, ipa, pos
  const cols: (keyof VocabRow | null)[] = hasHeader ? header : ["word", "meaning", "example", "ipa", "pos", "synonyms", "topic"];
  const body = hasHeader ? rows.slice(1) : rows;
  const out: VocabRow[] = [];
  for (const r of body) {
    const item: Partial<VocabRow> = {};
    cols.forEach((field, i) => {
      if (!field) return;
      const v = String(r[i] ?? "").trim();
      if (v) item[field] = v;
    });
    if (item.word && item.meaning) out.push(item as VocabRow);
  }
  return out;
}

export function parseCsv(text: string): VocabRow[] {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: true });
  return rowsFromTable(res.data);
}

export function parseWorkbook(buf: ArrayBuffer): VocabRow[] {
  const wb = XLSX.read(buf, { type: "array" });
  const all: VocabRow[] = [];
  for (const name of wb.SheetNames) {
    const table = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], { header: 1, raw: false, defval: "" });
    all.push(...rowsFromTable(table));
  }
  return all;
}

/**
 * Turns a Google Sheets share link into its CSV export URL.
 * The sheet must be shared as "Anyone with the link can view" (or published to the web).
 */
export function sheetCsvUrl(url: string): string | null {
  const m = url.match(/docs\.google\.com\/spreadsheets\/d\/(e\/)?([a-zA-Z0-9-_]+)/);
  if (!m) return null;
  const gid = url.match(/[#&?]gid=(\d+)/)?.[1] ?? "0";
  if (m[1]) return `https://docs.google.com/spreadsheets/d/e/${m[2]}/pub?output=csv&gid=${gid}`;
  return `https://docs.google.com/spreadsheets/d/${m[2]}/export?format=csv&gid=${gid}`;
}

export async function fetchSheet(url: string): Promise<VocabRow[]> {
  const csvUrl = sheetCsvUrl(url);
  if (!csvUrl) throw new Error("Link không phải Google Sheets hợp lệ.");
  const res = await fetch(csvUrl, { redirect: "follow", cache: "no-store" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type.includes("text/html")) {
    throw new Error("Không đọc được sheet. Hãy chia sẻ sheet ở chế độ “Bất kỳ ai có đường liên kết đều có thể xem”.");
  }
  return parseCsv(await res.text());
}
