# Prohori AI: free judge-demo deployment

This setup uses Cloudflare Pages for the Vite frontend, Render Free for the FastAPI backend, and Supabase Free for PostgreSQL. It is suitable for an MVP/demo, not a production uptime guarantee.

## Before deploying

1. Push the application source and these deployment files to the GitHub branch you will connect. Do not commit `.env`, provider keys, JWT secrets, or real user data.
2. Create a Supabase project (choose Singapore if available, to keep it near Render's Singapore region). In **Database → Extensions**, enable `vector` (pgvector). Under **Connect**, copy the **Session pooler** connection string (port `5432`) for `DATABASE_URL`; replace its password with the database password and URL-encode special characters in that password. Session mode is the IPv4-compatible option for Render's network.
3. Create a Groq API key (or choose a provider that you have configured and verified). Inference provider limits and billing are separate from free hosting.

## Deploy the backend first

1. In Render, choose **New → Blueprint**, connect this repository, and deploy `render.yaml`.
2. Set the requested secret variables in Render:
   - `DATABASE_URL`: Supabase Session pooler URI.
   - `GROQ_API_KEY`: provider API key. Keep it only in Render's secret environment variables.
   - `CORS_ORIGINS`: set after Cloudflare creates the Pages URL; temporarily use the exact local/dev origin only if you need local testing.
3. Confirm the service is healthy at `https://<your-render-service>.onrender.com/api/v1/health` and that `/docs` opens. The `ALLOWED_HOSTS` value in `render.yaml` assumes the Render service name is `prohori-ai-backend`; if you choose another name, update it to the exact `*.onrender.com` hostname and redeploy.
4. Copy the backend origin, for example `https://prohori-ai-backend.onrender.com` (no trailing slash).

## Deploy the frontend

1. In Cloudflare, choose **Workers & Pages → Create → Pages → Connect to Git** and select this repository.
2. Set:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Build environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
3. Deploy, then copy the production Pages origin, for example `https://<your-project>.pages.dev`.

## Finish CORS and verify

1. In Render's environment settings, set `CORS_ORIGINS` to the exact Cloudflare production origin (include any custom domain as a comma-separated second origin). Save and redeploy.
2. Open these pages in a private browser window:
   - `https://<your-project>.pages.dev/`
   - `https://<your-project>.pages.dev/developers`
   - `https://<your-project>.pages.dev/api-docs`
   - `https://<your-render-service>.onrender.com/docs`
3. Register a demo account, sign in, and try one safe prompt. Check Render logs and Supabase tables if registration or chat fails. Do not use real customer prompts for a public hackathon demo.
4. Open the backend health URL shortly before judging. Render Free sleeps after inactivity, so the first backend request can take about a minute. Free hosting cannot guarantee that judges will never see a cold start or provider outage.

## Important limits

- Render Free web services sleep after 15 minutes without inbound traffic and can restart; local files are ephemeral.
- Supabase Free includes 500 MB of database space, has no automatic backups on the free plan, and may pause after a week of low activity.
- Free model-provider quotas, uptime, and terms vary; “free hosting” does not make model inference or external APIs guaranteed free.
- This is a demo deployment. Do not use it for banking, sensitive data, or production customer traffic without paid reliability, backups, security review, privacy/retention controls, and a tested incident plan.
