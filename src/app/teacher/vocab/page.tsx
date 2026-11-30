import { prisma } from "@/lib/db";
import { A, Empty, PageHeader, Pill, Section, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { ImportVocabForm } from "./ImportVocabForm";

export const dynamic = "force-dynamic";

const SRC: Record<string, string> = { SHEET: "Google Sheet", FILE: "File", MANUAL: "Dán tay" };

export default async function VocabPage() {
  const sets = await prisma.vocabSet.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true, exercises: true } } } });
  return (
    <>
      <PageHeader title="Từ vựng" sub="Kết nối Google Sheet từ vựng của bạn, hệ thống tự sinh bài tập trắc nghiệm, điền từ, chính tả." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Section title="Nhập bộ từ mới">
          <ImportVocabForm />
        </Section>
        <Section title="Các bộ từ">
          {sets.length === 0 ? (
            <Empty title="Chưa có bộ từ nào">Dán link Google Sheet ở bên trái để bắt đầu.</Empty>
          ) : (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>Bộ từ</th><th>Số từ</th><th>Nguồn</th><th>Cập nhật</th></tr></thead>
                <tbody>
                  {sets.map((s) => (
                    <tr key={s.id}>
                      <td><A href={`/teacher/vocab/${s.id}`}>{s.title}</A><div className="text-xs text-muted">{s._count.exercises} bài tập đã tạo</div></td>
                      <td className="num">{s._count.items}</td>
                      <td><Pill tone={s.source === "SHEET" ? "info" : "mute"}>{SRC[s.source]}</Pill></td>
                      <td className="whitespace-nowrap text-muted">{fmtDate(s.syncedAt ?? s.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Section>
      </div>
    </>
  );
}
