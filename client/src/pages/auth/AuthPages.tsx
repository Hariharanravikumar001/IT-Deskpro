import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { RoleDefinition } from '@shared/rbac';
import type { Organization, User } from '@shared/types';
import { ErrorBanner } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

export const LoginPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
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

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <div style={{ marginBottom: 18 }}>
          <Link to="/" style={{ fontSize: 13 }}>← Back to ITDesk Pro</Link>
          <h1 style={{ margin: '10px 0 4px', fontSize: 22 }}>Sign In to ITDesk Pro</h1>
          <p className="muted" style={{ margin: 0 }}>Access your organization’s ITSM &amp; infrastructure console</p>
        </div>
        {error && <ErrorBanner message={error} />}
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
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16, fontSize: 13 }}>
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/register">Register organization</Link>
        </div>
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <Link to="/accept-invite">Have an employee invite token?</Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterOrgPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    organizationName: '',
    domain: '',
    industry: 'Technology',
    timezone: 'UTC',
    fullName: '',
    email: '',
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
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [stage, setStage] = useState<'request' | 'reset' | 'done'>('request');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<{ message: string; reset_token_preview?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(
        res.reset_token_preview
          ? `${res.message} Dev preview token: ${res.reset_token_preview}`
          : res.message
      );
      setStage('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, token, newPassword }),
      });
      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <Link to="/login" style={{ fontSize: 13 }}>← Back to Sign In</Link>
        <h1 style={{ margin: '10px 0 8px', fontSize: 22 }}>Password Recovery</h1>
        {error && <ErrorBanner message={error} />}
        {message && <p className="muted">{message}</p>}
        {stage === 'request' && (
          <form onSubmit={requestReset}>
            <div className="field">
              <label htmlFor="fp-email">Account Email</label>
              <input id="fp-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Send Reset Token</button>
          </form>
        )}
        {stage === 'reset' && (
          <form onSubmit={submitReset}>
            <div className="field">
              <label htmlFor="fp-tok">Reset Token</label>
              <input id="fp-tok" className="input" required value={token} onChange={(e) => setToken(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="fp-npw">New Password</label>
              <input id="fp-npw" type="password" className="input" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Reset Password</button>
          </form>
        )}
        {stage === 'done' && (
          <div>
            <p>Password updated successfully.</p>
            <Link to="/login" className="btn btn-primary">Return to Sign In</Link>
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
