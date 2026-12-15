# Admin "Sign in with Google" (Supabase Auth): setup

What this gives you: a **Sign in with Google** button on `/admin`, using the Google provider that is built into Supabase Auth. Everything stays on Supabase: the email/password admin login and lawyer logins keep working exactly as before.

Only addresses listed in `ADMIN_EMAILS` (Railway) get admin data, whichever way they sign in.

You need about 10 minutes and access to Google Cloud Console, Supabase, Vercel and Railway.

---

## 1. Google Cloud Console: create the OAuth client

1. Go to <https://console.cloud.google.com>, sign in with the Google account that should own this, and pick or create a project (e.g. `rai-associates-website`).
2. Open **APIs & Services → OAuth consent screen**. In newer consoles this is called **Google Auth Platform**, with **Branding** and **Audience** pages.
   - **App name**: `RAI & Associates`. **User support email**: your Gmail.
   - **Audience / User type**: **External**.
   - **Authorized domains**: add `raiandassociates.com.pk` and `supabase.co`.
   - **Developer contact email**: your Gmail. Save.
   - **Scopes**: leave the defaults (`openid`, `email`, `profile`). Nothing else is needed.
   - **Publishing status**: click **Publish app** so it's **In production**. While it's in *Testing*, only Gmail addresses added under **Test users** can sign in. Adding your admin Gmail there also works.
3. Open **APIs & Services → Credentials** (or **Google Auth Platform → Clients**), then **Create credentials → OAuth client ID**.
   - **Application type**: **Web application**. Name: `Supabase admin login`.
   - **Authorized JavaScript origins**: `https://raiandassociates.com.pk` and `https://www.raiandassociates.com.pk`.
   - **Authorized redirect URIs**: `https://<your-project-ref>.supabase.co/auth/v1/callback`. Copy it exactly from the Supabase Google provider page (step 2.2), where it's shown as **Callback URL (for OAuth)**.
   - Click **Create**, then copy the **Client ID** and **Client secret**.

The client secret only goes into Supabase. Don't put it in Vercel, Railway or the code.

## 2. Supabase: turn on the Google provider

1. Supabase Dashboard → your project → **Authentication → Sign In / Providers** (older dashboards: **Providers**).
2. Open **Google** and switch **Enable Sign in with Google** on.
3. Paste the **Client ID** and **Client Secret** from step 1.3, then **Save**.
4. Open **Authentication → URL Configuration**:
   - **Site URL**: `https://raiandassociates.com.pk`
   - **Redirect URLs**: add each of these:
     - `https://raiandassociates.com.pk/admin`
     - `https://www.raiandassociates.com.pk/admin`
     - `http://localhost:5173/admin` (only if you test locally)

   Google sign-in sends you back to `/admin`, and Supabase refuses to redirect to a URL that isn't on this list.
5. Keep **Allow new users to sign up** on (Authentication → Sign In / Providers → User Signups). Lawyer registration needs it. A stranger who signs in with Google gets an account but no admin data.
6. Keep **Confirm email** on for the Email provider.

If your admin Gmail already has an email/password account in Supabase, Supabase links the Google sign-in to that same user. Nothing to do.

## 3. Vercel (frontend)

Vercel → project → **Settings → Environment Variables** (Production, and Preview if you test there):

| Name | Value |
|---|---|
| `VITE_GOOGLE_SIGNIN` | `true` |
| `VITE_SUPABASE_URL` | your Supabase Project URL (should already be set) |
| `VITE_SUPABASE_ANON_KEY` | your anon / publishable key (should already be set) |

**Remove** these if you added them earlier for Firebase: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.

Then **redeploy** (Deployments → ⋯ → Redeploy). Vite reads these at build time.

## 4. Railway (backend)

Railway → backend service → **Variables**:

| Name | Value |
|---|---|
| `ADMIN_EMAILS` | your admin Gmail. Add the existing admin email too, comma-separated, if you still want to use it. |
| `ADMIN_REQUIRE_GOOGLE` | leave unset for now (see step 6) |

**Remove** if present: `FIREBASE_PROJECT_ID`, `ADMIN_ALLOW_SUPABASE_LOGIN`.

## 5. Test

1. Open `https://raiandassociates.com.pk/admin` → **Sign in with Google** → pick the admin Gmail.
2. You come back to `/admin` signed in, and the Posts, Messages and Lawyers tabs load.
3. Sign out, then sign in with the email/password form. It still works.
4. Optional: sign in with a different Google account. The panel opens but the tabs stay empty (the API answers 403). That's expected.

## 6. Optional: Google-only admin (once step 5 works)

On Railway set `ADMIN_REQUIRE_GOOGLE=true`. The admin API then only accepts sessions that came from Google sign-in, so a leaked or guessed admin password is useless. Lawyer logins are unaffected. To undo, delete the variable.

## Troubleshooting

| Symptom | Fix |
|---|---|
| No Google button | `VITE_GOOGLE_SIGNIN` isn't `true` on Vercel, or the site wasn't redeployed. |
| "Unsupported provider: provider is not enabled" | Google isn't enabled in Supabase (step 2). |
| Google says `redirect_uri_mismatch` | The redirect URI in Google Cloud doesn't exactly match Supabase's callback URL (step 1.3). |
| Back on the home page instead of `/admin`, or not signed in | Add the `/admin` URLs to Supabase → URL Configuration → Redirect URLs (step 2.4). |
| "Access blocked: app is in testing" | Publish the consent screen, or add the Gmail under Test users (step 1.2). |
| Signed in, but tabs are empty | The Gmail isn't in `ADMIN_EMAILS` on Railway, or `ADMIN_REQUIRE_GOOGLE=true` and you used the password form. |
