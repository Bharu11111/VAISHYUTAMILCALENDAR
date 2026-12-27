/**
 * Mithra Tamil Calendar — Shared Platform Auth & RBAC Middleware
 * Supports:
 *   - AUTH_MODE=firebase  -> Live Firebase ID Token verification via `firebase-admin`
 *   - AUTH_MODE=local-dev -> HMAC-SHA256 signed session tokens with identical RBAC & audit enforcement
 */
import crypto from 'node:crypto';

const DEV_SECRET = process.env.JWT_DEV_SECRET || 'mithra-local-dev-secret-change-in-production';
const AUTH_MODE = process.env.AUTH_MODE || 'local-dev';

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

export function signLocalToken(payload, ttlSeconds = 60 * 60 * 24 * 7) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    })
  );
  const sig = crypto.createHmac('sha256', DEV_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export async function verifyBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  if (AUTH_MODE === 'firebase' && process.env.FIREBASE_PROJECT_ID) {
    try {
      const admin = await import('firebase-admin');
      if (!admin.default.apps.length) {
        admin.default.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
      }
      const decoded = await admin.default.auth().verifyIdToken(token);
      return {
        kind: decoded.staff ? 'staff' : 'user',
        uid: decoded.uid,
        email: decoded.email,
        mobile: decoded.phone_number,
        staffId: decoded.staff_id,
      };
    } catch {
      return null;
    }
  }

  // Local dev signed token verification
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', DEV_SECRET).update(`${header}.${body}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function resolveStaffContext(db, authClaims, fallbackStaffIdHeader) {
  let staff = null;
  if (authClaims?.kind === 'staff') {
    staff = db.staffUsers.find((u) => u.id === authClaims.staffId || u.email === authClaims.email) || null;
  } else if (AUTH_MODE === 'local-dev' && fallbackStaffIdHeader) {
    // Local dev convenience before Firebase Staff MFA is connected: still validates against live DB role!
    staff = db.staffUsers.find((u) => u.id === fallbackStaffIdHeader) || null;
  }
  if (!staff || staff.status !== 'ACTIVE') return null;
  const role = db.roles.find((r) => r.id === staff.roleId) || null;
  if (!role) return null;
  return { staff, role };
}

export function staffHasPermission(ctx, moduleKey, action) {
  if (!ctx?.role?.permissions) return false;
  const actions = ctx.role.permissions[moduleKey];
  return Array.isArray(actions) && actions.includes(action);
}
