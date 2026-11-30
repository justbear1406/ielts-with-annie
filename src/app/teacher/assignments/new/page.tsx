import { prisma } from "@/lib/db";
import { Empty, LinkBtn, PageHeader } from "@/components/ui";
import { createAssignment } from "../../actions";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

export default async function NewAssignment({ searchParams }: { searchParams: Promise<{ exercise?: string }> }) {
  const { exercise } = await searchParams;
  const [exercises, classes] = await Promise.all([
    prisma.exercise.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { questions: true } } } }),
    prisma.class.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (exercises.length === 0)
    return (
      <>
        <PageHeader title="Giao bài mới" />
        <Empty title="Chưa có bài tập để giao">
          <div className="mt-3"><LinkBtn href="/teacher/exercises" primary>Tạo bài tập</LinkBtn></div>
        </Empty>
      </>
    );
  return (
    <>
      <PageHeader title="Giao bài mới" sub="Chọn bài tập, đối tượng, thời hạn và mức chống gian lận." />
      <form action={createAssignment} className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Nội dung & đối tượng</h2>
          <div>
            <label className="label" htmlFor="exerciseId">Bài tập</label>
            <select id="exerciseId" name="exerciseId" className="select" defaultValue={exercise} required>
              {exercises.map((e) => <option key={e.id} value={e.id}>{e.title} ({e._count.questions} câu)</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="title">Tên hiển thị cho học viên (để trống = tên bài tập)</label>
            <input id="title" name="title" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="classId">Giao cho</label>
            <select id="classId" name="classId" className="select">
              <option value="">Tất cả học viên</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="openAt">Mở lúc (để trống = ngay)</label>
              <input id="openAt" name="openAt" type="datetime-local" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="dueAt">Hạn nộp</label>
              <input id="dueAt" name="dueAt" type="datetime-local" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="timeLimitMin">Thời gian làm (phút, trống = không giới hạn)</label>
              <input id="timeLimitMin" name="timeLimitMin" type="number" min={1} className="input" placeholder="vd. 20" />
            </div>
            <div>
              <label className="label" htmlFor="maxAttempts">Số lần được làm</label>
              <input id="maxAttempts" name="maxAttempts" type="number" min={1} defaultValue={1} className="input" />
            </div>
          </div>
        </div>
        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Chống gian lận</h2>
          {[
            ["shuffleQuestions", "Đảo thứ tự câu hỏi cho mỗi học viên", true],
            ["shuffleOptions", "Đảo thứ tự đáp án trắc nghiệm", true],
            ["blockCopyPaste", "Chặn copy / paste / chuột phải (vẫn ghi log nếu cố tình)", true],
            ["requireFullscreen", "Yêu cầu làm bài ở chế độ toàn màn hình", false],
            ["showAnswers", "Cho xem đáp án & giải thích sau khi nộp", true],
          ].map(([n, l, on]) => (
            <label key={n as string} className="flex items-start gap-2 text-sm">
              <input type="checkbox" name={n as string} defaultChecked={on as boolean} className="mt-1" /> <span>{l}</span>
            </label>
          ))}
          <div>
            <label className="label" htmlFor="maxViolations">Tự nộp bài khi rời màn hình quá … lần (0 = chỉ ghi nhận)</label>
            <input id="maxViolations" name="maxViolations" type="number" min={0} defaultValue={5} className="input" />
          </div>
          <div className="rounded-lg bg-sunken p-3 text-xs leading-relaxed text-muted">
            Luôn bật: đáp án không bao giờ gửi về trình duyệt trước khi nộp, đồng hồ tính ở máy chủ, phát hiện mở bài trên tab/thiết bị thứ hai, ghi lại mọi lần rời tab, dán văn bản dài vào bài Writing, và so sánh chéo bài làm giữa các học viên.
          </div>
          <SubmitButton pending="Đang giao…">Giao bài</SubmitButton>
        </div>
      </form>
    </>
  );
}
