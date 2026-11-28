import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, CircleDashed, Sparkles } from 'lucide-react';
import type { DepartmentKey, PS03AnalysisResult } from '../engine/types';
import { AnimatedNumber, ClassificationBadge, NatureBadge } from './uiBits';

interface EmployeeViewProps {
  analyses: Record<Exclude<DepartmentKey, 'before'>, PS03AnalysisResult>;
}

const DEPT_LABELS: Record<Exclude<DepartmentKey, 'before'>, string> = {
  onboarding: 'Employee Onboarding',
  incident: 'IT Incident',
  procure: 'Procure to Pay',
};

export function EmployeeView({ analyses }: EmployeeViewProps) {
  const prefersReduced = useReducedMotion();
  const [dept, setDept] = useState<Exclude<DepartmentKey, 'before'>>('onboarding');
  const analysis = analyses[dept];
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    () => analysis.cases.find((c) => c.isIncomplete)?.case_id || analysis.cases[0]?.case_id || ''
  );

  const selectedCase =
    analysis.cases.find((c) => c.case_id === selectedCaseId) || analysis.cases[0];

  const handleDeptChange = (nextDept: Exclude<DepartmentKey, 'before'>) => {
    setDept(nextDept);
    const nextAnalysis = analyses[nextDept];
    const preferred =
      nextAnalysis.cases.find((c) => c.isIncomplete) || nextAnalysis.cases[0];
    setSelectedCaseId(preferred?.case_id || '');
  };

  if (!selectedCase) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <p style={{ color: 'var(--text-secondary)' }}>No cases loaded for this department.</p>
      </div>
    );
  }

  const deltaVsStandard =
    analysis.standardAvgMinutes > 0
      ? Math.round(
          ((selectedCase.totalElapsedMinutes - analysis.standardAvgMinutes) /
            analysis.standardAvgMinutes) *
            100
        )
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header & pickers */}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-8">
        <div>
          <span
            className="font-mono-data text-xs uppercase tracking-wider"
            style={{ color: 'var(--teal-primary)' }}
          >
            Employee Live Case Tracker
          </span>
          <h1 className="font-display text-3xl font-semibold mt-1">
            Follow your request step by step
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Reconstructed directly from shuffled event timestamps under Policies P1–P4.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div>
            <label
              htmlFor="emp-dept-select"
              className="block text-xs font-mono-data mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Department
            </label>
            <select
              id="emp-dept-select"
              value={dept}
              onChange={(e) => handleDeptChange(e.target.value as Exclude<DepartmentKey, 'before'>)}
              className="rounded-xl px-3.5 py-2 text-sm font-medium"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            >
              {(Object.keys(DEPT_LABELS) as Array<Exclude<DepartmentKey, 'before'>>).map((k) => (
                <option key={k} value={k}>
                  {DEPT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="emp-case-select"
              className="block text-xs font-mono-data mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Pick Case
            </label>
            <select
              id="emp-case-select"
              value={selectedCase.case_id}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="rounded-xl px-3.5 py-2 text-sm font-mono-data"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            >
              {analysis.cases.map((c) => (
                <option key={c.case_id} value={c.case_id}>
                  {c.case_id} ({c.primaryClassification})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Next Up Hero Banner */}
      <motion.div
        key={`${dept}-${selectedCase.case_id}-banner`}
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{
              background: selectedCase.nextUp ? 'var(--amber-soft)' : 'var(--emerald-soft)',
              color: selectedCase.nextUp ? 'var(--amber-accent)' : 'var(--emerald)',
            }}
          >
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono-data text-sm font-semibold">{selectedCase.case_id}</span>
              {selectedCase.tags.map((tag) => (
                <ClassificationBadge key={tag} tag={tag} />
              ))}
              <NatureBadge nature="Observed" />
            </div>
            <p className="text-base font-medium">
              {selectedCase.nextUp ? (
                <>
                  Next up: <span style={{ color: 'var(--teal-primary)' }}>{selectedCase.nextUp.activity}</span>{' '}
                  with the <span style={{ color: 'var(--amber-accent)' }}>{selectedCase.nextUp.department}</span> team
                </>
              ) : (
                <span style={{ color: 'var(--emerald)' }}>
                  All observed steps completed &mdash; no pending SOP stages remain.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
          <div>Status: {selectedCase.status}</div>
          <div>Route Auth: {selectedCase.route_authorization}</div>
        </div>
      </motion.div>

      {/* Metrics + Vertical Animated Stepper */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Summary Cards */}
        <div className="space-y-4">
          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Total Time vs Standard Average
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-display">
                <AnimatedNumber value={selectedCase.totalElapsedMinutes} suffix="m" decimals={0} />
              </span>
              <span className="text-sm font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                vs {analysis.standardAvgMinutes}m std avg
              </span>
            </div>
            <div
              className="mt-2 text-xs font-mono-data"
              style={{
                color:
                  selectedCase.isIncomplete
                    ? 'var(--text-muted)'
                    : deltaVsStandard > 5
                      ? 'var(--danger)'
                      : deltaVsStandard < -5
                        ? 'var(--emerald)'
                        : 'var(--amber-accent)',
              }}
            >
              {selectedCase.isIncomplete
                ? 'In-progress elapsed time (Policy P4: not flagged as completed violation)'
                : `${deltaVsStandard > 0 ? '+' : ''}${deltaVsStandard}% compared to Standard SOP mean`}
            </div>
          </div>

          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Longest Wait Bottleneck
            </div>
            <div className="text-2xl font-bold font-display" style={{ color: 'var(--amber-accent)' }}>
              <AnimatedNumber value={selectedCase.longestWaitMinutes} suffix=" min" decimals={1} />
            </div>
            <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              Before step:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {selectedCase.longestWaitStep || 'None'}
              </strong>
            </div>
          </div>

          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="text-xs font-mono-data mb-2" style={{ color: 'var(--text-muted)' }}>
              Wait vs Active Work Split
            </div>
            <div className="flex justify-between text-sm mb-1">
              <span>Queue Wait</span>
              <span className="font-mono-data" style={{ color: 'var(--amber-accent)' }}>
                {selectedCase.totalWaitMinutes} min
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Active Work</span>
              <span className="font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                {selectedCase.totalWorkMinutes} min
              </span>
            </div>
          </div>
        </div>

        {/* Right Vertical Animated Stepper */}
        <div
          className="lg:col-span-2 rounded-2xl p-6"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-semibold">Case Execution Timeline</h2>
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
              {selectedCase.steps.length} observed + {selectedCase.pendingSteps.length} pending
            </span>
          </div>

          <div className="relative pl-7 space-y-4">
            {/* Vertical connector rail */}
            <div
              aria-hidden="true"
              className="absolute left-3 top-2 bottom-2 w-0.5"
              style={{ background: 'var(--border-subtle)' }}
            />

            {/* Done & Current Steps */}
            {selectedCase.steps.map((step, idx) => {
              const isCurrent = step.status === 'in_progress';
              return (
                <motion.div
                  key={`${selectedCase.case_id}-${step.step_instance}`}
                  initial={prefersReduced ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: prefersReduced ? 0 : idx * 0.06, duration: 0.35 }}
                  className="relative rounded-xl p-4"
                  style={{
                    background: isCurrent ? 'var(--teal-soft)' : 'var(--bg-elevated)',
                    border: `1px solid ${isCurrent ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
                  }}
                >
                  {/* Step indicator dot */}
                  <div className="absolute -left-[25px] top-4 flex h-5 w-5 items-center justify-center rounded-full"
                    style={{ background: 'var(--bg-surface)' }}>
                    {isCurrent ? (
                      <motion.span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ background: 'var(--teal-primary)' }}
                        animate={
                          prefersReduced
                            ? undefined
                            : { scale: [1, 1.45, 1], opacity: [1, 0.55, 1] }
                        }
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{step.activity}</span>
                        {isCurrent && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-mono-data font-semibold"
                            style={{ background: 'var(--teal-primary)', color: '#fff' }}
                          >
                            IN PROGRESS
                          </span>
                        )}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        Department: <strong>{step.department}</strong> &bull; Actor:{' '}
                        <span className="font-mono-data">{step.actor_id}</span> &bull; System:{' '}
                        {step.system}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 font-mono-data text-xs">
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1"
                        style={{ background: 'var(--amber-soft)', color: 'var(--amber-accent)' }}
                      >
                        <Clock className="h-3 w-3" />
                        Wait: {step.waitMinutes}m
                      </span>
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1"
                        style={{ background: 'var(--bg-surface)', color: 'var(--teal-primary)' }}
                      >
                        Work: {isCurrent ? 'Active' : `${step.workMinutes}m`}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Pending SOP Steps */}
            {selectedCase.pendingSteps.map((pending, idx) => (
              <motion.div
                key={`pending-${pending.sequence}-${pending.activity}`}
                initial={prefersReduced ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 0.78, x: 0 }}
                transition={{
                  delay: prefersReduced ? 0 : (selectedCase.steps.length + idx) * 0.06,
                  duration: 0.35,
                }}
                className="relative rounded-xl p-4"
                style={{
                  background: 'transparent',
                  border: '1px dashed var(--border-strong)',
                }}
              >
                <div
                  className="absolute -left-[25px] top-4 flex h-5 w-5 items-center justify-center rounded-full"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <CircleDashed className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {pending.activity}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-mono-data"
                        style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                      >
                        Pending SOP
                      </span>
                    </div>
                    <div className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <ArrowRight className="h-3 w-3" />
                      Expected team: {pending.expectedDepartment} ({pending.control})
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
