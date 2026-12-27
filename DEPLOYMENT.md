# HYDROINTEL — GitHub, Supabase & Vercel Deployment Guide

**Platform:** HYDROINTEL — Environmental Intelligence Platform  
**Tagline:** Predict Smarter. Prepare Better.  
**Created & Developed by:** ZAYED ZUBAIR

---

## 1. Architecture Overview

HYDROINTEL runs in two compatible modes using the same business logic in `/server/`:

- **Local Development / Preview:** `npm run dev` runs Express (`server.ts`) with Vite middleware on port 3000.
- **Vercel Production (Serverless):** `vercel.json` builds the React frontend to `dist/` and deploys **10 focused Node.js serverless functions** in `/api/`:
  - `api/health.ts` → `GET /api/health`
  - `api/ml-metadata.ts` → `GET /api/ml/metadata`
  - `api/predict.ts` → `POST /api/predict`
  - `api/auth.ts` → `/api/auth/:action` (`register`, `login`, `logout`, `me`, `profile`, `forgot-password`, `reset-password`)
  - `api/predictions.ts` → `GET/POST /api/predictions`, `DELETE /api/predictions/:id`
  - `api/reports.ts` → `GET/POST /api/reports`, `DELETE /api/reports/:id`
  - `api/locations.ts` → `GET/POST /api/locations`, `DELETE /api/locations/:id`
  - `api/contacts.ts` → `GET/POST /api/contacts`, `DELETE /api/contacts/:id`
  - `api/weather.ts` → `GET /api/weather`, `/api/weather/search`, `/api/weather/rainfall-history`
  - `api/assistant.ts` → `POST /api/assistant/chat`, `POST /api/assistant/stream` (SSE streaming)

All 10 functions fit cleanly inside Vercel's Hobby plan limit (12 functions max).

---

## 2. Database Setup (Supabase PostgreSQL)

1. Go to [https://supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor → New query**.
3. Copy the entire contents of `supabase/schema.sql`, paste it into the editor, and click **Run**.
4. Open **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **`service_role` secret key** → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side — never share or prefix with `VITE_`).

> **Demo Mode Fallback:** If `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are omitted, HYDROINTEL still runs in Demo Mode using temporary local server storage. Configure Supabase for permanent multi-session persistence on Vercel.

---

## 3. Environment Variables

| Variable | Required | Scope in Vercel | Notes |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for AI Assistant) | Production, Preview, Development | Server-side only; never exposed to browser |
| `SUPABASE_URL` | Recommended (for persistent DB) | Production, Preview, Development | From Supabase Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Recommended (for persistent DB) | Production, Preview, Development | Server-side secret only; never prefix with `VITE_` |
| `APP_URL` | Optional | Production, Preview | Your deployed Vercel URL (e.g. `https://hydrointel.vercel.app`) |

Never commit a real `.env` file to GitHub. Only `.env.example` (placeholders only) belongs in version control.

---

## 4. Push Changes to GitHub (Windows PowerShell)

```powershell
# 1. Confirm you are in the project root folder
pwd

# 2. Install dependencies
npm install

# 3. Verify TypeScript checks & production build
npm run lint
npm run build

# 4. Inspect modified and new files
git status

# 5. Stage, commit, and push to GitHub
git add .
git commit -m "Convert HYDROINTEL backend to Vercel serverless with Supabase PostgreSQL support"
git push origin main
```

---

## 5. Import & Deploy on Vercel

1. Go to [https://vercel.com/dashboard](https://vercel.com/dashboard) and click **Add New… → Project**.
2. Select your **HYDROINTEL** GitHub repository and click **Import**.
3. Verify the project settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `./` (default project root)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add:
   - `GEMINI_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - *(Optional)* `APP_URL`
   Check **Production**, **Preview**, and **Development** as appropriate.
5. Click **Deploy** and wait for the build to complete.

---

## 6. Post-Deployment Verification Checklist

Replace `<your-app>` with your live Vercel domain:

1. Open `https://<your-app>.vercel.app/api/health`
   - Expect `"status": "ok"`, `"geminiConfigured": true`, `"runtime": "vercel-serverless"`.
   - When Supabase keys are set, expect `"persistenceMode": "supabase"`, `"isPersistent": true`.
2. Visit the homepage, refresh a dashboard hash route (e.g. `/#/weather`, `/#/predict`), and toggle Dark/Light mode.
3. Run a flood prediction (Low and Severe sample inputs).
4. Test Weather Forecast & Historical Rainfall Trends.
5. Send a question in the **Environmental AI Assistant** and verify streaming completes quickly.
6. Register an account, run a prediction, refresh the page, and confirm the saved prediction persists from Supabase PostgreSQL.
7. Export a PDF report and confirm **HYDROINTEL** branding and **Created & Developed by ZAYED ZUBAIR** footer appear on every page.
