# R&A Law Firm website

| Part | Tech | Hosted on | Folder |
|---|---|---|---|
| Frontend | React 19 + Vite + TypeScript | Vercel | project root (`src/`, `public/`) |
| Backend API | Node.js + Express 5 | Railway | `backend/` |
| Database, auth, file storage | Supabase | Supabase | |

The browser loads the site from Vercel and calls the API on Railway. Every API URL is built
by `src/lib/api.ts` from `VITE_API_BASE_URL`, so `fetch(apiUrl('/api/blog'))` goes to
`<VITE_API_BASE_URL>/api/blog`. The old Vercel serverless functions (`api/`) were moved into
the Express app with the same paths and responses; see [backend/README.md](backend/README.md).

## Database setup

In a new Supabase project, open **SQL Editor**, paste [supabase/schema.sql](supabase/schema.sql) and run it.
It creates every table, index, the public `media` storage bucket
and the RLS policies the code needs, and it is safe to re-run. Then create the admin login under
**Authentication > Users > Add user** with an email listed in the backend's `ADMIN_EMAILS`
(e.g. `admin@raiandassociates.com.pk`). Only those emails can use the admin panel's API.

## Admin CMS

Sign in at `/admin` with an account listed in the backend's `ADMIN_EMAILS`. Other signed-in accounts
(e.g. registered lawyers) are refused by the panel and by every write endpoint.

| Admin section | Public page (Explore menu) | Table | API |
|---|---|---|---|
| Blogs | Blog, `/blog/<slug>` | `blog_posts` | `/api/blog` |
| Legal Articles | Legal Articles, `/articles/<slug>` | `blog_articles` | `/api/blog-articles` |
| Memberships | Memberships & Case Record (top grid) | `memberships` | `/api/memberships` |
| Case Records | Memberships & Case Record (Case Laws) | `case_records` | `/api/case-records` |
| Certificate Gallery | Certificate Gallery | `certificates` | `/api/certificates` |
| News & Events | News & Events | `news_events_v2` | `/api/news-events` |
| FAQ | FAQ | `faqs` | `/api/faqs` |
| Client Reviews | Client Reviews | `reviews` | `/api/reviews` |
| Google Reviews | (Google reviews list) | `google_reviews` | `/api/google-reviews` |
| Lawyer Directory | Lawyer Directory (approve, reject, suspend registrations) | `lawyer_profiles` | `/api/lawyer-auth` |
| Lawyer Accounts | Lawyer dashboard access | `lawyers` | `/api/lawyers` |
| Legal Portals | Official Legal Portals | `legal_portals` | `/api/legal-portals` |
| Chat Assistant | "Ask RAI AI" chat (on/off, greeting) | `chatbot_settings` | `/api/chatbot-settings` |

The panel opens on a Dashboard with counts for every section (`/api/admin-stats`), plus the Messages inbox.

Every section supports create, edit, publish/unpublish and delete; public pages only ever receive
published items. Blogs and Legal Articles use a rich editor (headings, formatting, lists, quotes, links,
image/video upload, YouTube/Vimeo/Facebook/Instagram/TikTok embeds) plus featured image, featured video,
author name/title/photo/bio, category, tags, publication date (a future date schedules the post), SEO title,
meta description, keywords, share image and per-article social links. Article HTML is sanitised by the API
on save (`backend/src/lib/sanitize.js`) and again in the browser before display. Uploads go through
`/api/upload` (admin only; JPG/PNG/WebP/GIF/AVIF, MP4/WebM/MOV, PDF; max `UPLOAD_MAX_MB`, default 25)
into the public `media` bucket.

**Upgrading an existing database:** run [supabase/migrations/20261215_admin_cms.sql](supabase/migrations/20261215_admin_cms.sql)
once in the SQL Editor. It adds the new columns and tables and copies the memberships, case records and
certificate gallery that used to be hard-coded in the frontend into the database, so the pages look the
same right after the upgrade. Then run [supabase/migrations/20261216_admin_cms_more.sql](supabase/migrations/20261216_admin_cms_more.sql)
the same way: it adds the FAQ and Legal Portals tables (seeded with the questions and portals that used to be
hard-coded), lets client reviews be hidden and ordered, and prepares the chat settings row. Both are safe to run again.

## Local development

```bash
# 1. API
cd backend
npm install
cp .env.example .env     # fill in Supabase values; add http://localhost:5173 to CORS_ORIGINS
npm run dev              # listens on port 4000

# 2. Frontend (new terminal, project root)
npm install
# create .env.local with VITE_API_BASE_URL set to the local API origin (port 4000)
npm run dev              # http://localhost:5173
```

## Environment variables

**Vercel (frontend).** These are public and end up in the browser bundle, so never put secrets here.

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | Railway backend origin, e.g. `https://<service>.up.railway.app` (no trailing slash, no `/api`) |
| `VITE_SUPABASE_URL` | Supabase project URL (browser sign-in) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon / publishable key |

**Railway (backend).** See [backend/.env.example](backend/.env.example). Required:
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS`, `ADMIN_EMAILS`.

The frontend's Supabase project and the backend's must be the same project: admin and lawyer
pages sign in with Supabase in the browser, and the API verifies those tokens.

## Deployment

Deploy the backend first, because the frontend needs its URL.

### Railway (backend)

1. New Project → Deploy from GitHub repo → this repository.
2. Service **Settings → Root Directory**: `/backend`. Build and start come from `backend/railway.json`.
3. **Variables**: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS` (e.g. `admin@raiandassociates.com.pk`), `CORS_ORIGINS`
   (e.g. `https://raiandassociates.com.pk,https://www.raiandassociates.com.pk`), plus optional chatbot / Google keys.
4. **Settings → Networking → Generate Domain**, then open `https://<domain>/health`.

### Vercel (frontend)

1. Project **Settings → General**: Framework preset Vite, Root Directory = repository root
   (build `npm run build`, output `dist`, both also set in `vercel.json`).
2. **Settings → Environment Variables**: `VITE_API_BASE_URL` = the Railway domain, plus the two
   `VITE_SUPABASE_*` values, for Production (and Preview if you use previews).
3. Redeploy. Vite reads `VITE_` variables at build time, so any change needs a new deployment.
4. Remove any old server-only variables from Vercel (`SUPABASE_SERVICE_ROLE_KEY`,
   `NEXT_PUBLIC_SUPABASE_URL`, AI keys): the frontend no longer uses them.

`vercel.json` serves the single-page app for every path except `/api/*` and `/assets/*`.
`.vercelignore` keeps `backend/` out of the Vercel upload, so no serverless functions are deployed.

### Sitemap

`robots.txt` points to `https://raiandassociates.com.pk/sitemap.xml`. The first entries of `rewrites` in
`vercel.json` pass that address to `/api/sitemap` on Railway, which lists every published page. If the Railway
domain changes, change it there too.

### Starter content

`backend/src/content/*.md` holds the Acts, guides, case summaries, articles and blogs that the backend adds to the
database at startup (`backend/src/lib/seedContent.js`). Each entry is added once. After that it is edited or deleted
in `/admin`; changing the file does not change an entry that was already added.

Covers of the starter content are part of the website: `public/images/covers/<slug>.jpg` (blogs and articles) and
`public/library/covers/<slug>.jpg` (Acts). The backend links them once, only where no cover was set in `/admin`.
A cover uploaded for a case in `/admin` is kept in the private storage file `site-data/case-covers.json`. Otherwise case
covers are `public/images/covers/cases/<slug>.jpg`. A case without one, such as a new case added in `/admin`, gets a
cover in the same design with its own name, drawn by the page (`CaseCover` in `src/pages/CaseLaws.tsx`).
