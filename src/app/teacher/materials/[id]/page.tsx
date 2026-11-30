import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { A, PageHeader, Section } from "@/components/ui";
import { aiEnabled } from "@/lib/ai";
import { deleteMaterial } from "../../actions";
import { GenerateForm } from "../forms";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await prisma.material.findUnique({ where: { id }, include: { exercises: true } });
  if (!m) notFound();
  return (
    <>
      <PageHeader
        title={m.title}
        sub={`${m.filename} · ${m.text.split(/\s+/).length.toLocaleString("vi-VN")} từ`}
        actions={
          <form action={deleteMaterial}>
            <input type="hidden" name="id" value={m.id} />
            <ConfirmButton className="btn btn-danger" confirm="Xoá tài liệu?">Xoá</ConfirmButton>
          </form>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Section title="Soạn bài tập từ tài liệu">
          <GenerateForm materialId={m.id} aiOn={aiEnabled()} />
          {m.exercises.length > 0 && (
            <div className="mt-4 card divide-y divide-line">
              {m.exercises.map((e) => <div key={e.id} className="px-4 py-2.5 text-sm"><A href={`/teacher/exercises/${e.id}`}>{e.title}</A></div>)}
            </div>
          )}
        </Section>
        <Section title="Nội dung trích xuất">
          <div className="card max-h-[70vh] overflow-y-auto whitespace-pre-wrap p-4 text-sm leading-relaxed">{m.text}</div>
        </Section>
      </div>
    </>
  );
}
