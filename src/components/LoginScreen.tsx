import { useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  GitBranch,
  Layers,
  Moon,
  Sun,
  UserCheck,
  Zap,
} from 'lucide-react';
import { LandingLiveSandbox } from './LandingLiveSandbox';

interface LoginScreenProps {
  onSelectRole: (role: 'employee' | 'organisation') => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const STACK_LAYERS = [
  { color: '#03195b', textColor: '#cbe7fd', label: '01 • Ingest Shuffled Logs', metric: 'P1–P2' },
  { color: '#0b2cb1', textColor: '#e0f0ff', label: '02 • Dynamic SOP Routes', metric: 'P3–P5' },
  { color: '#1951fc', textColor: '#ffffff', label: '03 • 5% Deviation Verdicts', metric: 'Harmful / Beneficial' },
  { color: '#3781fc', textColor: '#ffffff', label: '04 • Wait & What-If Engine', metric: 'Live Formula' },
  { color: '#cbe7fd', textColor: '#03195b', label: '05 • Before It Breaks', metric: 'R1–R5 Graph' },
];

export function LoginScreen({ onSelectRole, theme, onToggleTheme }: LoginScreenProps) {
  const prefersReduced = useReducedMotion();
  const [activeLayer, setActiveLayer] = useState(2);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col">
      {/* Top Scroll Progress Rail */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[3px] origin-left"
        style={{
          scaleX: prefersReduced ? 0 : smoothProgress,
          background: 'linear-gradient(90deg, #0b2cb1, #1951fc, #3781fc, #cbe7fd)',
        }}
      />

      {/* Smooth Ambient Obsidian-Cobalt Glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed -inset-32 opacity-55 z-0"
        style={{
          background:
            'radial-gradient(circle at 22% 24%, rgba(25, 81, 252, 0.34), transparent 45%), radial-gradient(circle at 78% 36%, rgba(55, 129, 252, 0.24), transparent 46%)',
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
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Compact Topbar */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl"
        style={{
          background: 'color-mix(in srgb, var(--bg-canvas) 80%, transparent)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: '#1951fc', boxShadow: '0 0 12px #3781fc' }}
            />
            <span className="font-display text-lg font-semibold tracking-tight">
              Unwritten Process
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            <a href="#interactive-sandbox" className="hover:underline">Live Sandbox</a>
            <a href="#capabilities" className="hover:underline">Engine</a>
            <a href="#role-switch" className="hover:underline">Workspace</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <a
              href="#role-switch"
              className="cobalt-pill-btn inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              <span>Launch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Clean, Low-Text Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="lg:col-span-6 space-y-6"
            >
              <span
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-mono-data"
                style={{
                  background: 'var(--blue-soft)',
                  color: 'var(--azure-bright)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                Client-Side &bull; SheetJS &bull; Zero Backend
              </span>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.06] tracking-tight">
                See the <span className="cobalt-gradient-text">unwritten process.</span>
              </h1>

              <p className="text-base sm:text-lg max-w-md" style={{ color: 'var(--text-secondary)' }}>
                Drop an Excel workbook to reconstruct shuffled logs, surface hidden bottlenecks, and map blast radius.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  onClick={() => onSelectRole('organisation')}
                  whileHover={prefersReduced ? undefined : { scale: 1.03 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="cobalt-pill-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => onSelectRole('employee')}
                  whileHover={prefersReduced ? undefined : { scale: 1.03 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Sign In</span>
                </motion.button>
              </div>
            </motion.div>

            {/* Smooth Volumetric Cobalt Glass Pill Stack (Zero Overlap Glitch) */}
            <div className="lg:col-span-6">
              <div className="mx-auto max-w-md space-y-2.5">
                {STACK_LAYERS.map((layer, idx) => {
                  const isFocused = idx === activeLayer;
                  return (
                    <motion.button
                      key={layer.label}
                      type="button"
                      onClick={() => setActiveLayer(idx)}
                      initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        x: isFocused ? -8 : 0,
                      }}
                      transition={{
                        opacity: { duration: 0.35, delay: idx * 0.06 },
                        x: { type: 'spring', stiffness: 280, damping: 26 },
                      }}
                      whileHover={prefersReduced ? undefined : { x: -10 }}
                      className="relative w-full text-left rounded-full px-6 py-4 cursor-pointer flex items-center justify-between gap-3 overflow-hidden"
                      style={{
                        background: `linear-gradient(180deg, ${layer.color} 0%, ${layer.color}eb 100%)`,
                        color: layer.textColor,
                        border: isFocused
                          ? '1px solid rgba(203, 231, 253, 0.72)'
                          : '1px solid rgba(203, 231, 253, 0.32)',
                        boxShadow: isFocused
                          ? '0 14px 32px -8px rgba(25, 81, 252, 0.65), inset 0 2px 6px rgba(255,255,255,0.45)'
                          : '0 8px 20px -8px rgba(0, 0, 0, 0.5), inset 0 1px 3px rgba(255,255,255,0.22)',
                      }}
                    >
                      <span className="text-xs sm:text-sm font-semibold">{layer.label}</span>
                      <span className="font-mono-data text-[11px] opacity-90 shrink-0">{layer.metric}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Live Interactive Sandbox */}
        <section id="interactive-sandbox" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <LandingLiveSandbox />
        </section>

        {/* Minimal 4-Card Capabilities Strip */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Layers, title: 'P1–P5 Pairing', desc: 'Sort shuffled logs into exact timelines.' },
              { icon: Activity, title: '5% Verdicts', desc: 'Harmful, Beneficial, or Needs review.' },
              { icon: GitBranch, title: 'SOP Process Map', desc: 'Blue SOP edges vs. red deviations.' },
              { icon: Zap, title: 'Before It Breaks', desc: 'Cycle-safe R1–R5 blast radius.' },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: prefersReduced ? 0 : idx * 0.05 }}
                  whileHover={prefersReduced ? undefined : { y: -3 }}
                  className="cobalt-glass-card rounded-2xl p-5"
                >
                  <div
                    className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl"
                    style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-base font-semibold mb-1">{item.title}</h3>
                  <p className="text-xs m-0" style={{ color: 'var(--text-secondary)' }}>
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Role Switch Cards */}
        <section id="role-switch" className="mx-auto max-w-5xl px-4 pt-4 pb-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <motion.button
              type="button"
              onClick={() => onSelectRole('employee')}
              whileHover={prefersReduced ? undefined : { y: -4 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="cobalt-glass-card group text-left rounded-3xl p-7 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{ background: 'linear-gradient(135deg, #0b2cb1, #3781fc)', color: '#ffffff' }}
                >
                  <UserCheck className="h-5 w-5" />
                </div>
                <span className="font-mono-data text-xs px-3 py-1 rounded-full" style={{ background: 'var(--bg-subtle)', color: 'var(--azure-bright)' }}>
                  Case Stepper
                </span>
              </div>
              <h2 className="font-display text-2xl font-semibold mb-1.5">Employee</h2>
              <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                Track live steps, wait times, and next-up teams for any case.
              </p>
              <span className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--azure-bright)' }}>
                Enter Employee View
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              onClick={() => onSelectRole('organisation')}
              whileHover={prefersReduced ? undefined : { y: -4 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="cobalt-glass-card group text-left rounded-3xl p-7 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{ background: 'linear-gradient(135deg, #03195b, #1951fc)', color: '#cbe7fd' }}
                >
                  <Building2 className="h-5 w-5" />
                </div>
                <span className="font-mono-data text-xs px-3 py-1 rounded-full" style={{ background: 'var(--bg-subtle)', color: 'var(--ice-glow)' }}>
                  4 Departments
                </span>
              </div>
              <h2 className="font-display text-2xl font-semibold mb-1.5">Organisation</h2>
              <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                Upload `.xlsx` logs, inspect SOP maps, bottlenecks, and blast radius.
              </p>
              <span className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--ice-glow)' }}>
                Enter Organisation View
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </motion.button>
          </div>

          <p className="mt-6 text-center font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
            Demo role switch, not real authentication.
          </p>
        </section>
      </main>
    </div>
  );
}
