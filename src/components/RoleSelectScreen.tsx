import { motion, useReducedMotion } from 'framer-motion';
import {
  User,
  UserCog,
  Monitor,
  ShieldCheck,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';

export type AppRole = 'employee' | 'hr' | 'it' | 'admin';

interface RoleSelectScreenProps {
  userName: string;
  orgName: string;
  onSelectRole: (role: AppRole) => void;
  onBack: () => void;
}

const ROLES: {
  key: AppRole;
  label: string;
  desc: string;
  icon: typeof User;
  gradient: string;
}[] = [
  {
    key: 'employee',
    label: 'Employee',
    desc: 'Manage your tasks, onboarding and support.',
    icon: User,
    gradient: 'linear-gradient(135deg, #0b2cb1, #3781fc)',
  },
  {
    key: 'hr',
    label: 'HR Manager',
    desc: 'Handle onboarding, leave and compliance flows.',
    icon: UserCog,
    gradient: 'linear-gradient(135deg, #03195b, #1951fc)',
  },
  {
    key: 'it',
    label: 'IT Manager',
    desc: 'Manage IT tickets and incidents.',
    icon: Monitor,
    gradient: 'linear-gradient(135deg, #1951fc, #3781fc)',
  },
  {
    key: 'admin',
    label: 'Admin',
    desc: 'Organization-wide control and process intelligence.',
    icon: ShieldCheck,
    gradient: 'linear-gradient(135deg, #0b2cb1, #1951fc)',
  },
];

export function RoleSelectScreen({
  userName,
  orgName,
  onSelectRole,
  onBack,
}: RoleSelectScreenProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Ambient glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed -inset-32 opacity-40 z-0"
        style={{
          background:
            'radial-gradient(circle at 50% 30%, rgba(25, 81, 252, 0.3), transparent 55%)',
        }}
        animate={prefersReduced ? undefined : { scale: [1, 1.04, 1] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-12 sm:px-6">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-3xl space-y-8"
        >
          {/* Header */}
          <div className="text-center space-y-3">
            <div
              className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium mx-auto"
              style={{
                background: 'var(--blue-soft)',
                color: 'var(--cobalt-electric)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <CheckCircle className="h-3 w-3" />
              {orgName}
            </div>

            <h1
              className="font-display text-3xl sm:text-4xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Choose your role
            </h1>
            <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              Welcome, <strong>{userName}</strong>. We'll tailor your experience based on your role.
            </p>
          </div>

          {/* Role cards grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            {ROLES.map((r, idx) => {
              const Icon = r.icon;
              return (
                <motion.button
                  key={r.key}
                  type="button"
                  onClick={() => onSelectRole(r.key)}
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    delay: prefersReduced ? 0 : idx * 0.08,
                  }}
                  whileHover={prefersReduced ? undefined : { y: -4, scale: 1.015 }}
                  className="cobalt-glass-card group text-left rounded-2xl p-6 cursor-pointer"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: r.gradient, color: '#ffffff' }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3
                      className="font-display text-lg font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {r.label}
                    </h3>
                  </div>
                  <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                    {r.desc}
                  </p>
                  <span
                    className="inline-flex items-center gap-1.5 text-sm font-medium"
                    style={{ color: 'var(--cobalt-electric)' }}
                  >
                    Get Started
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Back link */}
          <div className="text-center">
            <button
              type="button"
              onClick={onBack}
              className="text-sm font-medium cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              ← Back to sign in
            </button>
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-4 text-center">
        <p className="font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
          InnoVedam 2026 • Enterprise Platform&nbsp;&nbsp;&nbsp;&nbsp;Demo mode — role switch only
        </p>
      </footer>
    </div>
  );
}

export default RoleSelectScreen;
