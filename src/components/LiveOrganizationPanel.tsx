import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Database,
  GitBranch,
  Info,
  Loader2,
  RefreshCw,
  Repeat,
} from 'lucide-react';
import { ApiError } from '../services/apiClient';
import { processIntelligenceService } from '../services/processIntelligenceService';
import { parseLiveDfgToProcessMap } from '../engine/liveProcessAdapter';
import type {
  LiveAnalysisResponse,
  LiveSopInput,
} from '../types/processIntelligence';
import { ProcessMapSvg } from './ProcessMapSvg';
import { SopComparisonPanel } from './SopComparisonPanel';
import { SopManagementPanel } from './SopManagementPanel';
import { NatureBadge } from './uiBits';

export function LiveOrganizationPanel() {
  const [selectedProcess, setSelectedProcess] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sopStepsText, setSopStepsText] = useState<string>('');
  const [showSopEditor, setShowSopEditor] = useState<boolean>(false);
  const [showSopManagement, setShowSopManagement] = useState<boolean>(false);
  const [liveCaseSearch, setLiveCaseSearch] = useState<string>('');

  const [data, setData] = useState<LiveAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const buildSopPayload = useCallback((): LiveSopInput | null => {
    const steps = sopStepsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (steps.length === 0) return null;
    return {
      domain: selectedProcess || 'all_processes',
      standard_path: steps,
      mandatory_controls: [],
      authorized_alternatives: [],
      approval_activities: [],
      terminal_activities: [steps[steps.length - 1]],
      queue_delay_threshold_minutes: 120,
    };
  }, [selectedProcess, sopStepsText]);

  const runLiveAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await processIntelligenceService.analyzeLive({
        process_name: selectedProcess || null,
        start_date: startDate || null,
        end_date: endDate || null,
        sop: buildSopPayload(),
      });
      setData(res);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError('Session expired or unauthenticated. Please sign in again.');
        } else if (err.status === 403) {
          setError('Access restricted: Live Organization Process Intelligence requires Admin, HR, or IT Manager role.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Failed to load live organization event logs.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedProcess, startDate, endDate, buildSopPayload]);

  useEffect(() => {
    void runLiveAnalysis();
  }, [runLiveAnalysis]);

  const activeSop = buildSopPayload();
  const mapData = data
    ? parseLiveDfgToProcessMap(data.directly_follows_graph, activeSop)
    : { nodes: [], edges: [], standardActivities: [] };

  return (
    <div className="space-y-6">
      {/* Live Source Banner & Filters */}
      <div
        className="rounded-2xl p-5 space-y-4"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-semibold">
                  Live Organization Event Analysis
                </h2>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-mono-data font-semibold"
                  style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                >
                  LIVE ORGANIZATION DATA
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Analyzes real operational events from MongoDB <span className="font-mono-data">event_logs</span> strictly scoped to your authenticated organization.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSopManagement((s) => !s)}
              className="rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: showSopManagement ? 'var(--teal-primary)' : 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: showSopManagement ? '#ffffff' : 'var(--text-primary)',
              }}
            >
              {showSopManagement ? 'Hide SOP Management' : 'Manage Organization SOPs'}
            </button>
            <button
              type="button"
              onClick={() => setShowSopEditor((s) => !s)}
              className="rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {showSopEditor ? 'Hide Ad-Hoc Fallback' : 'Ad-Hoc SOP Fallback'}
            </button>
            <button
              type="button"
              onClick={() => void runLiveAnalysis()}
              disabled={loading}
              className="cobalt-pill-btn inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Live Data
            </button>
          </div>
        </div>

        {/* Process & Date Filters */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="live-process-select" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Process Type (Discovered from event_logs)
            </label>
            <select
              id="live-process-select"
              value={selectedProcess}
              onChange={(e) => setSelectedProcess(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <option value="">All Organization Processes</option>
              {(data?.available_processes ?? []).map((proc) => (
                <option key={proc} value={proc}>
                  {proc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="live-start-date" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Start Date (Optional)
            </label>
            <input
              id="live-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            />
          </div>

          <div>
            <label htmlFor="live-end-date" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              End Date (Optional)
            </label>
            <input
              id="live-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            />
          </div>
        </div>

        {showSopEditor && (
          <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--bg-elevated)' }}>
            <label htmlFor="live-sop-steps" className="block text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
              Optional Standard SOP Sequence (comma-separated activities for conformance checking)
            </label>
            <input
              id="live-sop-steps"
              type="text"
              placeholder="e.g. IT_TICKET_CREATED, IT_TICKET_ASSIGNED, IT_TICKET_RESOLVED"
              value={sopStepsText}
              onChange={(e) => setSopStepsText(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs font-mono-data"
              style={{
                background: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
              }}
            />
          </div>
        )}
      </div>

      {/* Organization SOP Management (Phase I) */}
      {showSopManagement && (
        <SopManagementPanel
          availableProcesses={data?.available_processes ?? []}
          onSopChanged={() => void runLiveAnalysis()}
        />
      )}

      {/* Loading / Error States */}
      {loading && (
        <div
          className="rounded-2xl p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          aria-busy="true"
          aria-label="Loading live organization data"
        >
          <div className="flex items-center gap-2.5 text-sm" style={{ color: 'var(--teal-primary)' }}>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Querying organization event_logs and running Lumen Process Intelligence...</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="lumen-skeleton h-24 rounded-2xl" />
            ))}
          </div>
          <div className="lumen-skeleton h-40 rounded-2xl" />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 text-sm flex items-center gap-2"
          style={{
            background: 'var(--danger-soft)',
            color: 'var(--danger)',
            border: '1px solid var(--danger)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Results */}
      {!loading && !error && data && (
        <>
          {data.total_events === 0 ? (
            <div
              className="rounded-2xl p-8 text-center space-y-2"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <Info className="h-6 w-6 mx-auto" style={{ color: 'var(--teal-primary)' }} />
              <div className="font-display text-lg font-semibold">
                No Matching Live Events Found
              </div>
              <p className="text-xs max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
                No operational events in <span className="font-mono-data">event_logs</span> matched the current filter for your organization. Perform HR, IT, or Employee actions (such as creating an IT ticket or leave request) and click Refresh Live Data.
              </p>
            </div>
          ) : (
            <>
              {/* Top KPIs */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Total Live Events</span>
                    <NatureBadge nature="Observed" />
                  </div>
                  <div className="font-display text-3xl font-bold mt-2">{data.total_events}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {data.skipped_events} invalid/skipped event(s)
                  </div>
                </div>

                <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Total Cases</span>
                    <NatureBadge nature="Observed" />
                  </div>
                  <div className="font-display text-3xl font-bold mt-2">{data.total_cases}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {data.process_variants.length} discovered variant(s)
                  </div>
                </div>

                <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Distinct Activities</span>
                    <NatureBadge nature="Observed" />
                  </div>
                  <div className="font-display text-3xl font-bold mt-2">
                    {Object.keys(data.activity_frequencies).length}
                  </div>
                  <div className="text-xs mt-1 font-mono-data truncate" style={{ color: 'var(--text-secondary)' }}>
                    Scope: {data.process_name}
                  </div>
                </div>

                <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>SOP Conformance</span>
                    <NatureBadge nature="Observed" />
                  </div>
                  <div className="font-display text-lg font-bold mt-2">
                    {data.sop_available ? `${data.deviations.length} evaluated` : 'SOP Unavailable'}
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {data.sop_available
                      ? 'Conformance evaluated against supplied SOP.'
                      : 'No SOP defined; deviations not fabricated.'}
                  </div>
                </div>
              </div>

              {/* Governance & Auditability Banner */}
              <div
                className="rounded-xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2"
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <div className="flex flex-wrap items-center gap-3 font-mono-data">
                  <span>
                    Source: <strong>{data.data_source || 'LIVE ORGANIZATION DATA'}</strong>
                  </span>
                  <span>
                    SOP:{' '}
                    <strong>
                      {data.sop_available
                        ? `${data.sop_name ?? data.process_name}${data.sop_version ? ` (v${data.sop_version})` : ''}`
                        : 'Unavailable'}
                    </strong>
                  </span>
                  <span>
                    Policy Basis: <strong>{data.sop_source || 'none'}</strong>
                  </span>
                  {data.sop_updated_at && (
                    <span>SOP Updated: {data.sop_updated_at.slice(0, 19).replace('T', ' ')} UTC</span>
                  )}
                </div>
                {data.analysis_timestamp && (
                  <span className="font-mono-data text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Analyzed: {data.analysis_timestamp.slice(0, 19).replace('T', ' ')} UTC
                  </span>
                )}
              </div>

              {!data.sop_available && (
                <div
                  className="rounded-xl px-4 py-3 text-xs flex items-center gap-2"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <Info className="h-4 w-4 shrink-0" style={{ color: 'var(--teal-primary)' }} />
                  <span>
                    No SOP is configured for <strong>{data.process_name}</strong> — SOP conformance comparison is unavailable. Use <strong>Configure Optional SOP</strong> above if you want to evaluate live events against an expected activity sequence.
                  </span>
                </div>
              )}

              {/* Directly-Follows Graph */}
              {mapData.nodes.length > 0 && (
                <div
                  className="rounded-2xl p-5 space-y-3"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GitBranch className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
                      <h3 className="font-display text-lg font-semibold">
                        Live Directly-Follows Process Map
                      </h3>
                    </div>
                    <NatureBadge nature="Observed" />
                  </div>
                  <ProcessMapSvg
                    nodes={mapData.nodes}
                    edges={mapData.edges}
                    standardActivities={mapData.standardActivities}
                  />
                </div>
              )}

              {/* Activity Frequencies & Process Variants */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div
                  className="rounded-2xl p-5 space-y-3"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
                      <h3 className="font-display text-lg font-semibold">Activity Frequencies</h3>
                    </div>
                    <NatureBadge nature="Observed" />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {Object.entries(data.activity_frequencies).map(([act, cnt]) => (
                      <div key={act} className="flex justify-between py-1" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <span className="font-mono-data">{act}</span>
                        <span className="font-mono-data font-semibold">{cnt}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className="rounded-2xl p-5 space-y-3 overflow-x-auto"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-semibold">
                      Discovered Process Variants ({data.process_variants.length})
                    </h3>
                    <NatureBadge nature="Observed" />
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th className="py-1.5 pr-2">ID</th>
                        <th className="py-1.5 pr-2">Cases</th>
                        <th className="py-1.5 pr-2">Share</th>
                        <th className="py-1.5">Sequence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.process_variants.map((v) => (
                        <tr key={v.variant_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-2 pr-2 font-mono-data font-semibold">{v.variant_id}</td>
                          <td className="py-2 pr-2 font-mono-data">{v.case_count}</td>
                          <td className="py-2 pr-2 font-mono-data">{v.share_pct}%</td>
                          <td className="py-2 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                            {v.path.join(' → ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Waiting Times, Processing Times & Repeated Activities */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div
                  className="rounded-2xl p-5 space-y-3 overflow-x-auto"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-semibold">Waiting-Time Bottlenecks</h3>
                    <NatureBadge nature="Observed" />
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th className="py-1.5 pr-2">Step</th>
                        <th className="py-1.5 pr-2">Count</th>
                        <th className="py-1.5 pr-2">Avg Wait</th>
                        <th className="py-1.5">Max Wait</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.waiting_time_metrics.map((w) => (
                        <tr key={w.step} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-2 pr-2 font-mono-data">{w.step}</td>
                          <td className="py-2 pr-2 font-mono-data">{w.occurrences}</td>
                          <td className="py-2 pr-2 font-mono-data" style={{ color: 'var(--amber-accent)' }}>
                            {w.avg_wait_minutes}m
                          </td>
                          <td className="py-2 font-mono-data">{w.max_wait_minutes}m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.processing_time_supported && (
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Processing-time metrics are omitted because live <span className="font-mono-data">event_logs</span> do not contain Start/Complete lifecycle pairs or duration_minutes.
                    </p>
                  )}
                </div>

                <div
                  className="rounded-2xl p-5 space-y-3"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Repeat className="h-4 w-4" style={{ color: 'var(--amber-accent)' }} />
                      <h3 className="font-display text-lg font-semibold">
                        Repeated Activities &amp; Recommendations
                      </h3>
                    </div>
                    <NatureBadge nature="Observed" />
                  </div>

                  {data.repeated_activities.length === 0 ? (
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      No repeated activities detected in the selected live events.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.repeated_activities.map((r) => (
                        <span
                          key={r.activity}
                          className="rounded-lg px-2.5 py-1 text-xs font-mono-data"
                          style={{ background: 'var(--bg-elevated)' }}
                        >
                          {r.activity}: +{r.extra_repetitions} ({r.affected_cases} cases)
                        </span>
                      ))}
                    </div>
                  )}

                  {data.recommendations.length > 0 && (
                    <div className="space-y-2 pt-2">
                      {data.recommendations.map((rec, i) => (
                        <div key={i} className="rounded-xl p-3 text-xs space-y-1" style={{ background: 'var(--bg-elevated)' }}>
                          <div className="font-semibold">{rec.title}</div>
                          <div style={{ color: 'var(--text-secondary)' }}>{rec.evidence.join(' ')}</div>
                          <div className="font-mono-data text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            Cases: {rec.supporting_case_ids.join(', ') || '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Live SOP vs Actual Comparison & Timestamped Evidence (Phase I) */}
              {data.sop_available && data.sop_comparison && (
                <SopComparisonPanel
                  key={`live-sop-${data.process_name}-${data.sop_version ?? 'adhoc'}-${data.total_events}`}
                  comparison={data.sop_comparison}
                />
              )}

              {/* Deviations (only when SOP available) */}
              {data.sop_available && data.deviations.length > 0 && (
                <div
                  className="rounded-2xl p-5 space-y-3 overflow-x-auto"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-semibold">
                      SOP Conformance Findings ({data.deviations.length})
                    </h3>
                    <NatureBadge nature="Observed" />
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th className="py-1.5 pr-2">Case ID</th>
                        <th className="py-1.5 pr-2">Classification</th>
                        <th className="py-1.5 pr-2">Flags</th>
                        <th className="py-1.5">Harmful</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.deviations.map((d) => (
                        <tr key={d.case_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-2 pr-2 font-mono-data font-semibold">{d.case_id}</td>
                          <td className="py-2 pr-2 font-mono-data">{d.classification}</td>
                          <td className="py-2 pr-2 font-mono-data">{d.flags.join(', ')}</td>
                          <td className="py-2 font-mono-data">{d.is_harmful ? 'Yes' : 'No'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Reconstructed Live Cases */}
              <div
                className="rounded-2xl p-5 space-y-3 overflow-x-auto"
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    Reconstructed Live Cases ({data.cases.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="search"
                      value={liveCaseSearch}
                      onChange={(e) => setLiveCaseSearch(e.target.value)}
                      placeholder="Filter live cases..."
                      aria-label="Filter live cases"
                      className="rounded-xl px-3 py-1 text-xs font-mono-data w-48"
                      style={{
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-strong)',
                      }}
                    />
                    <NatureBadge nature="Observed" />
                  </div>
                </div>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                      <th className="py-1.5 pr-3">Case ID</th>
                      <th className="py-1.5 pr-3">Elapsed</th>
                      <th className="py-1.5 pr-3">Total Wait</th>
                      <th className="py-1.5 pr-3">Longest Wait</th>
                      <th className="py-1.5">Observed Sequence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cases
                      .filter((c) => {
                        const q = liveCaseSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          c.case_id.toLowerCase().includes(q) ||
                          c.ordered_path.some((p) => p.toLowerCase().includes(q))
                        );
                      })
                      .map((c) => (
                      <tr key={c.case_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td className="py-2 pr-3 font-mono-data font-semibold">{c.case_id}</td>
                        <td className="py-2 pr-3 font-mono-data">{c.elapsed_minutes}m</td>
                        <td className="py-2 pr-3 font-mono-data">{c.total_wait_minutes}m</td>
                        <td className="py-2 pr-3 font-mono-data">
                          {c.longest_wait_step ? `${c.longest_wait_step} (${c.longest_wait_minutes}m)` : '—'}
                        </td>
                        <td className="py-2 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                          {c.ordered_path.join(' → ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
