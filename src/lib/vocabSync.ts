import { prisma } from "./db";
import { fetchSheet, type VocabRow } from "./vocab";

/**
 * Updates a set from its Google Sheet without losing history:
 * existing words keep their "last used" date, new rows are added, removed rows are deleted.
 */
export async function syncVocabSet(setId: string): Promise<{ added: number; updated: number; removed: number }> {
  const set = await prisma.vocabSet.findUniqueOrThrow({ where: { id: setId }, include: { items: true } });
  if (!set.sourceUrl) return { added: 0, updated: 0, removed: 0 };
  const rows = await fetchSheet(set.sourceUrl);
  return applyRows(setId, set.items, rows);
}

async function applyRows(setId: string, items: { id: string; word: string }[], rows: VocabRow[]) {
  const byWord = new Map(items.map((i) => [i.word.trim().toLowerCase(), i]));
  const seen = new Set<string>();
  let added = 0;
  let updated = 0;
  const ops = [];
  for (const r of rows) {
    const k = r.word.trim().toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const data = { meaning: r.meaning, example: r.example ?? null, ipa: r.ipa ?? null, pos: r.pos ?? null, synonyms: r.synonyms ?? null, topic: r.topic ?? null };
    const cur = byWord.get(k);
    if (cur) {
      ops.push(prisma.vocabItem.update({ where: { id: cur.id }, data: { word: r.word.trim(), ...data } }));
      updated++;
    } else {
      ops.push(prisma.vocabItem.create({ data: { setId, word: r.word.trim(), ...data } }));
      added++;
    }
  }
  const removedIds = items.filter((i) => !seen.has(i.word.trim().toLowerCase())).map((i) => i.id);
  // never wipe a set because the sheet came back empty (e.g. sharing was turned off)
  if (rows.length > 0 && removedIds.length) ops.push(prisma.vocabItem.deleteMany({ where: { id: { in: removedIds } } }));
  ops.push(prisma.vocabSet.update({ where: { id: setId }, data: { syncedAt: new Date() } }));
  await prisma.$transaction(ops);
  return { added, updated, removed: rows.length > 0 ? removedIds.length : 0 };
}
