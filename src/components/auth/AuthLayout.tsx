import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  ShieldCheck,
  Sliders,
  Workflow,
} from 'lucide-react';
import { LumenLogo } from '../common/LumenLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  activeTab?: 'login' | 'create' | 'join';
  children: ReactNode;
}

const FEATURES = [
  {
    icon: Workflow,
    title: 'Workflow Discovery',
    desc: 'Reveal how work actually flows across your organization.',
  },
  {
    icon: GitBranch,
    title: 'Deviation Intelligence',
    desc: 'Identify process gaps while distinguishing harmful deviations from approved alternatives.',
  },
  {
    icon: Activity,
    title: 'Bottleneck Detection',
    desc: 'Discover delays, queues, and operational inefficiencies.',
  },
  {
    icon: Sliders,
    title: 'Intelligent Optimization',
    desc: 'Simulate improvements using evidence-backed recommendations.',
  },
];

const MINI_WORKFLOW_NODES = [
  {
    id: 'request',
    label: 'Request',
    tag: 'Intake',
    tone: 'blue' as const,
  },
  {
    id: 'review',
    label: 'Review',
    tag: 'Triage',
    tone: 'blue' as const,
  },
  {
    id: 'approval',
    label: 'Approval',
    tag: 'Bottleneck',
    tone: 'amber' as const,
  },
  {
    id: 'completion',
    label: 'Completion',
    tag: 'Completed',
    tone: 'emerald' as const,
  },
];

export function AuthLayout({
  title,
  subtitle,
  activeTab,
  children,
}: AuthLayoutProps) {
  const prefersReduced = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % MINI_WORKFLOW_NODES.length);
    }, 1900);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Left Dark-Navy & Electric-Blue Glassmorphism Showcase */}
      <aside className="relative lg:w-[50%] xl:w-[48%] bg-[#050817] text-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-[rgba(255,255,255,0.1)] px-5 py-7 sm:px-9 lg:px-11 lg:py-10 flex flex-col justify-between overflow-hidden">
        {/* Soft Ambient Royal & Electric Blue Lighting */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full blur-3xl opacity-35"
            style={{
              background:
                'radial-gradient(circle, #2563EB 0%, #0B2CB1 45%, transparent 72%)',
            }}
          />
          <div
            className="absolute bottom-0 right-0 h-[340px] w-[360px] rounded-full blur-3xl opacity-25"
            style={{
              background:
                'radial-gradient(circle, #3B82F6 0%, transparent 70%)',
            }}
          />
        </div>

        <div className="relative z-10 space-y-6 lg:space-y-7 max-w-xl mx-auto lg:mx-0 w-full">
          {/* Compact Branding */}
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="inline-flex items-center group">
              <LumenLogo size="md" showTagline />
            </Link>
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-[#93C5FD] backdrop-blur-md"
              style={{
                background: 'rgba(15, 25, 50, 0.58)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
              Enterprise Workspace
            </span>
          </div>

          {/* Hero Copy */}
          <div className="space-y-2.5">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-tight leading-[1.15] text-[#F8FAFC]">
              See the work behind the workflow.
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-[#94A3B8]">
              Discover how your organization actually operates. Uncover hidden
              bottlenecks, understand process deviations, and turn operational
              data into actionable intelligence.
            </p>
          </div>

          {/* Mini Product Visualization */}
          <div
            className="rounded-2xl p-4 sm:p-4.5 backdrop-blur-xl"
            style={{
              background: 'rgba(15, 25, 50, 0.58)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow:
                '0 18px 40px -16px rgba(2, 6, 23, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/20 border border-[#3B82F6]/35 px-2.5 py-0.5 text-[10px] font-mono-data text-[#93C5FD]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6] animate-pulse" />
                Live Process Intelligence
              </span>
              <span className="text-[10px] font-mono-data text-[#94A3B8]">
                Conceptual Product Preview
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-1">
              {MINI_WORKFLOW_NODES.map((node, idx, arr) => {
                const isActive = idx === activeStep;
                const isBottleneck = node.tone === 'amber';
                const isComplete = node.tone === 'emerald';
                return (
                  <div key={node.id} className="flex items-center gap-1 flex-1 min-w-[105px] sm:min-w-0">
                    <motion.div
                      animate={
                        prefersReduced
                          ? undefined
                          : { y: isActive ? -3 : 0 }
                      }
                      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                      className={`w-full rounded-xl px-2.5 py-2 transition ${
                        isActive ? 'ring-1 ring-[#3B82F6]/60' : ''
                      }`}
                      style={{
                        background: isActive
                          ? 'rgba(37, 99, 235, 0.2)'
                          : 'rgba(10, 16, 36, 0.72)',
                        border: isBottleneck
                          ? '1px solid rgba(251, 191, 36, 0.35)'
                          : isComplete
                            ? '1px solid rgba(52, 211, 153, 0.35)'
                            : '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-[#F8FAFC] truncate">
                          {node.label}
                        </span>
                        {isBottleneck ? (
                          <AlertTriangle className="h-3 w-3 text-amber-400 shrink-0" />
                        ) : isComplete ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                        ) : (
                          <span
                            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                              isActive ? 'bg-[#3B82F6] animate-ping' : 'bg-[#3B82F6]/60'
                            }`}
                          />
                        )}
                      </div>
                      <div
                        className={`text-[9px] font-mono-data mt-1 ${
                          isBottleneck
                            ? 'text-amber-300'
                            : isComplete
                              ? 'text-emerald-300'
                              : 'text-[#93C5FD]'
                        }`}
                      >
                        {node.tag}
                      </div>
                    </motion.div>

                    {idx < arr.length - 1 && (
                      <div className="hidden sm:flex items-center w-4 shrink-0" aria-hidden="true">
                        <svg viewBox="0 0 18 10" className="w-4 h-2.5 overflow-visible">
                          <line
                            x1="0"
                            y1="5"
                            x2="13"
                            y2="5"
                            stroke={isActive ? '#60A5FA' : 'rgba(148, 163, 184, 0.45)'}
                            strokeWidth="1.5"
                            className="lumen-flow-dash"
                          />
                          <polyline
                            points="11,2 15,5 11,8"
                            fill="none"
                            stroke={isActive ? '#60A5FA' : 'rgba(148, 163, 184, 0.55)'}
                            strokeWidth="1.5"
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
          </div>

          {/* 4 Feature Highlights (2x2 Grid) */}
          <div className="hidden sm:grid grid-cols-2 gap-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl p-3.5 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[rgba(59,130,246,0.4)]"
                  style={{
                    background: 'rgba(15, 25, 50, 0.46)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB]/20 border border-[#3B82F6]/30 text-[#60A5FA] shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <h2 className="text-xs font-semibold text-[#F8FAFC]">
                      {feat.title}
                    </h2>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Compact Footer */}
          <div className="pt-2 border-t border-white/[0.1] flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Lumen &bull; Illuminate the Unwritten Process</span>
            <span className="hidden sm:inline font-mono-data text-[#64748B]">
              Role-Isolated RBAC
            </span>
          </div>
        </div>
      </aside>

      {/* Right Auth Form Area */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-8 lg:py-10">
        <div className="w-full max-w-md">
          {activeTab && (
            <div className="glass-surface mb-5 grid grid-cols-3 rounded-xl p-1 text-xs font-semibold">
              <Link
                to="/login"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'login'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/signup/create-organization"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'create'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Org
              </Link>
              <Link
                to="/signup/join-organization"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'join'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Join Org
              </Link>
            </div>
          )}

          <div className="glass-surface rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
