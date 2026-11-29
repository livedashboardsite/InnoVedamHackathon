import { useState } from 'react';
import { Activity, ChevronDown, ChevronRight, Layers, Repeat, Users } from 'lucide-react';
import type { BackendBottleneckAnalysis } from '../types/processIntelligence';
import { AnimatedBar, NatureBadge } from './uiBits';

interface BottleneckAnalysisPanelProps {
  bottlenecks: BackendBottleneckAnalysis;
}

function severityStyle(severity: string): { bg: string; color: string } {
  if (severity === 'High') {
    return { bg: 'var(--danger-soft)', color: 'var(--danger)' };
  }
  if (severity === 'Medium') {
    return { bg: 'rgba(245, 158, 11, 0.14)', color: 'var(--amber-accent)' };
  }
  return { bg: 'var(--bg-canvas)', color: 'var(--text-secondary)' };
}

export function BottleneckAnalysisPanel({ bottlenecks }: BottleneckAnalysisPanelProps) {
  const [expandedActivity, setExpandedActivity] = useState<string | null>(
    bottlenecks.bottleneck_activities?.[0]?.activity ?? null
  );
  const proc = bottlenecks.processing_time_metrics;
  const wait = bottlenecks.waiting_time_metrics;
  const ranked = bottlenecks.bottleneck_activities ?? [];
  const workload = bottlenecks.resource_workload;
  const queue = bottlenecks.queue_accumulation;
  const rework = bottlenecks.rework_impact;

  const procByActivity = new Map(
    (proc?.by_activity ?? []).map((p) => [p.activity, p])
  );

  const maxQueue = Math.max(
    1,
    ...(queue?.peak_backlog_by_activity ?? []).map((q) => q.peak_queue_depth)
  );

  return (
    <div className="space-y-6">
      {/* Processing & Waiting Time Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          className="rounded-2xl p-5 space-y-3"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
              <h3 className="font-display text-lg font-semibold">Processing Time (Policy P1)</h3>
            </div>
            <NatureBadge nature="Observed" />
          </div>
          {proc ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Avg</div>
                  <div className="font-display text-lg font-bold">{proc.avg_minutes ?? '—'}m</div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Median</div>
                  <div className="font-display text-lg font-bold">{proc.median_minutes ?? '—'}m</div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>P90 / Max</div>
                  <div className="font-mono-data text-sm font-bold mt-0.5">
                    {proc.p90_minutes ?? '—'}m / {proc.max_minutes ?? '—'}m
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {proc.paired_instances_count} paired Start/Complete instances &bull;{' '}
                {proc.excluded_unmatched_pairs} unmatched excluded
              </div>
            </>
          ) : null}
        </div>

        <div
          className="rounded-2xl p-5 space-y-3"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" style={{ color: 'var(--amber-accent)' }} />
              <h3 className="font-display text-lg font-semibold">Waiting Time (Policy P2)</h3>
            </div>
            <NatureBadge nature="Observed" />
          </div>
          {wait ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Avg Wait</div>
                  <div className="font-display text-lg font-bold" style={{ color: 'var(--amber-accent)' }}>
                    {wait.avg_minutes}m
                  </div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Median</div>
                  <div className="font-display text-lg font-bold">{wait.median_minutes ?? '—'}m</div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>P90 Wait</div>
                  <div className="font-display text-lg font-bold">{wait.p90_minutes}m</div>
                </div>
              </div>
              <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {wait.total_step_instances} step instances &bull; {wait.total_wait_minutes}m total queue time
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Bottleneck Activities Ranked by Severity */}
      <div
        className="rounded-2xl p-5 space-y-3 overflow-x-auto"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold">
              Bottleneck Activities Ranked by Severity
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Severity uses waiting time, queue depth, and threshold-exceeding delays (never processing duration alone).
            </p>
          </div>
          <NatureBadge nature="Observed" />
        </div>
        {ranked.length === 0 ? (
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
            No bottleneck activities detected.
          </div>
        ) : (
          <div className="space-y-2.5">
            {ranked.map((item) => {
              const st = severityStyle(item.severity);
              const isExpanded = expandedActivity === item.activity;
              const procStats = procByActivity.get(item.activity);
              const evidenceCases = (bottlenecks.delayed_cases ?? [])
                .filter((d) => d.longest_wait_step === item.activity)
                .map((d) => `${d.case_id} (${d.longest_wait_minutes}m)`);

              return (
                <div
                  key={item.activity}
                  className="rounded-xl overflow-hidden"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedActivity(isExpanded ? null : item.activity)
                    }
                    aria-expanded={isExpanded}
                    className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-left text-xs cursor-pointer hover:bg-white/[0.02] transition"
                  >
                    <div className="flex items-center gap-2.5">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
                      )}
                      <span className="font-semibold text-sm">{item.activity}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-mono-data font-semibold"
                        style={{ background: st.bg, color: st.color }}
                      >
                        {item.severity}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                      <span>Avg Wait: <strong>{item.avg_wait_minutes}m</strong></span>
                      <span>P90: <strong>{item.p90_wait_minutes}m</strong></span>
                      <span>Share: <strong>{item.share_of_total_wait_pct}%</strong></span>
                      <span>Delayed: <strong>{item.delayed_case_count}</strong></span>
                      <span>Peak Q: <strong>{item.peak_queue_depth}</strong></span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div
                      className="px-4 py-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs"
                      style={{ borderTop: '1px solid var(--border-subtle)' }}
                    >
                      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-canvas)' }}>
                        <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                          Avg / Median Processing (P1)
                        </div>
                        <div className="font-mono-data font-bold mt-1">
                          {procStats?.avg_minutes ?? '—'}m / {procStats?.median_minutes ?? '—'}m
                        </div>
                      </div>
                      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-canvas)' }}>
                        <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                          Avg / P90 Waiting (P2)
                        </div>
                        <div className="font-mono-data font-bold mt-1" style={{ color: 'var(--amber-accent)' }}>
                          {item.avg_wait_minutes}m / {item.p90_wait_minutes}m
                        </div>
                      </div>
                      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-canvas)' }}>
                        <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                          Delayed Cases / Peak Queue
                        </div>
                        <div className="font-mono-data font-bold mt-1">
                          {item.delayed_case_count} cases &bull; depth {item.peak_queue_depth}
                        </div>
                      </div>
                      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-canvas)' }}>
                        <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                          Supporting Evidence
                        </div>
                        <div className="font-mono-data text-[11px] mt-1 truncate" title={evidenceCases.join(', ')}>
                          {evidenceCases.length > 0
                            ? evidenceCases.slice(0, 4).join(', ')
                            : 'No threshold-delayed cases at this step'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department & Resource Workload + Queue Accumulation + Rework Impact */}
      <div className="grid gap-6 lg:grid-cols-2">
        {workload && (
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
                <h3 className="font-display text-lg font-semibold">Department &amp; Resource Workload</h3>
              </div>
              <NatureBadge nature="Observed" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>By Department</div>
              {workload.by_department.map((d) => (
                <div key={d.department} className="flex justify-between text-xs py-1" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <span className="font-medium">{d.department}</span>
                  <span className="font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                    {d.cases_handled} cases &bull; {d.activities_handled} steps &bull; {d.avg_associated_wait_minutes}m avg wait
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Top Resources</div>
              {workload.by_resource.slice(0, 6).map((r) => (
                <div key={r.resource} className="flex justify-between text-xs py-1" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <span className="font-mono-data">{r.resource}</span>
                  <span className="font-mono-data" style={{ color: 'var(--amber-accent)' }}>
                    {r.cases_handled} cases &bull; {r.activities_handled} steps &bull; {r.avg_associated_wait_minutes}m avg wait
                  </span>
                </div>
              ))}
            </div>

            {workload.observation_note && (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {workload.observation_note}
              </p>
            )}
          </div>
        )}

        <div className="space-y-6">
          {queue && (
            <div
              className="rounded-2xl p-5 space-y-3"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">Queue Accumulation</h3>
                <span className="font-mono-data text-xs" style={{ color: 'var(--teal-primary)' }}>
                  Peak Concurrent: {queue.peak_concurrent_cases} cases
                </span>
              </div>
              <div className="space-y-2">
                {queue.peak_backlog_by_activity.slice(0, 5).map((q) => (
                  <div key={q.activity} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{q.activity}</span>
                      <span className="font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                        Peak {q.peak_queue_depth} ({q.queued_instances} queued)
                      </span>
                    </div>
                    <AnimatedBar pct={(q.peak_queue_depth / maxQueue) * 100} color="var(--amber-accent)" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {rework && (
            <div
              className="rounded-2xl p-5 space-y-3"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4" style={{ color: 'var(--amber-accent)' }} />
                  <h3 className="font-display text-lg font-semibold">Rework Impact (Policy P5)</h3>
                </div>
                <NatureBadge nature="Observed" />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Rework Cases</div>
                  <div className="font-display text-lg font-bold">
                    {rework.rework_cases_count} ({rework.rework_case_pct}%)
                  </div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Extra Proc</div>
                  <div className="font-display text-lg font-bold">{rework.additional_processing_minutes}m</div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>Extra Wait</div>
                  <div className="font-display text-lg font-bold" style={{ color: 'var(--amber-accent)' }}>
                    {rework.additional_waiting_minutes}m
                  </div>
                </div>
              </div>
              {rework.by_activity.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {rework.by_activity.map((r) => (
                    <span
                      key={r.activity}
                      className="rounded-lg px-2 py-1 text-[11px] font-mono-data"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      {r.activity}: +{r.repeated_instances}x (+{r.additional_waiting_minutes}m wait)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
