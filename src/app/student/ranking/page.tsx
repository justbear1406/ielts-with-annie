import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { leaderboard } from "@/lib/leaderboard";
import { Empty, PageHeader, ScoreBar, TableWrap } from "@/components/ui";
import { Sparkline } from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export default async function StudentRanking() {
  const s = await requireStudent();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: s.uid }, include: { class: true } });
  const rows = await leaderboard({ classId: me.classId ?? undefined, sinceDays: 30 });
  const mine = rows.find((r) => r.id === s.uid);
  return (
    <>
      <PageHeader title="Bảng xếp hạng" sub={`${me.class?.name ?? "Toàn bộ học viên"} · 30 ngày gần nhất · bài không làm tính 0 điểm`} />
      {mine && (
        <div className="card mb-6 flex flex-wrap items-center gap-6 p-5">
          <div><div className="eyebrow">Hạng của bạn</div><div className="num font-display text-4xl font-bold text-accent">#{mine.rank}<span className="text-lg text-muted">/{rows.length}</span></div></div>
          <div><div className="eyebrow">Điểm TB</div><div className="mt-1"><ScoreBar value={mine.avg} /></div></div>
          <div><div className="eyebrow">Hoàn thành</div><div className="num mt-1 font-semibold">{mine.done}/{mine.assigned}</div></div>
          <div><div className="eyebrow">Xu hướng</div><Sparkline values={mine.recent} width={120} height={32} /></div>
        </div>
      )}
      {rows.length === 0 ? (
        <Empty title="Chưa có dữ liệu" />
      ) : (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Hạng</th><th>Học viên</th><th>Hoàn thành</th><th>Điểm TB</th><th>Band Writing</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.id === s.uid ? "bg-accent-soft" : ""}>
                  <td className="num font-semibold">{r.rank}</td>
                  <td className="font-medium">{r.name}{r.id === s.uid && " (bạn)"}</td>
                  <td className="num">{r.done}/{r.assigned}</td>
                  <td><ScoreBar value={r.avg} /></td>
                  <td className="num">{r.band?.toFixed(1) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
