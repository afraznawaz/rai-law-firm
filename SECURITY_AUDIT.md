# Security & Code-Quality Audit: R&A Law Firm website

Date: 2026-12-11 · Audited commit: `6859b35` (main, after PR #5) · Phase 1: `security/phase-1-hardening` · Phase 2: `security/phase-2-hardening`

## 1. Scope and architecture

| Layer | Tech | Hosting | Notes |
|---|---|---|---|
| Frontend | React 19 + Vite 7, `src/` | Vercel (static only, `.vercelignore` drops `backend/`) | Calls the API through `src/lib/api.ts` → `${VITE_API_BASE_URL}/api/*`. Uses Supabase JS directly for sign-in and `article_comments`. |
| Backend | Express 5, `backend/src` | Railway (single process) | Uses the Supabase **service-role** key for every query, so all authorization happens in the Express middleware. |
| Data / auth / files | Supabase (Postgres, Auth, Storage bucket `media`) | Supabase | `supabase/schema.sql` enables RLS on every table and only grants `article_comments` to `anon`/`authenticated`. |

Everything in the repository was reviewed: all 23 API routes and their controllers, middleware, config, the frontend pages that call the API or render HTML, `vercel.json`, `public/` (service worker, headers), the SQL files, `.gitignore`/`.env.example` files and both dependency trees (`npm audit`).

### Protections already in place (kept as is)

- **Admin endpoints** require a valid Supabase token *and* an email in `ADMIN_EMAILS` (`requireAdmin`); lawyers get 403.
- **CORS** is an explicit allow-list (`CORS_ORIGINS` / `CORS_ORIGIN_REGEX`), no credentials, unknown origins get no CORS headers.
- **No secrets in the repo**: `.env*` ignored, `.env.example` files hold placeholders only, the frontend only has the public anon/publishable key. Git history of the shallow clone shows no committed keys.
- **Service-role client is isolated** from sign-in (`createAuthClient()` is a throw-away client), so a login can't downgrade the shared client.
- **RLS on all tables** with deny-by-default for `anon`/`authenticated` (per `schema.sql`); `article_comments` insert is bound to `auth.uid()`.
- `/api/migrate` uses a timing-safe secret comparison; `/api/article-views` allow-lists its table name.
- Request body limits (5 MB JSON, `UPLOAD_MAX_MB` for uploads), `x-powered-by` disabled, `trust proxy` set for Railway.
- `npm audit --omit=dev` reports **0** vulnerabilities in production dependencies (frontend and backend).
- AI provider keys are server-side only and sent as headers, not in URLs.

## 2. Findings

Severity: **Critical** = exploitable now with serious impact · **High** = exploitable, real data/cost impact · **Medium** = needs a precondition or limited impact · **Low** = hardening / hygiene · **Info** = code quality.

Status: ✅ fixed in Phase 1 · ⚙️ needs a settings change by the owner (no code) · ⏳ planned (Phase 2/3).

| ID | Severity | Title | Status |
|---|---|---|---|
| SEC-01 | Critical | Admin access is granted by email only, while the admin Supabase user may not exist yet | ✅ admin account exists (owner) + Google sign-in option (Phase 2) |
| SEC-21 | Critical | Leftover third-party visitor recording scripts in `index.html` | ✅ Phase 2 (removed) |
| SEC-02 | High | Any self-registered "lawyer" can read client leads (contact submissions) | ✅ |
| SEC-03 | High | Public `GET /api/lawyers` returns CNIC, home address, email and phone of approved lawyers | ✅ |
| SEC-04 | High | No rate limiting: login brute force, form spam, AI-cost abuse | ✅ |
| SEC-05 | Medium | Unpublished drafts readable by anyone (`?admin=1`, `?id=`, `?slug=`) | ✅ |
| SEC-06 | Medium | Public `google-reviews` sync spends the Google Places API quota | ✅ |
| SEC-07 | Medium | 500 responses leak raw database error messages | ✅ |
| SEC-08 | Medium | `/api/chat` accepts unbounded message/history sizes; session limit is client-controlled | ✅ |
| SEC-09 | Medium | HTML injection in chatbot rendering (`dangerouslySetInnerHTML` on user text) | ✅ |
| SEC-10 | Medium | Blog content rendered as raw HTML (`BlogPost`, `BlogArticles`) | ✅ Phase 2 |
| SEC-11 | Medium | Live Supabase RLS/grants may differ from `schema.sql` | ⚙️ owner check |
| SEC-12 | Medium | Lawyer registration: no server-side validation, orphan auth users, public `POST /api/lawyers` can reserve any email | ✅ Phase 2 (validation, cleanup); email→user-id link ⏳ Phase 3 |
| SEC-13 | Low | Upload path and extension come from the client | ✅ |
| SEC-14 | Low | Missing security headers on the site and API | ✅ (baseline + CSP report-only); enforce CSP ⏳ Phase 3 |
| SEC-15 | Low | No input validation on admin/public write bodies (types, lengths, enums) | ✅ Phase 2 |
| SEC-16 | Low | `/api/migrate` is dead and uses the service-role key against the Management API | ✅ Phase 2 (removed) |
| SEC-17 | Low | Booking double-booking race; booking/lawyer/contact rows created with no spam protection beyond rate limit | ✅ Phase 2 |
| SEC-18 | Low | Dev-only dependency advisories (`sharp` high, `cross-spawn` critical on Windows, `minimatch` low) | ✅ Phase 2 (0 advisories) |
| SEC-19 | Low | `article_comments.user_name` is free text set by the client | ✅ Phase 2 (SQL to run) |
| SEC-20 | Low | Service worker caches every cross-origin GET | ⏳ Phase 3 |
| Q-01..Q-07 | Info | Code quality / maintainability items | ⏳ Phase 3 |

---

### SEC-01 · Critical · Admin identity is "whoever owns this email in Supabase Auth"

- **Files**: `backend/src/middleware/auth.js` (`requireAdmin`), `backend/src/config/env.js` (`ADMIN_EMAILS`), `supabase/admin-user.sql`, `src/pages/LawyerAuth.tsx`, `backend/src/controllers/lawyers.controller.js` (`signUp`).
- **Issue**: admin rights are decided purely by `user.email ∈ ADMIN_EMAILS`. Supabase Auth sign-up is public (the anon key is in the browser bundle, and `/api/lawyer-auth` `register` calls `signUp` for anyone). The pending step from PR #5 says `supabase/admin-user.sql` has **not been run yet**, so `admin@raiandassociates.com.pk` may not exist in Supabase Auth. If **"Confirm email" is disabled** in Supabase (Authentication → Providers → Email), anyone can sign up with the admin email first, get a session immediately, and pass every admin check (read all messages/bookings/lawyer PII, edit or delete all content, upload files).
- **Impact**: full admin takeover of the CMS and client data.
- **Fix (owner, no code)**:
  1. Run `supabase/admin-user.sql` now so the admin email is claimed by the real account.
  2. In Supabase → Authentication → Providers → Email, keep **Confirm email ON**. (With it on, an attacker can't get a token for an email they don't control.)
  3. Set `ADMIN_EMAILS` on Railway to exactly the admin account(s).
- **Phase 2 code hardening**: optionally also require an `app_metadata.role = 'admin'` claim (only settable with the service role), behind a flag so the current login keeps working until the claim is set.

### SEC-21 · Critical · Leftover visitor-recording and tracking scripts in `index.html` — ✅ fixed (Phase 2)

- **File**: `index.html` (two inline scripts, `data-arena-recording` and `data-arena-views`), found while preparing the CSP.
- **Issue**: leftovers from the AI site-generator the site was first built with (a "design arena" comparison tool). On every page view they (1) sent a beacon with a persistent visitor id and the referrer to `www.designarena.ai`, and (2) loaded an **unpinned alpha build of `rrweb` from `cdn.jsdelivr.net` with no integrity check** and recorded the whole session (DOM snapshots, clicks, mouse movement, form text, kept in `sessionStorage`). The recording was handed to **any window** that sent an `arena:flush` message, with no origin check (`postMessage(…, "*")`).
- **Impact**: a malicious page could open the site with `window.open`, send that message and receive everything the visitor saw and typed in that tab: contact-form details, lawyer registration data (CNIC), and on `/admin` the full inbox and lawyer list. It also shared visitor data with a third party without consent, and any compromise of that CDN path would run code on the site.
- **Fix applied**: both scripts removed. No visible change; Google Analytics (gtag) is untouched.

### SEC-02 · High · Lawyer dashboard exposes client leads to unapproved accounts — ✅ fixed

- **Files**: `backend/src/controllers/lawyers.controller.js` (`lawyerDashboardGet`, `action=leads`), `backend/src/routes/index.js`.
- **Issue**: `GET /api/lawyer-dashboard?action=leads` returned the 20 latest `contact_submissions` (names, emails, phones, messages) to any signed-in user that had a row in `lawyers` with the same email, regardless of status. Rows in `lawyers` can be created by anyone through the public `POST /api/lawyers` (status `pending`), and a matching login through `POST /api/lawyer-auth` `register`.
- **Impact**: disclosure of prospective clients' personal data and legal matters (privileged/confidential information for a law firm).
- **Fix applied**: leads are only returned when the lawyer row's `status` is `approved`; otherwise 403 "Your profile is awaiting approval". The dashboard already treats a non-array answer as "no leads", so the page still loads.

### SEC-03 · High · Public lawyer list leaks private fields — ✅ fixed

- **File**: `backend/src/controllers/lawyers.controller.js` (`listLawyers`).
- **Issue**: `GET /api/lawyers` (no auth) did `select('*')` on approved lawyers: `cnic` (national ID), `address`, `email`, `phone`, `whatsapp`, `bar_reg_number`.
- **Impact**: identity-theft-grade PII exposure.
- **Fix applied**: the public list now selects an explicit column allow-list (name, specialization, experience, bio, city, bar council/number, fee range, availability, photo, LinkedIn, website). `?admin=1` (admin token required) still returns every column. No page on the public site uses this endpoint, so nothing visible changes.

### SEC-04 · High · No rate limiting — ✅ fixed

- **Files**: `backend/src/routes/index.js`, new `backend/src/middleware/rateLimit.js`.
- **Issue**: unlimited requests to lawyer login/registration (password guessing, account spam), contact/messages/bookings/lawyer forms (spam, DB growth), `/api/chat` (each call may hit Gemini/OpenAI and cost money; the only limit was keyed on a client-supplied `sessionId`), `/api/article-views` (view-count inflation).
- **Fix applied**: dependency-free, per-IP fixed-window limiter (correct client IP via `trust proxy`), returning `429` with `Retry-After` and `RateLimit-*` headers:

  | Endpoint(s) | Limit per IP |
  |---|---|
  | `POST /api/lawyer-auth` (login, register) | 10 / 15 min |
  | `POST /api/contact`, `POST /api/messages`, `POST /api/bookings`, `POST /api/lawyers` (shared) | 20 / 15 min |
  | `POST /api/chat` | 15 / min and 120 / hour |
  | `POST /api/article-views` | 60 / min |

  GET endpoints and admin endpoints are not limited. The store is in-process; if Railway is ever scaled to multiple replicas, move it to Redis (noted in the file).

### SEC-05 · Medium · Drafts and unpublished items readable by anyone — ✅ fixed

- **Files**: `backend/src/routes/index.js`, `backend/src/controllers/blog.controller.js`, `backend/src/controllers/crud.controller.js`.
- **Issue**: `?admin=1` on `/api/blog`, `/api/cases`, `/api/certificates`, `/api/news`, `/api/news-events` removed the `published` filter without any auth. `/api/blog?id=` / `?slug=` and `/api/blog-articles?id=` returned unpublished posts.
- **Fix applied**: `?admin=…` now requires an admin token on those routes (the admin panel already sends one). Single-post lookups by id/slug only return published posts unless `?admin=1` with an admin token. A missing post now answers 404 instead of 500; the blog page already shows "Post not found" for that.

### SEC-06 · Medium · Anyone can trigger the Google Places sync — ✅ fixed

- **Files**: `backend/src/routes/index.js`, `backend/src/controllers/reviews.controller.js`.
- **Issue**: `POST /api/google-reviews {action:"sync"}` was public and calls the paid Places API each time.
- **Fix applied**: all `POST /api/google-reviews` actions require an admin token (the frontend never calls `sync`; `manual_add` was already admin-only). The public `GET` is unchanged.

### SEC-07 · Medium · Internal error messages returned to clients — ✅ fixed

- **File**: `backend/src/middleware/errors.js`.
- **Issue**: every unhandled error answered `500 {error: err.message}`, exposing table/column/constraint names and Supabase internals. Expected client errors (wrong password, missing row) were also 500s.
- **Fix applied**: 500s now return `"Internal server error"` (full detail still logged on Railway; detail is returned only when `NODE_ENV=development` is set explicitly). Supabase Auth errors keep their user-facing message with their real 4xx status (so the lawyer sign-up form still shows "User already registered"). PostgREST "no rows" → 404, unique violation → 409, bad input → 400. Lawyer login with wrong credentials → 401 (was 500) with the same message as before.

### SEC-08 · Medium · Unbounded chatbot input — ✅ fixed

- **File**: `backend/src/controllers/chat.controller.js`.
- **Issue**: `message` and `history` had no type or size checks and were forwarded to the AI providers (cost, prompt stuffing; non-string values could throw).
- **Fix applied**: `message` must be a string ≤ 2,000 chars; `history` is coerced to at most 8 string entries of ≤ 2,000 chars with roles normalised to `user`/`assistant`; `sessionId` trimmed to 100 chars. Combined with SEC-04.

### SEC-09 · Medium · HTML injection in the chatbots — ✅ fixed

- **Files**: `src/components/AiChatbot.tsx` (mounted on the site), `src/components/NoorChatbot.tsx`.
- **Issue**: messages (including the visitor's own typed text and AI replies) were inserted with `dangerouslySetInnerHTML` after only a `**bold**` replacement, so `<img src=x onerror=…>` executed. An AI reply can be steered by a user, so this is more than self-XSS for `NoorChatbot`.
- **Fix applied**: text is HTML-escaped before the `**bold**`/line-break formatting. The rendered look is identical for all normal text.

### SEC-10 · Medium · Blog content rendered as raw HTML — ⏳ Phase 2

- **Files**: `src/pages/BlogPost.tsx` (`renderContent`), `src/pages/BlogArticles.tsx`.
- **Issue**: post bodies are injected as HTML. Only admins write posts, so exploitation needs a compromised admin account (see SEC-01), but then it becomes stored XSS for every visitor.
- **Why not Phase 1**: existing posts may intentionally contain HTML; escaping would change how they look. **Fix**: sanitize with DOMPurify (keeps safe formatting, strips scripts/handlers) after checking existing content.

### SEC-11 · Medium · Verify the live database matches `schema.sql` — ⚙️ owner check

- The frontend talks to Supabase directly with the public anon key. Security depends on RLS being ON with no permissive policies in the **live** project, which can't be verified from the repo. Run in the Supabase SQL editor:

  ```sql
  select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and relkind = 'r' order by 1;          -- every row should be true
  select tablename, policyname, roles, cmd, qual from pg_policies where schemaname = 'public';
  -- expected: only the two article_comments policies
  ```

  Also confirm the `media` bucket has no public **write** policies in Storage → Policies.

### SEC-12 · Medium · Lawyer registration — ⏳ Phase 2

- **File**: `backend/src/controllers/lawyers.controller.js` (`lawyerAuthAction`, `createLawyer`).
- Issues: no server-side validation (email format, password strength, field lengths, CNIC format); the `lawyer_profiles` insert result is ignored, so a failed insert leaves an auth user without a profile; `POST /api/lawyers` lets anyone reserve any email in `lawyers` (unique) and therefore pre-claim a real lawyer's dashboard identity; user metadata sets `role: 'lawyer'` from the client side (not used for authz today, keep it that way).
- Fix: validate inputs, handle insert errors (and delete the auth user on failure), link `lawyers` to `auth.users.id` instead of email, admin approval before `lawyers` rows are usable (now enforced for leads).

### SEC-13 · Low · Upload path/type from the client — ✅ path / ⏳ type

- **File**: `backend/src/controllers/system.controller.js`. `?folder=` and the file extension were used verbatim in the storage path.
- **Fixed**: folder must match `^[a-z0-9_-]{1,40}$` (else `uploads`), extension is reduced to `[a-z0-9]`, file names use `crypto.randomBytes`. The admin panel's folders (`covers`, `certificates`, `news`) are unaffected.
- **Phase 2**: allow-list MIME types/extensions (images, PDF) and reject HTML/SVG, verify magic bytes.

### SEC-14 · Low · Security headers — ✅ baseline / ⏳ CSP

- **Fixed**: API sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`. `vercel.json` adds `nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that disables camera/mic/geolocation/payment (the site uses none). Note: `public/_headers` is Netlify syntax and is ignored by Vercel.
- **Phase 2**: a Content-Security-Policy in report-only mode first (the site loads Google Tag Manager, YouTube/Facebook embeds, Supabase and fonts, so it needs tuning before enforcing).

### SEC-15 · Low · Input validation on write endpoints — ⏳ Phase 2

- Controllers pass body fields straight to Supabase (`blog`, `bookings`, `crud`, `slots`, `messages`, `lawyers`). Column lists are already fixed (no mass assignment), but types, lengths and enums (e.g. booking `status`, lawyer `status`) are unchecked. Add a small validation helper per route (lengths, email/phone format, allowed statuses), returning 400.

### SEC-16 · Low · `/api/migrate` — ⏳ Phase 2

- Sends the service-role key as a bearer token to `api.supabase.com` (wrong credential type, so it can't work) and is no longer needed. Remove the route and the `x-migrate-secret` CORS header.

### SEC-17 · Low · Bookings — ⏳ Phase 2

- Check-then-insert lets two simultaneous requests confirm the same slot. Add a partial unique index on `(preferred_date, preferred_time) where status = 'confirmed'` and map the 23505 error to the existing 409 message. Consider a honeypot field on the public forms if spam continues after rate limiting.

### SEC-18 · Low · Dev dependency advisories — ⏳ Phase 2

- `npm audit` (dev only): `sharp` ≤0.35.5 (high, libvips/libheif CVEs; it is not imported anywhere and can be removed), `cross-spawn` 7.0.0–7.1.0 (critical, Windows command injection, transitive), `minimatch` (low). Production trees: 0 findings. Fix: remove `sharp`, `npm audit fix`.

### SEC-19 · Low · Comment author names — ⏳ Phase 2

- `article_comments.user_name` is chosen by the client, so a signed-in user can post as "Admin". Set it in a trigger from `auth.users`, or display a verified name. Rendering is plain text (no XSS). Also note the legacy blog comment form in `BlogPost.tsx` posts to the admin-only `POST /api/blog` and always fails silently; remove or reconnect it to `article_comments`.

### SEC-20 · Low · Service worker caching — ⏳ Phase 3

- `public/sw.js` caches every successful GET, including cross-origin responses, forever (single cache version). Limit it to same-origin static assets and bump the cache name per deploy.

### Code quality (Info) — ⏳ Phase 3

- **Q-01** Duplicate/unused chatbots: `Chatbot.tsx` and `ChatBot.tsx` differ only by case (breaks on Windows/macOS checkouts), `NoorChatbot.tsx` is unused; only `AiChatbot.tsx` is mounted (so `/api/chat` and `/api/chatbot-settings` are currently unused by the live site).
- **Q-02** `contact_submissions` vs `messages`: the contact form writes `messages`, but lawyer "leads" read `contact_submissions` (likely a legacy, empty table). Decide which one leads should use.
- **Q-03** `src/lib/supabase.ts` hard-codes a fallback Supabase URL/key; the migration report says that project no longer resolves. Rely on `VITE_SUPABASE_*` only and fail loudly when missing.
- **Q-04** `local_modules/` commits a native rollup binary; prefer the normal npm optional dependency.
- **Q-05** No automated tests or CI. Add a backend smoke test (the mock-Supabase approach used for this audit) and run `npm run check` + `npm run build` in GitHub Actions.
- **Q-06** Lint: `npm run lint` reports pre-existing errors (e.g. `react-hooks/set-state-in-effect`) — fix gradually.
- **Q-07** `chat.controller.js` sessions without `sessionId` all share the `'default'` bucket, so one heavy user can exhaust it for others; the IP limiter now covers abuse, so the session limit could be keyed by IP instead.
- **Q-08** Lawyer data lives in two tables: registration writes `lawyer_profiles` (keyed by auth user id), while the lawyer dashboard and the admin "Lawyers" tab read `lawyers` (keyed by email). A newly registered and approved lawyer therefore sees an empty dashboard until a matching `lawyers` row exists. Unify on `lawyer_profiles` + `user_id` (also closes the email-matching part of SEC-12).

## 3. Implementation phases

### Phase 1 — Critical/High, minimal and backward compatible (this branch)

SEC-02, SEC-03, SEC-04, SEC-05, SEC-06, SEC-07, SEC-08, SEC-09, SEC-13 (path), SEC-14 (baseline). Plus owner actions for SEC-01 and SEC-11, which need no code.

### Phase 2 — Medium/Low hardening + admin Google sign-in (branch `security/phase-2-hardening`)

- **SEC-21**: removed the third-party recording/tracking scripts from `index.html`.
- **SEC-01 / Google sign-in (Supabase Auth)**: optional "Sign in with Google" on `/admin` through Supabase's built-in Google provider (`signInWithOAuth`, redirect back to `/admin`), shown when `VITE_GOOGLE_SIGNIN=true`. Admin checks stay on Supabase: valid session, email in `ADMIN_EMAILS` and confirmed. `ADMIN_REQUIRE_GOOGLE=true` (Railway) makes the admin API accept only sessions created by Google sign-in (read from the token's signed `amr` claim), so a stolen admin password stops working. Setup: `docs/GOOGLE_SIGNIN_SETUP.md`.
- **Supabase Auth fix (lawyers)**: lawyer login ran on the server but the browser never stored the session, so the lawyer dashboard always loaded empty and the token never refreshed. The login now hands the session to the Supabase client (`setSession`), and dashboard logout signs out of Supabase.
- **SEC-10**: blog bodies sanitized with DOMPurify (formatting kept, scripts and event handlers stripped).
- **SEC-12**: lawyer registration validates email, password (8+), CNIC format and field lengths; a failed profile insert deletes the new login so the lawyer can retry; an already-registered email gets the same answer as a new one (no account discovery).
- **SEC-13**: uploads accept only JPG, PNG, GIF, WebP, AVIF and PDF, recognised by their first bytes; SVG/HTML refused; Content-Type set by the server; no overwrite.
- **SEC-14**: `Content-Security-Policy-Report-Only` in `vercel.json` (violations show in the browser console; nothing is blocked yet).
- **SEC-15**: `backend/src/lib/validate.js`; lengths/formats on contact, messages, bookings, lawyer sign-up and dashboard profile; allowed values for booking and lawyer statuses.
- **SEC-16**: `/api/migrate` removed (and the `x-migrate-secret` CORS header).
- **SEC-17**: a concurrent double booking now returns the normal 409 "slot already booked" message (unique index; run `supabase/security-phase2.sql`).
- **SEC-18**: `sharp` (unused) removed, `npm audit fix`: 0 advisories in both trees.
- **SEC-19**: `supabase/security-phase2.sql` adds a trigger that sets the comment author from the signed-in account.

Owner steps: run `supabase/security-phase2.sql`; for Google sign-in follow `docs/GOOGLE_SIGNIN_SETUP.md`.

### Phase 3 — Maintainability (needs approval)

SEC-20, enforce the CSP after a week of clean report-only logs, link `lawyers` to the auth user id instead of email (SEC-12), Q-01 … Q-07, remove unused `CaseLaws.tsx` / `CaseLawsAdmin.tsx` / `CertificatesAdmin.tsx` pages (not routed anywhere).

## 4. Phase 1 verification

Backend run locally against a mock Supabase server (no real credentials used), `NODE_ENV=production`:

| Check | Result |
|---|---|
| `npm run check` (syntax + 23/23 routes registered) | pass |
| Public blog/certificates/news lists still filter `published=true` | pass |
| `?admin=1` without token → 401, lawyer token → 403, admin token → 200 (unfiltered) | pass |
| `?slug=` public → adds `published=eq.true`; missing → 404 | pass |
| Public `/api/lawyers` select list has no cnic/address/email/phone/whatsapp; `?admin=1` → `*` | pass |
| Leads: pending lawyer → 403 (no `contact_submissions` query made), approved → 200, no row → 404 | pass |
| Google sync anonymous → 401, admin → reaches handler; public GET unchanged | pass |
| Lawyer login bad password → 401 with same message; missing fields → 400; sign-up duplicate → 422 "User already registered" | pass |
| DB error → `500 "Internal server error"`, detail only in server log | pass |
| Chat: >2,000 chars → 400, object message → 400, malformed history ignored, normal reply OK | pass |
| Rate limits: auth 429 after 10, chat 429 after 15/min, contact 429 after 20; GETs never limited; `Retry-After` set | pass |
| CORS preflight from allowed origin → 204 | pass |
| Security headers present on API responses | pass |
| Frontend `npm run build` | pass |
| ESLint on the two changed components: no new problems (same 1 error + 1 warning as on main) | pass |

Not testable here: real Supabase, Railway and Vercel behaviour (no credentials in this environment). After deploy, smoke-test: home page, blog post page, contact form, lawyer login/dashboard, admin login and each admin tab, image upload.

## 5. Phase 2 verification

Same mock-Supabase setup, `NODE_ENV=production`:

| Check | Result |
|---|---|
| Admin API with `ADMIN_REQUIRE_GOOGLE` unset: password session → 200, Google session → 200, unconfirmed email → 403. With `ADMIN_REQUIRE_GOOGLE=true`: password session → 403 "Please sign in with Google", Google session → 200 | pass |
| Supabase admin token → 200; lawyer token → 403; header without `Bearer ` → 401 | pass |
| Contact: bad email / bad phone / message > 5,000 chars → 400 with a readable message; valid → 201 | pass |
| Booking: bad date → 400; valid → 201; unique-index race → 409 with the usual "slot already booked" text | pass |
| Booking/lawyer status outside the allowed list → 400; normal approve/cancel → 200 | pass |
| Lawyer sign-up: short password / bad CNIC → 400; new → 201; already-registered email → same 201; failed profile insert → 409 and the new auth user is deleted | pass |
| Lawyer dashboard profile: invalid `experience_years` → 400; normal save → 200 | pass |
| Upload: SVG → 400; GIF → stored as `.gif` with server-set type; PNG named `.jpg` with `folder=../x` → stored as `uploads/….png` | pass |
| `/api/migrate` → 404; `npm run check` 22/22 routes | pass |
| `npm audit` (frontend, backend): 0 vulnerabilities | pass |
| `npm run build` passes (no new dependencies besides DOMPurify) | pass |
| `npm run lint`: identical problem list to Phase 1 (no new problems) | pass |

Not testable here: a real Google sign-in (needs the Google provider enabled in your Supabase project), real Supabase/Railway/Vercel, and how existing blog posts look after sanitizing (normal text and bold are unchanged; only scripts/event handlers are removed).

## 6. Phase 3 (2026-12-22)

| Item | Result |
|---|---|
| Route access | Every API route probed as signed out / lawyer / admin (35 paths × 4 methods). Writes and private reads answer 401 signed out and 403 for lawyers; admin-only lists (`?admin=1`, messages, bookings, lawyer accounts, stats) answer 200 only for admins. `/admin` shows only the admin sign-in page until an admin account is verified by the API; the lawyer dashboard only opens after a lawyer signs in. |
| SEC-11 (live database) | Checked against the live Supabase project with the public key, the way an attacker would: all 21 tables return no rows, storage listing is empty and uploads are refused by row-level security. |
| SEC-14 (CSP) | `Content-Security-Policy` is now **enforced** (was report-only), with `media-src`, Instagram/TikTok frames, Google Analytics endpoints, `worker-src`, `manifest-src` and `upgrade-insecure-requests` added. Tested on a production build: home, all Explore pages, blog post with embedded video, lawyer login, admin sign-in and every admin section: no violations. |
| HSTS / COOP | `Strict-Transport-Security` (2 years) and `Cross-Origin-Opener-Policy` on the site and API. The API also sends `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and a `Permissions-Policy`. |
| SEC-20 (service worker) | Caches only this site's own files; never API data, other sites' responses, `/admin`, or requests with an Authorization header. Cache version bumped so old caches are cleared. |
| Info leak | Public `GET /api/google-reviews` no longer says whether the server holds a Google API key (admins still see it). |
| Q-03 | The hard-coded fallback to the old Supabase project is removed; the client uses `VITE_SUPABASE_*` only (set on Vercel, confirmed from the live bundle). |
| Admin area | `noindex, nofollow` while the admin panel is open (also disallowed in `robots.txt`). |
| Dependencies | `npm audit --omit=dev`: 0 vulnerabilities (frontend and backend). |

Still open (need a database migration, so not done without the owner's go-ahead): link the `lawyers` table to the auth user id instead of email (SEC-12 / Q-08).
