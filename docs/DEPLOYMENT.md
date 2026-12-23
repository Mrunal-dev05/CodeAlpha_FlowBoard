# Flowboard Deployment Guide (Vercel + Render)

## 1. Persistent Backend on Render (`render.yaml`)
1. Push `flowboard-saas` to GitHub and connect the repository in Render via **New → Blueprint**.
2. Render provisions `flowboard-api` (Node.js), `flowboard-db` (PostgreSQL), and `flowboard-redis` (Redis) automatically from `render.yaml`.
3. Configure remaining environment variables in Render Dashboard:
   - `WEB_APP_URL`: your production Vercel URL (e.g. `https://flowboard.vercel.app`)
   - `API_PUBLIC_URL`: your Render service URL (e.g. `https://flowboard-api.onrender.com`)
   - `GEMINI_API_KEY`: optional Google Gemini API key
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: optional Google OAuth credentials
4. Verify live health at `GET https://<render-url>/health`.

## 2. Frontend on Vercel (`vercel.json`)
1. Import the repository in Vercel and keep root directory pointed at the monorepo root (using `vercel.json`).
2. Add environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-render-api-url>`
3. Deploy. Next.js Edge Middleware and credentialed `apiFetch` / Socket.IO calls will connect directly to the Render backend.
