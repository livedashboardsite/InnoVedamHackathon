import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  required,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-800"
      >
        {label}
        {required && <span className="ml-1 text-[#2563EB]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const enterpriseInputClass =
  'w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition focus:border-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#2563EB]/20 disabled:opacity-60';

interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
}

export function PasswordInput({ id, className = '', ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className={`${enterpriseInputClass} pr-10 ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

interface AlertBannerProps {
  variant: 'error' | 'success' | 'info';
  title?: string;
  message: string;
}

export function AlertBanner({ variant, title, message }: AlertBannerProps) {
  const styles = {
    error: {
      wrap: 'border-red-500/30 bg-red-500/10 text-red-200',
      icon: <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />,
    },
    success: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />,
    },
    info: {
      wrap: 'border-blue-500/30 bg-blue-500/10 text-blue-100',
      icon: <Info className="h-4 w-4 shrink-0 text-[#3B82F6] mt-0.5" />,
    },
  }[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${styles.wrap}`}
    >
      {styles.icon}
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold">{title}</div>}
        <div className="leading-relaxed">{message}</div>
      </div>
    </div>
  );
}

export function ToastContainer() {
  const { toast, dismissToast } = useAuth();
  if (!toast) return null;

  const isErr = toast.type === 'error';
  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm">
      <div
        role="status"
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md ${
          isErr
            ? 'border-red-200 bg-white/95 text-red-800'
            : 'border-emerald-200 bg-white/95 text-emerald-800'
        }`}
      >
        {isErr ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
        )}
        <span className="flex-1 font-medium">{toast.message}</span>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function FullPageLoader({ label = 'Loading Lumen...' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 px-4 text-slate-900">
      <div className="glass-surface flex h-11 w-11 items-center justify-center rounded-2xl">
        <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
      </div>
      <p className="text-sm font-medium text-[#94A3B8]">{label}</p>
    </div>
  );
}
