import admin from 'firebase-admin';
import type { AppEnv } from '../config/env.js';

export interface VerifiedFirebaseIdentity {
  uid: string;
  phoneNumber?: string;
  email?: string;
  emailVerified: boolean;
  claims: Record<string, unknown>;
}

export interface FcmSendResult {
  successCount: number;
  failureCount: number;
  invalidTokens: string[];
}

export interface FirebaseService {
  verifyIdToken(idToken: string, checkRevoked?: boolean): Promise<VerifiedFirebaseIdentity>;
  revokeRefreshTokens(uid: string): Promise<void>;
  deleteUser(uid: string): Promise<void>;
  sendPushMulticast(params: {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, string>;
  }): Promise<FcmSendResult>;
}

export function createFirebaseService(env: AppEnv): FirebaseService {
  const ensureApp = () => {
    if (!admin.apps.length) {
      admin.initializeApp({
        projectId: env.FIREBASE_PROJECT_ID,
      });
    }
    return admin.app();
  };

  return {
    async verifyIdToken(idToken: string, checkRevoked = true): Promise<VerifiedFirebaseIdentity> {
      const app = ensureApp();
      const decoded = await app.auth().verifyIdToken(idToken, checkRevoked);
      return {
        uid: decoded.uid,
        phoneNumber: decoded.phone_number,
        email: decoded.email,
        emailVerified: Boolean(decoded.email_verified),
        claims: decoded as unknown as Record<string, unknown>,
      };
    },

    async revokeRefreshTokens(uid: string): Promise<void> {
      const app = ensureApp();
      await app.auth().revokeRefreshTokens(uid);
    },

    async deleteUser(uid: string): Promise<void> {
      const app = ensureApp();
      await app.auth().deleteUser(uid);
    },

    async sendPushMulticast({ tokens, title, body, data }): Promise<FcmSendResult> {
      if (!tokens.length) {
        return { successCount: 0, failureCount: 0, invalidTokens: [] };
      }
      const app = ensureApp();
      let successCount = 0;
      let failureCount = 0;
      const invalidTokens: string[] = [];

      // FCM multicast supports max 500 tokens per batch
      for (let i = 0; i < tokens.length; i += 500) {
        const batch = tokens.slice(i, i + 500);
        const resp = await app.messaging().sendEachForMulticast({
          tokens: batch,
          notification: { title, body },
          data: data ?? {},
          android: {
            priority: 'high',
            notification: {
              channelId: 'vaishyu_calendar_alerts',
              color: '#0A311F',
            },
          },
        });
        successCount += resp.successCount;
        failureCount += resp.failureCount;
        resp.responses.forEach((r, idx) => {
          const code = r.error?.code;
          if (
            !r.success &&
            (code === 'messaging/registration-token-not-registered' ||
              code === 'messaging/invalid-registration-token')
          ) {
            invalidTokens.push(batch[idx]);
          }
        });
      }

      return { successCount, failureCount, invalidTokens };
    },
  };
}
