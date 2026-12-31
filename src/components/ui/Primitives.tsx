import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from '../../utils/format';
import { useSpiceMillStore } from '../../store/useSpiceMillStore';

export type BadgeTone =
  | 'neutral'
  | 'saffron'
  | 'burgundy'
  | 'emerald'
  | 'red'
  | 'blue'
  | 'amber';

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: 'bg-ivory-200 text-stone-700 border-ivory-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  saffron: 'bg-saffron-100 text-saffron-800 border-saffron-200 dark:bg-saffron-900/40 dark:text-saffron-300 dark:border-saffron-800',
  burgundy: 'bg-burgundy-100 text-burgundy-800 border-burgundy-200 dark:bg-burgundy-900/40 dark:text-burgundy-200 dark:border-burgundy-800',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  red: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  blue: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border whitespace-nowrap',
        TONE_MAP[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'approved':
    case 'available':
    case 'accepted':
    case 'completed':
    case 'delivered':
    case 'paid':
    case 'clear':
      return 'emerald';
    case 'pending_review':
    case 'pending':
    case 'awaiting_qa':
    case 'partially_paid':
    case 'in_record':
    case 'confirmed':
    case 'partial_accept':
      return 'saffron';
    case 'allocated':
    case 'packaged':
    case 'dispatched':
    case 'material_issued':
    case 'posted':
      return 'blue';
    case 'hold':
    case 'expired':
    case 'rejected':
    case 'overdue':
    case 'returned':
    case 'cancelled':
    case 'void':
      return 'red';
    case 'superseded':
    case 'archived':
    case 'depleted':
    case 'draft':
    case 'planned':
    default:
      return 'neutral';
  }
}

export function prettyStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-burgundy-800 text-ivory-50 hover:bg-burgundy-700 border border-burgundy-800 shadow-xs disabled:opacity-50',
    secondary: 'bg-saffron-500 text-white hover:bg-saffron-600 border border-saffron-500 shadow-xs disabled:opacity-50',
    outline: 'bg-white dark:bg-[#241b20] text-stone-800 dark:text-ivory-100 border border-ivory-300 dark:border-stone-700 hover:bg-ivory-100 dark:hover:bg-stone-800 disabled:opacity-50',
    ghost: 'bg-transparent text-stone-700 dark:text-stone-300 hover:bg-ivory-200/70 dark:hover:bg-stone-800 border border-transparent disabled:opacity-50',
    danger: 'bg-red-700 text-white hover:bg-red-800 border border-red-700 disabled:opacity-50',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-3.5 py-2 text-sm rounded-lg gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-lg gap-2',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-500',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-stone-500 dark:text-stone-400">{hint}</p>}
      {error && <p className="text-[11px] text-red-600 dark:text-red-400 font-medium">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full rounded-lg border border-ivory-300 dark:border-stone-700 bg-white dark:bg-[#191316] px-3 py-2 text-sm text-stone-900 dark:text-ivory-50 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-saffron-500/40 focus:border-saffron-500';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn('w-full bg-white dark:bg-[#20181c] border border-ivory-300 dark:border-stone-700 rounded-2xl shadow-xl flex flex-col max-h-[90vh]', maxW)}>
        <div className="flex items-start justify-between px-5 py-4 border-b border-ivory-200 dark:border-stone-800">
          <div>
            <h2 className="text-base font-semibold text-burgundy-900 dark:text-ivory-50">{title}</h2>
            {subtitle && <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-stone-500 hover:bg-ivory-200 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-ivory-200 dark:border-stone-800 flex items-center justify-end gap-2 bg-ivory-50 dark:bg-[#191316] rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone-700 dark:text-stone-300">{description}</p>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="spice-card p-10 text-center flex flex-col items-center justify-center gap-2">
      <div className="w-11 h-11 rounded-full bg-saffron-100 dark:bg-saffron-900/30 text-saffron-700 dark:text-saffron-300 flex items-center justify-center mb-1">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-stone-900 dark:text-ivory-100">{title}</h3>
      <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-burgundy-900 dark:text-ivory-50 font-display">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ToastContainer() {
  const toasts = useSpiceMillStore((s) => s.toasts);
  const dismissToast = useSpiceMillStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;

  const iconMap = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
    error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="w-4 h-4 text-saffron-600 shrink-0 mt-0.5" />,
    info: <Info className="w-4 h-4 text-burgundy-600 shrink-0 mt-0.5" />,
  };

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="bg-white dark:bg-[#241b20] border border-ivory-300 dark:border-stone-700 rounded-xl shadow-lg p-3 flex items-start gap-2.5"
        >
          {iconMap[t.type]}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-stone-900 dark:text-ivory-50">{t.title}</p>
            {t.description && (
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">{t.description}</p>
            )}
          </div>
          <button
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
