/**
 * Vaishyu Tamil Calendar — Admin Panel Firebase Staff Authentication Adapter
 *
 * Authenticates Staff via Firebase Email/Password + MFA and verifies role permissions
 * strictly on the backend (`GET /api/v1/admin/me`).
 */
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut, type Auth } from 'firebase/auth';
import { MithraApi, registerTokenProviders } from '@mithra/api-client';

const rawApiKey = String(import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
const rawAppId = String(import.meta.env.VITE_FIREBASE_APP_ID || '').trim();

const firebaseConfig = {
  apiKey: /^AIza[0-9A-Za-z_-]{30,}$/.test(rawApiKey) ? rawApiKey : '',
  authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mithra-tamil-calender.firebaseapp.com').trim(),
  projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mithra-tamil-calender').trim(),
  storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'mithra-tamil-calender.firebasestorage.app').trim(),
  messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '866462134998').trim(),
  appId: /^1:\d+:web:[0-9a-f]+$/i.test(rawAppId) ? rawAppId : '',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;

export function isAdminFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.appId);
}

export function getAdminFirebaseAuth(): Auth | null {
  if (!isAdminFirebaseConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

export function initAdminFirebaseAuthProvider(): void {
  registerTokenProviders({
    getStaffToken: async () => {
      try {
        const auth = getAdminFirebaseAuth();
        if (!auth?.currentUser) return null;
        return await auth.currentUser.getIdToken(false);
      } catch {
        return null;
      }
    },
  });
}

export async function signInStaffWithFirebase(email: string, password: string): Promise<{
  idToken: string;
  staffProfile: Record<string, unknown>;
}> {
  const auth = getAdminFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Admin Web configuration (VITE_FIREBASE_API_KEY / VITE_FIREBASE_APP_ID) is not set.');
  }
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken(true);
  const staffProfile = await MithraApi.getAdminMe(idToken);
  return { idToken, staffProfile };
}

export async function signOutAdminFirebase(): Promise<void> {
  const auth = getAdminFirebaseAuth();
  if (auth?.currentUser) {
    await signOut(auth).catch(() => {});
  }
}
