import fs from 'node:fs';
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
  createOrUpdateStaffAuthUser(params: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<{ uid: string; created: boolean }>;
  updateStaffAuthPassword(params: {
    uid?: string | null;
    email: string;
    newPassword: string;
  }): Promise<{ uid: string }>;
  sendPushMulticast(params: {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, string>;
  }): Promise<FcmSendResult>;
}

export function createFirebaseService(env: AppEnv): FirebaseService {
  let hasServiceAccountCredential = false;

  const ensureApp = () => {
    if (!admin.apps.length) {
      const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
      if (credPath && fs.existsSync(credPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(credPath, 'utf8')) as admin.ServiceAccount;
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: serviceAccount.projectId || env.FIREBASE_PROJECT_ID,
        });
        hasServiceAccountCredential = true;
      } else {
        admin.initializeApp({
          projectId: env.FIREBASE_PROJECT_ID,
        });
        hasServiceAccountCredential = false;
      }
    }
    return admin.app();
  };

  return {
    async verifyIdToken(idToken: string, checkRevoked = true): Promise<VerifiedFirebaseIdentity> {
      const app = ensureApp();
      // Full Google RS256 JWT cryptographic verification always runs; revocation lookup
      // additionally runs whenever Firebase Admin service account credentials are loaded.
      const decoded = await app.auth().verifyIdToken(idToken, checkRevoked && hasServiceAccountCredential);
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

    async createOrUpdateStaffAuthUser({ email, password, displayName }): Promise<{ uid: string; created: boolean }> {
      const app = ensureApp();
      try {
        const existing = await app.auth().getUserByEmail(email);
        const updated = await app.auth().updateUser(existing.uid, {
          password,
          displayName,
          disabled: false,
        });
        return { uid: updated.uid, created: false };
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code !== 'auth/user-not-found') throw err;
        const created = await app.auth().createUser({
          email,
          password,
          displayName,
          emailVerified: true,
        });
        return { uid: created.uid, created: true };
      }
    },

    async updateStaffAuthPassword({ uid, email, newPassword }): Promise<{ uid: string }> {
      const app = ensureApp();
      const targetUser = uid
        ? await app.auth().getUser(uid)
        : await app.auth().getUserByEmail(email);
      const updated = await app.auth().updateUser(targetUser.uid, {
        password: newPassword,
      });
      await app.auth().revokeRefreshTokens(targetUser.uid).catch(() => {});
      return { uid: updated.uid };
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
