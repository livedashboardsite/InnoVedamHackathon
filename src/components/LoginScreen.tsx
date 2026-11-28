import { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  GitBranch,
  Layers,
  Moon,
  ShieldCheck,
  Sparkles,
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
  {
    color: '#03195b',
    glow: 'rgba(3, 25, 91, 0.75)',
    textColor: '#cbe7fd',
    label: '01 • Shuffled Event Ingestion',
    metric: 'P1–P2 Pairing',
    detail: 'Parses shuffled Excel Event_Log sheets via SheetJS and pairs Start/Complete by case_id + step_instance.',
  },
  {
    color: '#0b2cb1',
    glow: 'rgba(11, 44, 177, 0.78)',
    textColor: '#e0f0ff',
    label: '02 • Dynamic SOP Conformance',
    metric: 'P3–P5 Engine',
    detail: 'Reads Standard and Alternative routes straight from your SOP sheet—zero hardcoded step names.',
  },
  {
    color: '#1951fc',
    glow: 'rgba(25, 81, 252, 0.8)',
    textColor: '#ffffff',
    label: '03 • Deviation & 5% Verdict',
    metric: 'Harmful / Beneficial',
    detail: 'Scores cycle deltas against a transparent 5% threshold while keeping Missing Control & Unauthorized Routes rule-based Harmful.',
  },
  {
    color: '#3781fc',
    glow: 'rgba(55, 129, 252, 0.8)',
    textColor: '#ffffff',
    label: '04 • Wait & What-If Simulator',
    metric: 'Formula + Assumption',
    detail: 'Reveals exact queue bottlenecks by activity, department, and actor with live wait-reduction math.',
  },
  {
    color: '#cbe7fd',
    glow: 'rgba(203, 231, 253, 0.88)',
    textColor: '#03195b',
    label: '05 • Before It Breaks Graph',
    metric: 'R1–R5 Blast Radius',
    detail: 'Propagates provider-to-consumer contract risk across cycles with telemetry evidence and prioritized test plans.',
  },
];

const LIVE_TICKER_EVENTS = [
  { id: 'ONB-1005', text: 'Internal Transfer Fast-Track • Approved • -42% cycle', tag: 'Beneficial', color: '#34d399' },
  { id: 'ONB-1003', text: 'Manager Approval → Manager Approval • +65m wait', tag: 'Repeat approval', color: '#fbbf24' },
  { id: 'INC-504', text: 'Resolve → Close • Verify Recovery omitted', tag: 'Missing control', color: '#f87171' },
  { id: 'CMP-AUTH', text: 'Auth incompatible → Edge Gateway → Order Orchestrator', tag: 'High Risk', color: '#3781fc' },
];

export function LoginScreen({ onSelectRole, theme, onToggleTheme }: LoginScreenProps) {
  const prefersReduced = useReducedMotion();
  const [tickerIdx, setTickerIdx] = useState(0);
  const [activeLayer, setActiveLayer] = useState(2);

  // Scroll progress bar at top of SaaS landing page
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });

  // Cursor-reactive cobalt spotlight + 3D tilt values
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(30);
  const smoothX = useSpring(mouseX, { stiffness: 90, damping: 22 });
  const smoothY = useSpring(mouseY, { stiffness: 90, damping: 22 });
  const spotlightBg = useMotionTemplate`radial-gradient(650px circle at ${smoothX}% ${smoothY}%, rgba(25, 81, 252, 0.22), transparent 65%)`;

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const smoothTiltX = useSpring(tiltX, { stiffness: 140, damping: 20 });
  const smoothTiltY = useSpring(tiltY, { stiffness: 140, damping: 20 });

  useEffect(() => {
    if (prefersReduced) return;
    const timer = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % LIVE_TICKER_EVENTS.length);
    }, 2600);
    return () => clearInterval(timer);
  }, [prefersReduced]);

  const currentTicker = LIVE_TICKER_EVENTS[tickerIdx];
  const selectedLayerInfo = STACK_LAYERS[activeLayer];

  return (
    <div
      className="relative min-h-screen overflow-hidden flex flex-col"
      onMouseMove={(e) => {
        if (prefersReduced) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX.set(((e.clientX - rect.left) / rect.width) * 100);
        mouseY.set(((e.clientY - rect.top) / rect.height) * 100);
      }}
    >
      {/* Top Scroll Progress Indicator */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[3px] origin-left"
        style={{
          scaleX: prefersReduced ? 0 : smoothProgress,
          background: 'linear-gradient(90deg, #0b2cb1, #1951fc, #3781fc, #cbe7fd)',
        }}
      />

      {/* Interactive Cursor Spotlight */}
      {!prefersReduced && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{ background: spotlightBg }}
        />
      )}

      {/* Drifting Obsidian-to-Cobalt Ambient Mesh */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed -inset-40 opacity-60 z-0"
        style={{
          background:
            'radial-gradient(circle at 20% 22%, rgba(25, 81, 252, 0.34), transparent 44%), radial-gradient(circle at 80% 35%, rgba(55, 129, 252, 0.25), transparent 46%), radial-gradient(circle at 50% 88%, rgba(11, 44, 177, 0.28), transparent 48%)',
        }}
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 36, -24, 0],
                y: [0, -28, 22, 0],
                scale: [1, 1.06, 0.97, 1],
              }
        }
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* SaaS Topbar */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl"
        style={{
          background: 'color-mix(in srgb, var(--bg-canvas) 78%, transparent)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <motion.span
              className="inline-block h-3 w-3 rounded-full"
              style={{ background: '#1951fc', boxShadow: '0 0 14px #3781fc' }}
              animate={prefersReduced ? undefined : { scale: [1, 1.35, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="font-display text-lg font-semibold tracking-tight">
              Unwritten Process
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            <a href="#live-architecture" className="hover:underline">Architecture</a>
            <a href="#interactive-sandbox" className="hover:underline">Live Sandbox</a>
            <a href="#capabilities" className="hover:underline">Capabilities</a>
            <a href="#role-switch" className="hover:underline">Launch</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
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
              className="cobalt-pill-btn inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition"
            >
              <span>Open App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Main SaaS Content */}
      <main className="relative z-10 flex-1">
        {/* Hero + 3D Interactive Cobalt Stack */}
        <section id="live-architecture" className="mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Copy */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7"
            >
              <div
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-mono-data mb-5"
                style={{
                  background: 'var(--blue-soft)',
                  color: 'var(--azure-bright)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>100% Client-Side &bull; SheetJS Excel Engine &bull; Zero Backend</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight mb-5">
                Paper SOPs hide reality.{' '}
                <span className="cobalt-gradient-text">Watch the unwritten process surface.</span>
              </h1>

              <p className="text-base sm:text-lg max-w-xl mb-7" style={{ color: 'var(--text-secondary)' }}>
                Drop any operational <code>.xlsx</code> workbook into your browser. Reconstruct shuffled logs,
                score harmful vs. beneficial deviations with a transparent 5% threshold, and map service blast
                radius before a change breaks production.
              </p>

              {/* Live Animated Telemetry Ticker */}
              <div className="cobalt-glass-card rounded-2xl p-3.5 mb-7 max-w-xl">
                <div className="flex items-center justify-between text-[11px] font-mono-data mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <motion.span
                      className="h-2 w-2 rounded-full"
                      style={{ background: '#3781fc' }}
                      animate={prefersReduced ? undefined : { opacity: [1, 0.25, 1] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                    />
                    LIVE TELEMETRY STREAM
                  </span>
                  <span>Observed in browser</span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentTicker.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.28 }}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data"
                  >
                    <span>
                      <strong style={{ color: 'var(--ice-glow)' }}>{currentTicker.id}</strong> &bull;{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>{currentTicker.text}</span>
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 font-semibold"
                      style={{
                        background: 'rgba(255,255,255,0.08)',
                        color: currentTicker.color,
                      }}
                    >
                      {currentTicker.tag}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  onClick={() => onSelectRole('organisation')}
                  whileHover={prefersReduced ? undefined : { scale: 1.03 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="cobalt-pill-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition cursor-pointer"
                >
                  <span>Launch Organisation Console</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => onSelectRole('employee')}
                  whileHover={prefersReduced ? undefined : { scale: 1.03 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Track a Case (Employee)</span>
                </motion.button>
              </div>
            </motion.div>

            {/* 3D Tilt Volumetric Cobalt Glass Pill Stack */}
            <div className="lg:col-span-5">
              <motion.div
                className="relative mx-auto max-w-md py-4"
                style={
                  prefersReduced
                    ? undefined
                    : {
                        rotateX: smoothTiltX,
                        rotateY: smoothTiltY,
                        transformPerspective: 900,
                      }
                }
                onMouseMove={(e) => {
                  if (prefersReduced) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const px = (e.clientX - rect.left) / rect.width - 0.5;
                  const py = (e.clientY - rect.top) / rect.height - 0.5;
                  tiltY.set(px * 12);
                  tiltX.set(-py * 10);
                }}
                onMouseLeave={() => {
                  tiltX.set(0);
                  tiltY.set(0);
                }}
              >
                <div className="space-y-[-14px]">
                  {STACK_LAYERS.map((layer, idx) => {
                    const isFocused = idx === activeLayer;
                    return (
                      <motion.button
                        key={layer.label}
                        type="button"
                        onClick={() => setActiveLayer(idx)}
                        initial={prefersReduced ? false : { opacity: 0, x: 24 }}
                        animate={
                          prefersReduced
                            ? { opacity: 1, x: 0 }
                            : {
                                opacity: 1,
                                x: isFocused ? -10 : 0,
                                scale: isFocused ? 1.035 : 1,
                              }
                        }
                        transition={{ duration: 0.4, delay: prefersReduced ? 0 : idx * 0.07 }}
                        whileHover={prefersReduced ? undefined : { scale: 1.045, x: -12 }}
                        className="relative w-full text-left rounded-full px-6 py-5 transition cursor-pointer flex items-center justify-between gap-3 overflow-hidden"
                        style={{
                          zIndex: isFocused ? 20 : idx + 1,
                          background: `linear-gradient(180deg, ${layer.color} 0%, ${layer.color}ee 100%)`,
                          color: layer.textColor,
                          border: '1px solid rgba(203, 231, 253, 0.52)',
                          boxShadow: isFocused
                            ? `0 20px 44px -8px ${layer.glow}, inset 0 2px 6px rgba(255,255,255,0.5)`
                            : `0 12px 28px -10px rgba(0, 0, 0, 0.65), inset 0 2px 4px rgba(255,255,255,0.28)`,
                        }}
                      >
                        {/* Specular highlight sheen */}
                        {isFocused && !prefersReduced && (
                          <motion.span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12"
                            style={{
                              background:
                                'linear-gradient(90deg, transparent, rgba(255,255,255,0.34), transparent)',
                            }}
                            initial={{ left: '-30%' }}
                            animate={{ left: '120%' }}
                            transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.8 }}
                          />
                        )}
                        <span className="relative z-10 text-xs sm:text-sm font-semibold tracking-tight">
                          {layer.label}
                        </span>
                        <span className="relative z-10 font-mono-data text-[11px] opacity-90 shrink-0">
                          {layer.metric}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Live layer inspector readout */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedLayerInfo.label}
                    initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="cobalt-glass-card mt-5 rounded-2xl p-3.5 text-xs"
                  >
                    <div className="font-mono-data font-semibold mb-1" style={{ color: 'var(--azure-bright)' }}>
                      {selectedLayerInfo.label}
                    </div>
                    <p className="m-0 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {selectedLayerInfo.detail}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Interactive Live Process Sandbox */}
        <section id="interactive-sandbox" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <LandingLiveSandbox />
        </section>

        {/* SaaS Capabilities Strip */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Layers,
                title: 'P1–P5 Reconstruction',
                desc: 'Pairs Start/Complete by step_instance from shuffled Event_Log sheets and dynamically reads SOP routes.',
              },
              {
                icon: Activity,
                title: '5% Verdict Engine',
                desc: 'Classifies Harmful, Beneficial, or Needs review—while Missing control & Unauthorized routes stay rule-based Harmful.',
              },
              {
                icon: GitBranch,
                title: 'Live SOP Process Map',
                desc: 'Directly-follows SVG graph draws SOP edges in cobalt blue and non-SOP loops in red with frequency widths.',
              },
              {
                icon: Zap,
                title: 'Before It Breaks (R1–R5)',
                desc: 'Propagates change impact provider → consumer with cycle termination, telemetry proof, and test priorities.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: prefersReduced ? 0 : idx * 0.07 }}
                  whileHover={prefersReduced ? undefined : { y: -4 }}
                  className="cobalt-glass-card rounded-2xl p-5"
                >
                  <div
                    className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold mb-1.5">{item.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Role Switch Cards */}
        <section id="role-switch" className="mx-auto max-w-5xl px-4 pt-6 pb-16 sm:px-6">
          <div className="text-center mb-8">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono-data mb-3"
              style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Choose Your Workspace
            </span>
            <h2 className="font-display text-3xl font-semibold">Enter Unwritten Process</h2>
          </div>

          <motion.div
            className="grid gap-6 md:grid-cols-2"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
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
              whileHover={prefersReduced ? undefined : { y: -5 }}
              className="cobalt-glass-card group text-left rounded-3xl p-7 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    background: 'linear-gradient(135deg, #0b2cb1, #3781fc)',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px rgba(25, 81, 252, 0.45)',
                  }}
                >
                  <UserCheck className="h-6 w-6" />
                </div>
                <span
                  className="font-mono-data text-xs px-3 py-1 rounded-full"
                  style={{ background: 'var(--bg-subtle)', color: 'var(--azure-bright)' }}
                >
                  Case Stepper
                </span>
              </div>
              <h3 className="font-display text-2xl font-semibold mb-2">Employee</h3>
              <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
                Pick a case and watch its vertical animated stepper—done stages with wait &amp; work times,
                pulsing active step, pending SOP teams, and standard cycle comparison.
              </p>
              <div className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--azure-bright)' }}>
                <span>Enter Employee View</span>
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
              whileHover={prefersReduced ? undefined : { y: -5 }}
              className="cobalt-glass-card group text-left rounded-3xl p-7 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    background: 'linear-gradient(135deg, #03195b, #1951fc)',
                    color: '#cbe7fd',
                    boxShadow: '0 8px 20px rgba(3, 25, 91, 0.55)',
                  }}
                >
                  <Building2 className="h-6 w-6" />
                </div>
                <span
                  className="font-mono-data text-xs px-3 py-1 rounded-full"
                  style={{ background: 'var(--bg-subtle)', color: 'var(--ice-glow)' }}
                >
                  4 Departments + Graph
                </span>
              </div>
              <h3 className="font-display text-2xl font-semibold mb-2">Organisation</h3>
              <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
                Upload `.xlsx` workbooks across Employee Onboarding, IT Incident, Procure to Pay, and Before It Breaks.
                Inspect process maps, bottlenecks, 5%-threshold verdicts, and What-If simulations.
              </p>
              <div className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--ice-glow)' }}>
                <span>Enter Organisation View</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>
          </motion.div>

          <p className="mt-6 text-center font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
            Demo role switch, not real authentication.
          </p>
        </section>
      </main>
    </div>
  );
}
