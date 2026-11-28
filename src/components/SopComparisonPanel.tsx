import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSearch,
  Hourglass,
  Repeat,
  ShieldCheck,
} from 'lucide-react';
import type {
  SopComparisonFinding,
  SopComparisonResult,
} from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

export function filterFindingsByClassification(
  findings: SopComparisonFinding[],
  classification: string | null
): SopComparisonFinding[] {
  if (!classification || classification === 'ALL') return findings;
  return findings.filter((f) => f.classification === classification);
}

function classificationBadgeStyle(classification: string): {
  bg: string;
  color: string;
} {
  if (classification === 'Standard compliant') {
    return { bg: 'var(--emerald-soft)', color: 'var(--emerald)' };
  }
  if (classification === 'Authorized alternative (P3)') {
    return { bg: 'rgba(56, 189, 248, 0.14)', color: 'var(--teal-primary)' };
  }
  if (classification === 'Potentially harmful deviation') {
    return { bg: 'var(--danger-soft)', color: 'var(--danger)' };
  }
  if (classification === 'Requires investigation (P5)') {
    return { bg: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' };
  }
  return { bg: 'var(--bg-elevated)', color: 'var(--text-secondary)' };
}

interface SopComparisonPanelProps {
  comparison: SopComparisonResult;
}

export function SopComparisonPanel({ comparison }: SopComparisonPanelProps) {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedFindingId, setSelectedFindingId] = useState<string>(
    comparison.findings[0]?.finding_id ?? ''
  );
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    comparison.findings[0]?.case_evidence[0]?.case_id ?? ''
  );

  const visibleFindings = filterFindingsByClassification(
    comparison.findings,
    selectedClass
  );

  const activeFinding =
    visibleFindings.find((f) => f.finding_id === selectedFindingId) ??
    visibleFindings[0] ??
    null;

  const activeCase =
    activeFinding?.case_evidence.find((c) => c.case_id === selectedCaseId) ??
    activeFinding?.case_evidence[0] ??
    null;

  const summaryCards = [
    {
      key: 'Standard compliant',
      label: 'Standard Compliant',
      count: comparison.summary.standard_compliant,
      icon: CheckCircle2,
      color: 'var(--emerald)',
    },
    {
      key: 'Authorized alternative (P3)',
      label: 'Authorized Alt (P3)',
      count: comparison.summary.authorized_alternative,
      icon: ShieldCheck,
      color: 'var(--teal-primary)',
    },
    {
      key: 'Potentially harmful deviation',
      label: 'Harmful Deviation',
      count: comparison.summary.potentially_harmful_deviation,
      icon: AlertTriangle,
      color: 'var(--danger)',
    },
    {
      key: 'Requires investigation (P5)',
      label: 'Investigate (P5)',
      count: comparison.summary.requires_investigation,
      icon: Repeat,
      color: 'var(--amber-accent)',
    },
    {
      key: 'Incomplete (P4)',
      label: 'Incomplete (P4)',
      count: comparison.summary.incomplete,
      icon: Hourglass,
      color: 'var(--text-secondary)',
    },
  ];

  return (
    <div
      className="rounded-2xl p-5 space-y-5"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
          <div>
            <h2 className="font-display text-xl font-semibold">
              SOP vs. Actual Process Comparison &amp; Evidence
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Compares observed sequences against documented standard &amp; authorized alternative SOPs with timestamped event evidence.
            </p>
          </div>
        </div>
        <NatureBadge nature="Observed" />
      </div>

      {/* Documented Standard SOP & Authorized Alternatives */}
      <div className="grid gap-3 md:grid-cols-2 text-xs">
        <div className="rounded-xl p-3.5" style={{ background: 'var(--bg-elevated)' }}>
          <div className="font-mono-data mb-1.5" style={{ color: 'var(--text-muted)' }}>
            Documented Standard SOP ({comparison.documented_standard_sop.length} steps)
          </div>
          <div className="font-mono-data leading-relaxed">
            {comparison.documented_standard_sop.length > 0
              ? comparison.documented_standard_sop.join(' → ')
              : 'No standard SOP sequence defined.'}
          </div>
        </div>

        <div className="rounded-xl p-3.5" style={{ background: 'var(--bg-elevated)' }}>
          <div className="font-mono-data mb-1.5" style={{ color: 'var(--text-muted)' }}>
            Authorized Alternative Routes (Policy P3: {comparison.authorized_alternative_routes.length})
          </div>
          {comparison.authorized_alternative_routes.length === 0 ? (
            <span style={{ color: 'var(--text-secondary)' }}>No alternative routes defined.</span>
          ) : (
            <div className="space-y-1">
              {comparison.authorized_alternative_routes.map((alt, idx) => (
                <div key={idx} className="font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                  {alt.join(' → ')}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Classification Filter Cards */}
      <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => setSelectedClass('ALL')}
          className="text-left rounded-xl p-3 transition cursor-pointer"
          style={{
            background: selectedClass === 'ALL' ? 'var(--bg-canvas)' : 'var(--bg-elevated)',
            border: `1px solid ${selectedClass === 'ALL' ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
          }}
        >
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
            All Patterns
          </div>
          <div className="font-display text-xl font-bold mt-1">
            {comparison.findings.reduce((sum, f) => sum + f.case_count, 0)}
          </div>
        </button>

        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isActive = selectedClass === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setSelectedClass(card.key)}
              className="text-left rounded-xl p-3 transition cursor-pointer"
              style={{
                background: isActive ? 'var(--bg-canvas)' : 'var(--bg-elevated)',
                border: `1px solid ${isActive ? card.color : 'var(--border-subtle)'}`,
              }}
            >
              <div className="flex items-center justify-between text-[11px] font-mono-data" style={{ color: card.color }}>
                <span className="truncate">{card.label}</span>
                <Icon className="h-3.5 w-3.5 shrink-0" />
              </div>
              <div className="font-display text-xl font-bold mt-1">{card.count}</div>
            </button>
          );
        })}
      </div>

      {/* Findings List + Evidence Drawer */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-2.5">
          {visibleFindings.length === 0 ? (
            <div
              className="rounded-xl p-4 text-xs font-mono-data"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              No cases in this classification.
            </div>
          ) : (
            visibleFindings.map((finding) => {
              const st = classificationBadgeStyle(finding.classification);
              const isSelected = activeFinding?.finding_id === finding.finding_id;
              return (
                <button
                  key={finding.finding_id}
                  type="button"
                  onClick={() => {
                    setSelectedFindingId(finding.finding_id);
                    setSelectedCaseId(finding.case_evidence[0]?.case_id ?? '');
                  }}
                  className="w-full text-left rounded-xl p-4 space-y-2 transition cursor-pointer"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: `1px solid ${isSelected ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-mono-data font-semibold"
                      style={{ background: st.bg, color: st.color }}
                    >
                      {finding.classification}
                    </span>
                    <span className="text-xs font-mono-data font-semibold">
                      {finding.case_count} case(s)
                    </span>
                  </div>

                  <div className="text-xs space-y-1">
                    <div>
                      <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                        Observed:{' '}
                      </span>
                      <span className="font-mono-data">
                        {finding.observed_sequence.join(' → ') || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                        Expected:{' '}
                      </span>
                      <span className="font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                        {finding.expected_sop_sequence.join(' → ') || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Missing / Repeated / Out-of-order badges */}
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-data">
                    {finding.missing_activities.map((m) => (
                      <span
                        key={`m-${m}`}
                        className="rounded-md px-2 py-0.5"
                        style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        Missing: {m}
                      </span>
                    ))}
                    {finding.repeated_activities.map((r) => (
                      <span
                        key={`r-${r.activity}`}
                        className="rounded-md px-2 py-0.5"
                        style={{ background: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' }}
                      >
                        Repeated: {r.activity} ({r.count}x)
                      </span>
                    ))}
                    {finding.out_of_order_activities.map((o) => (
                      <span
                        key={`o-${o.activity}`}
                        className="rounded-md px-2 py-0.5"
                        style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        Out-of-order: {o.activity} (pos {o.observed_position} vs exp {o.expected_position})
                      </span>
                    ))}
                    <span style={{ color: 'var(--text-muted)' }}>
                      Cases: {finding.affected_case_ids.slice(0, 8).join(', ')}
                      {finding.affected_case_ids.length > 8
                        ? ` +${finding.affected_case_ids.length - 8} more`
                        : ''}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Timestamped Event Evidence Panel */}
        <div
          className="lg:col-span-5 rounded-xl p-4 space-y-3 self-start"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <Clock className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
              Event Evidence &amp; Timestamps
            </div>
            {activeFinding && (
              <span className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {activeFinding.comparison_basis}
              </span>
            )}
          </div>

          {activeFinding && activeFinding.case_evidence.length > 0 ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {activeFinding.case_evidence.slice(0, 12).map((ce) => {
                  const isSel = activeCase?.case_id === ce.case_id;
                  return (
                    <button
                      key={ce.case_id}
                      type="button"
                      onClick={() => setSelectedCaseId(ce.case_id)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-mono-data cursor-pointer"
                      style={{
                        background: isSel ? 'var(--teal-primary)' : 'var(--bg-canvas)',
                        color: isSel ? '#ffffff' : 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {ce.case_id}
                    </button>
                  );
                })}
              </div>

              {activeCase && (
                <div className="space-y-2">
                  <div className="text-xs font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                    Case <strong>{activeCase.case_id}</strong> &bull; {activeCase.status} &bull;
                    Auth: <strong>{activeCase.route_authorization}</strong> &bull; Elapsed:{' '}
                    {activeCase.elapsed_minutes}m
                  </div>
                  <div className="overflow-x-auto max-h-80 overflow-y-auto">
                    <table className="w-full text-left text-[11px] font-mono-data">
                      <thead>
                        <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                          <th className="py-1.5 pr-2">Activity</th>
                          <th className="py-1.5 pr-2">Start</th>
                          <th className="py-1.5 pr-2">Complete</th>
                          <th className="py-1.5">Actor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeCase.events.map((ev, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                            <td className="py-1.5 pr-2 font-semibold">{ev.activity}</td>
                            <td className="py-1.5 pr-2" style={{ color: 'var(--text-secondary)' }}>
                              {ev.start_timestamp ? ev.start_timestamp.replace('T', ' ').slice(0, 19) : '—'}
                            </td>
                            <td className="py-1.5 pr-2" style={{ color: 'var(--text-secondary)' }}>
                              {ev.complete_timestamp ? ev.complete_timestamp.replace('T', ' ').slice(0, 19) : 'In Progress'}
                            </td>
                            <td className="py-1.5" style={{ color: 'var(--text-muted)' }}>
                              {ev.actor}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Select a finding to inspect case-level timestamped event evidence.
            </div>
          )}

          <div
            className="rounded-lg p-2.5 text-[11px]"
            style={{ background: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
          >
            {comparison.policy_notes.correlation}
          </div>
        </div>
      </div>
    </div>
  );
}
