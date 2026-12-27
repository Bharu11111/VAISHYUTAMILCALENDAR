/**
 * Vaishyu Tamil Calendar — Firebase Phone OTP Authentication & FCM Push Adapter
 *
 * Uses Firebase ONLY for:
 *   1. Firebase Phone OTP Authentication
 *   2. Firebase Cloud Messaging (FCM) Push Notifications
 *
 * Never stores secrets in frontend code; reads public client config from VITE_FIREBASE_*.
 * Automatically supplies fresh verified Firebase ID Tokens to @mithra/api-client.
 */
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type Auth,
  type ConfirmationResult,
} from 'firebase/auth';
import { MithraApi, registerTokenProviders } from '@mithra/api-client';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mithra-tamil-calender.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mithra-tamil-calender',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'mithra-tamil-calender.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '866462134998',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let pendingConfirmation: ConfirmationResult | null = null;
let recaptchaVerifier: RecaptchaVerifier | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.appId);
}

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

/**
 * Registers live Firebase ID token provider with @mithra/api-client so every
 * /api/v1/me/* request automatically attaches a valid, freshly-refreshed token.
 */
export function initUserFirebaseAuthProvider(): void {
  registerTokenProviders({
    getUserToken: async () => {
      const auth = getFirebaseAuth();
      if (!auth?.currentUser) return null;
      return auth.currentUser.getIdToken(false);
    },
  });
}

export async function startPhoneOtpSignIn(
  mobileTenDigits: string,
  recaptchaContainerId = 'vaishyu-recaptcha-container'
): Promise<{ mode: 'firebase' | 'local-preview' }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { mode: 'local-preview' };
  }

  const phoneE164 = mobileTenDigits.startsWith('+') ? mobileTenDigits : `+91${mobileTenDigits}`;
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
      size: 'invisible',
    });
  }
  pendingConfirmation = await signInWithPhoneNumber(auth, phoneE164, recaptchaVerifier);
  return { mode: 'firebase' };
}

export async function confirmPhoneOtpCode(otpCode: string): Promise<string | null> {
  if (!pendingConfirmation) return null;
  const cred = await pendingConfirmation.confirm(otpCode);
  pendingConfirmation = null;
  return cred.user.getIdToken(true);
}

export async function signOutFirebaseUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth?.currentUser) {
    await signOut(auth).catch(() => {});
  }
}

/**
 * Registers Android Capacitor FCM push token (when running in Android app with PushNotifications plugin)
 * with the central Vaishyu backend (`POST /api/v1/me/devices`).
 */
export async function registerAndroidFcmDeviceIfNative(): Promise<void> {
  try {
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: {
            PushNotifications?: {
              requestPermissions: () => Promise<{ receive: string }>;
              register: () => Promise<void>;
              addListener: (event: 'registration', cb: (token: { value: string }) => void) => void;
            };
          };
        };
      }
    ).Capacitor;

    if (!cap?.isNativePlatform?.() || !cap.Plugins?.PushNotifications) return;
    const perm = await cap.Plugins.PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') return;

    cap.Plugins.PushNotifications.addListener('registration', (token) => {
      if (token?.value) {
        void MithraApi.registerPushDevice({
          platform: 'ANDROID_APP',
          fcmToken: token.value,
          deviceLabel: 'Android Device',
          appVersion: '1.0',
        }).catch(() => {});
      }
    });
    await cap.Plugins.PushNotifications.register();
  } catch {
    // Non-fatal if push permissions denied or running on web
  }
}
