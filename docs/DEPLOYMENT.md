# Flowboard Deployment Guide (Vercel + Render)

## 1. Persistent Backend on Render (`render.yaml`)
1. Connect this GitHub repository in Render using **New → Blueprint**.
2. Render provisions the `flowboard-api` Node.js service, PostgreSQL database, and Redis-compatible Key Value service from `render.yaml`.
3. Set the manual environment variables in Render:
   - `WEB_APP_URL=https://codealpha-flowboard-six.vercel.app`
   - `API_PUBLIC_URL=https://<your-render-api-url>`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` (required for verification, password reset, and invitation emails; use a verified sender)
   - `GEMINI_API_KEY` (optional; required for Gemini-powered features)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (optional; required for Google OAuth)
   - `SESSION_SECRET` is generated automatically by the Render Blueprint.
4. Verify the API health endpoint at `GET https://<your-render-api-url>/health`.

## 2. Frontend on Vercel (`vercel.json`)
1. Keep the Vercel root directory pointed at the monorepo root.
2. Add the production environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-render-api-url>`
3. Redeploy the Vercel project. The frontend uses credentialed API requests and Socket.IO to communicate with the Render backend.
