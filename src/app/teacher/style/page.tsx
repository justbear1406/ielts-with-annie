import { prisma } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { aiEnabled } from "@/lib/ai";
import { Empty, PageHeader, Pill, Section } from "@/components/ui";
import { saveGradingStyle, deleteSample, toggleSample } from "../actions";
import { ImportSamplesForm, SampleForm } from "./forms";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

export default async function StylePage() {
  const [style, samples] = await Promise.all([getSetting("grading_style"), prisma.gradingSample.findMany({ orderBy: { createdAt: "desc" } })]);
  const active = samples.filter((s) => s.active).length;
  return (
    <>
      <PageHeader title="Phong cách chấm" sub="Đưa bài bạn đã chấm vào đây. AI đọc chúng mỗi lần chấm để cho điểm sát với bạn và viết nhận xét, chữa bài theo cách của bạn." />
      {!aiEnabled() && <div className="mb-6 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">Chưa có ANTHROPIC_API_KEY: bạn vẫn lưu bài mẫu được, nhưng AI chỉ dùng chúng khi có key.</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="card p-4"><div className="eyebrow">Bài mẫu đang dùng</div><div className="num font-display text-2xl font-semibold">{active}</div><div className="text-xs text-muted">AI dùng tối đa 12 bài, ưu tiên cùng Task</div></div>
        <div className="card p-4"><div className="eyebrow">Task 1</div><div className="num font-display text-2xl font-semibold">{samples.filter((s) => s.active && s.taskType === "WRITING_T1").length}</div></div>
        <div className="card p-4"><div className="eyebrow">Task 2</div><div className="num font-display text-2xl font-semibold">{samples.filter((s) => s.active && s.taskType === "WRITING_T2").length}</div></div>
      </div>
      <p className="mb-6 text-sm text-muted">Nên có 3–6 bài mỗi Task, trải từ band thấp đến cao. Khi bạn sửa điểm một bài AI đã chấm, tick “Lưu làm bài mẫu” để AI học thêm.</p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Nhập nhanh từ file bài đã chấm">
          <ImportSamplesForm aiOn={aiEnabled()} />
        </Section>
        <Section title="Ghi chú cách chấm của bạn">
          <form action={saveGradingStyle} className="card space-y-3 p-4">
            <textarea
              name="style"
              rows={9}
              className="textarea text-sm"
              defaultValue={style ?? ""}
              placeholder={"vd.\n- Chấm chặt TR: thiếu ví dụ cụ thể thì không quá 6.0\n- Nhận xét bằng tiếng Việt, giọng nhẹ nhàng, gọi học viên là 'em'\n- Chữa lỗi theo dạng: (sai) → (đúng) + giải thích ngắn\n- Luôn gợi ý 3 collocation nâng band cho chủ đề"}
            />
            <SubmitButton pending="Đang lưu…">Lưu ghi chú</SubmitButton>
          </form>
        </Section>
      </div>

      <Section title="Thêm một bài mẫu">
        <div className="card p-4"><SampleForm /></div>
      </Section>

      <Section title={`Bài mẫu (${samples.length})`}>
        {samples.length === 0 ? (
          <Empty title="Chưa có bài mẫu">AI sẽ chấm theo band descriptors chuẩn cho đến khi bạn thêm bài.</Empty>
        ) : (
          <div className="space-y-3">
            {samples.map((s) => (
              <details key={s.id} className="card p-4">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                  <Pill tone="info">{s.taskType === "WRITING_T1" ? "Task 1" : "Task 2"}</Pill>
                  <b className="num">Band {s.overall.toFixed(1)}</b>
                  <span className="num text-xs text-muted">TR {s.tr} · CC {s.cc} · LR {s.lr} · GRA {s.gra}</span>
                  {!s.active && <Pill>Không dùng</Pill>}
                  <span className="min-w-0 flex-1 truncate text-sm text-muted">{s.prompt || s.essay.slice(0, 80)}</span>
                </summary>
                <div className="mt-4">
                  <SampleForm s={s} />
                  <div className="mt-3 flex gap-2">
                    <form action={toggleSample}><input type="hidden" name="id" value={s.id} /><button className="btn btn-sm">{s.active ? "Ngừng dùng" : "Dùng lại"}</button></form>
                    <form action={deleteSample}><input type="hidden" name="id" value={s.id} /><ConfirmButton confirm="Xoá bài mẫu?">Xoá</ConfirmButton></form>
                  </div>
                </div>
              </details>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
