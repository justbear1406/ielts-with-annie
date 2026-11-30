import { prisma } from "@/lib/db";
import { Empty, PageHeader, Pill, Section, TableWrap } from "@/components/ui";
import { createClass, deleteClass, deleteStudent, toggleStudent, updateStudent } from "../actions";
import { CreateStudentsForm, ResetPasswordButton } from "./forms";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const [classes, students] = await Promise.all([
    prisma.class.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { students: true } } } }),
    prisma.user.findMany({ where: { role: "STUDENT" }, orderBy: [{ classId: "asc" }, { name: "asc" }], include: { class: true, _count: { select: { attempts: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Học viên & lớp" sub="Tạo tài khoản cho học viên. Học viên đăng nhập bằng tên đăng nhập + mật khẩu bạn gửi." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Section title="Lớp">
          <form action={createClass} className="card mb-3 flex flex-wrap gap-2 p-3">
            <input className="input min-w-0 flex-1" name="name" placeholder="Tên lớp, vd. IELTS 6.5 – T3/T5" required />
            <button className="btn btn-primary">Thêm lớp</button>
          </form>
          {classes.length === 0 ? (
            <Empty title="Chưa có lớp">Lớp giúp giao bài và xếp hạng theo nhóm. Có thể bỏ qua nếu bạn dạy 1-1.</Empty>
          ) : (
            <div className="card divide-y divide-line">
              {classes.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted">{c._count.students} học viên</div>
                  </div>
                  <form action={deleteClass}>
                    <input type="hidden" name="id" value={c.id} />
                    <ConfirmButton confirm="Xoá lớp?">Xoá</ConfirmButton>
                  </form>
                </div>
              ))}
            </div>
          )}
        </Section>
        <Section title="Thêm học viên">
          <CreateStudentsForm classes={classes.map((c) => ({ id: c.id, name: c.name }))} />
        </Section>
      </div>

      <Section title={`Danh sách học viên (${students.length})`}>
        {students.length === 0 ? (
          <Empty title="Chưa có học viên">Dán danh sách tên vào ô “Thêm học viên” ở trên.</Empty>
        ) : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Họ tên</th><th>Tên đăng nhập</th><th>Lớp</th><th>Lượt làm</th><th>Trạng thái</th><th></th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td><a className="font-medium text-accent hover:underline" href={`/teacher/reports/student/${s.id}`}>{s.name}</a></td>
                    <td className="font-mono text-xs">{s.username}</td>
                    <td>
                      <form action={updateStudent} className="flex gap-1">
                        <input type="hidden" name="id" value={s.id} />
                        <select name="classId" defaultValue={s.classId ?? ""} className="select !w-auto !py-1 text-xs">
                          <option value="">— Không lớp —</option>
                          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <button className="btn btn-sm">Lưu</button>
                      </form>
                    </td>
                    <td className="num">{s._count.attempts}</td>
                    <td>{s.active ? <Pill tone="ok">Hoạt động</Pill> : <Pill tone="bad">Đã khoá</Pill>}</td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1">
                        <ResetPasswordButton id={s.id} />
                        <form action={toggleStudent}>
                          <input type="hidden" name="id" value={s.id} />
                          <button className="btn btn-sm">{s.active ? "Khoá" : "Mở khoá"}</button>
                        </form>
                        <form action={deleteStudent}>
                          <input type="hidden" name="id" value={s.id} />
                          <ConfirmButton confirm="Xoá cả kết quả?">Xoá</ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Section>
    </>
  );
}
