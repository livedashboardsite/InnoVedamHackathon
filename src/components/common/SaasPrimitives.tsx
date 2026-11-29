import {
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { AlertCircle, ChevronDown, ChevronRight, Info, X } from 'lucide-react';

export function GlassCard({
  children,
  className = '',
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`glass-surface rounded-2xl ${
        hover ? 'lumen-card-hover' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function GlassNavbar({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <header className={`glass-navbar sticky top-0 z-40 ${className}`}>
      {children}
    </header>
  );
}

export function GlassSidebar({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside className={`glass-sidebar ${className}`}>
      {children}
    </aside>
  );
}

export function GlassButton({
  variant = 'secondary',
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: ReactNode;
}) {
  const variantClass =
    variant === 'primary'
      ? 'lumen-btn-primary'
      : variant === 'ghost'
        ? 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.04] border border-transparent'
        : 'glass-btn';

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}

export function GlassInput({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 ${className}`}
      style={{
        background: 'rgba(255, 255, 255, 0.85)',
        border: '1px solid rgba(15, 23, 42, 0.12)',
        backdropFilter: 'blur(12px)',
      }}
    />
  );
}

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-3xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`glass-modal w-full ${maxWidth} max-h-[85vh] overflow-hidden rounded-2xl flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-4 px-5 py-4"
          style={{ borderBottom: '1px solid rgba(15, 23, 42, 0.09)' }}
        >
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs mt-0.5 text-slate-500">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="glass-btn rounded-lg p-1.5 text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'danger' | 'neutral';
}) {
  const styles: Record<string, { bg: string; color: string; border: string }> = {
    blue: {
      bg: 'rgba(37, 99, 235, 0.1)',
      color: '#1D4ED8',
      border: 'rgba(37, 99, 235, 0.25)',
    },
    emerald: {
      bg: 'rgba(16, 185, 129, 0.1)',
      color: '#047857',
      border: 'rgba(16, 185, 129, 0.25)',
    },
    amber: {
      bg: 'rgba(245, 158, 11, 0.12)',
      color: '#B45309',
      border: 'rgba(245, 158, 11, 0.28)',
    },
    danger: {
      bg: 'rgba(239, 68, 68, 0.1)',
      color: '#B91C1C',
      border: 'rgba(239, 68, 68, 0.25)',
    },
    neutral: {
      bg: 'rgba(15, 23, 42, 0.05)',
      color: '#475569',
      border: 'rgba(15, 23, 42, 0.1)',
    },
  };
  const s = styles[tone] ?? styles.neutral;
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-mono-data font-medium"
      style={{
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
      }}
    >
      {label}
    </span>
  );
}

export function FilterBar({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`glass-surface rounded-2xl p-4 flex flex-wrap items-end gap-3 ${className}`}
    >
      {children}
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your filters or search query.',
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="glass-surface rounded-2xl overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr
            className="text-[11px] font-mono-data uppercase tracking-wider text-slate-500"
            style={{
              background: 'rgba(241, 245, 249, 0.75)',
              borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
            }}
          >
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 font-medium ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70">
          {rows.map((row, idx) => (
            <tr
              key={rowKey(row, idx)}
              className="hover:bg-blue-50/40 transition"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 text-slate-700 ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'blue' | 'emerald' | 'amber' | 'danger' | 'neutral';
  badge?: string;
}

export function KpiCard({
  label,
  value,
  sublabel,
  accent = 'neutral',
  badge,
}: KpiCardProps) {
  const valueColor =
    accent === 'blue'
      ? '#3B82F6'
      : accent === 'emerald'
        ? '#34D399'
        : accent === 'amber'
          ? '#FBBF24'
          : accent === 'danger'
            ? '#F87171'
            : 'var(--text-primary)';

  return (
    <div
      className="glass-surface lumen-card-hover rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-xs font-mono-data uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          {label}
        </span>
        {badge && (
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-mono-data"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-electric)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
            }}
          >
            {badge}
          </span>
        )}
      </div>
      <div
        className="font-display text-2xl sm:text-3xl font-bold mt-2"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      {sublabel && (
        <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          {sublabel}
        </div>
      )}
    </div>
  );
}

interface AccordionSectionProps {
  title: string;
  description?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function AccordionSection({
  title,
  description,
  badge,
  defaultOpen = true,
  children,
}: AccordionSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="glass-surface rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer hover:bg-white/[0.03] transition"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              {title}
            </h2>
            {badge && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-mono-data"
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-electric)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                }}
              >
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {description}
            </p>
          )}
        </div>
        {open ? (
          <ChevronDown
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
        ) : (
          <ChevronRight
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
        )}
      </button>
      {open && (
        <div
          className="px-5 pb-5 pt-3"
          style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}
        >
          {children}
        </div>
      )}
    </section>
  );
}

export const Accordion = AccordionSection;

interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
}

export function GlassDropdown({
  id,
  label,
  value,
  onChange,
  options,
}: DropdownSelectProps) {
  return (
    <div className="min-w-[148px]">
      <label
        htmlFor={id}
        className="block text-[11px] font-mono-data uppercase tracking-wider mb-1"
        style={{ color: 'var(--text-muted)' }}
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl px-3 py-2 text-xs font-medium transition focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
        style={{
          background: 'rgba(255, 255, 255, 0.85)',
          color: 'var(--text-primary)',
          border: '1px solid rgba(15, 23, 42, 0.12)',
          backdropFilter: 'blur(12px)',
        }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-white text-slate-900">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export const DropdownSelect = GlassDropdown;

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="glass-surface rounded-2xl p-8 text-center space-y-2">
      <Info
        className="h-6 w-6 mx-auto"
        style={{ color: 'var(--accent-electric)' }}
      />
      <div className="font-display text-base font-semibold">{title}</div>
      <p
        className="text-xs max-w-md mx-auto"
        style={{ color: 'var(--text-muted)' }}
      >
        {description}
      </p>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl px-4 py-3 text-xs flex items-center gap-2 backdrop-blur-md"
      style={{
        background: 'var(--danger-soft)',
        color: 'var(--danger)',
        border: '1px solid rgba(248, 113, 113, 0.35)',
      }}
    >
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div key={idx} className="lumen-skeleton h-24 rounded-2xl" />
        ))}
      </div>
      <div className="lumen-skeleton h-48 rounded-2xl" />
    </div>
  );
}
