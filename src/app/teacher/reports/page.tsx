import Link from "next/link";
import { prisma } from "@/lib/db";
import { Empty, PageHeader, Pill, ScoreBar, TableWrap } from "@/components/ui";
import { leaderboard } from "@/lib/leaderboard";
import { Sparkline } from "@/components/Sparkline";

export const dynamic = "force-dynamic";

const PERIODS = [["30", "30 ngày"], ["90", "90 ngày"], ["", "Toàn bộ"]] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ class?: string; days?: string }> }) {
  const sp = await searchParams;
  const classes = await prisma.class.findMany({ orderBy: { name: "asc" } });
  const days = sp.days ?? "30";
  const rows = await leaderboard({ classId: sp.class || undefined, sinceDays: days ? Number(days) : undefined });
  const q = (o: Record<string, string>) => "?" + new URLSearchParams({ class: sp.class ?? "", days, ...o }).toString();

  return (
    <>
      <PageHeader
        title="Báo cáo & xếp hạng"
        sub="Điểm trung bình tính trên mọi bài được giao trong kỳ; bài không làm tính 0 điểm."
        actions={<a className="btn" href={`/api/export/report${q({})}`}>Xuất CSV</a>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="flex gap-1 rounded-lg bg-sunken p-1 text-sm">
          <Link href={q({ class: "" })} className={`rounded-md px-3 py-1.5 font-medium ${!sp.class ? "bg-surface shadow-sm" : "text-muted"}`}>Tất cả lớp</Link>
          {classes.map((c) => (
            <Link key={c.id} href={q({ class: c.id })} className={`rounded-md px-3 py-1.5 font-medium ${sp.class === c.id ? "bg-surface shadow-sm" : "text-muted"}`}>{c.name}</Link>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-sunken p-1 text-sm">
          {PERIODS.map(([v, l]) => (
            <Link key={v} href={q({ days: v })} className={`rounded-md px-3 py-1.5 font-medium ${days === v ? "bg-surface shadow-sm" : "text-muted"}`}>{l}</Link>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <Empty title="Chưa có học viên trong nhóm này" />
      ) : (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Hạng</th><th>Học viên</th><th>Lớp</th><th>Hoàn thành</th><th>Điểm TB</th><th>Band Writing</th><th>Xu hướng</th><th>Cờ gian lận</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="num">
                    <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${r.rank === 1 ? "bg-marker text-white" : r.rank <= 3 ? "bg-accent-soft text-accent" : "text-muted"}`}>{r.rank}</span>
                  </td>
                  <td><Link className="font-medium text-accent hover:underline" href={`/teacher/reports/student/${r.id}`}>{r.name}</Link></td>
                  <td className="text-muted">{r.className ?? "—"}</td>
                  <td className="num">{r.done}/{r.assigned}</td>
                  <td><ScoreBar value={r.avg} /></td>
                  <td className="num">{r.band?.toFixed(1) ?? "—"}</td>
                  <td><Sparkline values={r.recent} /></td>
                  <td>{r.flags ? <Pill tone="bad">{r.flags}</Pill> : <span className="text-muted">0</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
