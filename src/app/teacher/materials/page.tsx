import { prisma } from "@/lib/db";
import { A, Empty, PageHeader, Section, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { UploadMaterialForm } from "./forms";

export const dynamic = "force-dynamic";

export default async function MaterialsPage() {
  const list = await prisma.material.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true, filename: true, createdAt: true, _count: { select: { exercises: true } } } });
  return (
    <>
      <PageHeader title="Tài liệu lý thuyết" sub="Tải lên file bài giảng (PDF, Word). AI đọc tài liệu và soạn câu hỏi luyện tập bám sát nội dung." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Section title="Tải lên tài liệu">
          <UploadMaterialForm />
        </Section>
        <Section title="Tài liệu đã tải">
          {list.length === 0 ? (
            <Empty title="Chưa có tài liệu">Ví dụ: file ngữ pháp mệnh đề quan hệ, bài đọc Cambridge, từ vựng chủ đề.</Empty>
          ) : (
            <TableWrap>
              <table className="tbl">
                <thead><tr><th>Tài liệu</th><th>Bài tập</th><th>Ngày tải</th></tr></thead>
                <tbody>
                  {list.map((m) => (
                    <tr key={m.id}>
                      <td><A href={`/teacher/materials/${m.id}`}>{m.title}</A><div className="text-xs text-muted">{m.filename}</div></td>
                      <td className="num">{m._count.exercises}</td>
                      <td className="text-muted">{fmtDate(m.createdAt)}</td>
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
