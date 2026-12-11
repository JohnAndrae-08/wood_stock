import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Inbox,
  Loader2,
  LockKeyhole,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ROLE_LABELS, STATUS_LABELS } from '../lib/constants.js';

export function PageHeader({ title, description, actions, children }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </header>
  );
}

const STATUS_TONES = {
  pending: 'neutral',
  partial: 'warning',
  shortage: 'warning',
  complete: 'success',
  completed: 'success',
  excess: 'danger',
  active: 'success',
  inactive: 'neutral',
  voided: 'danger',
  recorded: 'success',
};

export function StatusBadge({ status, label }) {
  if (!status) return null;
  const tone = STATUS_TONES[status] || 'neutral';
  return (
    <span className={`badge badge-${tone}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}

export function RoleBadge({ role }) {
  const tone =
    role === 'owner'
      ? 'brand'
      : role === 'receiving_personnel'
        ? 'info'
        : role === 'inventory_staff'
          ? 'warning'
          : 'neutral';
  return <span className={`badge badge-${tone}`}>{ROLE_LABELS[role] || role}</span>;
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'brand', to }) {
  const content = (
    <>
      <div className={`stat-icon stat-icon-${tone}`}>
        {Icon ? <Icon size={21} aria-hidden="true" /> : null}
      </div>
      <div className="stat-copy">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint ? <span className="stat-hint">{hint}</span> : null}
      </div>
    </>
  );

  if (to) {
    return (
      <Link className="stat-card stat-card-link" to={to}>
        {content}
      </Link>
    );
  }
  return <div className="stat-card">{content}</div>;
}

export function SectionCard({ title, description, actions, children, className = '' }) {
  return (
    <section className={`section-card ${className}`.trim()}>
      {title || actions ? (
        <div className="section-card-head">
          <div>
            {title ? <h2>{title}</h2> : null}
            {description ? <p>{description}</p> : null}
          </div>
          {actions ? <div className="section-card-actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={26} aria-hidden="true" />
      </div>
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading…' }) {
  return (
    <div className="loading-block">
      <Loader2 size={22} className="spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader() {
  return (
    <div className="full-page-loader">
      <div className="brand-mark">W</div>
      <Loader2 size={24} className="spin" aria-hidden="true" />
      <span>Opening WOODSTOCK…</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="error-state">
      <AlertTriangle size={22} aria-hidden="true" />
      <div>
        <strong>We could not load this information.</strong>
        <p>{error?.message || 'An unexpected error occurred.'}</p>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function FormError({ error }) {
  if (!error) return null;
  return (
    <div className="form-error" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <strong>{error.message}</strong>
        {error.details?.length ? (
          <ul>
            {error.details.slice(0, 6).map((detail, index) => (
              <li key={`${detail.field}-${index}`}>{detail.message}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export function Field({ label, htmlFor, error, hint, required, children, className = '' }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label ? (
        <label htmlFor={htmlFor}>
          {label}
          {required ? <span className="required"> *</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <span className="error-text">{error}</span> : null}
      {!error && hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Modal({ open, title, description, onClose, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={19} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onConfirm,
  onClose,
  children,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      {message ? <p className="confirm-message">{message}</p> : null}
      {children}
    </Modal>
  );
}

export function ForbiddenState() {
  return (
    <div className="centered-state">
      <div className="state-icon state-icon-lock">
        <LockKeyhole size={30} />
      </div>
      <h1>Access restricted</h1>
      <p>Your role does not include permission for this page. Ask the owner or manager if you need access.</p>
    </div>
  );
}

export function NotFoundState() {
  return (
    <div className="centered-state">
      <div className="state-icon">
        <ShieldAlert size={30} />
      </div>
      <h1>Page not found</h1>
      <p>The page you opened does not exist or may have been moved.</p>
    </div>
  );
}
