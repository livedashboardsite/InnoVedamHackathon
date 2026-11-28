import { CheckCircle2, FileSpreadsheet } from 'lucide-react';
import type { WorkbookValidationReport } from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

interface BackendValidationPanelProps {
  validation: WorkbookValidationReport;
}

export function BackendValidationPanel({ validation }: BackendValidationPanelProps) {
  return (
    <div
      className="rounded-2xl p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
          <div>
            <h2 className="font-display text-xl font-semibold">
              Backend Workbook Validation &amp; Lifecycle Integrity
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Verified by <span className="font-mono-data">/api/process-intelligence/datasets/analyze</span> for{' '}
              <span className="font-mono-data font-semibold">{validation.workbook_name}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-mono-data"
            style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}
          >
            <CheckCircle2 className="h-3 w-3" />
            P1–P5 Enforced
          </span>
          <NatureBadge nature="Observed" />
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Cases</div>
          <div className="font-display text-xl font-bold mt-0.5">{validation.total_cases}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Event Rows</div>
          <div className="font-display text-xl font-bold mt-0.5">{validation.total_event_records}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Employees</div>
          <div className="font-display text-xl font-bold mt-0.5">{validation.total_employees}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Start / Complete</div>
          <div className="font-mono-data text-sm font-bold mt-1">
            {validation.start_events_count} / {validation.complete_events_count}
          </div>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Unmatched Lifecycle</div>
          <div className="font-display text-xl font-bold mt-0.5" style={{ color: validation.unmatched_lifecycle_events > 0 ? 'var(--amber-accent)' : 'var(--emerald)' }}>
            {validation.unmatched_lifecycle_events}
          </div>
        </div>
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>Duplicates / Bad TS</div>
          <div className="font-mono-data text-sm font-bold mt-1">
            {validation.duplicate_events} / {validation.missing_or_invalid_timestamps}
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 text-xs">
        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="font-mono-data mb-1.5" style={{ color: 'var(--text-muted)' }}>
            Standard SOP Activities ({validation.standard_sop_activities.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {validation.standard_sop_activities.map((act) => (
              <span
                key={act}
                className="rounded-full px-2.5 py-0.5 font-mono-data"
                style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
              >
                {act}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl p-3" style={{ background: 'var(--bg-elevated)' }}>
          <div className="font-mono-data mb-1.5" style={{ color: 'var(--text-muted)' }}>
            Approved Alternative Activities (Policy P3: {validation.approved_alternative_activities.length})
          </div>
          {validation.approved_alternative_activities.length === 0 ? (
            <span style={{ color: 'var(--text-secondary)' }}>None defined in SOP sheet.</span>
          ) : (
            <div className="space-y-2">
              {validation.approved_alternative_activities.map((routeOrAct, routeIdx) => {
                const steps = Array.isArray(routeOrAct) ? routeOrAct : [routeOrAct];
                return (
                  <div key={routeIdx} className="flex flex-wrap items-center gap-1.5">
                    {validation.approved_alternative_activities.length > 1 && (
                      <span
                        className="font-mono-data text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Route {routeIdx + 1}:
                      </span>
                    )}
                    {steps.map((step, stepIdx) => (
                      <span
                        key={`${routeIdx}-${stepIdx}-${step}`}
                        className="rounded-full px-2.5 py-0.5 font-mono-data"
                        style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                      >
                        {step}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
