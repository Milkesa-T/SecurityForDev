import React from 'react';

export function Toast({ message, type = 'info', onClose }) {
  if (!message) return null;
  return (
    <div className={`sk-toast sk-toast-${type}`} role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="sk-toast-close" onClick={onClose} aria-label="Dismiss notification">
        ×
      </button>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="sk-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="sk-modal">
        <h3 id="confirm-title" style={{ marginTop: 0 }}>{title}</h3>
        <p style={{ color: 'var(--muted)' }}>{message}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="sk-card sk-skeleton" aria-hidden="true">
      <div className="sk-skel-box" style={{ height: 90, marginBottom: 12 }} />
      <div className="sk-skel-line" style={{ width: '65%' }} />
      <div className="sk-skel-line" style={{ width: '90%' }} />
      <div className="sk-skel-line" style={{ width: '40%' }} />
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="sk-empty">
      <div className="sk-empty-icon" aria-hidden="true">🍽️</div>
      <h4 style={{ margin: '0.25rem 0' }}>{title}</h4>
      <p style={{ color: 'var(--muted)', margin: '0 0 1rem' }}>{description}</p>
      {action}
    </div>
  );
}
