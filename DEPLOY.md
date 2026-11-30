# Putting IELTS with Annie online (free)

Total time: about 15 minutes. You need 3 accounts: GitHub (stores the code), Vercel (runs the website), and Anthropic (Claude key for grading Writing).

## Step 1. Put the code on GitHub

1. Create an account at https://github.com (skip if you already have one).
2. Create a new empty repo: https://github.com/new → name it `ielts-with-annie` → choose **Private** → do NOT tick "Add a README" → Create.
3. Choose one of two ways to upload the code:
   - **The easy way (Claude pushes it for you):** connect GitHub to Claude at https://claude.ai/connect-github, allow access to the `ielts-with-annie` repo, then tell Claude the repo name (e.g. `annie-ng/ielts-with-annie`).
   - **Do it yourself:** on the empty repo page, click "uploading an existing file", unzip `ielts-tutor.zip` and drag every file and folder *inside* the `ielts-tutor` folder onto the page → Commit.

## Step 2. Create the website on Vercel

1. Go to https://vercel.com/signup → choose **Continue with GitHub**, Hobby plan (free).
2. **Add New… → Project** → pick the `ielts-with-annie` repo → **Import**.
3. Open **Environment Variables** and add:
   - `ANTHROPIC_API_KEY` = your Claude key (see Step 3)
4. Click **Deploy**. The first deploy **will fail** because there's no database yet. That's expected.

## Step 3. Get a Claude key (for grading Writing)

1. Go to https://console.anthropic.com → sign up → **Billing**: add a card and buy credit (USD 5 grades about a few hundred essays).
2. **API Keys → Create Key** → copy it into `ANTHROPIC_API_KEY` in Vercel (Settings → Environment Variables).

## Step 4. Create the database (free)

1. In the Vercel project: **Storage** tab → **Create Database** → choose **Neon** (Serverless Postgres) → Free plan → region **Singapore** (closest to Vietnam) → Create.
2. Click **Connect Project** → pick `ielts-with-annie`. Vercel fills in `DATABASE_URL` automatically.
3. **Deployments** tab → the latest deployment → **⋯ → Redeploy**.

## Step 5. Start using it

1. When the deploy finishes, open the URL Vercel gives you (e.g. `ielts-with-annie.vercel.app`).
2. **Open it right away and create the tutor account.** The first person to open the site gets to create it, so don't send the link to students before you've done this.
3. Go to "Học viên & lớp" to create student accounts, then "Từ vựng (Sheet)" to connect your Sheet.

## Good to know

- **Automation:** the server runs every morning at about 6:00 (Vietnam time): it syncs the Sheet, assigns work on schedule, and grades any Writing still waiting. The "Chạy ngay" (Run now) button on the "Tự động hoá" page lets you test it immediately.
- **Google Sheet:** must be shared as "Anyone with the link → Viewer".
- **Updating the code later:** whenever the code on GitHub changes, Vercel redeploys the site automatically.
- **Custom domain:** Vercel → Settings → Domains (you need to buy a domain, e.g. ieltswithannie.com).
- **Note on the free plan:** Vercel's Hobby plan is meant for personal use. If you run a large paid class and want to fully follow their terms, upgrade to Pro (USD 20/month). Neon's free plan (0.5 GB) holds thousands of students.
