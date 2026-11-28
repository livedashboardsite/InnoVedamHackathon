import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  OperationalFinding,
  OperationalIntelligenceResult,
} from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

export function filterOperationalFindings(
  findings: OperationalFinding[],
  severity: string
): OperationalFinding[] {
  if (!severity || severity === 'ALL') return findings;
  return findings.filter((f) => f.severity === severity);
}

function severityBadgeStyle(severity: string): { bg: string; color: string } {
  if (severity === 'High') {
    return { bg: 'var(--danger-soft)', color: 'var(--danger)' };
  }
  if (severity === 'Medium') {
    return { bg: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' };
  }
  if (severity === 'Low') {
    return { bg: 'rgba(56, 189, 248, 0.14)', color: 'var(--teal-primary)' };
  }
  return { bg: 'var(--bg-canvas)', color: 'var(--text-secondary)' };
}

interface OperationalIntelligencePanelProps {
  intelligence: OperationalIntelligenceResult;
}

export function OperationalIntelligencePanel({
  intelligence,
}: OperationalIntelligencePanelProps) {
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedFindingId, setSelectedFindingId] = useState<string>(
    intelligence.findings[0]?.finding_id ?? ''
  );
  const [selectedCaseFilter, setSelectedCaseFilter] = useState<string | null>(null);

  const visibleFindings = filterOperationalFindings(
    intelligence.findings,
    selectedSeverity
  );
  const activeFinding =
    visibleFindings.find((f) => f.finding_id === selectedFindingId) ??
    visibleFindings[0] ??
    null;

  const filteredEvents = activeFinding
    ? selectedCaseFilter
      ? activeFinding.supporting_event_evidence.filter(
          (ev) => ev.case_id === selectedCaseFilter
        )
      : activeFinding.supporting_event_evidence
    : [];

  return (
    <div
      className="rounded-2xl p-5 space-y-5"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
          <div>
            <h2 className="font-display text-xl font-semibold">
              Operational Intelligence &amp; Root Cause Analysis
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Severity-ranked evidence findings, A/B/C root cause separation, and human-governed recommendations.
            </p>
          </div>
        </div>
        <NatureBadge nature="Observed" />
      </div>

      {/* Safeguard Notice */}
      <div
        className="rounded-xl px-4 py-2.5 text-xs flex items-center gap-2"
        style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
      >
        <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: 'var(--amber-accent)' }} />
        <span>{intelligence.safeguards.non_causal_statement}</span>
      </div>

      {/* Summary & Severity Filters */}
      <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-5">
        {(['ALL', 'High', 'Medium', 'Low', 'Info'] as const).map((sev) => {
          const isActive = selectedSeverity === sev;
          const count =
            sev === 'ALL'
              ? intelligence.summary.total_findings
              : intelligence.summary.severity_counts[sev] ?? 0;
          return (
            <button
              key={sev}
              type="button"
              onClick={() => setSelectedSeverity(sev)}
              className="text-left rounded-xl p-3 transition cursor-pointer"
              style={{
                background: isActive ? 'var(--bg-canvas)' : 'var(--bg-elevated)',
                border: `1px solid ${isActive ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
              }}
            >
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {sev === 'ALL' ? 'All Findings' : `${sev} Severity`}
              </div>
              <div className="font-display text-xl font-bold mt-1">{count}</div>
            </button>
          );
        })}
      </div>

      {/* Findings List + Root Cause & Case Drill-Down */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2.5">
          {visibleFindings.length === 0 ? (
            <div
              className="rounded-xl p-4 text-xs font-mono-data"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              No findings in this severity tier.
            </div>
          ) : (
            visibleFindings.map((f) => {
              const st = severityBadgeStyle(f.severity);
              const isSelected = activeFinding?.finding_id === f.finding_id;
              return (
                <button
                  key={f.finding_id}
                  type="button"
                  onClick={() => {
                    setSelectedFindingId(f.finding_id);
                    setSelectedCaseFilter(null);
                  }}
                  className="w-full text-left rounded-xl p-3.5 space-y-1.5 transition cursor-pointer"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: `1px solid ${isSelected ? 'var(--teal-primary)' : 'var(--border-subtle)'}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-data text-[11px]" style={{ color: 'var(--teal-primary)' }}>
                      {f.finding_id} &bull; {f.classification}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-mono-data font-semibold"
                      style={{ background: st.bg, color: st.color }}
                    >
                      {f.severity}
                    </span>
                  </div>
                  <div className="text-sm font-semibold">{f.title}</div>
                  <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                    Activity: {f.affected_activity} &bull; {f.affected_case_count} case(s)
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Finding Detail + A/B/C Root Cause + Evidence Drill-Down */}
        <div
          className="lg:col-span-7 rounded-xl p-4 space-y-4 self-start"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
        >
          {activeFinding ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                    {activeFinding.finding_id} &bull; {activeFinding.sop_rule_or_policy}
                  </div>
                  <h3 className="font-display text-lg font-semibold mt-0.5">
                    {activeFinding.title}
                  </h3>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-mono-data font-semibold"
                  style={severityBadgeStyle(activeFinding.severity)}
                >
                  {activeFinding.severity}
                </span>
              </div>

              {/* A / B / C Root Cause Separation */}
              <div className="grid gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-lg p-3 space-y-1" style={{ background: 'var(--bg-canvas)' }}>
                  <div className="font-mono-data font-semibold" style={{ color: 'var(--emerald)' }}>
                    A. Observed Facts
                  </div>
                  <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-secondary)' }}>
                    {activeFinding.root_cause_analysis.observed_facts.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg p-3 space-y-1" style={{ background: 'var(--bg-canvas)' }}>
                  <div className="font-mono-data font-semibold" style={{ color: 'var(--amber-accent)' }}>
                    B. Contributing Factors
                  </div>
                  <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-secondary)' }}>
                    {activeFinding.root_cause_analysis.possible_contributing_factors.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg p-3 space-y-1" style={{ background: 'var(--bg-canvas)' }}>
                  <div className="font-mono-data font-semibold" style={{ color: 'var(--teal-primary)' }}>
                    C. Hypotheses (Investigate)
                  </div>
                  <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-secondary)' }}>
                    {activeFinding.root_cause_analysis.hypotheses_requiring_investigation.map(
                      (item, i) => (
                        <li key={i}>{item}</li>
                      )
                    )}
                  </ul>
                </div>
              </div>

              {/* Affected Case Drill-down */}
              <div className="space-y-2">
                <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                  Affected Case IDs ({activeFinding.affected_case_count}) — click to filter evidence:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCaseFilter(null)}
                    className="rounded-lg px-2 py-0.5 text-[11px] font-mono-data cursor-pointer"
                    style={{
                      background: selectedCaseFilter === null ? 'var(--teal-primary)' : 'var(--bg-canvas)',
                      color: selectedCaseFilter === null ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    All
                  </button>
                  {activeFinding.affected_case_ids.slice(0, 15).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedCaseFilter(cid)}
                      className="rounded-lg px-2 py-0.5 text-[11px] font-mono-data cursor-pointer"
                      style={{
                        background: selectedCaseFilter === cid ? 'var(--teal-primary)' : 'var(--bg-canvas)',
                        color: selectedCaseFilter === cid ? '#ffffff' : 'var(--text-primary)',
                      }}
                    >
                      {cid}
                    </button>
                  ))}
                </div>
              </div>

              {/* Supporting Timestamped Event Evidence */}
              {filteredEvents.length > 0 && (
                <div className="overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-[11px] font-mono-data">
                    <thead>
                      <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th className="py-1.5 pr-2">Case</th>
                        <th className="py-1.5 pr-2">Activity</th>
                        <th className="py-1.5 pr-2">Start</th>
                        <th className="py-1.5 pr-2">Wait</th>
                        <th className="py-1.5">Actor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvents.map((ev, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-1.5 pr-2 font-semibold">{ev.case_id}</td>
                          <td className="py-1.5 pr-2">{ev.activity}</td>
                          <td className="py-1.5 pr-2" style={{ color: 'var(--text-secondary)' }}>
                            {ev.start_timestamp ? ev.start_timestamp.replace('T', ' ').slice(0, 19) : '—'}
                          </td>
                          <td className="py-1.5 pr-2">{ev.wait_minutes}m</td>
                          <td className="py-1.5" style={{ color: 'var(--text-muted)' }}>
                            {ev.actor}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Select a finding to inspect root cause analysis and event evidence.
            </div>
          )}
        </div>
      </div>

      {/* Recommendations */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4" style={{ color: 'var(--amber-accent)' }} />
            <h3 className="font-display text-lg font-semibold">
              Evidence-Backed Recommendations ({intelligence.recommendations.length})
            </h3>
          </div>
          <NatureBadge nature="Assumption" />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {intelligence.recommendations.map((rec) => (
            <div
              key={rec.recommendation_id}
              className="rounded-xl p-4 space-y-2 text-xs"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-data font-semibold" style={{ color: 'var(--teal-primary)' }}>
                  {rec.recommendation_id}
                </span>
                <div className="flex items-center gap-1.5">
                  {rec.estimated_time_savings_minutes !== null && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data"
                      style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Est. ~{rec.estimated_time_savings_minutes}m
                    </span>
                  )}
                  {rec.human_approval_required && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data"
                      style={{ background: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' }}
                    >
                      <UserCheck className="h-3 w-3" />
                      Human Approval Required
                    </span>
                  )}
                </div>
              </div>

              <div className="font-semibold text-sm">{rec.suggested_action}</div>
              <div style={{ color: 'var(--text-secondary)' }}>
                <strong>Problem:</strong> {rec.problem_addressed}
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>
                <strong>Expected Benefit:</strong> {rec.expected_operational_benefit}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                <strong>Evidence:</strong> {rec.evidence_supporting.join(' ')}
              </div>
              <div
                className="rounded-lg p-2 text-[11px]"
                style={{ background: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
              >
                <AlertTriangle className="inline h-3 w-3 mr-1" style={{ color: 'var(--amber-accent)' }} />
                <strong>Assumptions &amp; Limitations:</strong>{' '}
                {rec.assumptions_and_limitations.join(' ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
