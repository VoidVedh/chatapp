import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || !toast.duration) return undefined;
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, toast.duration);
    return () => clearTimeout(timer);
  }, [paused, toast.duration, toast.id, onDismiss]);

  return (
    <div
      className={`toast-item ${toast.type}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{toast.message}</span>
      <button
        type="button"
        className="btn-icon"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const latestMessage = toasts[toasts.length - 1]?.message || '';

  return (
    <>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {latestMessage}
      </div>
      <div className="toast-region" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </>
  );
}
