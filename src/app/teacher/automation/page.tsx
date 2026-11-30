import { prisma } from "@/lib/db";
import { Empty, PageHeader, Pill, Section } from "@/components/ui";
import { WEEKDAY_LABEL, isDue } from "@/lib/automation";
import { fmtDate } from "@/lib/utils";
import { deleteRule, toggleRule } from "../actions";
import { RuleForm, RunNowButton } from "./forms";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = { MEANING: "Chọn nghĩa", WORD: "Chọn từ", FILL: "Điền từ", SPELLING: "Chính tả", SYNONYM: "Đồng nghĩa" };

export default async function AutomationPage() {
  const [rules, sets, classes, autoAssignments] = await Promise.all([
    prisma.autoRule.findMany({ orderBy: { createdAt: "asc" }, include: { vocabSet: true, class: true } }),
    prisma.vocabSet.findMany({ orderBy: { title: "asc" }, include: { items: { select: { topic: true } } } }),
    prisma.class.findMany({ orderBy: { name: "asc" } }),
    prisma.assignment.count({ where: { auto: true } }),
  ]);
  const setOptions = sets.map((s) => ({ id: s.id, title: s.title, sheet: !!s.sourceUrl, count: s.items.length, topics: [...new Set(s.items.map((i) => i.topic).filter(Boolean))] as string[] }));

  return (
    <>
      <PageHeader title="Tự động hoá" sub="Lúc bạn vắng mặt: hệ thống tự lấy từ mới trong Sheet, soạn bài, giao cho lớp và chấm điểm." />
      <div className="card mb-6 grid gap-4 p-5 text-sm md:grid-cols-3">
        {[
          ["Mỗi sáng (~6:00)", "Đồng bộ các Google Sheet, chạy các lịch đến hạn hôm nay, tự nộp bài hết giờ, chấm lại bài Writing còn chờ."],
          ["Khi học viên nộp bài", "Trắc nghiệm, điền từ được chấm ngay. Writing được AI chấm theo phong cách của bạn trong 1–2 phút."],
          ["Việc của bạn", "Thêm từ mới vào Sheet như bình thường. Thỉnh thoảng xem cảnh báo gian lận và điểm Writing để duyệt lại."],
        ].map(([h, t]) => (
          <div key={h}>
            <div className="font-semibold">{h}</div>
            <p className="mt-1 text-muted">{t}</p>
          </div>
        ))}
      </div>

      <Section title={`Lịch giao bài (${rules.length})`} actions={<span className="text-xs text-muted">{autoAssignments} bài đã giao tự động</span>}>
        {rules.length === 0 ? (
          <Empty title="Chưa có lịch nào">Tạo lịch đầu tiên ở bên dưới, ví dụ: “Thứ 2-4-6 giao 15 từ mới cho lớp 6.5”.</Empty>
        ) : (
          <div className="space-y-3">
            {rules.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{r.name}</span>
                      {r.active ? <Pill tone="ok">Đang chạy</Pill> : <Pill>Tạm dừng</Pill>}
                      {isDue(r) && <Pill tone="info">Sẽ chạy sáng nay/lần tới</Pill>}
                    </div>
                    <div className="mt-1 text-sm text-muted">
                      {r.weekdays.sort().map((d) => WEEKDAY_LABEL[d]).join(", ")} · {r.wordCount} từ {r.freshFirst ? "mới nhất/chưa dùng" : "ngẫu nhiên"} từ “{r.vocabSet.title}”{r.topic ? ` (${r.topic})` : ""} → {r.class?.name ?? "tất cả học viên"} · hạn {r.dueDays} ngày{r.timeLimitMin ? ` · ${r.timeLimitMin} phút` : ""}
                    </div>
                    <div className="mt-1 text-xs text-muted">Dạng: {r.types.map((t) => TYPE_LABEL[t] ?? t).join(", ")}</div>
                    {r.lastRunAt && <div className="mt-2 text-xs"><span className="text-muted">Lần chạy gần nhất {fmtDate(r.lastRunAt)}:</span> {r.lastResult}</div>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <RunNowButton id={r.id} />
                    <form action={toggleRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="btn btn-sm">{r.active ? "Tạm dừng" : "Bật lại"}</button>
                    </form>
                    <form action={deleteRule}>
                      <input type="hidden" name="id" value={r.id} />
                      <ConfirmButton confirm="Xoá lịch?">Xoá</ConfirmButton>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Tạo lịch mới">
        {sets.length === 0 ? (
          <Empty title="Cần có bộ từ vựng trước">Vào “Từ vựng (Sheet)” để kết nối Google Sheet.</Empty>
        ) : (
          <RuleForm sets={setOptions} classes={classes.map((c) => ({ id: c.id, name: c.name }))} />
        )}
      </Section>
    </>
  );
}
