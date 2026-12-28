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

const FCM_TOKEN_STORAGE_KEY = 'vaishyu_fcm_token_v1';
const FCM_ERROR_STORAGE_KEY = 'vaishyu_fcm_last_error_v1';

export interface ForegroundPushPayload {
  title: string;
  body: string;
  route: string;
  data: Record<string, unknown>;
}

interface CapacitorPushPlugin {
  requestPermissions: () => Promise<{ receive: string }>;
  checkPermissions?: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  addListener: (
    event: string,
    cb: (payload: Record<string, unknown>) => void
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> } | void;
}

function getNativePushPlugin(): CapacitorPushPlugin | null {
  try {
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: { PushNotifications?: CapacitorPushPlugin };
        };
      }
    ).Capacitor;
    if (!cap?.isNativePlatform?.() || !cap.Plugins?.PushNotifications) return null;
    return cap.Plugins.PushNotifications;
  } catch {
    return null;
  }
}

function resolveNotificationRoute(data?: Record<string, unknown>): string {
  const raw = typeof data?.route === 'string' ? data.route.trim() : '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  const campaignType = typeof data?.campaignType === 'string' ? data.campaignType.toUpperCase() : '';
  if (campaignType.includes('FESTIVAL')) return '/festivals';
  if (campaignType.includes('HOROSCOPE') || campaignType.includes('RASI')) return '/horoscope';
  if (campaignType.includes('PANCHANGAM')) return '/panchangam';
  if (campaignType.includes('CALENDAR')) return '/calendar';
  return '/notifications';
}

let fcmListenersAttached = false;
let foregroundPushHandler: ((payload: ForegroundPushPayload) => void) | null = null;
let tapNavigateHandler: ((route: string, data: Record<string, unknown>) => void) | null = null;

export function getLastFcmToken(): string | null {
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setFcmUiHandlers(handlers: {
  onForeground?: ((payload: ForegroundPushPayload) => void) | null;
  onTapNavigate?: ((route: string, data: Record<string, unknown>) => void) | null;
}): void {
  if (handlers.onForeground !== undefined) foregroundPushHandler = handlers.onForeground;
  if (handlers.onTapNavigate !== undefined) tapNavigateHandler = handlers.onTapNavigate;
}

function syncFcmTokenToBackend(fcmToken: string): void {
  if (!fcmToken || fcmToken.length < 20) return;
  try {
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, fcmToken);
    localStorage.removeItem(FCM_ERROR_STORAGE_KEY);
  } catch {
    // Ignore storage quota issues
  }
  console.info(`[FCM] Device token ready (len=${fcmToken.length}, suffix=${fcmToken.slice(-8)})`);
  void MithraApi.registerPushDevice({
    platform: 'ANDROID_APP',
    fcmToken,
    deviceLabel: 'Android Device',
    appVersion: '1.0',
  }).catch((err) => {
    console.warn('[FCM] Backend device token registration skipped/failed:', err instanceof Error ? err.message : err);
  });
}

function attachFcmListenersOnce(push: CapacitorPushPlugin): void {
  if (fcmListenersAttached) return;
  fcmListenersAttached = true;

  push.addListener('registration', (token) => {
    const value = typeof token?.value === 'string' ? token.value : '';
    syncFcmTokenToBackend(value);
  });

  push.addListener('registrationError', (err) => {
    const msg = typeof err?.error === 'string' ? err.error : JSON.stringify(err ?? {});
    try {
      localStorage.setItem(FCM_ERROR_STORAGE_KEY, msg);
    } catch {
      // Ignore
    }
    console.warn('[FCM] Registration error:', msg);
  });

  // App open (foreground) delivery
  push.addListener('pushNotificationReceived', (notification) => {
    const data = (notification?.data && typeof notification.data === 'object'
      ? notification.data
      : {}) as Record<string, unknown>;
    const title = typeof notification?.title === 'string' && notification.title
      ? notification.title
      : 'Vaishyu Tamil Calendar';
    const body = typeof notification?.body === 'string' ? notification.body : '';
    const route = resolveNotificationRoute(data);
    console.info('[FCM] Foreground notification received:', { title, route });
    foregroundPushHandler?.({ title, body, route, data });
  });

  // Notification tap from background or closed (cold start) state
  push.addListener('pushNotificationActionPerformed', (action) => {
    const notification = (action?.notification && typeof action.notification === 'object'
      ? action.notification
      : {}) as Record<string, unknown>;
    const data = (notification?.data && typeof notification.data === 'object'
      ? notification.data
      : {}) as Record<string, unknown>;
    const route = resolveNotificationRoute(data);
    console.info('[FCM] Notification tapped -> navigating to:', route);
    tapNavigateHandler?.(route, data);
  });
}

/**
 * Registers Android Capacitor FCM push token & attaches foreground/tap listeners.
 * Safe and idempotent to call both at app startup and after sign-in.
 */
export async function registerAndroidFcmDeviceIfNative(): Promise<void> {
  try {
    const push = getNativePushPlugin();
    if (!push) return;

    attachFcmListenersOnce(push);

    const perm = await push.requestPermissions();
    if (perm.receive !== 'granted') {
      console.warn('[FCM] Notification permission not granted:', perm.receive);
      return;
    }

    await push.register();
  } catch (err) {
    console.warn('[FCM] Initialization error:', err instanceof Error ? err.message : err);
  }
}
