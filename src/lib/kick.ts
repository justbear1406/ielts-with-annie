import { after } from "next/server";
import { aiGradeAttempt } from "./grading";
import { aiEnabled } from "./ai";

/** If AI grading of an attempt seems stuck (server restarted), restart it after this response. */
export function kickStaleGrading(t: { id: string; pendingManual: boolean; submittedAt: Date | null }) {
  if (!aiEnabled() || !t.pendingManual || !t.submittedAt) return;
  if (Date.now() - t.submittedAt.getTime() < 3 * 60_000) return;
  after(() => aiGradeAttempt(t.id));
}
