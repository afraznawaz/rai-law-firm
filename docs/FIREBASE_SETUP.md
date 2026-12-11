# Admin "Sign in with Google" (Firebase Authentication): setup

What this gives you: on `/admin`, a **Sign in with Google** button. The admin signs in with their Gmail and Google confirms the address, so nobody else can sign in as that email. Lawyer logins don't change.

The existing email/password admin login keeps working until you turn it off (step 5).

Nothing here is secret. The Firebase web config is meant to be public, and the backend only needs the project ID. **No service-account JSON or private key is needed, so don't upload one.**

---

## 1. Create the Firebase project (about 2 minutes)

1. Go to <https://console.firebase.google.com> and sign in with the Google account that should own the project.
2. Click **Create a project** (or **Add project**). Name it, for example `rai-associates`.
3. Google Analytics for this project: you can turn it **off**. The site already uses its own GA tag.
4. Click **Create project**, then **Continue**.

## 2. Turn on Google sign-in

1. In the left menu: **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab and click **Add new provider → Google**.
3. Switch **Enable** on, choose the **Project support email** (your Gmail), and click **Save**.
4. Leave every other provider off. Email/Password, Phone and Anonymous aren't used.

## 3. Allow your website's domains

1. Still in **Authentication**, open the **Settings** tab → **Authorized domains**.
2. `localhost` and `<project>.firebaseapp.com` are already listed. Click **Add domain** for each of these:
   - `raiandassociates.com.pk`
   - `www.raiandassociates.com.pk`
   - your Vercel production domain, if you use it (e.g. `rai-associates-law-firm.vercel.app`)
3. Google sign-in won't work on a domain that isn't in this list. You'll see the error `auth/unauthorized-domain`.

Recommended, also under **Settings**:
- **User actions**: keep **Enable create (sign-up)** on until the admin has signed in once. You may then turn it off. The backend already rejects any Google account that isn't in `ADMIN_EMAILS`, so this is extra protection only.
- **Email enumeration protection**: leave it on (the default).

## 4. Register the website and copy its config

1. Click the gear icon next to **Project Overview → Project settings → General**.
2. Under **Your apps**, click the **Web** icon (`</>`). Give it a nickname (e.g. `website`). Leave **Firebase Hosting** unticked, because the site stays on Vercel. Click **Register app**.
3. Firebase shows a `firebaseConfig` block like this:

   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "rai-associates.firebaseapp.com",
     projectId: "rai-associates",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "1:...:web:..."
   };
   ```

   You need **apiKey, authDomain, projectId, appId** only.

## 5. Where to put the values

### Vercel (frontend)
Vercel → your project → **Settings → Environment Variables**. Add these for **Production** (and **Preview** if you test on preview links):

| Name | Value from `firebaseConfig` |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

Then **redeploy** (Deployments → ⋯ → Redeploy). Vite reads these at build time, so they only take effect after a new build.

### Railway (backend)
Railway → the backend service → **Variables**:

| Name | Value |
|---|---|
| `FIREBASE_PROJECT_ID` | same `projectId` as above |
| `ADMIN_EMAILS` | your admin Gmail address (comma-separated if more than one) |
| `ADMIN_ALLOW_SUPABASE_LOGIN` | leave unset (or `true`) for now |

Railway redeploys automatically when variables change.

### Local development (optional)
Put the four `VITE_FIREBASE_*` lines in `.env.local` in the project root, and `FIREBASE_PROJECT_ID` in `backend/.env`. Both files are git-ignored. Never commit them.

## 6. Test it

1. Open `https://raiandassociates.com.pk/admin`. Below **Sign In**, you'll see **Sign in with Google**.
2. Click it, choose the admin Gmail. The admin panel opens and the Messages, Lawyers and Posts tabs load.
3. Sign out. Then try signing in with a different Google account: the panel opens but every tab stays empty (the API answers 403). That's expected, because only `ADMIN_EMAILS` get data.

## 7. Turn off the old password login (once step 6 works)

On Railway set `ADMIN_ALLOW_SUPABASE_LOGIN=false`. From then on, only Google sign-in with an address in `ADMIN_EMAILS` reaches the admin API. The email/password form still shows, but a password sign-in can't load any admin data. Lawyer logins are not affected.

To undo, set it back to `true` (or delete the variable).

## Troubleshooting

| Symptom | Fix |
|---|---|
| No Google button on `/admin` | The `VITE_FIREBASE_*` variables are missing on Vercel, or the site wasn't redeployed after adding them. |
| Popup shows `auth/unauthorized-domain` | Add the domain in Authentication → Settings → Authorized domains (step 3). |
| Popup closes instantly / is blocked | Allow pop-ups for the site in the browser. |
| Signed in, but tabs are empty | The Gmail isn't in `ADMIN_EMAILS` on Railway, or `FIREBASE_PROJECT_ID` is missing or different from the frontend's project ID. Railway logs show the request as 401/403. |
