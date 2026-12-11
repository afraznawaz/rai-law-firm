import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from './env.js';

// Firebase Authentication is used only for admin sign-in with Google.
// Verifying an ID token needs just the project id (Google's public keys are
// fetched automatically), so no service-account secret is required.
let auth = null;
if (env.firebaseProjectId) {
  const app = getApps()[0] || initializeApp({ projectId: env.firebaseProjectId });
  auth = getAuth(app);
}

export const firebaseEnabled = () => !!auth;

// Cheap, unverified look at the token's issuer, only to decide which verifier
// to use. The token is then fully verified by that provider.
export function looksLikeFirebaseToken(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf8'));
    return typeof payload.iss === 'string' && payload.iss.startsWith('https://securetoken.google.com/');
  } catch {
    return false;
  }
}

// Returns { id, email, email_verified, provider } or null when invalid.
export async function verifyFirebaseToken(token) {
  if (!auth) return null;
  try {
    const decoded = await auth.verifyIdToken(token);
    return {
      id: decoded.uid,
      email: decoded.email || '',
      email_verified: decoded.email_verified === true,
      provider: decoded.firebase?.sign_in_provider || '',
    };
  } catch {
    return null;
  }
}
