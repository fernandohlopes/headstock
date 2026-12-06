import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { navigate } from '../lib/router';
import { STATUS_LABEL, type SongStatus } from '../types';

export function TopBar({
  title,
  sub,
  back,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: string | false;
  children?: ReactNode;
}) {
  return (
    <header className="topbar">
      {back !== false && (
        <button className="btn ghost icon" aria-label="Voltar" onClick={() => navigate(back || '/')}>
          <Icon name="back" />
        </button>
      )}
      <h1>
        {title}
        {sub && <span className="sub">{sub}</span>}
      </h1>
      {children}
    </header>
  );
}

export function StatusDot({ status }: { status: SongStatus }) {
  return <span className={`status-dot status-${status}`} title={STATUS_LABEL[status]} />;
}

export function StatusBadge({ status }: { status: SongStatus }) {
  return (
    <span className={`badge status-${status}`}>
      <span className={`status-dot status-${status}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={'modal' + (wide ? ' wide' : '')}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost icon" aria-label="Fechar" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  className = '',
  disabled,
  active,
}: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      className={`btn icon ${active ? 'active' : ''} ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} />
    </button>
  );
}

/* ---------- Toast ---------- */
type ToastMsg = { text: string; error?: boolean; id: number };
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const show = useCallback((text: string, error?: boolean) => {
    setMsg({ text, error, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.error ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className={'toast' + (msg.error ? ' error' : '')} role="status" onClick={() => setMsg(null)}>
          {msg.text}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
