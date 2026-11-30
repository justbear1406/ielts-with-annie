# IELTS with Annie

Web app for IELTS tutors: hand out work, grade it, rank students, and catch cheating.

## Features

**For tutors**
- **Vocabulary from Google Sheets**: paste a sheet link (shared as "Anyone with the link can view"), or upload Excel/CSV, or paste a table. Columns are recognized automatically (`word/từ`, `meaning/nghĩa`, `example/ví dụ`, `ipa`, `pos`, `synonyms`, `topic`). The "Đồng bộ lại" button pulls in edits you make to the sheet later.
- **Automatic vocabulary exercises**: pick the meaning, pick the word, fill a blank in the example sentence, spelling, synonyms. Distractors come from the same word set.
- **Theory materials**: upload a PDF/DOCX/TXT and AI writes MCQ, True/False/Not Given, gap-fill and short-answer questions that stick to the material. A material can also be shown to students as a Reading passage.
- **Hand-made questions**: every question type, including Writing Task 1/2.
- **Grading**: objective questions are graded instantly. Writing is graded by AI on the 4 IELTS criteria (TR/CC/LR/GRA) with corrections in Vietnamese. The tutor can override the band and add comments. Any answer can be accepted as correct by hand.
- **Reports**: per-assignment ranking, per-question analysis (most common wrong answer), overall ranking by class/period (assignments not done count as 0), per-student history by skill, CSV export.

**Anti-cheating**
- Answer keys never reach the browser before submission. Questions and options are shuffled per student.
- The timer runs on the server: when time is up the work is submitted automatically, even if the student closed the tab.
- Logs every tab switch, focus loss and fullscreen exit. Auto-submits after N times (configurable).
- Blocks copy/paste/right-click/drag-drop/DevTools shortcuts, and logs any attempt. Detects long pasted text and text that appears all at once in Writing.
- Each attempt is open on only one tab/device: opening it elsewhere locks the old session and logs it.
- Student name watermark on the test page (traces leaked screenshots).
- Answer keys are shown only after the deadline (so they can't be passed to classmates).
- Cross-checks between students: essays sharing many 5-word sequences, and objective tests with many identical wrong answers.
- Suspicion score 0–100 for each attempt, with a detailed timeline.

## Running locally

Needs Node 20+ and PostgreSQL.

```bash
npm install
cp .env.example .env      # fill in DATABASE_URL, AUTH_SECRET (and ANTHROPIC_API_KEY if you want AI)
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000. The first time, the page asks you to create the tutor account. Then go to "Học viên & lớp" and create student accounts (passwords are generated and shown only once).

## Deploying to the internet (free)

1. Create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy the connection string.
2. Push the code to GitHub, then import it into [Vercel](https://vercel.com).
3. In Vercel → Settings → Environment Variables, add `DATABASE_URL`, `AUTH_SECRET`, `ANTHROPIC_API_KEY` (optional), `APP_TIMEZONE`.
4. Set the Build Command to `npx prisma migrate deploy && next build`.

## AI cost

Grading one Writing essay or generating one question set is a single Claude API call (default model `claude-opus-5-5`; switch it with the `CLAUDE_MODEL` variable). Without `ANTHROPIC_API_KEY`, everything else still works and Writing is graded by hand.

## Note on anti-cheating

Browser-side measures (blocking copy, tracking tab switches) deter and record, but can't stop a determined student who uses a second device. The suspicion score and cross-checks are there to help you decide, not to penalize automatically.

## Automation & grading style

- **Tự động hoá** (`/teacher/automation`): schedule rules that sync a Google Sheet, pick new/least-recently-used words, build an exercise and assign it to a class. Runs daily via Vercel Cron (`vercel.json` → `/api/cron`, ~06:00 Vietnam time). Set `CRON_SECRET` to require `Authorization: Bearer <secret>` on that endpoint.
- **Phong cách chấm** (`/teacher/style`): graded sample essays + free-text grading notes. They are sent (prompt-cached) with every AI grading request so bands and feedback follow the tutor's standard and voice.

See `DEPLOY.md` for the free hosting walkthrough.
