# R&A Law Firm API (Express, deployed on Railway)

This is the website's backend. It replaces the old Vercel serverless functions in `api/`.
Every endpoint keeps its old path (`/api/<name>`), method, request body and response shape,
so the frontend only had to change *where* it sends requests.

## Structure

```
backend/
  src/
    server.js              starts the server on 0.0.0.0:$PORT
    app.js                 Express app: CORS, JSON parsing, /health, /api router, errors
    config/
      env.js               every environment variable in one place
      supabase.js          service-role Supabase client (+ throw-away client for sign-in)
      cors.js              origin allow-list from CORS_ORIGINS / CORS_ORIGIN_REGEX
    middleware/
      auth.js              requireUser() / requireAdmin(): Supabase token (+ ADMIN_EMAILS for admin)
      errors.js            405 / 404 / 500 JSON handlers (no internal details in 500s)
      rateLimit.js         per-IP limits for login, public forms, chat, view counters
    routes/index.js        every /api/* route and the auth it needs
    controllers/           the endpoint logic, grouped by feature
    lib/validate.js        small input checks (lengths, email/phone, allowed statuses)
    scripts/check-routes.js  confirms all 26 original endpoints are registered
  package.json
  railway.json
  .env.example
```

## Run locally

```bash
cd backend
npm install
cp .env.example .env      # then fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CORS_ORIGINS
npm run dev               # http://localhost:4000 (Node 22+)
npm run check             # syntax check + route inventory
```

For the frontend to use the local API, create `.env.local` in the project root with
`VITE_API_BASE_URL` set to the local backend origin, and add the Vite dev origin
(for example `http://localhost:5173`) to `CORS_ORIGINS` in `backend/.env`.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `SUPABASE_URL` | yes | Supabase project URL. `NEXT_PUBLIC_SUPABASE_URL` also works. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Secret. Server only. |
| `ADMIN_EMAILS` | yes | Comma-separated emails allowed on admin endpoints, e.g. `admin@raiandassociates.com.pk`. Create the same user in Supabase Auth. |
| `CORS_ORIGINS` | yes | Comma-separated frontend origins, e.g. the production domain and the `*.vercel.app` domain. |
| `CORS_ORIGIN_REGEX` | no | Extra origins by regex, e.g. Vercel preview URLs. |
| `PORT` | no | Set by Railway automatically. Defaults to 4000. |
| `GOOGLE_API_KEY`, `GEMINI_MODEL` | no | Chatbot via Gemini. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | no | Chatbot via OpenAI (used if Gemini fails). |
| `GOOGLE_PLACE_ID`, `GOOGLE_PLACES_API_KEY` | no | `/api/google-reviews` sync. |
| `SITE_URL` | no | Base URL in the sitemap. Default `https://raiandassociates.com.pk`. |
| `UPLOAD_MAX_MB` | no | `/api/upload` size limit, default 25. |
| `PDF_MAX_MB` | no | PDF upload limit, default 50. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | no | Cloudflare R2. When all are set, PDFs and e-library files are stored in R2 (free downloads); otherwise in Supabase Storage. Admin › Case Law or E-Library shows a button that moves existing PDFs to R2. |
| `FULLSTACK_PROJECT_REF`, `FULLSTACK_RESTORE_API_URL` | no | Paused-project restore hook and `/api/migrate`. |

## Endpoints

`GET /health` returns `{ status: "ok", supabaseConfigured }` and is Railway's health check.

"Auth" means a Supabase access token in `Authorization: Bearer <token>` whose email is in `ADMIN_EMAILS` (403 otherwise). Exception that accepts any signed-in user: `/api/lawyer-dashboard` (the lawyer's own data).

| Path | Methods (auth) |
|---|---|
| `/api/blog`, `/api/blog-articles`, `/api/memberships`, `/api/case-records`, `/api/certificates`, `/api/news-events` | Admin CMS content. GET lists published items (blogs/articles: also `published_at` reached); `?id=` / `?slug=` one item; `?admin=1` includes drafts and requires auth. POST, PUT (partial, by `id`), DELETE (by `id`) (auth). Bodies are validated (400 with `fields`), duplicate slugs give 409. See `controllers/cms.controller.js`. |
| `/api/blog-post` | GET `?slug=` |
| `/api/admin-session` | GET (auth): confirms the token belongs to an admin |
| `/api/admin-stats` | GET (auth): counts for the admin dashboard |
| `/api/live` | GET: Server-Sent Events stream; sends `change` with a resource name after each successful admin change so open pages refresh that content |
| `/api/faqs`, `/api/legal-portals` | GET (published; `?admin=1` all, auth); POST, PUT, DELETE (auth) |
| `/api/article-views` | POST |
| `/api/bookings` | POST; GET, PUT, DELETE (auth) |
| `/api/slots` | GET (`?date=YYYY-MM-DD` gives that day's times with availability); POST, PUT, DELETE (auth) |
| `/api/cases`, `/api/news` | Older tables, no longer used by the admin panel. GET (`?admin=1` lists unpublished, auth); POST, PUT, DELETE (auth) |
| `/api/caselaws` | GET; POST, DELETE (auth) |
| `/api/contact` | POST |
| `/api/messages` | POST; GET, PUT, DELETE (auth) |
| `/api/lawyers` | GET (`?admin=1` needs auth), POST; PUT, DELETE (auth) |
| `/api/lawyer-auth` | POST `action=register/login`; GET (`?action=list` needs auth); PUT (auth) |
| `/api/lawyer-dashboard` | GET `?action=profile/leads/stats/blogs`, PUT `action=profile/availability` (all auth) |
| `/api/chat` | POST |
| `/api/chatbot-settings` | GET; PUT (auth) |
| `/api/reviews` | GET (published; `?admin=1` all, auth); POST, PUT, DELETE (auth) |
| `/api/google-reviews` | GET; POST `action=sync`, `action=manual_add` (auth); DELETE (auth) |
| `/api/sitemap` | GET (XML) |
| `/api/upload` | POST multipart `?folder=` (auth): images, MP4/WebM/MOV video or PDF → `{ url, type, name, size }` |
| `/api/migrate` | POST with `x-migrate-secret` header |

Unsupported methods return `405 { error: "Method not allowed" }`; failures return `500 { error }`.

## CORS

Only origins in `CORS_ORIGINS` (or matching `CORS_ORIGIN_REGEX`) get CORS headers. Preflight
`OPTIONS` requests are answered for every path. Credentials (cookies) are not enabled because
the frontend authenticates with the `Authorization` header. Requests with no `Origin` header
(server-to-server, curl, links opened directly) are not affected.

## Deploy on Railway

1. Railway → New Project → Deploy from GitHub repo → pick this repository.
2. In the service's **Settings**, set **Root Directory** to `/backend`.
   Railway then uses `backend/railway.json`: `npm start`, health check on `/health`.
3. In **Variables**, add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS`
   and any optional ones you use. Do not set `PORT`; Railway provides it.
4. In **Settings → Networking**, click **Generate Domain**. That `https://…up.railway.app`
   origin is the value for the frontend's `VITE_API_BASE_URL`.
5. Open `https://<railway-domain>/health` and check `"supabaseConfigured": true`.

The service is self-contained: it uses no files outside `backend/`.

### Automatic deploys

The Railway service is connected to `afraznawaz/rai-law-firm`, branch `main`, with root directory
`/backend` and watch path `/backend/**`. Every push to `main` that changes a file under `backend/`
redeploys the API. `GET /health` shows the deployed commit (`commit`), so you can confirm which
version is live.
