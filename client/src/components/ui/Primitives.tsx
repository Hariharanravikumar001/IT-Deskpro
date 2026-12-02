import React from 'react';
import { AlertCircle, Inbox, Loader2, X } from 'lucide-react';

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  active: 'success',
  operational: 'success',
  healthy: 'success',
  resolved: 'success',
  approved: 'success',
  implemented: 'success',
  provisioned: 'success',
  completed: 'success',
  connected: 'success',
  published: 'success',
  low: 'neutral',
  in_stock: 'info',
  assigned: 'info',
  triaged: 'info',
  in_progress: 'info',
  scheduled: 'info',
  consented: 'info',
  medium: 'warning',
  pending: 'warning',
  pending_user: 'warning',
  pending_approval: 'warning',
  in_review: 'warning',
  expiring_soon: 'warning',
  degraded: 'warning',
  auth_required: 'warning',
  maintenance: 'warning',
  reopened: 'warning',
  high: 'danger',
  critical: 'danger',
  escalated: 'danger',
  down: 'danger',
  offline: 'danger',
  outage: 'danger',
  rejected: 'danger',
  expired: 'danger',
  deactivated: 'danger',
  rolled_back: 'danger',
  error: 'danger',
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const variant = STATUS_VARIANTS[value.toLowerCase()] || 'neutral';
  return <span className={`badge badge-${variant}`}>{value.replace(/_/g, ' ')}</span>;
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}> = ({ label, value, hint, tone = 'default' }) => {
  const accent =
    tone === 'success'
      ? 'var(--status-success)'
      : tone === 'warning'
        ? 'var(--status-warning)'
        : tone === 'danger'
          ? 'var(--status-danger)'
          : 'var(--brand-primary)';

  return (
    <div className="card" style={{ borderTop: `3px solid ${accent}` }}>
      <div className="muted" style={{ marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{value}</div>
      {hint && (
        <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>
          {hint}
        </div>
      )}
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-panel">
        <div className="card-header">
          <h2 className="card-title">{title}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel }) => (
  <Modal open={open} title={title} onClose={onCancel}>
    <p style={{ marginTop: 0, color: 'var(--text-secondary)' }}>{message}</p>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
      <button type="button" className="btn btn-secondary" onClick={onCancel}>
        Cancel
      </button>
      <button type="button" className="btn btn-danger" onClick={onConfirm}>
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
    <Inbox size={32} style={{ color: 'var(--text-muted)', marginBottom: 10 }} />
    <h3 style={{ margin: '0 0 6px' }}>{title}</h3>
    <p className="muted" style={{ maxWidth: 460, margin: '0 auto 16px' }}>
      {description}
    </p>
    {action}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading records...' }) => (
  <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 24 }}>
    <Loader2 size={18} />
    <span>{label}</span>
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div
    className="card"
    role="alert"
    style={{
      borderColor: 'var(--status-danger)',
      background: 'var(--status-danger-bg)',
      color: 'var(--status-danger)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 16,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <AlertCircle size={18} />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
        Retry
      </button>
    )}
  </div>
);

export const MiniBarChart: React.FC<{
  title: string;
  data: Record<string, number>;
}> = ({ title, data }) => {
  const entries = Object.entries(data);
  const max = Math.max(1, ...entries.map(([, v]) => v));

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
      </div>
      {entries.length === 0 ? (
        <div className="muted">No records recorded yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {entries.map(([key, count]) => (
            <div key={key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <span style={{ textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}</span>
                <strong>{count}</strong>
              </div>
              <div style={{ height: 8, background: 'var(--bg-app)', borderRadius: 999 }}>
                <div
                  style={{
                    width: `${Math.round((count / max) * 100)}%`,
                    height: '100%',
                    background: 'var(--brand-primary)',
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
