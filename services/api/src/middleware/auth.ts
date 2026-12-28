import crypto from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { AppEnv } from '../config/env.js';
import type { DatabaseClient, DbExecutor } from '../db/pool.js';
import type { FirebaseService, VerifiedFirebaseIdentity } from '../services/firebase.js';
import { AppError } from '../utils/http.js';

export interface AuthenticatedUserContext {
  userId: string;
  firebaseUid: string;
  mobileE164: string | null;
  archiveAccountRef: string;
  accountStatus: string;
}

export interface AuthenticatedStaffContext {
  staffId: string;
  firebaseUid: string;
  name: string;
  email: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  permissions: Record<string, string[]>;
  mithraAdsPermissions: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    firebaseIdentity?: VerifiedFirebaseIdentity;
    userAuth?: AuthenticatedUserContext;
    staffAuth?: AuthenticatedStaffContext;
  }
}

export function extractBearerToken(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const tok = header.slice(7).trim();
  return tok || null;
}

export async function writeAdminAuditLog(
  db: DbExecutor,
  staff: AuthenticatedStaffContext | null,
  moduleKey: string,
  action: string,
  summary: string,
  status: 'SUCCESS' | 'DENIED' = 'SUCCESS',
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await db.query(
    `INSERT INTO admin_audit_logs (actor_staff_id, actor_name, actor_role, module, action, summary, status, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      staff?.staffId ?? null,
      staff?.name ?? 'Unknown',
      staff?.roleName ?? 'Unauthenticated',
      moduleKey,
      action,
      summary,
      status,
      JSON.stringify(metadata),
    ]
  );
}

export async function bumpContentVersion(db: DbExecutor, staffId?: string | null): Promise<number> {
  const res = await db.query<{ content_version: string }>(
    `UPDATE system_settings
       SET content_version = content_version + 1,
           updated_by_staff_id = COALESCE($1, updated_by_staff_id),
           updated_at = NOW()
     WHERE id = 1
     RETURNING content_version`,
    [staffId ?? null]
  );
  return res.rows[0] ? Number(res.rows[0].content_version) : 1;
}

export function createAuthGuards(db: DatabaseClient, firebase: FirebaseService, env: AppEnv) {
  const verifyFirebaseRequest = async (req: FastifyRequest): Promise<VerifiedFirebaseIdentity> => {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing Bearer Firebase ID token.');
    }
    try {
      const identity = await firebase.verifyIdToken(token, true);
      req.firebaseIdentity = identity;
      return identity;
    } catch (err) {
      req.log.warn(
        { err: err instanceof Error ? { name: err.name, message: err.message } : String(err) },
        'Firebase ID token verification failed'
      );
      throw new AppError(401, 'INVALID_TOKEN', 'Firebase ID token is invalid, expired, or revoked.');
    }
  };

  const requireUserAuth = async (req: FastifyRequest): Promise<void> => {
    const identity = await verifyFirebaseRequest(req);
    const res = await db.query<{
      id: string;
      firebase_uid: string;
      mobile_e164: string | null;
      archive_account_ref: string;
      account_status: string;
    }>(
      `SELECT id, firebase_uid, mobile_e164, archive_account_ref, account_status
       FROM users
       WHERE firebase_uid = $1 AND account_status <> 'DELETED'
       LIMIT 1`,
      [identity.uid]
    );

    const row = res.rows[0];
    if (!row) {
      throw new AppError(401, 'USER_SESSION_NOT_PROVISIONED', 'Call POST /api/v1/auth/session after Firebase login.');
    }
    if (row.account_status === 'SUSPENDED') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Contact support.');
    }

    req.userAuth = {
      userId: row.id,
      firebaseUid: row.firebase_uid,
      mobileE164: row.mobile_e164,
      archiveAccountRef: row.archive_account_ref,
      accountStatus: row.account_status,
    };
  };

  const LOCAL_DEV_ROLE_MAP: Record<string, { roleCode: string; name: string; email: string }> = {
    'staff-01': { roleCode: 'SUPER_ADMIN', name: 'Founder (Local Dev Super Admin)', email: 'local.superadmin@vaishyutamilcalendar.local' },
    'staff-02': { roleCode: 'CALENDAR_ADMIN', name: 'Calendar Admin (Local Dev)', email: 'local.calendar@vaishyutamilcalendar.local' },
    'staff-03': { roleCode: 'CONTENT_EDITOR', name: 'Content Editor (Local Dev)', email: 'local.editor@vaishyutamilcalendar.local' },
    'staff-04': { roleCode: 'SUPPORT_STAFF', name: 'Support Staff (Local Dev)', email: 'local.support@vaishyutamilcalendar.local' },
  };

  const resolveStaffAuth = async (req: FastifyRequest): Promise<AuthenticatedStaffContext> => {
    const bearer = extractBearerToken(req);
    const localStaffHeader = req.headers['x-mithra-staff-id'];

    // Local development Admin preview compatibility ONLY (strictly disabled in production & test!)
    if (
      !bearer &&
      env.NODE_ENV === 'development' &&
      env.ALLOW_LOCAL_DEV_STAFF_HEADER &&
      typeof localStaffHeader === 'string' &&
      localStaffHeader.trim()
    ) {
      const mapping = LOCAL_DEV_ROLE_MAP[localStaffHeader.trim()] ?? LOCAL_DEV_ROLE_MAP['staff-01'];
      const roleRes = await db.query<{
        id: string;
        code: string;
        name: string;
        permissions: Record<string, string[]>;
        mithra_ads_permissions: string[];
      }>(
        `SELECT id, code, name, permissions, mithra_ads_permissions
         FROM staff_roles WHERE code = $1 LIMIT 1`,
        [mapping.roleCode]
      );
      const role = roleRes.rows[0];
      if (!role) {
        throw new AppError(403, 'STAFF_ACCESS_DENIED', 'Configured staff role not found.');
      }
      const staffRes = await db.query<{ id: string }>(
        `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
         VALUES ($1, $2, $3, $4, 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, status = 'ACTIVE'
         RETURNING id`,
        [`local-dev-${mapping.roleCode.toLowerCase()}`, mapping.name, mapping.email, role.id]
      );
      const ctx: AuthenticatedStaffContext = {
        staffId: staffRes.rows[0].id,
        firebaseUid: `local-dev-${mapping.roleCode.toLowerCase()}`,
        name: mapping.name,
        email: mapping.email,
        roleId: role.id,
        roleCode: role.code,
        roleName: role.name,
        permissions: role.permissions || {},
        mithraAdsPermissions: role.mithra_ads_permissions || [],
      };
      req.staffAuth = ctx;
      return ctx;
    }

    const identity = await verifyFirebaseRequest(req);
    const res = await db.query<{
      staff_id: string;
      firebase_uid: string | null;
      name: string;
      email: string;
      status: string;
      role_id: string;
      role_code: string;
      role_name: string;
      permissions: Record<string, string[]>;
      mithra_ads_permissions: string[];
    }>(
      `SELECT s.id AS staff_id, s.firebase_uid, s.name, s.email, s.status,
              r.id AS role_id, r.code AS role_code, r.name AS role_name,
              r.permissions, r.mithra_ads_permissions
       FROM staff_users s
       JOIN staff_roles r ON r.id = s.role_id
       WHERE s.firebase_uid = $1 OR (s.firebase_uid IS NULL AND LOWER(s.email) = LOWER($2))
       LIMIT 1`,
      [identity.uid, identity.email ?? '']
    );

    const row = res.rows[0];
    if (!row || row.status !== 'ACTIVE') {
      throw new AppError(403, 'STAFF_ACCESS_DENIED', 'Active staff authorization required.');
    }

    // Bind verified Firebase UID on first verified staff sign-in
    if (!row.firebase_uid && identity.emailVerified) {
      await db.query(
        `UPDATE staff_users SET firebase_uid = $1, last_login_at = NOW() WHERE id = $2`,
        [identity.uid, row.staff_id]
      );
    }

    const ctx: AuthenticatedStaffContext = {
      staffId: row.staff_id,
      firebaseUid: identity.uid,
      name: row.name,
      email: row.email,
      roleId: row.role_id,
      roleCode: row.role_code,
      roleName: row.role_name,
      permissions: row.permissions || {},
      mithraAdsPermissions: row.mithra_ads_permissions || [],
    };
    req.staffAuth = ctx;
    return ctx;
  };

  const requireStaffPermission = (moduleKey: string, action: string) => {
    return async (req: FastifyRequest): Promise<void> => {
      const ctx = await resolveStaffAuth(req);
      const allowed = ctx.permissions[moduleKey];
      if (!Array.isArray(allowed) || !allowed.includes(action)) {
        await writeAdminAuditLog(
          db,
          ctx,
          moduleKey,
          `DENIED_${action.toUpperCase()}`,
          `Role ${ctx.roleName} lacked permission ${moduleKey}:${action}`,
          'DENIED',
          { route: req.url, method: req.method }
        );
        throw new AppError(403, 'FORBIDDEN_PERMISSION', `Missing permission ${moduleKey}:${action}`);
      }
    };
  };

  const requireMithraAdsPermission = (permKey: string) => {
    return async (req: FastifyRequest): Promise<void> => {
      const ctx = await resolveStaffAuth(req);
      if (!ctx.mithraAdsPermissions.includes(permKey)) {
        await writeAdminAuditLog(
          db,
          ctx,
          'mithra_ads',
          `DENIED_${permKey.toUpperCase()}`,
          `Role ${ctx.roleName} lacked Mithra Ads permission ${permKey}`,
          'DENIED',
          { route: req.url, method: req.method }
        );
        throw new AppError(403, 'FORBIDDEN_PERMISSION', `Missing Mithra Ads permission: ${permKey}`);
      }
    };
  };

  const requireInternalJobAuth = async (req: FastifyRequest): Promise<void> => {
    const provided = req.headers['x-internal-job-token'];
    if (typeof provided !== 'string' || !env.INTERNAL_JOB_TOKEN) {
      throw new AppError(401, 'INTERNAL_AUTH_REQUIRED', 'Valid internal job credentials required.');
    }
    const a = Buffer.from(provided);
    const b = Buffer.from(env.INTERNAL_JOB_TOKEN);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError(403, 'INVALID_INTERNAL_TOKEN', 'Invalid internal job token.');
    }
  };

  return {
    verifyFirebaseRequest,
    requireUserAuth,
    resolveStaffAuth,
    requireStaffPermission,
    requireMithraAdsPermission,
    requireInternalJobAuth,
  };
}
