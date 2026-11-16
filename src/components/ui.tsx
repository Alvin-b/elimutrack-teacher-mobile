import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, CheckCircle2, ChevronRight, X, XCircle } from 'lucide-react';

/* ---------------------------------- Page --------------------------------- */

export function Page({
  title,
  subtitle,
  onBack,
  action,
  children,
  wide = false,
  className = '',
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className={`page ${wide ? 'page-wide' : ''} ${className}`}>
      <header className="page-head">
        <div className="page-head-row">
          {onBack && (
            <button className="icon-btn" onClick={onBack} aria-label="Go back">
              <ArrowLeft size={21} />
            </button>
          )}
          <div className="page-titles">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action && <div className="page-action">{action}</div>}
        </div>
      </header>
      <div className="page-body">{children}</div>
    </div>
  );
}

/* ---------------------------------- Cards -------------------------------- */

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  if (onClick) {
    return (
      <button type="button" className={`card card-tap ${className}`} onClick={onClick}>
        {children}
      </button>
    );
  }
  return <div className={`card ${className}`}>{children}</div>;
}

export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'blue' | 'rose' | 'violet' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  return <span className={`avatar avatar-${size}`}>{letters || '?'}</span>;
}

export function Stat({ label, value, hint, tone = 'green' }: { label: string; value: ReactNode; hint?: string; tone?: 'green' | 'amber' | 'blue' | 'rose' }) {
  return (
    <div className={`stat stat-${tone}`}>
      <span className="stat-label">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

/* -------------------------------- Controls ------------------------------- */

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'soft' | 'ghost' | 'danger';
  full?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  small?: boolean;
};

export function Button({
  children, onClick, type = 'button', variant = 'primary',
  full, disabled, loading, icon, small,
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} ${full ? 'btn-full' : ''} ${small ? 'btn-small' : ''}`}
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? <span className="spinner spinner-light" /> : icon}
      {children}
    </button>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className || ''}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input select ${props.className || ''}`} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`input textarea ${props.className || ''}`} />;
}

export function SearchInput({ value, onChange, placeholder = 'Search…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="search">
      <span className="search-icon">⌕</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && <button onClick={() => onChange('')} aria-label="Clear search"><X size={15} /></button>}
    </div>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          className={value === o.value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({
  options, value, onChange, allLabel,
}: { options: T[]; value: T | ''; onChange: (v: T | '') => void; allLabel?: string }) {
  return (
    <div className="chips">
      {allLabel !== undefined && (
        <button className={`chip ${value === '' ? 'active' : ''}`} onClick={() => onChange('')}>{allLabel}</button>
      )}
      {options.map((o) => (
        <button key={o} className={`chip ${value === o ? 'active' : ''}`} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

/* --------------------------------- Sheet --------------------------------- */

export function Sheet({
  open, title, subtitle, onClose, children, footer,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* --------------------------------- States -------------------------------- */

export function Empty({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="note note-error">
      <XCircle size={18} />
      <span>{message}</span>
      {onRetry && <button onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function SuccessNote({ message }: { message: string }) {
  return (
    <div className="note note-success">
      <CheckCircle2 size={18} />
      <span>{message}</span>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="loading">
      <span className="spinner" />
      {label && <span>{label}</span>}
    </div>
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton-list">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" />)}
    </div>
  );
}

export function ListRow({
  icon, title, subtitle, meta, onClick, accent = 'green', right,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  meta?: string;
  onClick?: () => void;
  accent?: 'green' | 'amber' | 'blue' | 'violet' | 'rose';
  right?: ReactNode;
}) {
  const content = (
    <>
      {icon && <span className={`row-icon row-icon-${accent}`}>{icon}</span>}
      <span className="row-main">
        <span className="row-title">{title}</span>
        {subtitle && <span className="row-sub">{subtitle}</span>}
        {meta && <span className="row-meta">{meta}</span>}
      </span>
      {right || (onClick && <ChevronRight size={18} className="row-chevron" />)}
    </>
  );
  if (onClick) return <button className="list-row" onClick={onClick}>{content}</button>;
  return <div className="list-row">{content}</div>;
}

/* --------------------------------- Toasts -------------------------------- */

export function ToastHost({ toasts }: { toasts: { id: number; message: string; tone: 'ok' | 'err' }[] }) {
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.tone === 'ok' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
