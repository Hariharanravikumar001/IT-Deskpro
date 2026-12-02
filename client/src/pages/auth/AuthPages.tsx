import React, { useEffect, useRef, useState } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { RoleDefinition } from '@shared/rbac';
import type { Organization, User } from '@shared/types';
import { ErrorBanner } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export const LoginPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [googleMode, setGoogleMode] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    const scriptId = 'google-gsi-sdk';
    const initGsi = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          if (!credential) return;
          setError(null);
          setBusy(true);
          try {
            const res = await apiRequest<{
              registered: boolean;
              token?: string;
              user?: User;
              organization?: Organization;
              roleDefinition?: RoleDefinition;
              profile?: { email: string; fullName: string };
            }>('/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential }),
            });
            if (res.registered && res.token && res.user && res.organization && res.roleDefinition) {
              setSession(res.token, res.user, res.organization, res.roleDefinition);
              navigate(res.roleDefinition.defaultRoute || '/app/dashboard');
            } else if (res.profile) {
              const params = new URLSearchParams({
                email: res.profile.email,
                name: res.profile.fullName,
                provider: 'google',
              });
              navigate(`/register?${params.toString()}`);
            }
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Google authentication failed');
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      });
    };

    if (document.getElementById(scriptId)) {
      initGsi();
      return;
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, [googleClientId, navigate, setSession]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const data = await apiRequest<{
        token: string;
        user: User;
        organization: Organization;
        roleDefinition: RoleDefinition;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, ...(needsMfa ? { mfaCode } : {}) }),
      });
      setSession(data.token, data.user, data.organization, data.roleDefinition);
      navigate(data.roleDefinition.defaultRoute || '/app/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      if (msg.toLowerCase().includes('mfa')) setNeedsMfa(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleEmailCheck(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ registered: boolean; email: string }>('/auth/google/check', {
        method: 'POST',
        body: JSON.stringify({ email: googleEmail }),
      });
      if (!res.registered) {
        const params = new URLSearchParams({
          email: res.email,
          provider: 'google',
        });
        navigate(`/register?${params.toString()}`);
        return;
      }
      setEmail(res.email);
      setGoogleMode(false);
      setNotice(
        `Gmail account "${res.email}" is already registered. Sign in with your password below (or enable VITE_GOOGLE_CLIENT_ID for one-tap Google OAuth).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google account lookup failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container py-5 min-vh-100 d-flex align-items-center justify-content-center">
      <div className="card w-100 p-4" style={{ maxWidth: 460 }}>
        <div className="mb-3">
          <Link to="/" style={{ fontSize: 13 }}>← Back to ITDesk Pro</Link>
          <h1 className="mt-2 mb-1 fs-4 fw-bold">Sign In to ITDesk Pro</h1>
          <p className="muted mb-0">Access your organization’s ITSM &amp; infrastructure console</p>
        </div>

        {error && <ErrorBanner message={error} />}
        {notice && <div className="alert alert-info py-2 px-3 small">{notice}</div>}

        <div className="mb-3">
          {googleClientId ? (
            <div ref={googleBtnRef} />
          ) : (
            <button
              type="button"
              className="btn btn-secondary w-100 d-flex align-items-center justify-content-center gap-2"
              onClick={() => {
                setError(null);
                setGoogleMode((prev) => !prev);
              }}
            >
              <Mail size={16} />
              <span>{googleMode ? 'Use Standard Email & Password' : 'Continue with Google (Gmail)'}</span>
            </button>
          )}
        </div>

        {googleMode ? (
          <form onSubmit={handleGoogleEmailCheck} className="mb-3 p-3 rounded border bg-light">
            <div className="field">
              <label htmlFor="google-email">Google / Gmail Address</label>
              <input
                id="google-email"
                type="email"
                className="input"
                required
                placeholder="you@gmail.com"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={busy}>
              {busy ? 'Checking Google Account...' : 'Verify Gmail & Continue'}
            </button>
            <div className="muted mt-2" style={{ fontSize: 12 }}>
              Registered accounts proceed to Gmail login; unregistered accounts automatically move to Registration.
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-email">Work Email</label>
              <input id="login-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input id="login-password" type="password" className="input" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {needsMfa && (
              <div className="field">
                <label htmlFor="login-mfa">6-Digit MFA Code</label>
                <input id="login-mfa" className="input" maxLength={6} required value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} />
              </div>
            )}
            <button type="submit" className="btn btn-primary w-100 mt-2" disabled={busy}>
              {busy ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        <div className="d-flex justify-content-between flex-wrap gap-2 mt-3" style={{ fontSize: 13 }}>
          <Link to="/forgot-password">Forgot password (6-digit OTP)?</Link>
          <Link to="/register">Register organization</Link>
        </div>
        <div className="mt-2" style={{ fontSize: 13 }}>
          <Link to="/accept-invite">Have an employee invite token?</Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterOrgPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillEmail = searchParams.get('email') || '';
  const prefillName = searchParams.get('name') || '';
  const fromGoogle = searchParams.get('provider') === 'google';

  const [form, setForm] = useState({
    organizationName: '',
    domain: prefillEmail.includes('@') ? prefillEmail.split('@')[1] : '',
    industry: 'Technology',
    timezone: 'UTC',
    fullName: prefillName,
    email: prefillEmail,
    password: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await apiRequest<{
        token: string;
        user: User;
        organization: Organization;
      }>('/auth/register-org', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSession(data.token, data.user, data.organization);
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 540, padding: 28 }}>
        <Link to="/" style={{ fontSize: 13 }}>← Back to ITDesk Pro</Link>
        <h1 style={{ margin: '10px 0 4px', fontSize: 22 }}>Create Organization Workspace</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          Registers an isolated tenant and assigns you Organization Owner. Platform-level roles cannot be self-registered.
        </p>
        {fromGoogle && prefillEmail && (
          <div className="alert alert-info py-2 px-3 small">
            No workspace account found for Google email <strong>{prefillEmail}</strong>. Complete registration below to create your workspace.
          </div>
        )}
        {error && <ErrorBanner message={error} />}
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="reg-org">Organization Name</label>
              <input id="reg-org" className="input" required value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="reg-domain">Company Domain</label>
              <input id="reg-domain" className="input" placeholder="acme.com" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} />
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="reg-ind">Industry</label>
              <input id="reg-ind" className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="reg-tz">Timezone</label>
              <input id="reg-tz" className="input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="reg-name">Owner Full Name</label>
              <input id="reg-name" className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="reg-email">Work Email</label>
              <input id="reg-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="reg-pw">Password (min 8 characters)</label>
            <input id="reg-pw" type="password" className="input" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Provisioning Tenant...' : 'Create Workspace'}
          </button>
        </form>
        <div style={{ marginTop: 14, fontSize: 13 }}>
          Already have an account? <Link to="/login">Sign In</Link>
        </div>
      </div>
    </div>
  );
};

export const ForgotResetPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetSessionToken, setResetSessionToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [stage, setStage] = useState<'request' | 'verify' | 'reset' | 'done'>('request');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{
        email_verified_in_db: boolean;
        email_sent: boolean;
        message: string;
        otp_preview?: string;
      }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(
        res.otp_preview
          ? `${res.message} Dev 6-digit OTP preview: ${res.otp_preview}`
          : res.message
      );
      setStage('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account lookup failed');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ verified: boolean; resetSessionToken: string }>('/auth/verify-reset-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      if (res.verified && res.resetSessionToken) {
        setResetSessionToken(res.resetSessionToken);
        setMessage('6-digit OTP verified. You may now set your new password.');
        setStage('reset');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, resetSessionToken, newPassword }),
      });
      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password update failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container py-5 min-vh-100 d-flex align-items-center justify-content-center">
      <div className="card w-100 p-4" style={{ maxWidth: 460 }}>
        <Link to="/login" style={{ fontSize: 13 }}>← Back to Sign In</Link>
        <h1 className="mt-2 mb-2 fs-4 fw-bold">Password Recovery (6-Digit OTP)</h1>
        <div className="d-flex gap-2 mb-3 small">
          <span className={`badge ${stage === 'request' ? 'badge-info' : 'badge-success'}`}>1. Verify Email</span>
          <span className={`badge ${stage === 'verify' ? 'badge-info' : stage === 'reset' || stage === 'done' ? 'badge-success' : 'badge-neutral'}`}>2. Verify OTP</span>
          <span className={`badge ${stage === 'reset' ? 'badge-info' : stage === 'done' ? 'badge-success' : 'badge-neutral'}`}>3. New Password</span>
        </div>

        {error && <ErrorBanner message={error} />}
        {message && <div className="alert alert-info py-2 px-3 small">{message}</div>}

        {stage === 'request' && (
          <form onSubmit={requestOtp}>
            <div className="field">
              <label htmlFor="fp-email">Registered Account Email</label>
              <input id="fp-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={busy}>
              {busy ? 'Verifying Database & Sending OTP...' : 'Verify Email & Send 6-Digit OTP'}
            </button>
          </form>
        )}

        {stage === 'verify' && (
          <form onSubmit={verifyOtp}>
            <div className="field">
              <label htmlFor="fp-otp">Enter 6-Digit Email OTP</label>
              <input
                id="fp-otp"
                className="input mono"
                maxLength={6}
                minLength={6}
                pattern="\d{6}"
                placeholder="123456"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setStage('request')}>Back</button>
              <button type="submit" className="btn btn-primary flex-grow-1" disabled={busy}>
                {busy ? 'Verifying OTP...' : 'Verify 6-Digit OTP'}
              </button>
            </div>
          </form>
        )}

        {stage === 'reset' && (
          <form onSubmit={submitReset}>
            <div className="field">
              <label htmlFor="fp-npw">New Password (min 8 characters)</label>
              <input id="fp-npw" type="password" className="input" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="fp-cpw">Confirm New Password</label>
              <input id="fp-cpw" type="password" className="input" minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={busy}>
              {busy ? 'Updating Password...' : 'Change Password'}
            </button>
          </form>
        )}

        {stage === 'done' && (
          <div>
            <p className="mb-3">Password updated successfully. You can now sign in with your new password.</p>
            <Link to="/login" className="btn btn-primary w-100">Return to Sign In</Link>
          </div>
        )}
      </div>
    </div>
  );
};

export const AcceptInvitePage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiRequest<{ token: string; user: User; organization: Organization }>('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify({ token, fullName, password }),
      });
      setSession(data.token, data.user, data.organization);
      navigate('/app/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite acceptance failed');
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <Link to="/login" style={{ fontSize: 13 }}>← Back to Sign In</Link>
        <h1 style={{ margin: '10px 0 8px', fontSize: 22 }}>Accept Organization Invitation</h1>
        {error && <ErrorBanner message={error} />}
        <form onSubmit={handleAccept}>
          <div className="field">
            <label htmlFor="inv-tok">Invitation Token</label>
            <input id="inv-tok" className="input" required value={token} onChange={(e) => setToken(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="inv-name">Full Name</label>
            <input id="inv-name" className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="inv-pw">Create Password</label>
            <input id="inv-pw" type="password" className="input" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Activate Account</button>
        </form>
      </div>
    </div>
  );
};

export const OnboardingWizardPage: React.FC = () => {
  const { organization, refreshSession } = useAuth();
  const navigate = useNavigate();
  const [deptName, setDeptName] = useState('IT Operations');
  const [locName, setLocName] = useState('Headquarters');
  const [buName, setBuName] = useState('Corporate Technology');
  const [buCode, setBuCode] = useState('CORP-IT');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function finishOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (buName.trim()) {
        await apiRequest('/org/business-units', { method: 'POST', body: JSON.stringify({ name: buName, code: buCode }) });
      }
      if (deptName.trim()) {
        await apiRequest('/org/departments', { method: 'POST', body: JSON.stringify({ name: deptName }) });
      }
      if (locName.trim()) {
        await apiRequest('/org/locations', { method: 'POST', body: JSON.stringify({ name: locName, is_primary: true }) });
      }
      await apiRequest('/org/onboarding/complete', { method: 'POST' });
      await refreshSession();
      navigate('/app/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onboarding step failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 560, padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--brand-primary)', marginBottom: 8 }}>
          <ShieldCheck size={20} />
          <strong>Organization Onboarding Wizard</strong>
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: 22 }}>{organization?.name || 'Your Organization'}</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          Configure your initial business unit, department, and primary office location. Baseline SLA policies and
          service catalog templates have already been provisioned.
        </p>
        {error && <ErrorBanner message={error} />}
        <form onSubmit={finishOnboarding}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="ob-bu">Business Unit</label>
              <input id="ob-bu" className="input" value={buName} onChange={(e) => setBuName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ob-code">Unit Code</label>
              <input id="ob-code" className="input" value={buCode} onChange={(e) => setBuCode(e.target.value)} />
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="ob-dept">Primary Department</label>
              <input id="ob-dept" className="input" value={deptName} onChange={(e) => setDeptName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ob-loc">Primary Location</label>
              <input id="ob-loc" className="input" value={locName} onChange={(e) => setLocName(e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/app/dashboard')}>
              Skip for now
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving...' : 'Complete Setup & Open Console'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
