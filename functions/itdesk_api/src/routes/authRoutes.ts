import { Router } from 'express';
import { z } from 'zod';
import { ROLE_DEFINITIONS, type RoleKey } from '../../../../shared/src/rbac';
import type { Organization, User } from '../../../../shared/src/types';
import {
  type AppRequest,
  requireAuth,
  sendError,
  sendSuccess,
  validateBody,
} from '../middleware/security';
import { recordAudit } from '../services/auditService';
import { initializeTenantDefaults } from '../services/starterService';
import {
  generateNumericOtp,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signResetProofToken,
  signSessionToken,
  verifyPassword,
  verifyResetProofToken,
} from '../utils/crypto';

export const authRouter = Router();

const registerOrgSchema = z.object({
  organizationName: z.string().trim().min(2).max(120),
  domain: z.string().trim().min(3).max(120).optional().default(''),
  industry: z.string().trim().min(2).max(80).optional().default('Technology'),
  timezone: z.string().trim().min(2).max(60).optional().default('UTC'),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

authRouter.post('/register-org', validateBody(registerOrgSchema), async (req, res) => {
  const appReq = req as AppRequest;
  const { organizationName, domain, industry, timezone, fullName, email, password } = req.body;

  const existingUsers = await appReq.store.list<User & { password_hash?: string }>('Users', null, {
    filter: { email },
  });
  if (existingUsers.length > 0) {
    sendError(res, 409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    return;
  }

  const slugBase = organizationName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

  const org = await appReq.store.insert<Omit<Organization, 'ROWID' | 'CREATEDTIME'>>('Organizations', {
    name: organizationName,
    slug,
    domain,
    industry,
    timezone,
    plan_tier: 'free_starter',
    subscription_status: 'active',
    onboarding_completed: false,
    settings_json: JSON.stringify({ custom_ticket_fields: [], mfa_recommended: false }),
  });

  const verificationToken = generateOpaqueToken();
  const user = await appReq.store.insert('Users', {
    org_id: org.ROWID,
    email,
    full_name: fullName,
    password_hash: hashPassword(password),
    role: 'org_owner' as RoleKey,
    status: 'active',
    email_verified: false,
    mfa_enabled: false,
    verification_token_hash: sha256Hex(verificationToken),
    last_login_at: new Date().toISOString(),
  });

  await appReq.store.insert('UserRoleAssignments', {
    org_id: org.ROWID,
    user_id: user.ROWID,
    role_key: 'org_owner',
    assigned_by: user.ROWID,
    is_primary: true,
  });

  await initializeTenantDefaults(appReq.store, org.ROWID, user.ROWID);

  await recordAudit(appReq.store, {
    orgId: org.ROWID,
    actorId: user.ROWID,
    actorEmail: email,
    action: 'org.registered',
    resourceType: 'Organization',
    resourceId: org.ROWID,
    details: { organizationName, assignedRole: 'org_owner' },
    ipAddress: req.ip,
  });

  const sessionToken = signSessionToken({
    userId: user.ROWID,
    orgId: org.ROWID,
    email,
    role: 'org_owner',
  });

  sendSuccess(
    res,
    {
      token: sessionToken,
      verification_token_preview: process.env.NODE_ENV === 'production' ? undefined : verificationToken,
      organization: org,
      user: {
        ROWID: user.ROWID,
        org_id: org.ROWID,
        email,
        full_name: fullName,
        role: 'org_owner',
        email_verified: false,
        status: 'active',
        mfa_enabled: false,
      },
    },
    201
  );
});

authRouter.post(
  '/verify-email',
  validateBody(z.object({ email: z.string().trim().email().toLowerCase(), token: z.string().min(8) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email, token } = req.body;
    const users = await appReq.store.list<User & { verification_token_hash?: string }>('Users', null, {
      filter: { email },
    });
    const user = users[0];
    if (!user || user.verification_token_hash !== sha256Hex(token)) {
      sendError(res, 400, 'INVALID_VERIFICATION_TOKEN', 'Verification token is invalid.');
      return;
    }
    await appReq.store.update('Users', user.ROWID, {
      email_verified: true,
      verification_token_hash: '',
    });
    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.email_verified',
      resourceType: 'User',
      resourceId: user.ROWID,
    });
    sendSuccess(res, { verified: true });
  }
);

authRouter.post(
  '/login',
  validateBody(
    z.object({
      email: z.string().trim().email().toLowerCase(),
      password: z.string().min(1),
      mfaCode: z.string().trim().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email, password, mfaCode } = req.body;
    const users = await appReq.store.list<User & { password_hash?: string }>('Users', null, {
      filter: { email },
    });
    const user = users[0];
    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      return;
    }
    if (user.status !== 'active') {
      sendError(res, 403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact your administrator.');
      return;
    }
    if (user.mfa_enabled && (!mfaCode || !/^\d{6}$/.test(mfaCode))) {
      sendError(res, 401, 'MFA_REQUIRED', '6-digit MFA verification code is required.');
      return;
    }

    const org = await appReq.store.findById<Organization>('Organizations', user.org_id);
    if (!org) {
      sendError(res, 404, 'ORG_NOT_FOUND', 'Organization not found.');
      return;
    }

    await appReq.store.update('Users', user.ROWID, { last_login_at: new Date().toISOString() });
    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.login',
      resourceType: 'User',
      resourceId: user.ROWID,
      ipAddress: req.ip,
    });

    const token = signSessionToken({
      userId: user.ROWID,
      orgId: user.org_id,
      email: user.email,
      role: user.role,
    });

    sendSuccess(res, {
      token,
      organization: org,
      user: {
        ROWID: user.ROWID,
        org_id: user.org_id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        department_id: user.department_id,
        email_verified: user.email_verified,
        mfa_enabled: user.mfa_enabled,
        status: user.status,
      },
      roleDefinition: ROLE_DEFINITIONS[user.role],
    });
  }
);

authRouter.post(
  '/google/check',
  validateBody(z.object({ email: z.string().trim().email().toLowerCase() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email } = req.body;
    const users = await appReq.store.list<User>('Users', null, { filter: { email } });
    const user = users[0];
    sendSuccess(res, {
      registered: Boolean(user && user.status === 'active'),
      email,
    });
  }
);

authRouter.post(
  '/google',
  validateBody(z.object({ credential: z.string().min(20) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { credential } = req.body as { credential: string };

    const verifyResp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    ).catch(() => null);
    if (!verifyResp || !verifyResp.ok) {
      sendError(res, 401, 'INVALID_GOOGLE_TOKEN', 'Google ID token could not be verified.');
      return;
    }

    const tokenInfo = (await verifyResp.json().catch(() => null)) as {
      email?: string;
      email_verified?: string;
      name?: string;
      aud?: string;
    } | null;

    if (!tokenInfo?.email || tokenInfo.email_verified !== 'true') {
      sendError(res, 401, 'GOOGLE_EMAIL_UNVERIFIED', 'Google account email is not verified.');
      return;
    }
    const configuredClientId = process.env.GOOGLE_CLIENT_ID;
    if (configuredClientId && tokenInfo.aud !== configuredClientId) {
      sendError(res, 401, 'GOOGLE_CLIENT_MISMATCH', 'Google token audience mismatch.');
      return;
    }

    const normalizedEmail = tokenInfo.email.trim().toLowerCase();
    const users = await appReq.store.list<User>('Users', null, {
      filter: { email: normalizedEmail },
    });
    const user = users[0];

    if (!user) {
      sendSuccess(res, {
        registered: false,
        profile: {
          email: normalizedEmail,
          fullName: tokenInfo.name || normalizedEmail.split('@')[0],
        },
      });
      return;
    }

    if (user.status !== 'active') {
      sendError(res, 403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact your administrator.');
      return;
    }

    const org = await appReq.store.findById<Organization>('Organizations', user.org_id);
    if (!org) {
      sendError(res, 404, 'ORG_NOT_FOUND', 'Organization not found.');
      return;
    }

    await appReq.store.update('Users', user.ROWID, {
      email_verified: true,
      last_login_at: new Date().toISOString(),
    });
    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.google_login',
      resourceType: 'User',
      resourceId: user.ROWID,
      ipAddress: req.ip,
    });

    const token = signSessionToken({
      userId: user.ROWID,
      orgId: user.org_id,
      email: user.email,
      role: user.role,
    });

    sendSuccess(res, {
      registered: true,
      token,
      organization: org,
      user: {
        ROWID: user.ROWID,
        org_id: user.org_id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        department_id: user.department_id,
        preferred_language: user.preferred_language || 'en',
        email_verified: true,
        mfa_enabled: user.mfa_enabled,
        status: user.status,
      },
      roleDefinition: ROLE_DEFINITIONS[user.role],
    });
  }
);

authRouter.post('/logout', requireAuth(), async (req, res) => {
  const appReq = req as AppRequest;
  await recordAudit(appReq.store, {
    orgId: appReq.auth!.orgId,
    actorId: appReq.auth!.userId,
    actorEmail: appReq.auth!.email,
    action: 'auth.logout',
    resourceType: 'User',
    resourceId: appReq.auth!.userId,
  });
  sendSuccess(res, { loggedOut: true });
});

authRouter.post(
  '/forgot-password',
  validateBody(z.object({ email: z.string().trim().email().toLowerCase() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email } = req.body;
    const users = await appReq.store.list<User>('Users', null, { filter: { email } });
    const user = users[0];
    if (!user) {
      sendError(res, 404, 'EMAIL_NOT_FOUND', 'No registered account matches this email address.');
      return;
    }

    const otp = generateNumericOtp();
    await appReq.store.update('Users', user.ROWID, {
      reset_token_hash: sha256Hex(`otp:${otp}`),
      reset_expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    });

    let emailSent = false;
    if (appReq.sendMail) {
      emailSent = await appReq.sendMail({
        to: user.email,
        subject: 'ITDesk Pro – Your 6-Digit Password Reset OTP',
        content: `Hello ${user.full_name},\n\nYour ITDesk Pro verification OTP is: ${otp}\n\nThis code expires in 10 minutes. If you did not request a password reset, please ignore this email.`,
      });
    }

    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.password_otp_requested',
      resourceType: 'User',
      resourceId: user.ROWID,
      details: { emailSent },
    });

    const showPreview = !emailSent && process.env.NODE_ENV !== 'production';
    sendSuccess(res, {
      email_verified_in_db: true,
      email_sent: emailSent,
      message: emailSent
        ? `A 6-digit OTP has been emailed to ${user.email}.`
        : 'Email verified in database and 6-digit OTP generated (configure CATALYST_MAIL_FROM for live email delivery).',
      otp_preview: showPreview ? otp : undefined,
    });
  }
);

authRouter.post(
  '/verify-reset-otp',
  validateBody(
    z.object({
      email: z.string().trim().email().toLowerCase(),
      otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email, otp } = req.body;
    const users = await appReq.store.list<
      User & { reset_token_hash?: string; reset_expires_at?: string }
    >('Users', null, { filter: { email } });
    const user = users[0];
    if (
      !user ||
      user.reset_token_hash !== sha256Hex(`otp:${otp}`) ||
      !user.reset_expires_at ||
      user.reset_expires_at < new Date().toISOString()
    ) {
      sendError(res, 400, 'INVALID_OTP', 'The 6-digit OTP is invalid or has expired.');
      return;
    }

    const resetSessionToken = signResetProofToken(user.ROWID, user.email);
    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.password_otp_verified',
      resourceType: 'User',
      resourceId: user.ROWID,
    });
    sendSuccess(res, { verified: true, resetSessionToken });
  }
);

authRouter.post(
  '/reset-password',
  validateBody(
    z.object({
      email: z.string().trim().email().toLowerCase(),
      resetSessionToken: z.string().min(10).optional(),
      otp: z.string().trim().regex(/^\d{6}$/).optional(),
      newPassword: z.string().min(8).max(128),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email, resetSessionToken, otp, newPassword } = req.body;
    const users = await appReq.store.list<
      User & { reset_token_hash?: string; reset_expires_at?: string }
    >('Users', null, { filter: { email } });
    const user = users[0];
    if (!user) {
      sendError(res, 400, 'INVALID_RESET_TOKEN', 'Invalid password reset request.');
      return;
    }

    const proof = resetSessionToken ? verifyResetProofToken(resetSessionToken) : null;
    const proofValid = Boolean(
      proof && String(proof.userId) === String(user.ROWID) && proof.email === user.email
    );
    const otpValid = Boolean(
      otp &&
        user.reset_token_hash === sha256Hex(`otp:${otp}`) &&
        user.reset_expires_at &&
        user.reset_expires_at >= new Date().toISOString()
    );

    if (!proofValid && !otpValid) {
      sendError(res, 400, 'OTP_VERIFICATION_REQUIRED', 'Verify your 6-digit email OTP before changing the password.');
      return;
    }

    await appReq.store.update('Users', user.ROWID, {
      password_hash: hashPassword(newPassword),
      reset_token_hash: '',
      reset_expires_at: '',
    });
    await recordAudit(appReq.store, {
      orgId: user.org_id,
      actorId: user.ROWID,
      actorEmail: user.email,
      action: 'auth.password_reset',
      resourceType: 'User',
      resourceId: user.ROWID,
    });
    sendSuccess(res, { reset: true });
  }
);

authRouter.post(
  '/accept-invite',
  validateBody(
    z.object({
      token: z.string().min(8),
      fullName: z.string().trim().min(2).max(120),
      password: z.string().min(8).max(128),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { token, fullName, password } = req.body;
    const invites = await appReq.store.list<{
      ROWID: string;
      org_id: string;
      email: string;
      role_key: RoleKey;
      department_id?: string;
      token_hash: string;
      expires_at: string;
      accepted_at?: string;
    }>('UserInvitations', null, { filter: { token_hash: sha256Hex(token) } });
    const invite = invites[0];
    if (!invite || invite.accepted_at || invite.expires_at < new Date().toISOString()) {
      sendError(res, 400, 'INVALID_INVITE', 'Invitation token is invalid, expired, or already used.');
      return;
    }
    if (invite.role_key === 'platform_super_admin') {
      sendError(res, 403, 'FORBIDDEN_ROLE', 'Invalid invitation role.');
      return;
    }

    const user = await appReq.store.insert('Users', {
      org_id: invite.org_id,
      email: invite.email,
      full_name: fullName,
      password_hash: hashPassword(password),
      role: invite.role_key,
      department_id: invite.department_id || '',
      status: 'active',
      email_verified: true,
      mfa_enabled: false,
      last_login_at: new Date().toISOString(),
    });
    await appReq.store.update('UserInvitations', invite.ROWID, {
      accepted_at: new Date().toISOString(),
    });
    await appReq.store.insert('UserRoleAssignments', {
      org_id: invite.org_id,
      user_id: user.ROWID,
      role_key: invite.role_key,
      assigned_by: user.ROWID,
      is_primary: true,
    });

    const org = await appReq.store.findById<Organization>('Organizations', invite.org_id);
    const sessionToken = signSessionToken({
      userId: user.ROWID,
      orgId: invite.org_id,
      email: invite.email,
      role: invite.role_key,
    });

    await recordAudit(appReq.store, {
      orgId: invite.org_id,
      actorId: user.ROWID,
      actorEmail: invite.email,
      action: 'user.invite_accepted',
      resourceType: 'User',
      resourceId: user.ROWID,
      details: { role: invite.role_key },
    });

    sendSuccess(res, { token: sessionToken, user, organization: org }, 201);
  }
);

authRouter.get('/me', requireAuth(), async (req, res) => {
  const appReq = req as AppRequest;
  const user = await appReq.store.findById<User>('Users', appReq.auth!.userId);
  const org = await appReq.store.findById<Organization>('Organizations', appReq.auth!.orgId);
  if (!user || !org) {
    sendError(res, 404, 'NOT_FOUND', 'Session entity not found.');
    return;
  }
  sendSuccess(res, {
    user: {
      ROWID: user.ROWID,
      org_id: user.org_id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      department_id: user.department_id,
      location_id: user.location_id,
      job_title: user.job_title,
      email_verified: user.email_verified,
      mfa_enabled: user.mfa_enabled,
      preferred_language: user.preferred_language || 'en',
      status: user.status,
    },
    organization: org,
    roleDefinition: ROLE_DEFINITIONS[user.role],
  });
});

authRouter.patch(
  '/preferences',
  requireAuth(),
  validateBody(z.object({ preferred_language: z.enum(['en', 'es', 'fr', 'de', 'hi', 'ta']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    await appReq.store.update('Users', appReq.auth!.userId, {
      preferred_language: req.body.preferred_language,
    });
    sendSuccess(res, { preferred_language: req.body.preferred_language });
  }
);

authRouter.post('/mfa/toggle', requireAuth(), validateBody(z.object({ enabled: z.boolean() })), async (req, res) => {
  const appReq = req as AppRequest;
  await appReq.store.update('Users', appReq.auth!.userId, { mfa_enabled: req.body.enabled });
  await recordAudit(appReq.store, {
    orgId: appReq.auth!.orgId,
    actorId: appReq.auth!.userId,
    actorEmail: appReq.auth!.email,
    action: req.body.enabled ? 'auth.mfa_enabled' : 'auth.mfa_disabled',
    resourceType: 'User',
    resourceId: appReq.auth!.userId,
  });
  sendSuccess(res, { mfa_enabled: req.body.enabled });
});
