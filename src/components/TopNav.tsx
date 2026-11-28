import { motion, useReducedMotion } from 'framer-motion';
import { FlaskConical, LogOut, Moon, Sun } from 'lucide-react';

interface TopNavProps {
  role: 'employee' | 'organisation';
  theme: 'dark' | 'light';
  showSelfTest: boolean;
  onToggleTheme: () => void;
  onToggleSelfTest: () => void;
  onSignOut: () => void;
}

export function TopNav({
  role,
  theme,
  showSelfTest,
  onToggleTheme,
  onToggleSelfTest,
  onSignOut,
}: TopNavProps) {
  const prefersReduced = useReducedMotion();

  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center">
            <motion.span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{
                background: 'var(--cobalt-electric)',
                boxShadow: '0 0 12px var(--azure-bright)',
              }}
              animate={prefersReduced ? undefined : { scale: [1, 1.35, 1], opacity: [1, 0.7, 1] }}
              transition={{ duration: 2.2, repeat: Infinity }}
            />
          </div>
          <span className="font-display text-lg font-semibold tracking-tight">
            Unwritten Process
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-mono-data capitalize"
            style={{
              background: role === 'organisation' ? 'var(--blue-soft)' : 'var(--bg-subtle)',
              color: 'var(--azure-bright)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {role} view
          </span>
          <span
            className="hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-mono-data"
            style={{
              background: 'rgba(203, 231, 253, 0.08)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            LIVE CLIENT ENGINE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSelfTest}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
            style={{
              background: showSelfTest
                ? 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)'
                : 'var(--bg-surface)',
              color: showSelfTest ? '#ffffff' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>{showSelfTest ? 'Back to Workspace' : 'Self-Test'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
