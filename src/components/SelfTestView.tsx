import { useMemo } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { runPracticeSelfTests } from '../data/selfTests';

export function SelfTestView() {
  const results = useMemo(() => runPracticeSelfTests(), []);
  const passedCount = results.filter((r) => r.passed).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider" style={{ color: 'var(--teal-primary)' }}>
            Live Browser Engine Verification
          </span>
          <h1 className="font-display text-3xl font-semibold mt-1">
            Practice Case Self-Test Suite
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Verifies Policies P1–P5, 5% threshold + rule-based verdicts, dynamic SOPs, and Before It Breaks Rules R1–R5 directly against the in-browser TypeScript engines.
          </p>
        </div>

        <div
          className="rounded-2xl px-5 py-3 text-center"
          style={{
            background: passedCount === results.length ? 'var(--emerald-soft)' : 'var(--danger-soft)',
            color: passedCount === results.length ? 'var(--emerald)' : 'var(--danger)',
            border: `1px solid ${passedCount === results.length ? 'var(--emerald)' : 'var(--danger)'}`,
          }}
        >
          <div className="font-display text-2xl font-bold">
            {passedCount} / {results.length} Passed
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {results.map((check) => (
          <div
            key={check.id}
            className="rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex items-start gap-3">
              {check.passed ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'var(--emerald)' }} />
              ) : (
                <XCircle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-data text-xs font-semibold" style={{ color: 'var(--teal-primary)' }}>
                    {check.id}
                  </span>
                  <span className="font-semibold text-sm">{check.title}</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-mono-data"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                  >
                    {check.policyOrRule}
                  </span>
                </div>
                <div className="text-xs font-mono-data mt-1.5 space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                  <div>Expected: {check.expected}</div>
                  <div>Actual: {check.actual}</div>
                </div>
              </div>
            </div>

            <span
              className="self-start sm:self-center rounded-full px-3 py-1 text-xs font-semibold font-mono-data"
              style={{
                background: check.passed ? 'var(--emerald-soft)' : 'var(--danger-soft)',
                color: check.passed ? 'var(--emerald)' : 'var(--danger)',
              }}
            >
              {check.passed ? 'PASS' : 'FAIL'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
