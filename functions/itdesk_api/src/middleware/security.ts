import type { NextFunction, Request, Response } from 'express';
import { z, type ZodSchema } from 'zod';
import { hasPermission, type PermissionKey, type RoleKey } from '../../../../shared/src/rbac';
import type { User } from '../../../../shared/src/types';
import type { IDataStore } from '../datastore/store';
import { verifySessionToken } from '../utils/crypto';

export interface AuthContext {
  userId: string;
  orgId: string;
  email: string;
  role: RoleKey;
  departmentId?: string;
}

export type MailSender = (opts: { to: string; subject: string; content: string }) => Promise<boolean>;

export interface AppRequest extends Request {
  store: IDataStore;
  auth?: AuthContext;
  sendMail?: MailSender;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      store: IDataStore;
      auth?: AuthContext;
      sendMail?: MailSender;
    }
  }
}

export function sendSuccess(res: Response, data: unknown, status = 200, meta?: Record<string, unknown>): void {
  res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}

export function sendError(res: Response, status: number, code: string, message: string, details?: unknown): void {
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
  });
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Invalid request payload',
        parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function requireAuth() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const appReq = req as AppRequest;
    const customHeader = req.headers['x-itdesk-auth'];
    const authHeader = req.headers.authorization || '';
    const token =
      typeof customHeader === 'string' && customHeader.trim()
        ? customHeader.trim()
        : authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : '';
    if (!token) {
      sendError(res, 401, 'UNAUTHORIZED', 'Authentication token is required.');
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      sendError(res, 401, 'INVALID_TOKEN', 'Session token is invalid or expired.');
      return;
    }
    const user = await appReq.store.findById<User>('Users', payload.userId);
    if (!user || String(user.org_id) !== String(payload.orgId) || user.status !== 'active') {
      sendError(res, 401, 'ACCOUNT_INACTIVE', 'User account is inactive or missing.');
      return;
    }
    appReq.auth = {
      userId: String(user.ROWID),
      orgId: String(user.org_id),
      email: String(user.email),
      role: (user.role as RoleKey) || payload.role,
      departmentId: user.department_id ? String(user.department_id) : undefined,
    };
    next();
  };
}

export function requirePermission(...required: PermissionKey[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const appReq = req as AppRequest;
    if (!appReq.auth) {
      sendError(res, 401, 'UNAUTHORIZED', 'Authentication required.');
      return;
    }
    const allowed = required.some((perm) => hasPermission(appReq.auth!.role, perm));
    if (!allowed) {
      sendError(
        res,
        403,
        'FORBIDDEN',
        `Role '${appReq.auth.role}' lacks required permission (${required.join(' or ')}).`
      );
      return;
    }
    next();
  };
}

export function createRateLimiter(maxRequests = 120, windowMs = 60_000) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path.startsWith('/api/v1/auth') ? 'auth' : 'api'}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Please try again shortly.');
      return;
    }
    bucket.count += 1;
    next();
  };
}

export function assertTenantRow<T extends { org_id?: unknown; ROWID: string }>(
  row: T | null,
  orgId: string,
  res: Response,
  resourceName = 'Resource'
): row is T {
  if (!row) {
    sendError(res, 404, 'NOT_FOUND', `${resourceName} not found.`);
    return false;
  }
  if (String(row.org_id) !== String(orgId)) {
    sendError(res, 403, 'TENANT_ISOLATION_VIOLATION', 'Cross-tenant access denied.');
    return false;
  }
  return true;
}

export const nonEmptyString = z.string().trim().min(1).max(500);
