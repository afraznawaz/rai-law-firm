# Migration report: Vercel serverless → Express on Railway

Date: 2026-12-07 · Branch: `latest-zip-project-update` (changes are uncommitted, nothing pushed or deployed)

## 1. Architecture

- **Frontend**: React/Vite on Vercel. All API calls go through `src/lib/api.ts` → `${VITE_API_BASE_URL}/api/...`.
- **Backend**: Express 5 in `backend/`, deployed as its own Railway service (root directory `/backend`).
- **Data/auth/storage**: unchanged Supabase project, used server-side with the service-role key.
- The old `api/` folder is removed; `.vercelignore` also excludes `api/` and `backend/`, so Vercel ships the static site only.

## 2. What the inspection found

- 26 serverless functions + 2 helpers (`_supabase.js`, `_wake.js`) in `api/`.
- **13 of the 26 were never deployed**: `.vercelignore` excluded them to fit the Hobby plan's function limit
  (bookings, caselaws, cases, certificates, chat, chatbot-settings, contact, elibrary, google-reviews,
  messages, news, sitemap, slots). On the live site today `/api/contact`, `/api/certificates`,
  `/api/chatbot-settings` and `/api/sitemap` return 404, so the contact form does not work.
  On Railway all 26 run.
- The live `/api/blog` and `/api/reviews` return `500 {"error":"TypeError: fetch failed"}`, and the Supabase
  host hard-coded in `src/lib/supabase.ts` (`utsywqriqdwongxqktpo.supabase.co`) does not resolve in DNS.
  **The Supabase project looks deleted or unreachable.** This blocks real database testing (see §8).
- The "uncommitted WhatsApp change" is a filename case collision, not an edit: git tracks both
  `src/components/ChatBot.tsx` (a stub) and `src/components/Chatbot.tsx`, which are one file on Windows.
  The WhatsApp numbers (03394249807 / 0304-4840937) are already committed and were not touched.

## 3. Endpoints migrated (26/26)

All keep their path, methods, body, response shape and status codes. Auth = Supabase bearer token, checked as before.

| Endpoint | Methods | Tested |
|---|---|---|
| /api/blog | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/blog-post | GET | ✓ |
| /api/blog-articles | GET | ✓ |
| /api/article-views | POST | ✓ |
| /api/bookings | POST, GET·PUT·DELETE (auth) | ✓ incl. 409 double-booking |
| /api/slots | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/cases | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/certificates | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/news | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/news-events | GET, POST·PUT·DELETE (auth) | ✓ |
| /api/caselaws | GET, POST·DELETE (auth) | ✓ |
| /api/contact | POST | ✓ |
| /api/messages | POST, GET·PUT·DELETE (auth) | ✓ |
| /api/lawyers | GET (admin needs auth), POST, PUT·DELETE (auth) | ✓ |
| /api/lawyer-auth | POST register/login, GET (list needs auth), PUT (auth) | ✓ |
| /api/lawyer-dashboard | GET, PUT (auth) | ✓ |
| /api/chat | POST | ✓ keyword fallback; AI providers not tested (no keys) |
| /api/chatbot-settings | GET, PUT (auth) | ✓ |
| /api/elibrary | GET | ✓ |
| /api/elibrary-comments | GET, POST (auth) | ✓ |
| /api/proxy-pdf | GET | ✓ validation only; no real PDF fetched |
| /api/reviews | GET | ✓ |
| /api/google-reviews | GET, POST sync / manual_add (auth) | ✓ sync without keys → 400 setup_required |
| /api/sitemap | GET | ✓ |
| /api/upload | POST multipart (auth) | ✓ |
| /api/migrate | POST (secret header) | ✓ rejection paths only |

## 4. Deliberate fixes made while migrating

- **Shared-session bug**: `lawyer-auth` called `signInWithPassword`/`signUp` on the shared service-role client.
  On a long-running server, one lawyer login would make every later query run as that lawyer.
  Sign-in/sign-up now use a throw-away client (verified: no DB request ran with a user token after a login).
- `/api/elibrary?slug=` always failed: `.catch()` was chained onto the Supabase rpc builder, which has no `.catch`.
- `/api/migrate` accepted requests with no secret when the service key env var was missing; now it requires both.
- `/api/proxy-pdf` allowed any URL that merely *contained* an allowed domain (e.g. `https://evil.com/?x=fbr.gov.pk`); now the hostname must match.
- Chat: Gemini model was `gemini-1.5-flash` (shut down Sept 2025) and OpenAI `gpt-3.5-turbo`. Both are now
  env-configurable (`GEMINI_MODEL` default `gemini-flash-latest`, `OPENAI_MODEL` default `gpt-4o-mini`);
  the Gemini key moved from the URL to a header. The keyword fallback is unchanged.
- Admin endpoints now require the signed-in user's email to be in `ADMIN_EMAILS` (403 otherwise). Before, any Supabase user passed, including lawyers who registered themselves. The lawyer dashboard and e-library comments still accept any signed-in user.
- CORS: was `*` everywhere; now an allow-list (`CORS_ORIGINS`, optional `CORS_ORIGIN_REGEX`), no credentials.

## 5. Files

**Frontend modified** (each: one `import { apiUrl }` line and `fetch('/api/…')` → `fetch(apiUrl('/api/…'))`, 46 calls):
`src/App.tsx`, `src/components/CertificatesSection.tsx`, `src/components/Chatbot.tsx`, `src/components/NoorChatbot.tsx`,
`src/pages/Admin.tsx`, `BlogArticles.tsx`, `BlogPost.tsx`, `CaseLaws.tsx`, `CertificatesPage.tsx`, `ELibrary.tsx`,
`ELibraryPost.tsx`, `LawyerAuth.tsx`, `LawyerDashboard.tsx`, `LawyerList.tsx`, `NewsEvents.tsx`.
**Frontend new**: `src/lib/api.ts`, `.env.example`. **Config**: `vercel.json`, `.vercelignore`, `package.json`, `README.md`.
**Removed**: `api/` (28 files; still in git history).
**Backend new**: everything under `backend/` (see backend/README.md).

## 6. Dependencies

- Backend: `express@5`, `cors`, `multer@2` (replaces the hand-written multipart parser), `@supabase/supabase-js`.
- Root: removed `formidable` (unused).

## 7. Tests actually run

| Check | Result |
|---|---|
| `npm install` (backend, root) | OK |
| `npm run check` (syntax + all 26 routes registered) | 26/26 |
| Endpoint suite: 122 requests against the real Express server with a local mock Supabase (auth, PostgREST, storage) | 122/122 pass: success paths, 400/401/404/405/409, auth messages, upload, sitemap XML |
| CORS: preflight from production domain and a Vercel preview URL allowed; `evil.example.com` and look-alike domain blocked; no credentials header | 5/5 pass |
| Every Supabase request carried the service key; no request used a lawyer's session after login | pass |
| Frontend `npm run build` (tsc + vite) | OK; bundle contains the configured API URL, no `localhost` |
| Browser: built site (port 4173) calling the API on a different origin (port 4100) | Home page loaded blog, reviews, certificates from the API; contact POST 201, admin GET with token 200, chat 200 |
| Leftover bare `/api` fetches, hardcoded localhost, imports of removed files | none |

## 8. Not tested / remaining

- **No real Supabase test**: no backend credentials locally, and the known project host does not resolve.
  Confirm the Supabase project is alive (or restore it) and that Vercel's `VITE_SUPABASE_*` and Railway's
  `SUPABASE_*` point to the same project.
- No Railway or Vercel deployment was made (needs your accounts and permission).
- AI chat providers, Google Places sync and real PDF proxying need real keys/network to verify.
- Pre-existing app issues left as they were: the blog comment form POSTs to `/api/blog` without a token
  (401, as before); the lawyer dashboard reads the `lawyers` table while registration writes `lawyer_profiles`;
  `chatbot-settings` PUT saves `enabled` only.
- Sitemap: add the Vercel rewrite in README §Sitemap once the Railway domain exists.
