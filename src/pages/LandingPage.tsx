import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  Lock,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Workflow,
  X,
} from 'lucide-react';
import { LumenLogo } from '../components/common/LumenLogo';

export function LandingPage() {
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeFlowStep, setActiveFlowStep] = useState(0);

  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveFlowStep((prev) => (prev + 1) % 4);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  function goToLogin() {
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col relative overflow-x-hidden">
      {/* Fresh Light Ambient Sky & Ice-Blue Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-44 left-1/2 -translate-x-1/2 h-[560px] w-[980px] rounded-full blur-3xl opacity-70"
          style={{
            background:
              'radial-gradient(circle, rgba(59,130,246,0.22) 0%, rgba(191,219,254,0.45) 45%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[38%] -right-32 h-[420px] w-[420px] rounded-full blur-3xl opacity-50"
          style={{
            background:
              'radial-gradient(circle, rgba(37,99,235,0.14) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Navbar */}
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="inline-flex items-center">
            <LumenLogo size="md" showTagline />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a href="#capabilities" className="hover:text-slate-900 transition">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">
              How It Works
            </a>
            <a href="#before-it-breaks" className="hover:text-slate-900 transition">
              Before It Breaks
            </a>
            <a href="#enterprise" className="hover:text-slate-900 transition">
              Enterprise
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={goToLogin}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.04] transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={goToLogin}
              className="lumen-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="md:hidden glass-btn rounded-xl p-2 text-slate-700 cursor-pointer"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-200/80 bg-white/90 backdrop-blur-xl px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm text-slate-700">
              <a href="#capabilities" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                Capabilities
              </a>
              <a href="#how-it-works" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                How It Works
              </a>
              <a href="#before-it-breaks" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                Before It Breaks
              </a>
              <a href="#enterprise" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                Enterprise
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={goToLogin}
                className="lumen-btn-secondary rounded-xl py-2 text-sm font-medium cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={goToLogin}
                className="lumen-btn-primary rounded-xl py-2 text-sm font-semibold cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-16 pb-16 sm:px-6 lg:pt-24">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-3xl text-center space-y-6"
          >
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.06]">
              <span className="cobalt-gradient-text">
                Illuminate the Unwritten Process.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Turn raw HR, IT, and operational event logs into reconstructed workflows. See where queues stall, which deviations break compliance, and what changes actually save time.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={goToLogin}
                className="lumen-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
              >
                Launch Lumen Platform
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goToLogin}
                className="lumen-btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
              >
                Sign In with Work Email
              </button>
            </div>
          </motion.div>

          {/* Product Preview Card (Light Glassmorphism) */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="glass-surface lumen-float-slow mt-14 rounded-3xl p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200/80">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="font-mono-data text-xs text-slate-500">
                  lumen://process-intelligence/live-workspace
                </span>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-50/90 px-3 py-1 text-[11px] font-mono-data text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Ingestion Active &bull; P1–P5 Governed
              </span>
            </div>

            {/* Workflow Nodes + Activity Cards */}
            <div className="mt-6 grid gap-5 lg:grid-cols-12 items-center">
              <div
                className="lg:col-span-8 rounded-2xl p-5 backdrop-blur-md"
                style={{
                  background: 'rgba(241, 245, 249, 0.72)',
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                }}
              >
                <div className="flex items-center justify-between text-xs font-mono-data text-slate-500 mb-4">
                  <span>Directly-Follows Workflow Reconstruction</span>
                  <span className="text-[#2563EB] font-semibold">SOP vs Actual</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-1.5">
                  {[
                    { step: 'Intake', meta: 'Start/Complete paired', status: 'Standard' },
                    { step: 'Manager Approval', meta: 'Queue wait bottleneck', status: 'Delay ≥120m' },
                    { step: 'Security Gate', meta: 'Mandatory Control', status: 'P3 Enforced' },
                    { step: 'Fulfillment', meta: 'Terminal State', status: 'Completed' },
                  ].map((node, idx, arr) => {
                    const isActiveNode = idx === activeFlowStep;
                    const isActiveEdge = idx === activeFlowStep;
                    return (
                      <div key={node.step} className="flex items-center gap-1.5 sm:gap-2">
                        <motion.div
                          animate={
                            prefersReduced
                              ? undefined
                              : {
                                  y: isActiveNode ? -5 : 0,
                                  scale: isActiveNode ? 1.03 : 1,
                                }
                          }
                          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                          className={`lumen-card-hover rounded-xl px-3.5 py-2.5 min-w-[126px] bg-white/95 transition-shadow ${
                            isActiveNode
                              ? 'ring-2 ring-[#3B82F6]/35 shadow-md'
                              : 'shadow-xs'
                          }`}
                          style={{
                            border: isActiveNode
                              ? '1px solid rgba(37, 99, 235, 0.65)'
                              : '1px solid rgba(37, 99, 235, 0.2)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-slate-900">
                              {node.step}
                            </span>
                            {isActiveNode && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] animate-ping" />
                            )}
                          </div>
                          <div className="text-[10px] font-mono-data text-slate-500 mt-0.5">
                            {node.meta}
                          </div>
                          <div className="text-[10px] font-mono-data text-[#2563EB] font-semibold mt-1">
                            {node.status}
                          </div>
                        </motion.div>

                        {idx < arr.length - 1 && (
                          <div className="hidden sm:flex items-center w-8 shrink-0" aria-hidden="true">
                            <svg viewBox="0 0 36 14" className="w-8 h-3.5 overflow-visible">
                              <line
                                x1="0"
                                y1="7"
                                x2="28"
                                y2="7"
                                stroke={isActiveEdge ? '#2563EB' : 'rgba(59, 130, 246, 0.45)'}
                                strokeWidth={isActiveEdge ? '2' : '1.5'}
                                className="lumen-flow-dash"
                              />
                              <polyline
                                points="24,3 30,7 24,11"
                                fill="none"
                                stroke={isActiveEdge ? '#2563EB' : 'rgba(59, 130, 246, 0.55)'}
                                strokeWidth={isActiveEdge ? '2' : '1.5'}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Operational Intelligence Preview Strip */}
                <div className="mt-5 pt-4 border-t border-slate-200/80 grid grid-cols-3 gap-3 text-left">
                  <div className="lumen-card-hover rounded-xl bg-white/85 px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] font-mono-data text-slate-500">BOTTLENECK QUEUE</div>
                    <div className="text-sm font-semibold text-amber-600 mt-0.5">Manager Approval</div>
                  </div>
                  <div className="lumen-card-hover rounded-xl bg-white/85 px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] font-mono-data text-slate-500">EVIDENCE TRACE</div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">Observed Facts First</div>
                  </div>
                  <div className="lumen-card-hover rounded-xl bg-white/85 px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] font-mono-data text-slate-500">SIMULATION</div>
                    <div className="text-sm font-semibold text-emerald-600 mt-0.5">What-If Wait Delta</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                <div className="glass-surface rounded-xl p-4 lumen-card-hover lumen-float-alt">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-data text-slate-500">SOP Conformance</span>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono-data text-emerald-700">
                      Observed
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900">
                    Approved fast paths stay separate from violations
                  </div>
                </div>

                <div className="glass-surface rounded-xl p-4 lumen-card-hover lumen-float-slow">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-data text-slate-500">In-Flight Work</span>
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-mono-data text-blue-700">
                      Policy P4
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900">
                    Open cases aren&apos;t flagged as missing steps
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* 1. Platform Capabilities */}
        <section id="capabilities" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-slate-200/80">
          <div className="max-w-2xl mb-10">
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#2563EB] font-semibold">
              Platform Capabilities
            </span>
            <h2 className="font-display text-3xl font-bold mt-2 text-slate-900">
              Evidence-first operational intelligence
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Workflow,
                title: 'Chronological Reconstruction',
                desc: 'Reassembles shuffled Event_Log exports and live MongoDB event_logs into exact case traces with Start/Complete pairing (P1).',
              },
              {
                icon: Activity,
                title: 'Queue & Bottleneck Analytics',
                desc: 'Separates processing time from queue wait (P2), isolates step-threshold delays, cumulative waits, and peak concurrency.',
              },
              {
                icon: ShieldCheck,
                title: 'SOP vs. Actual Governance',
                desc: 'Detects missing controls, out-of-order steps, rework loops (P5), and approved alternative routes (P3) with timestamped evidence.',
              },
              {
                icon: Cpu,
                title: 'Root Cause & RCA Safeguards',
                desc: 'Strictly separates Observed Facts, Contributing Factors, and Hypotheses Requiring Investigation—never conflating correlation with causation.',
              },
              {
                icon: Sliders,
                title: 'What-If Optimization Simulator',
                desc: 'Models waiting-time reductions per activity with explicit baseline preservation and transparent planning assumptions.',
              },
              {
                icon: Lock,
                title: 'Tenant-Isolated RBAC',
                desc: 'Dedicated workspaces for Organization Admins, HR Managers, IT Managers, and Employees backed by JWT + bcrypt.',
              },
            ].map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <motion.div
                  key={cap.title}
                  initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className={`glass-surface lumen-card-hover ${
                    idx % 2 === 0 ? 'lumen-float-slow' : 'lumen-float-alt'
                  } rounded-2xl p-6 space-y-3`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 border border-blue-200/80 text-[#2563EB]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{cap.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 2. How Lumen Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-slate-200/80">
          <div className="max-w-2xl mb-10">
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#2563EB] font-semibold">
              How Lumen Works
            </span>
            <h2 className="font-display text-3xl font-bold mt-2 text-slate-900">
              Ingest. Discover. Analyze. Optimize.
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: '01', title: 'Ingest', desc: 'Upload PS03 Excel workbooks or stream live MongoDB HR, IT, and Employee event logs.' },
              { step: '02', title: 'Discover', desc: 'Build Directly-Follows Graphs, unique process variants, and dominant operational paths.' },
              { step: '03', title: 'Analyze', desc: 'Surface severity-ranked bottlenecks, SOP deviations, and timestamped case evidence.' },
              { step: '04', title: 'Optimize', desc: 'Run non-destructive What-If simulations with governed human-approval recommendations.' },
            ].map((item, idx) => (
              <motion.div
                key={item.step}
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className={`glass-surface lumen-card-hover ${
                  idx % 2 === 0 ? 'lumen-float-alt' : 'lumen-float-slow'
                } rounded-2xl p-6 space-y-2`}
              >
                <span className="font-mono-data text-xs font-bold text-[#2563EB]">
                  STEP {item.step}
                </span>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* 3. Before It Breaks */}
        <section id="before-it-breaks" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-slate-200/80">
          <div className="glass-surface lumen-card-hover rounded-3xl border-blue-200/70 p-7 sm:p-10 grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-mono-data text-amber-700">
                <ShieldAlert className="h-3.5 w-3.5" />
                Before It Breaks — Dependency Intelligence
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Map blast radius before changing shared services.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Alongside PS03 workflow mining, Lumen includes dedicated dependency and change-impact analysis to trace downstream service exposure, single points of failure, and owner accountability before deployments.
              </p>
            </div>
            <div className="lg:col-span-5 grid gap-3">
              {[
                'Upstream & downstream dependency graph traversal',
                'Change blast-radius risk scoring',
                'Isolated from PS03 process mining baselines',
              ].map((pt) => (
                <div
                  key={pt}
                  className="lumen-card-hover flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white/85 px-4 py-3 text-xs text-slate-700 shadow-2xs"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Enterprise Benefits */}
        <section id="enterprise" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-slate-200/80">
          <div className="grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: Layers,
                title: 'Zero Fabricated Metrics',
                desc: 'Unmatched lifecycle events are excluded from processing duration; incomplete cases are never reported as completed violations.',
              },
              {
                icon: GitBranch,
                title: 'Live Organization SOPs',
                desc: 'Admins version and govern organization-specific SOPs in MongoDB; HR and IT managers inspect conformance read-only.',
              },
              {
                icon: ShieldCheck,
                title: 'Audit-Ready Evidence',
                desc: 'Every deviation, bottleneck, and recommendation links directly to affected case IDs and event timestamps.',
              },
            ].map((b, idx) => {
              const Icon = b.icon;
              return (
                <motion.div
                  key={b.title}
                  initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className={`glass-surface lumen-card-hover ${
                    idx % 2 === 0 ? 'lumen-float-slow' : 'lumen-float-alt'
                  } rounded-2xl p-6 space-y-2.5`}
                >
                  <Icon className="h-5 w-5 text-[#2563EB]" />
                  <h3 className="font-display text-lg font-semibold text-slate-900">{b.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{b.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 5. Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6">
          <div className="glass-surface rounded-3xl border-blue-200/80 p-8 sm:p-12 text-center space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
              Ready to illuminate your unwritten processes?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
              Sign in with your organization credentials or create a new enterprise workspace to start analyzing live logs and PS03 workbooks.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={goToLogin}
                className="lumen-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
              >
                Launch Lumen Platform
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Footer */}
      <footer className="glass-navbar border-t border-slate-200/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-slate-500">
          <LumenLogo size="sm" showTagline />
          <div className="flex items-center gap-6">
            <a href="#capabilities" className="hover:text-slate-900">Capabilities</a>
            <a href="#how-it-works" className="hover:text-slate-900">How It Works</a>
            <Link to="/login" className="hover:text-slate-900">Sign In</Link>
          </div>
          <span>&copy; 2026 Lumen</span>
        </div>
      </footer>
    </div>
  );
}
