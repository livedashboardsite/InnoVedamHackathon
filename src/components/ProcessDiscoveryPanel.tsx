import { GitBranch, ShieldCheck, AlertTriangle, Repeat } from 'lucide-react';
import type { ProcessDiscoveryResult } from '../types/processIntelligence';
import { ProcessMapSvg } from './ProcessMapSvg';
import { NatureBadge } from './uiBits';

interface ProcessDiscoveryPanelProps {
  discovery: ProcessDiscoveryResult;
}

export function ProcessDiscoveryPanel({ discovery }: ProcessDiscoveryPanelProps) {
  const dfgNodes = discovery.directly_follows_graph?.nodes ?? discovery.nodes ?? [];
  const dfgEdges = discovery.directly_follows_graph?.edges ?? discovery.edges ?? [];
  const standardActivities =
    discovery.directly_follows_graph?.standard_activities ?? discovery.standard_activities ?? [];

  const authorizedAltVariants = discovery.variants.filter(
    (v) => v.matches_authorized_alternative
  );

  return (
    <div className="space-y-6">
      {/* Discovery Summary */}
      <div
        className="rounded-2xl p-5 space-y-4"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
            <div>
              <h2 className="font-display text-xl font-semibold">
                Backend Process Discovery &amp; Variant Analysis
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Chronological reconstruction from Event_Log with Policy P3 (authorized alternatives), P4 (incomplete), and P5 (rework).
              </p>
            </div>
          </div>
          <NatureBadge nature="Observed" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl p-3.5" style={{ background: 'var(--bg-elevated)' }}>
            <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Total Cases</div>
            <div className="font-display text-2xl font-bold mt-1">{discovery.total_cases}</div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {discovery.completed_cases} completed &bull; {discovery.incomplete_cases} incomplete (P4)
            </div>
          </div>

          <div className="rounded-xl p-3.5" style={{ background: 'var(--bg-elevated)' }}>
            <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Unique Variants</div>
            <div className="font-display text-2xl font-bold mt-1">{discovery.unique_variant_count}</div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {discovery.unexpected_variants.length} unexpected &bull; {authorizedAltVariants.length} authorized alt
            </div>
          </div>

          <div className="rounded-xl p-3.5 sm:col-span-2" style={{ background: 'var(--bg-elevated)' }}>
            <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
              Dominant Process Variant
            </div>
            {discovery.dominant_variant ? (
              <>
                <div className="font-mono-data text-xs font-semibold mt-1" style={{ color: 'var(--teal-primary)' }}>
                  {discovery.dominant_variant.case_count ?? discovery.dominant_variant.count ?? 0} cases (
                  {discovery.dominant_variant.share_pct ?? discovery.dominant_variant.percentage ?? 0}%) &bull;{' '}
                  {discovery.dominant_variant.classification}
                </div>
                <div className="text-xs font-mono-data mt-1 truncate" title={discovery.dominant_variant.path.join(' → ')}>
                  {discovery.dominant_variant.path.join(' → ')}
                </div>
              </>
            ) : (
              <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>No variants discovered.</div>
            )}
          </div>
        </div>

        {/* Discovered Variants Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="font-mono-data"
                style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}
              >
                <th className="py-2 pr-3">Classification</th>
                <th className="py-2 pr-3">Cases</th>
                <th className="py-2 pr-3">Share</th>
                <th className="py-2">Variant Sequence</th>
              </tr>
            </thead>
            <tbody>
              {discovery.variants.map((v, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    {v.matches_standard_sop && !v.is_unexpected ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
                        <ShieldCheck className="h-3 w-3" /> {v.classification}
                      </span>
                    ) : v.matches_authorized_alternative ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data" style={{ background: 'rgba(56,189,248,0.14)', color: 'var(--teal-primary)' }}>
                        <ShieldCheck className="h-3 w-3" /> Authorized Alternative (P3)
                      </span>
                    ) : v.is_unexpected ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                        <AlertTriangle className="h-3 w-3" /> {v.classification}
                      </span>
                    ) : (
                      <span className="rounded-full px-2 py-0.5 font-mono-data" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                        {v.classification}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-data font-semibold">
                    {v.case_count ?? v.count ?? 0}
                  </td>
                  <td className="py-2.5 pr-3 font-mono-data">
                    {v.share_pct ?? v.percentage ?? 0}%
                  </td>
                  <td className="py-2.5 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                    {v.path.join(' → ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Policy P5 Repeated Activities */}
        {discovery.rework && discovery.rework.repeated_activities.length > 0 && (
          <div className="rounded-xl p-3.5 space-y-2" style={{ background: 'var(--bg-elevated)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Repeat className="h-3.5 w-3.5" style={{ color: 'var(--amber-accent)' }} />
                Repeated Activities Requiring Investigation (Policy P5)
              </div>
              <span className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {discovery.rework.policy_note}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {discovery.rework.repeated_activities.map((r) => (
                <span
                  key={r.activity}
                  className="rounded-lg px-2.5 py-1 text-xs font-mono-data"
                  style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
                >
                  {r.activity}: {r.extra_repetitions} extra ({r.affected_cases} cases)
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Directly-Follows Graph fed from Backend Discovery */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-xl font-semibold">
              Backend Directly-Follows Graph (DFG)
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Rendered directly from backend <span className="font-mono-data">process_discovery.directly_follows_graph</span>.
            </p>
          </div>
          <NatureBadge nature="Observed" />
        </div>
        <ProcessMapSvg
          nodes={dfgNodes}
          edges={dfgEdges}
          standardActivities={standardActivities}
        />
      </div>
    </div>
  );
}
