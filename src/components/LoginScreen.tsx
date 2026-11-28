import { motion, useReducedMotion } from 'framer-motion';
import { Building2, Moon, Sun, UserCheck, ArrowRight, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  onSelectRole: (role: 'employee' | 'organisation') => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function LoginScreen({ onSelectRole, theme, onToggleTheme }: LoginScreenProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col justify-between px-4 py-8 sm:px-8">
      {/* Drifting gradient background */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-40 opacity-50"
        style={{
          background:
            'radial-gradient(circle at 22% 28%, var(--teal-glow), transparent 44%), radial-gradient(circle at 78% 72%, var(--amber-soft), transparent 46%)',
        }}
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 32, -22, 0],
                y: [0, -24, 18, 0],
                scale: [1, 1.05, 0.98, 1],
              }
        }
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Header */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{ background: 'var(--teal-primary)', boxShadow: '0 0 12px var(--teal-primary)' }}
          />
          <span className="font-mono-data text-sm font-semibold tracking-tight">
            UNWRITTEN PROCESS
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition cursor-pointer"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>

      {/* Main content */}
      <div className="relative z-10 mx-auto my-auto w-full max-w-4xl py-10">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="text-center mb-10"
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono-data mb-4"
            style={{
              background: 'var(--teal-soft)',
              color: 'var(--teal-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Client-Side Process Intelligence &bull; SheetJS + Pure TS
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight mb-4">
            See how work actually happens.
          </h1>
          <p
            className="mx-auto max-w-2xl text-base sm:text-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            Reconstruct shuffled operational logs, compare execution against dynamic SOP routes,
            isolate harmful deviations from authorized fast paths, and map blast radius before a change breaks production.
          </p>
        </motion.div>

        {/* Staggered role cards */}
        <motion.div
          className="grid gap-6 md:grid-cols-2"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: prefersReduced ? 0 : 0.12 } },
          }}
        >
          <motion.button
            type="button"
            onClick={() => onSelectRole('employee')}
            variants={{
              hidden: { opacity: 0, y: 26 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
            }}
            whileHover={prefersReduced ? undefined : { y: -4 }}
            className="group text-left rounded-2xl p-7 transition cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center justify-between mb-5">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl"
                style={{ background: 'var(--teal-soft)', color: 'var(--teal-primary)' }}
              >
                <UserCheck className="h-6 w-6" />
              </div>
              <span
                className="font-mono-data text-xs px-2.5 py-1 rounded-full"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                Case Tracker
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold mb-2">Employee</h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
              Pick any operational case to follow its animated live stepper—done stages with wait &amp; work times,
              pulsing active step, pending SOP teams, and cycle comparison.
            </p>
            <div
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--teal-primary)' }}
            >
              <span>Enter Employee Workspace</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => onSelectRole('organisation')}
            variants={{
              hidden: { opacity: 0, y: 26 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
            }}
            whileHover={prefersReduced ? undefined : { y: -4 }}
            className="group text-left rounded-2xl p-7 transition cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center justify-between mb-5">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl"
                style={{ background: 'var(--amber-soft)', color: 'var(--amber-accent)' }}
              >
                <Building2 className="h-6 w-6" />
              </div>
              <span
                className="font-mono-data text-xs px-2.5 py-1 rounded-full"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                4 Departments + Dependency Graph
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold mb-2">Organisation</h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
              Load Excel workbooks across Employee Onboarding, IT Incident, Procure to Pay, and Before It Breaks.
              Inspect SOP conformance maps, bottlenecks, 5%-threshold verdicts, and What-If simulations.
            </p>
            <div
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--amber-accent)' }}
            >
              <span>Enter Organisation Intelligence</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </motion.button>
        </motion.div>

        <p
          className="mt-6 text-center font-mono-data text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          Demo role switch, not real authentication. All data is synthetic and processed locally in your browser.
        </p>
      </div>

      <div
        className="relative z-10 mx-auto w-full max-w-5xl text-center text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        Unwritten Process &bull; 100% Client-Side &bull; SheetJS + React + Framer Motion
      </div>
    </div>
  );
}
