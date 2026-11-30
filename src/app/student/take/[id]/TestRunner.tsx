"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Q = { id: string; type: string; prompt: string; points: number; minWords: number | null; options: string[] | null };
type StartData = {
  attemptId: string;
  sessionKey: string;
  deadlineAt: string | null;
  serverNow: string;
  answers: Record<string, string>;
  violations: number;
  passage: string | null;
  description: string | null;
  questions: Q[];
  rules: { blockCopyPaste: boolean; requireFullscreen: boolean; maxViolations: number };
};

const isWriting = (t: string) => t.startsWith("WRITING");
const wc = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export function TestRunner(props: {
  assignmentId: string;
  title: string;
  studentName: string;
  timeLimitMin: number | null;
  questionCount: number;
  rules: { blockCopyPaste: boolean; requireFullscreen: boolean; maxViolations: number };
  resuming: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<StartData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [violations, setViolations] = useState(0);
  const [warn, setWarn] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [offset, setOffset] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notFull, setNotFull] = useState(false);
  const dirty = useRef<Record<string, string>>({});
  const done = useRef(false);
  const lastBlur = useRef(0);

  const rules = data?.rules ?? props.rules;

  // ---------- network helpers ----------
  const post = useCallback(
    async (path: string, body: Record<string, unknown>) => {
      if (!data) return null;
      const res = await fetch(`/api/attempt/${data.attemptId}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionKey: data.sessionKey, ...body }),
        keepalive: path === "event",
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 409) {
        if (j.locked) setLocked(j.error);
        else if (j.submitted) finish();
      }
      return { ok: res.ok, ...j };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const finish = useCallback(() => {
    if (done.current || !data) return;
    done.current = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    router.replace(`/student/results/${data.attemptId}`);
  }, [data, router]);

  const logEvent = useCallback(
    async (type: string, detail?: string) => {
      if (done.current) return;
      const r = await post("event", { type, detail });
      if (r?.forceSubmitted) {
        setWarn("Bạn đã rời màn hình quá số lần cho phép. Bài đã được nộp tự động.");
        setTimeout(finish, 1500);
      } else if (typeof r?.violations === "number") {
        setViolations(r.violations);
        if (r.remaining != null && ["TAB_HIDDEN", "FULLSCREEN_EXIT"].includes(type)) {
          setWarn(`Cảnh báo: bạn đã rời khỏi bài làm ${r.violations} lần. Còn ${r.remaining} lần nữa bài sẽ tự nộp.`);
        } else if (["TAB_HIDDEN", "FULLSCREEN_EXIT"].includes(type)) {
          setWarn(`Đã ghi nhận bạn rời khỏi bài làm (${r.violations} lần). Giáo viên sẽ thấy điều này.`);
        }
      }
    },
    [post, finish],
  );

  // ---------- start ----------
  async function start() {
    setStarting(true);
    setError(null);
    if (props.rules.requireFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* some browsers (iOS) do not support it; we still log exits where possible */
      }
    }
    const res = await fetch("/api/attempt/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assignmentId: props.assignmentId }) });
    const j = await res.json();
    setStarting(false);
    if (!res.ok) return setError(j.error ?? "Không bắt đầu được bài.");
    setOffset(new Date(j.serverNow).getTime() - Date.now());
    setAnswers(j.answers ?? {});
    setViolations(j.violations ?? 0);
    setData(j);
  }

  // ---------- timer ----------
  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [data]);
  const remainingMs = data?.deadlineAt ? new Date(data.deadlineAt).getTime() - (now + offset) : null;

  // ---------- autosave ----------
  const flush = useCallback(async () => {
    const batch = dirty.current;
    if (!data || done.current || Object.keys(batch).length === 0) return;
    dirty.current = {};
    setSaveState("saving");
    const r = await post("save", { answers: batch });
    if (r?.ok) setSaveState(Object.keys(dirty.current).length ? "dirty" : "saved");
    else {
      dirty.current = { ...batch, ...dirty.current };
      setSaveState("error");
    }
  }, [data, post]);

  useEffect(() => {
    if (!data) return;
    const t = setInterval(flush, 4000);
    return () => clearInterval(t);
  }, [data, flush]);

  const submit = useCallback(
    async (auto = false) => {
      if (!data || done.current) return;
      setSubmitting(true);
      const r = await post("submit", { answers: { ...answers } });
      if (r?.ok || auto) finish();
      else {
        setSubmitting(false);
        if (!locked) setError(r?.error ?? "Nộp bài thất bại, kiểm tra kết nối mạng rồi thử lại.");
      }
    },
    [data, post, answers, finish, locked],
  );

  useEffect(() => {
    if (remainingMs != null && remainingMs <= 0 && !done.current && !submitting) submit(true);
  }, [remainingMs, submit, submitting]);

  // ---------- proctoring listeners ----------
  useEffect(() => {
    if (!data) return;
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        logEvent("TAB_HIDDEN");
        flush();
      }
    };
    const onBlur = () => {
      // ignore the blur that immediately accompanies a tab switch
      setTimeout(() => {
        if (document.visibilityState === "visible" && !document.hasFocus() && Date.now() - lastBlur.current > 3000) {
          lastBlur.current = Date.now();
          logEvent("WINDOW_BLUR");
        }
      }, 300);
    };
    const onFs = () => {
      if (!rules.requireFullscreen) return;
      const out = !document.fullscreenElement;
      setNotFull(out);
      if (out && !done.current) logEvent("FULLSCREEN_EXIT");
    };
    const onClip = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      const text = e.type === "paste" ? e.clipboardData?.getData("text") ?? "" : document.getSelection()?.toString() ?? "";
      if (rules.blockCopyPaste) e.preventDefault();
      if (e.type === "paste") {
        logEvent(text.length > 40 ? "LARGE_PASTE" : "PASTE", `${text.length} ký tự${rules.blockCopyPaste ? " (đã chặn)" : ""}: ${text.slice(0, 80)}`);
      } else if (target.tagName !== "TEXTAREA" && target.tagName !== "INPUT") {
        logEvent("COPY", text.slice(0, 80));
      }
    };
    const onCtx = (e: MouseEvent) => {
      if (rules.blockCopyPaste) {
        e.preventDefault();
        logEvent("CONTEXT_MENU");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === "F12" || ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(k)) || ((e.ctrlKey || e.metaKey) && k === "u")) {
        e.preventDefault();
        logEvent("DEVTOOLS", e.key);
      }
      if (e.key === "PrintScreen") logEvent("PRINT_SCREEN");
      if ((e.ctrlKey || e.metaKey) && k === "p") e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      logEvent("PASTE", "Kéo thả văn bản (đã chặn)");
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!done.current) {
        flush();
        e.preventDefault();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("copy", onClip);
    document.addEventListener("cut", onClip);
    document.addEventListener("paste", onClip);
    document.addEventListener("contextmenu", onCtx);
    document.addEventListener("keydown", onKey);
    document.addEventListener("drop", onDrop);
    window.addEventListener("beforeunload", onUnload);
    if (rules.requireFullscreen && !document.fullscreenElement && document.fullscreenEnabled) setNotFull(true);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("copy", onClip);
      document.removeEventListener("cut", onClip);
      document.removeEventListener("paste", onClip);
      document.removeEventListener("contextmenu", onCtx);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("drop", onDrop);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [data, rules, logEvent, flush]);

  function setAnswer(q: Q, value: string) {
    const prev = answers[q.id] ?? "";
    // text appearing in one go without a paste event (autofill, extensions, drag) is suspicious
    if (isWriting(q.type) && value.length - prev.length > 60) logEvent("FAST_TYPING", `+${value.length - prev.length} ký tự trong 1 lần`);
    setAnswers((a) => ({ ...a, [q.id]: value }));
    dirty.current[q.id] = value;
    setSaveState("dirty");
  }

  const answered = useMemo(() => (data ? data.questions.filter((q) => (answers[q.id] ?? "").trim()).length : 0), [data, answers]);

  // ---------- render ----------
  if (locked) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <div className="card p-8">
          <h1 className="text-xl font-semibold">Tab này đã bị khoá</h1>
          <p className="mt-2 text-sm text-muted">{locked}</p>
          <p className="mt-2 text-sm text-muted">Việc mở bài ở nhiều nơi đã được ghi lại cho giáo viên.</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="card p-6">
          <div className="eyebrow">Bài làm</div>
          <h1 className="mt-1 text-2xl font-semibold">{props.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="pill pill-info">{props.questionCount} câu</span>
            <span className="pill pill-info">{props.timeLimitMin ? `${props.timeLimitMin} phút` : "Không giới hạn thời gian"}</span>
          </div>
          <h2 className="mt-6 text-sm font-semibold">Quy định khi làm bài</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Đồng hồ bắt đầu chạy khi bấm “Bắt đầu” và vẫn chạy nếu bạn đóng trang. Hết giờ bài tự nộp.</li>
            <li>Bài được lưu tự động vài giây một lần.</li>
            <li>Mỗi lần chuyển tab, rời ứng dụng hoặc thoát toàn màn hình đều được ghi lại.{props.rules.maxViolations > 0 && <b className="text-ink"> Quá {props.rules.maxViolations} lần, bài sẽ tự nộp.</b>}</li>
            {props.rules.blockCopyPaste && <li>Không được sao chép, dán hay dùng chuột phải.</li>}
            {props.rules.requireFullscreen && <li>Bài làm ở chế độ toàn màn hình.</li>}
            <li>Chỉ mở bài trên một tab, một thiết bị. Mở nơi khác sẽ khoá phiên cũ.</li>
          </ul>
          {error && <p className="mt-4 text-sm text-bad">{error}</p>}
          <button className="btn btn-primary mt-6 w-full" onClick={start} disabled={starting}>
            {starting ? "Đang tải đề…" : props.resuming ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
          </button>
        </div>
      </div>
    );
  }

  const mm = remainingMs != null ? Math.max(0, Math.floor(remainingMs / 60000)) : null;
  const ss = remainingMs != null ? Math.max(0, Math.floor((remainingMs % 60000) / 1000)) : null;
  const low = remainingMs != null && remainingMs < 60_000;

  return (
    <div className={`relative ${rules.blockCopyPaste ? "select-none" : ""}`}>
      <Watermark text={props.studentName} />

      {notFull && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-paper/95 p-4">
          <div className="card max-w-sm p-6 text-center">
            <h2 className="text-lg font-semibold">Bạn đã thoát toàn màn hình</h2>
            <p className="mt-2 text-sm text-muted">Lần thoát này đã được ghi lại. Quay lại toàn màn hình để tiếp tục làm bài.</p>
            <button className="btn btn-primary mt-4" onClick={() => document.documentElement.requestFullscreen().catch(() => setNotFull(false))}>Quay lại toàn màn hình</button>
          </div>
        </div>
      )}

      <div className="sticky top-0 z-30 -mx-4 mb-4 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-semibold">{props.title}</div>
            <div className="text-xs text-muted">
              Đã làm {answered}/{data.questions.length} ·{" "}
              {saveState === "saved" ? "Đã lưu" : saveState === "saving" ? "Đang lưu…" : saveState === "error" ? <span className="text-bad">Mất kết nối – sẽ thử lại</span> : "Chưa lưu"}
              {violations > 0 && <span className="text-warn"> · Rời màn hình {violations} lần</span>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {mm != null && (
              <div className={`num rounded-lg px-3 py-1.5 font-display text-xl font-semibold ${low ? "bg-bad-soft text-bad" : "bg-sunken"}`} aria-live="polite">
                {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
              </div>
            )}
            <button className="btn btn-primary" onClick={() => setConfirming(true)} disabled={submitting}>Nộp bài</button>
          </div>
        </div>
      </div>

      {warn && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">
          <span>{warn}</span>
          <button className="font-semibold" onClick={() => setWarn(null)}>Đóng</button>
        </div>
      )}
      {error && <div className="mb-4 rounded-lg bg-bad-soft px-4 py-3 text-sm text-bad">{error}</div>}

      <div className={data.passage ? "grid gap-6 lg:grid-cols-2" : ""}>
        {data.passage && (
          <div className="card h-fit p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
            <div className="eyebrow mb-2">Bài đọc</div>
            <div className="whitespace-pre-wrap text-[15px] leading-relaxed">{data.passage}</div>
          </div>
        )}
        <div className="min-w-0 space-y-4">
          {data.description && <div className="card p-4 text-sm">{data.description}</div>}
          {data.questions.map((q, i) => (
            <QuestionCard key={q.id} n={i + 1} q={q} value={answers[q.id] ?? ""} onChange={(v) => setAnswer(q, v)} onBlur={flush} />
          ))}
          <div className="flex flex-wrap gap-1.5 pt-2" aria-label="Điều hướng câu hỏi">
            {data.questions.map((q, i) => (
              <a key={q.id} href={`#q-${q.id}`} className={`num grid h-8 w-8 place-items-center rounded-md text-xs font-semibold ${(answers[q.id] ?? "").trim() ? "bg-accent text-accent-ink" : "bg-sunken text-muted"}`}>
                {i + 1}
              </a>
            ))}
          </div>
        </div>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm p-6">
            <h2 className="text-lg font-semibold">Nộp bài?</h2>
            <p className="mt-2 text-sm text-muted">
              Bạn đã trả lời {answered}/{data.questions.length} câu.
              {answered < data.questions.length && <b className="text-warn"> Còn {data.questions.length - answered} câu bỏ trống.</b>} Sau khi nộp không sửa được nữa.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn" onClick={() => setConfirming(false)}>Làm tiếp</button>
              <button className="btn btn-primary" onClick={() => submit()} disabled={submitting}>{submitting ? "Đang nộp…" : "Nộp bài"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionCard({ n, q, value, onChange, onBlur }: { n: number; q: Q; value: string; onChange: (v: string) => void; onBlur: () => void }) {
  const writing = isWriting(q.type);
  const words = wc(value);
  return (
    <div id={`q-${q.id}`} className="card scroll-mt-28 p-5">
      <div className="mb-2 flex items-center gap-2 text-xs text-muted">
        <span className="num font-semibold">Câu {n}</span>
        <span>· {q.points} điểm</span>
        {writing && <span className="pill pill-info">{q.type === "WRITING_T1" ? "Writing Task 1" : "Writing Task 2"}</span>}
      </div>
      <div className="whitespace-pre-wrap text-[15px] leading-relaxed">{q.prompt}</div>
      <div className="mt-3">
        {q.options ? (
          <div className="grid gap-2" role="radiogroup">
            {q.options.map((o, k) => {
              const on = value === o;
              return (
                <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${on ? "border-accent bg-accent-soft" : "border-line hover:bg-sunken"}`}>
                  <input type="radio" name={q.id} className="mt-0.5" checked={on} onChange={() => onChange(o)} />
                  <span><b className="mr-1">{String.fromCharCode(65 + k)}.</b>{o}</span>
                </label>
              );
            })}
          </div>
        ) : writing ? (
          <>
            <textarea
              className="textarea min-h-[18rem] select-text text-[15px] leading-relaxed"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onBlur={onBlur}
              spellCheck={false}
              autoCorrect="off"
              autoComplete="off"
              aria-label={`Bài viết câu ${n}`}
            />
            <div className={`num mt-1 text-right text-xs ${q.minWords && words < q.minWords ? "text-warn" : "text-muted"}`}>
              {words} từ{q.minWords ? ` / tối thiểu ${q.minWords}` : ""}
            </div>
          </>
        ) : (
          <input
            className="input select-text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            placeholder="Nhập câu trả lời"
            aria-label={`Trả lời câu ${n}`}
          />
        )}
      </div>
    </div>
  );
}

/** Faint repeated name overlay so screenshots shared with others are traceable. */
function Watermark({ text }: { text: string }) {
  const stamp = `${text} · ${new Date().toLocaleDateString("vi-VN")}`;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden opacity-[0.05]">
      <div className="absolute -inset-1/2 flex rotate-[-24deg] flex-wrap content-start gap-x-16 gap-y-14 text-sm font-semibold">
        {Array.from({ length: 160 }, (_, i) => <span key={i}>{stamp}</span>)}
      </div>
    </div>
  );
}
