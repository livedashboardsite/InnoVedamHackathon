import { ArrowRight, Layers, Upload } from 'lucide-react';
import type {
  BeforeItBreaksWorkbookData,
  DepartmentKey,
  PS03AnalysisResult,
} from '../engine/types';
import { AnimatedBar, AnimatedNumber, NatureBadge } from './uiBits';

interface OrgOverviewDashboardProps {
  analyses: Record<Exclude<DepartmentKey, 'before'>, PS03AnalysisResult>;
  beforeWorkbook: BeforeItBreaksWorkbookData;
  onSelectDepartment: (dept: DepartmentKey) => void;
  onMultiFileClick: () => void;
}

const DEPT_TITLES: Record<Exclude<DepartmentKey, 'before'>, string> = {
  onboarding: 'Employee Onboarding',
  incident: 'IT Incident Management',
  procure: 'Procure to Pay',
};

export function OrgOverviewDashboard({
  analyses,
  beforeWorkbook,
  onSelectDepartment,
  onMultiFileClick,
}: OrgOverviewDashboardProps) {
  const deptKeys: Array<Exclude<DepartmentKey, 'before'>> = ['onboarding', 'incident', 'procure'];

  const totalCases = deptKeys.reduce((sum, k) => sum + analyses[k].cases.length, 0);
  const totalDeviations = deptKeys.reduce((sum, k) => sum + analyses[k].deviations.length, 0);
  const totalBottleneckActs = deptKeys.reduce(
    (sum, k) => sum + analyses[k].activityBottlenecks.filter((b) => b.avgWaitMinutes > 0).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider" style={{ color: 'var(--azure-bright)' }}>
            Organization Overview
          </span>
          <h1 className="font-display text-3xl font-semibold mt-1">
            Cross-Department Process Health
          </h1>
        </div>

        <button
          type="button"
          onClick={onMultiFileClick}
          className="cobalt-pill-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer self-start"
        >
          <Upload className="h-3.5 w-3.5" />
          Auto-Detect Multi-File .xlsx Upload
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="cobalt-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Active Processes</span>
            <NatureBadge nature="Observed" />
          </div>
          <div className="font-display text-3xl font-bold mt-2">
            <AnimatedNumber value={4} />
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            3 PS-03 + Before It Breaks
          </div>
        </div>

        <div className="cobalt-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Total Cases</span>
            <NatureBadge nature="Observed" />
          </div>
          <div className="font-display text-3xl font-bold mt-2" style={{ color: 'var(--azure-bright)' }}>
            <AnimatedNumber value={totalCases} />
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Across all loaded workbooks
          </div>
        </div>

        <div className="cobalt-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Deviation Classes</span>
            <NatureBadge nature="Observed" />
          </div>
          <div className="font-display text-3xl font-bold mt-2" style={{ color: 'var(--amber-accent)' }}>
            <AnimatedNumber value={totalDeviations} />
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Scored via 5% &amp; rule policy
          </div>
        </div>

        <div className="cobalt-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Tracked Services</span>
            <NatureBadge nature="Observed" />
          </div>
          <div className="font-display text-3xl font-bold mt-2" style={{ color: 'var(--ice-glow)' }}>
            <AnimatedNumber value={beforeWorkbook.components.length} />
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {totalBottleneckActs} queued activities monitored
          </div>
        </div>
      </div>

      {/* Process Health Bars (like Admin Dashboard in reference) */}
      <div className="cobalt-glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Process Health Overview</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Share of completed cases conforming to Standard or Approved Alternative routes. Click any department to inspect.
            </p>
          </div>
          <Layers className="h-5 w-5" style={{ color: 'var(--azure-bright)' }} />
        </div>

        <div className="space-y-4">
          {deptKeys.map((key) => {
            const analysis = analyses[key];
            const completed = analysis.cases.filter((c) => !c.isIncomplete);
            const healthy = completed.filter(
              (c) => c.tags.includes('Standard') || c.tags.includes('Authorized alternative')
            );
            const pct = completed.length ? Math.round((healthy.length / completed.length) * 100) : 100;
            const barColor =
              pct >= 65
                ? 'linear-gradient(90deg, #059669, #34d399)'
                : pct >= 40
                  ? 'linear-gradient(90deg, #d97706, #fbbf24)'
                  : 'linear-gradient(90deg, #dc2626, #f87171)';

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDepartment(key)}
                className="w-full text-left rounded-xl p-4 transition cursor-pointer"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <span className="font-semibold text-sm">{DEPT_TITLES[key]}</span>
                    <span className="ml-2 text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                      {analysis.cases.length} cases &bull; Standard avg {analysis.standardAvgMinutes}m
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-data text-sm font-semibold">{pct}% healthy</span>
                    <ArrowRight className="h-4 w-4" style={{ color: 'var(--azure-bright)' }} />
                  </div>
                </div>
                <AnimatedBar pct={pct} color={barColor} />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectDepartment('before')}
            className="w-full text-left rounded-xl p-4 transition cursor-pointer flex items-center justify-between"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <span className="font-semibold text-sm">Before It Breaks — Service Dependency Graph</span>
              <span className="ml-2 text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                {beforeWorkbook.components.length} components &bull; {beforeWorkbook.dependencies.length} dependency edges &bull; {beforeWorkbook.changes.length} planned changes
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--amber-accent)' }}>
              Simulate Blast Radius <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
