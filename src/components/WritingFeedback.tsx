type FB = {
  task_response?: number;
  coherence_cohesion?: number;
  lexical_resource?: number;
  grammatical_range_accuracy?: number;
  overall?: number;
  summary?: string;
  strengths?: string[];
  improvements?: string[];
  corrections?: { original: string; corrected: string; note: string }[];
  tutorNote?: string | null;
  feedback_text?: string;
};

const CRIT: [keyof FB, string][] = [
  ["task_response", "Task Achievement / Response"],
  ["coherence_cohesion", "Coherence & Cohesion"],
  ["lexical_resource", "Lexical Resource"],
  ["grammatical_range_accuracy", "Grammatical Range & Accuracy"],
];

export function WritingFeedback({ fb, gradedBy }: { fb: FB | null; gradedBy: string }) {
  if (!fb || fb.overall == null) return null;
  return (
    <div className="mt-3 space-y-3 rounded-lg border border-line bg-sunken p-4 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <div>
          <div className="eyebrow">Overall band</div>
          <div className="num font-display text-3xl font-bold text-accent">{fb.overall.toFixed(1)}</div>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
          {CRIT.map(([k, l]) => (
            <div key={k} className="rounded-md bg-surface px-3 py-2">
              <div className="text-[11px] leading-tight text-muted">{l}</div>
              <div className="num font-semibold">{typeof fb[k] === "number" ? (fb[k] as number).toFixed(1) : "—"}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="text-xs text-muted">{gradedBy === "TUTOR" ? "Cô Annie chấm" : "Chấm tự động theo tiêu chí của cô Annie"}</div>
      {fb.tutorNote && <div className="rounded-md bg-accent-soft p-3 text-accent"><b>Cô Annie nhận xét:</b> {fb.tutorNote}</div>}
      {fb.feedback_text ? (
        <div className="whitespace-pre-wrap rounded-md bg-surface p-3 leading-relaxed">{fb.feedback_text}</div>
      ) : (
        fb.summary && <p>{fb.summary}</p>
      )}
      {!fb.feedback_text && !!fb.strengths?.length && (
        <div><b className="text-ok">Điểm mạnh</b><ul className="ml-5 mt-1 list-disc space-y-0.5">{fb.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
      )}
      {!fb.feedback_text && !!fb.improvements?.length && (
        <div><b className="text-warn">Cần cải thiện</b><ul className="ml-5 mt-1 list-disc space-y-0.5">{fb.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
      )}
      {!!fb.corrections?.length && (
        <div>
          <b>Sửa lỗi</b>
          <ul className="mt-1 space-y-2">
            {fb.corrections.map((c, i) => (
              <li key={i} className="rounded-md bg-surface p-2">
                <div><span className="text-bad line-through">{c.original}</span> → <span className="font-medium text-ok">{c.corrected}</span></div>
                <div className="text-xs text-muted">{c.note}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
