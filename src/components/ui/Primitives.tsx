import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'sun' | 'danger';
  size?: 'md' | 'lg' | 'sm';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer';

  const sizes = {
    sm: 'min-h-[40px] px-3.5 py-2 text-sm',
    md: 'min-h-[44px] px-4 py-2.5 text-sm',
    lg: 'min-h-[52px] px-6 py-3.5 text-base',
  };

  const variants = {
    primary:
      'bg-[var(--steady-accent)] text-[var(--steady-accent-fg)] hover:opacity-90 active:opacity-85',
    sun:
      'bg-[var(--steady-sun)] text-[#16120c] hover:opacity-90 active:opacity-85',
    secondary:
      'bg-[var(--steady-surface-muted)] text-[var(--steady-text)] hover:opacity-90',
    outline:
      'border border-[var(--steady-border)] bg-transparent text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]',
    ghost:
      'bg-transparent text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)]',
    danger:
      'bg-[var(--steady-danger)] text-white hover:opacity-90',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  muted?: boolean;
}

export function Card({ muted = false, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--steady-border)] ${
        muted ? 'bg-[var(--steady-surface-muted)]' : 'bg-[var(--steady-surface)]'
      } p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="steady-modal-title"
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-surface)] p-5 sm:p-6 shadow-xl pb-safe`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0">
            <h2
              id="steady-modal-title"
              className="font-serif-display text-xl font-semibold text-[var(--steady-text)] text-balance"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm text-[var(--steady-text-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--steady-text-muted)] hover:text-[var(--steady-text)] hover:bg-[var(--steady-surface-muted)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface FieldLabelProps {
  htmlFor: string;
  children: React.ReactNode;
}

export function FieldLabel({ htmlFor, children }: FieldLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-[var(--steady-text)] mb-1.5"
    >
      {children}
    </label>
  );
}

export function TextInput({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full min-h-[44px] rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 py-2.5 text-base text-[var(--steady-text)] placeholder:text-[var(--steady-text-muted)]/70 ${className}`}
      {...props}
    />
  );
}

export function TextArea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-xl border border-[var(--steady-border)] bg-[var(--steady-bg)] px-3.5 py-2.5 text-base text-[var(--steady-text)] placeholder:text-[var(--steady-text-muted)]/70 leading-relaxed ${className}`}
      {...props}
    />
  );
}
