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
        {required && <span className="ml-1 text-violet-600">*</span>}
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
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition focus:border-violet-600 focus:outline-none focus:ring-3 focus:ring-violet-600/15 disabled:bg-slate-50 disabled:text-slate-500';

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
      wrap: 'border-red-200 bg-red-50 text-red-800',
      icon: <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />,
    },
    success: {
      wrap: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />,
    },
    info: {
      wrap: 'border-violet-200 bg-violet-50 text-violet-900',
      icon: <Info className="h-4 w-4 shrink-0 text-violet-600 mt-0.5" />,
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

  const isSuccess = toast.type === 'success';
  return (
    <div className="fixed right-4 top-4 z-50 max-w-sm">
      <div
        role="status"
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${
          isSuccess
            ? 'border-emerald-200 bg-white text-slate-900'
            : 'border-red-200 bg-white text-slate-900'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
        ) : (
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
        )}
        <p className="text-sm font-medium text-slate-800">{toast.message}</p>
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

export function FullPageLoader({ label = 'Verifying session...' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 px-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 border border-violet-200">
        <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
      </div>
      <p className="text-sm font-medium text-slate-700">{label}</p>
    </div>
  );
}
