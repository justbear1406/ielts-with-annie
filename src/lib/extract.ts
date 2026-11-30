import mammoth from "mammoth";

/** Extracts plain text from an uploaded theory file (PDF, DOCX, TXT/MD). */
export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".pdf")) {
    // import the inner module to avoid pdf-parse's debug self-test on import
    const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default as (b: Buffer) => Promise<{ text: string }>;
    return (await pdf(buf)).text.trim();
  }
  if (name.endsWith(".docx")) {
    return (await mammoth.extractRawText({ buffer: buf })).value.trim();
  }
  if (name.endsWith(".txt") || name.endsWith(".md")) return buf.toString("utf8").trim();
  throw new Error("Chỉ hỗ trợ file PDF, DOCX, TXT hoặc MD.");
}
