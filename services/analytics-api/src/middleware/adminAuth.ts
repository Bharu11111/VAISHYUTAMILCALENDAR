import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AnalyticsEnv } from '../config/env.js';

export interface AnalyticsAdminContext {
  staffId: string;
  name: string;
  email: string;
  roleCode: string;
  roleName: string;
  permissions: string[]; // e.g. ['view', 'edit', 'export'] for analytics_reports
}

declare module 'fastify' {
  interface FastifyRequest {
    adminAuth?: AnalyticsAdminContext;
  }
}

const LOCAL_DEV_ROLES: Record<string, AnalyticsAdminContext> = {
  'staff-01': {
    staffId: 'staff-01',
    name: 'Founder (Super Admin)',
    email: 'founder@vaishyutamilcalendar.local',
    roleCode: 'SUPER_ADMIN',
    roleName: 'Super Admin',
    permissions: ['view', 'edit', 'export', 'configure'],
  },
  'staff-02': {
    staffId: 'staff-02',
    name: 'Calendar Admin',
    email: 'calendar@vaishyutamilcalendar.local',
    roleCode: 'CALENDAR_ADMIN',
    roleName: 'Calendar Admin',
    permissions: ['view'],
  },
  'staff-03': {
    staffId: 'staff-03',
    name: 'Content Editor',
    email: 'editor@vaishyutamilcalendar.local',
    roleCode: 'CONTENT_EDITOR',
    roleName: 'Content Editor',
    permissions: [],
  },
  'staff-04': {
    staffId: 'staff-04',
    name: 'Support Staff',
    email: 'support@vaishyutamilcalendar.local',
    roleCode: 'SUPPORT_STAFF',
    roleName: 'Support Staff',
    permissions: [],
  },
};

interface CachedAuth {
  ctx: AnalyticsAdminContext;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedAuth>();

function extractBearer(req: FastifyRequest): string | null {
  const hdr = req.headers.authorization;
  if (hdr && hdr.startsWith('Bearer ')) {
    const tok = hdr.slice(7).trim();
    if (tok) return tok;
  }
  // EventSource (SSE) in browsers cannot set custom Authorization headers;
  // allow short-lived token or dev staffId query parameter strictly on SSE route
  const q = req.query as Record<string, string | undefined>;
  if (q?.token && q.token.trim()) return q.token.trim();
  return null;
}

export function createAnalyticsAdminGuards(env: AnalyticsEnv) {
  const resolveAdmin = async (req: FastifyRequest): Promise<AnalyticsAdminContext | null> => {
    const bearer = extractBearer(req);
    const q = req.query as Record<string, string | undefined>;

    // 1. Optional shared internal secret header (for VPS server-to-server / cron)
    const secretHdr = req.headers['x-analytics-admin-secret'];
    if (
      env.ANALYTICS_ADMIN_API_SECRET.length >= 16 &&
      typeof secretHdr === 'string' &&
      secretHdr === env.ANALYTICS_ADMIN_API_SECRET
    ) {
      return {
        staffId: 'internal-admin',
        name: 'System Admin',
        email: 'system@vaishyutamilcalendar.in',
        roleCode: 'SUPER_ADMIN',
        roleName: 'Super Admin',
        permissions: ['view', 'edit', 'export', 'configure'],
      };
    }

    // 2. Bearer token verification via existing Main Vaishyu API (/api/v1/admin/me)
    if (bearer) {
      const cached = tokenCache.get(bearer);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.ctx;
      }
      try {
        const res = await fetch(`${env.MAIN_API_URL.replace(/\/+$/, '')}/api/v1/admin/me`, {
          headers: { Authorization: `Bearer ${bearer}` },
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            ok?: boolean;
            data?: {
              staffId?: string;
              name?: string;
              email?: string;
              roleCode?: string;
              roleName?: string;
              permissions?: Record<string, string[]>;
            };
          };
          const d = payload.data;
          if (d?.staffId) {
            const perms = Array.isArray(d.permissions?.analytics_reports)
              ? d.permissions!.analytics_reports
              : [];
            const ctx: AnalyticsAdminContext = {
              staffId: d.staffId,
              name: d.name || 'Admin',
              email: d.email || '',
              roleCode: d.roleCode || 'STAFF',
              roleName: d.roleName || 'Staff',
              permissions: d.roleCode === 'SUPER_ADMIN' ? ['view', 'edit', 'export', 'configure'] : perms,
            };
            tokenCache.set(bearer, { ctx, expiresAt: Date.now() + 60_000 });
            return ctx;
          }
        }
      } catch {
        // Fall through to unauthorized if main API token check fails
      }
    }

    // 3. Local development persona header ONLY (strictly disabled in production)
    const devStaffId =
      (typeof req.headers['x-mithra-staff-id'] === 'string' ? req.headers['x-mithra-staff-id'].trim() : '') ||
      (q?.staffId ? q.staffId.trim() : '');
    if (env.NODE_ENV !== 'production' && env.ALLOW_LOCAL_DEV_STAFF_HEADER && devStaffId) {
      return LOCAL_DEV_ROLES[devStaffId] ?? null;
    }

    return null;
  };

  const requireAnalyticsPermission = (action: 'view' | 'edit' | 'export' | 'configure') => {
    return async (req: FastifyRequest, reply: FastifyReply) => {
      const ctx = await resolveAdmin(req);
      if (!ctx) {
        return reply.code(401).send({
          ok: false,
          error: { code: 'UNAUTHORIZED', message: 'Valid Admin authentication is required.' },
        });
      }
      const allowed =
        ctx.roleCode === 'SUPER_ADMIN' ||
        (action !== 'configure' && ctx.permissions.includes(action));

      if (!allowed) {
        return reply.code(403).send({
          ok: false,
          error: {
            code: 'FORBIDDEN_ANALYTICS_PERMISSION',
            message: `Role "${ctx.roleName}" lacks analytics_reports:${action} permission.`,
          },
        });
      }
      req.adminAuth = ctx;
    };
  };

  return { requireAnalyticsPermission };
}
