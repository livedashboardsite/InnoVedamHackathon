import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  parseWorkbookBuffer,
  simulateWaitReduction,
  toCsvString,
} from '../engine';
import type {
  BeforeItBreaksWorkbookData,
  DepartmentKey,
  PS03AnalysisResult,
  PS03WorkbookData,
} from '../engine/types';
import { downloadSampleXlsx } from '../data/syntheticDatasets';
import {
  AnimatedBar,
  AnimatedNumber,
  ClassificationBadge,
  NatureBadge,
  VerdictBadge,
} from './uiBits';
import { ProcessMapSvg } from './ProcessMapSvg';
import { BeforeItBreaksView } from './BeforeItBreaksView';
import { WaitingCasesBreakdownPanel } from './WaitingCasesBreakdownPanel';
import { BackendValidationPanel } from './BackendValidationPanel';
import { ProcessDiscoveryPanel } from './ProcessDiscoveryPanel';
import { BottleneckAnalysisPanel } from './BottleneckAnalysisPanel';
import { SopComparisonPanel } from './SopComparisonPanel';
import { OperationalIntelligencePanel } from './OperationalIntelligencePanel';
import { ProcessOptimizationPanel } from './ProcessOptimizationPanel';
import { LiveOrganizationPanel } from './LiveOrganizationPanel';
import {
  DropdownSelect,
  FilterBar,
  GlassModal,
  KpiCard,
  StatusBadge,
} from './common/SaasPrimitives';
import { ApiError, getStoredToken } from '../services/apiClient';
import { processIntelligenceService } from '../services/processIntelligenceService';
import type {
  BackendBottleneckAnalysis,
  DatasetAnalyzeResponse,
} from '../types/processIntelligence';

interface OrganisationViewProps {
  analyses: Record<Exclude<DepartmentKey, 'before'>, PS03AnalysisResult>;
  beforeWorkbook: BeforeItBreaksWorkbookData;
  onUpdatePs03Workbook: (dept: Exclude<DepartmentKey, 'before'>, data: PS03WorkbookData) => void;
  onUpdateBeforeWorkbook: (data: BeforeItBreaksWorkbookData) => void;
}

const TABS: Array<{ key: DepartmentKey; label: string }> = [
  { key: 'onboarding', label: 'Employee Onboarding' },
  { key: 'incident', label: 'IT Incident' },
  { key: 'procure', label: 'Procure to Pay' },
  { key: 'before', label: 'Before It Breaks' },
];

export function OrganisationView({
  analyses,
  beforeWorkbook,
  onUpdatePs03Workbook,
  onUpdateBeforeWorkbook,
}: OrganisationViewProps) {
  const prefersReduced = useReducedMotion();
  const [dataSourceMode, setDataSourceMode] = useState<'datasets' | 'live'>('datasets');
  const [activeTab, setActiveTab] = useState<DepartmentKey>('onboarding');
  const [sectionView, setSectionView] = useState<
    'all' | 'overview' | 'discovery' | 'sop' | 'bottlenecks' | 'intelligence' | 'cases'
  >('all');
  const [caseSearch, setCaseSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [classificationFilter, setClassificationFilter] = useState<string>('ALL');
  const [activityFilter, setActivityFilter] = useState<string>('ALL');
  const [variantFilter, setVariantFilter] = useState<string>('ALL');
  const [dateRangeFilter, setDateRangeFilter] = useState<string>('ALL');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [lastAnalyzedAt, setLastAnalyzedAt] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [whatIfActivity, setWhatIfActivity] = useState<string>('');
  const [whatIfReductionPct, setWhatIfReductionPct] = useState<number>(40);
  const [backendBottlenecks, setBackendBottlenecks] = useState<
    Partial<Record<Exclude<DepartmentKey, 'before'>, BackendBottleneckAnalysis | null>>
  >({});
  const [backendResults, setBackendResults] = useState<
    Partial<Record<Exclude<DepartmentKey, 'before'>, DatasetAnalyzeResponse>>
  >({});
  const [isAnalyzingBackend, setIsAnalyzingBackend] = useState(false);

  const singleInputRef = useRef<HTMLInputElement>(null);
  const multiInputRef = useRef<HTMLInputElement>(null);

  const currentAnalysis = activeTab !== 'before' ? analyses[activeTab] : null;

  const selectedWhatIfActivity = useMemo(() => {
    if (!currentAnalysis) return '';
    if (
      whatIfActivity &&
      currentAnalysis.activityBottlenecks.some((b) => b.activity === whatIfActivity)
    ) {
      return whatIfActivity;
    }
    return currentAnalysis.activityBottlenecks[0]?.activity || '';
  }, [currentAnalysis, whatIfActivity]);

  const whatIfResult = useMemo(() => {
    if (!currentAnalysis || !selectedWhatIfActivity) return null;
    return simulateWaitReduction(currentAnalysis, selectedWhatIfActivity, whatIfReductionPct);
  }, [currentAnalysis, selectedWhatIfActivity, whatIfReductionPct]);

  async function processFiles(files: FileList | null, explicitDept?: DepartmentKey) {
    if (!files || files.length === 0) return;
    const messages: string[] = [];
    let hasError = false;

    for (const file of Array.from(files)) {
      const buffer = await file.arrayBuffer();
      const parsed = parseWorkbookBuffer(buffer, file.name, explicitDept);
      if (!parsed.ok) {
        hasError = true;
        messages.push(parsed.error);
        continue;
      }

      if (parsed.kind === 'before') {
        onUpdateBeforeWorkbook(parsed.data);
        setActiveTab('before');
        messages.push(`Loaded "${file.name}" into Before It Breaks (${parsed.data.components.length} components).`);
      } else {
        onUpdatePs03Workbook(parsed.data.departmentKey, parsed.data);
        setActiveTab(parsed.data.departmentKey);
        let backendNote = '';
        if (getStoredToken()) {
          setIsAnalyzingBackend(true);
          try {
            const apiRes = await processIntelligenceService.analyzeDataset(file);
            const deptKey = parsed.data.departmentKey;
            setBackendResults((prev) => ({
              ...prev,
              [deptKey]: apiRes,
            }));
            setBackendBottlenecks((prev) => ({
              ...prev,
              [deptKey]: apiRes.bottleneck_analysis,
            }));
            setLastAnalyzedAt(new Date().toISOString().slice(11, 19) + ' UTC');
            backendNote = ` + backend API analyzed ${apiRes.validation.total_cases} cases / ${apiRes.validation.total_event_records} events`;
          } catch (err) {
            hasError = true;
            const errMsg =
              err instanceof ApiError
                ? `Backend API error (${err.status}): ${err.message}`
                : 'Backend API analysis failed; showing client engine parity.';
            messages.push(errMsg);
          } finally {
            setIsAnalyzingBackend(false);
          }
        }
        messages.push(
          `Loaded "${file.name}" into ${parsed.data.departmentKey} (${parsed.data.cases.length} cases)${backendNote}.`
        );
      }
    }

    setUploadStatus({
      type: hasError ? 'err' : 'ok',
      msg: messages.join(' | '),
    });
  }

  function handleExportCsv() {
    if (!currentAnalysis) return;
    const csv = toCsvString(
      ['Case ID', 'Status', 'Classification Tags', 'Total Elapsed (m)', 'Total Wait (m)', 'Total Work (m)', 'Longest Wait Step', 'Longest Wait (m)', 'Observed Path'],
      currentAnalysis.cases.map((c) => [
        c.case_id,
        c.status,
        c.tags.join('; '),
        c.totalElapsedMinutes,
        c.totalWaitMinutes,
        c.totalWorkMinutes,
        c.longestWaitStep || '-',
        c.longestWaitMinutes,
        c.orderedPath.join(' -> '),
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentAnalysis.departmentKey}_findings.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 space-y-6">
      {/* Top header + Multi-file uploader */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider" style={{ color: 'var(--teal-primary)' }}>
            Lumen &bull; Illuminate the Unwritten Process
          </span>
          <h1 className="font-display text-3xl font-semibold mt-1">
            Process Intelligence Workspace
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={multiInputRef}
            type="file"
            accept=".xlsx,.xls"
            multiple
            className="hidden"
            onChange={(e) => {
              void processFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => multiInputRef.current?.click()}
            className="cobalt-pill-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Multi-File Auto-Detect Upload (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => downloadSampleXlsx(activeTab)}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Download Sample .xlsx
          </button>
        </div>
      </div>

      {/* Top Data Source Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDataSourceMode('datasets')}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer"
          style={{
            background: dataSourceMode === 'datasets' ? 'var(--teal-primary)' : 'var(--bg-surface)',
            color: dataSourceMode === 'datasets' ? '#ffffff' : 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Uploaded Datasets (PS03 Workbooks)
        </button>
        <button
          type="button"
          onClick={() => setDataSourceMode('live')}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer"
          style={{
            background: dataSourceMode === 'live' ? 'var(--emerald)' : 'var(--bg-surface)',
            color: dataSourceMode === 'live' ? '#ffffff' : 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Database className="h-3.5 w-3.5" />
          Live Organization Data (MongoDB)
        </button>
      </div>

      {dataSourceMode === 'live' ? (
        <LiveOrganizationPanel />
      ) : (
        <>
      {/* Department Tabs */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-2"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Departments">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className="relative rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer"
                style={{
                  color: isActive ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="org-tab-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        tab.key === 'before'
                          ? 'linear-gradient(135deg, #b45309, #f59e0b)'
                          : 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)',
                      boxShadow:
                        tab.key === 'before'
                          ? '0 6px 18px rgba(245, 158, 11, 0.35)'
                          : '0 6px 20px rgba(25, 81, 252, 0.48), inset 0 1px 0 rgba(203, 231, 253, 0.45)',
                    }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-2">
          <input
            ref={singleInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              void processFiles(e.target.files, activeTab);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => singleInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            Load workbook
          </button>

          {currentAnalysis && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Upload loading banner */}
      {isAnalyzingBackend && (
        <div
          role="status"
          className="rounded-xl px-4 py-3 text-sm flex items-center gap-2.5"
          style={{
            background: 'var(--bg-surface)',
            color: 'var(--teal-primary)',
            border: '1px solid var(--teal-primary)',
          }}
        >
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>Running backend Phase A1–A3 workbook ingestion, discovery, and bottleneck analysis...</span>
        </div>
      )}

      {/* Upload feedback banner */}
      {uploadStatus && (
        <div
          role="status"
          className="rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3"
          style={{
            background: uploadStatus.type === 'err' ? 'var(--danger-soft)' : 'var(--emerald-soft)',
            color: uploadStatus.type === 'err' ? 'var(--danger)' : 'var(--emerald)',
            border: `1px solid ${uploadStatus.type === 'err' ? 'var(--danger)' : 'var(--emerald)'}`,
          }}
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {uploadStatus.msg}
          </span>
          <button
            type="button"
            onClick={() => setUploadStatus(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Animated tab body */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="space-y-6"
        >
          {activeTab === 'before' ? (
            <BeforeItBreaksView workbook={beforeWorkbook} />
          ) : (
            currentAnalysis && (
              <>
                {/* Parser warnings if malformed/blank rows skipped */}
                {currentAnalysis.warnings.length > 0 && (
                  <div
                    className="rounded-xl p-3 text-xs font-mono-data"
                    style={{
                      background: 'var(--amber-soft)',
                      color: 'var(--amber-accent)',
                      border: '1px solid var(--amber-accent)',
                    }}
                  >
                    Workbook warnings: {currentAnalysis.warnings.slice(0, 3).join(' • ')}
                  </div>
                )}

                {/* Section Navigation Bar */}
                <div
                  className="flex flex-wrap items-center gap-1.5 rounded-xl p-2"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  {(
                    [
                      { id: 'all', label: 'All Sections' },
                      { id: 'overview', label: 'Overview & Map' },
                      { id: 'discovery', label: 'Validation & Discovery' },
                      { id: 'sop', label: 'SOP vs Actual' },
                      { id: 'bottlenecks', label: 'Bottlenecks & Delays' },
                      { id: 'intelligence', label: 'RCA & Optimization' },
                      { id: 'cases', label: 'Case Explorer' },
                    ] as const
                  ).map((sec) => {
                    const active = sectionView === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setSectionView(sec.id)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                        style={{
                          background: active ? 'var(--teal-primary)' : 'transparent',
                          color: active ? '#ffffff' : 'var(--text-secondary)',
                        }}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>

                {(sectionView === 'all' || sectionView === 'overview') && (
                  <>
                {/* 6 Overview KPI Cards + Dataset Status */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                  <span>
                    Dataset: <strong style={{ color: 'var(--text-primary)' }}>{currentAnalysis.fileName}</strong>
                  </span>
                  <span>
                    Status:{' '}
                    <strong style={{ color: backendResults[activeTab] ? 'var(--emerald)' : 'var(--teal-primary)' }}>
                      {backendResults[activeTab] ? 'Backend API Verified' : 'Client Engine Parity'}
                    </strong>
                    {lastAnalyzedAt ? ` • Analyzed at ${lastAnalyzedAt}` : ''}
                  </span>
                </div>

                <div className="grid gap-3.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                  <KpiCard label="Total Cases" value={currentAnalysis.cases.length} accent="neutral" />
                  <KpiCard label="Completed" value={currentAnalysis.completedCaseCount} accent="emerald" />
                  <KpiCard label="Incomplete (P4)" value={currentAnalysis.incompleteCaseCount} accent="blue" />
                  <KpiCard
                    label="Process Variants"
                    value={
                      backendResults[activeTab]?.process_discovery.unique_variant_count ??
                      new Set(currentAnalysis.cases.map((c) => c.orderedPath.join('->'))).size
                    }
                    accent="neutral"
                  />
                  <KpiCard
                    label="Bottlenecks"
                    value={
                      backendResults[activeTab]?.bottleneck_analysis?.bottleneck_activities?.length ??
                      currentAnalysis.activityBottlenecks.length
                    }
                    accent="amber"
                  />
                  <KpiCard
                    label="Deviations"
                    value={currentAnalysis.deviations.length}
                    accent="danger"
                  />
                </div>

                {/* Top KPIs */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Total Cases</span>
                      <NatureBadge nature="Observed" />
                    </div>
                    <div className="font-display text-3xl font-bold mt-2">
                      <AnimatedNumber value={currentAnalysis.cases.length} />
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {currentAnalysis.completedCaseCount} completed &bull; {currentAnalysis.incompleteCaseCount} incomplete (P4)
                    </div>
                  </div>

                  <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Standard SOP Avg</span>
                      <NatureBadge nature="Observed" />
                    </div>
                    <div className="font-display text-3xl font-bold mt-2" style={{ color: 'var(--teal-primary)' }}>
                      <AnimatedNumber value={currentAnalysis.standardAvgMinutes} suffix="m" decimals={1} />
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      Overall completed avg: {currentAnalysis.overallAvgElapsedMinutes}m
                    </div>
                  </div>

                  <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Top Bottleneck Wait</span>
                      <NatureBadge nature="Observed" />
                    </div>
                    <div className="font-display text-2xl font-bold mt-2" style={{ color: 'var(--amber-accent)' }}>
                      {currentAnalysis.activityBottlenecks[0]?.activity || 'None'}
                    </div>
                    <div className="text-xs mt-1 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                      Avg {currentAnalysis.activityBottlenecks[0]?.avgWaitMinutes ?? 0}m / Total {currentAnalysis.activityBottlenecks[0]?.totalWaitMinutes ?? 0}m
                    </div>
                  </div>

                  <div className="rounded-2xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>Active Workbook</span>
                      <NatureBadge nature="Observed" />
                    </div>
                    <div className="font-mono-data text-sm font-semibold mt-2 truncate" title={currentAnalysis.fileName}>
                      {currentAnalysis.fileName}
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {Object.keys(currentAnalysis.sopRoutes).length} dynamic SOP route(s)
                    </div>
                  </div>
                </div>

                {/* Deviation Findings with 5% Threshold & Rule-Based Verdicts */}
                <div
                  className="rounded-2xl p-5"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-xl font-semibold">
                        Conformance Verdicts (5% Threshold + Policy Rules)
                      </h2>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Missing control &amp; Unauthorized route are rule-based Harmful. Cycle deltas show correlation, never assumed causation.
                      </p>
                    </div>
                    <NatureBadge nature="Observed" />
                  </div>

                  {currentAnalysis.deviations.length === 0 ? (
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      No completed deviations observed.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {currentAnalysis.deviations.map((dev) => (
                        <div
                          key={dev.deviationType}
                          className="rounded-xl p-4"
                          style={{
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm">{dev.deviationType}</span>
                              <span className="font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
                                ({dev.verdictBasis})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <VerdictBadge verdict={dev.verdict} />
                              <NatureBadge nature={dev.nature} />
                            </div>
                          </div>
                          <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                            {dev.explanation}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>Cases ({dev.caseCount}):</span>
                              {dev.caseIds.map((cid) => (
                                <button
                                  key={cid}
                                  type="button"
                                  onClick={() => setSelectedCaseId(cid)}
                                  className="rounded-md px-1.5 py-0.5 text-[11px] bg-blue-500/15 text-[#93C5FD] border border-blue-400/30 hover:bg-blue-500/25 transition cursor-pointer"
                                  title={`Inspect timeline for ${cid}`}
                                >
                                  {cid}
                                </button>
                              ))}
                            </div>
                            <span>
                              {dev.avgCycleMinutes}m vs {dev.standardAvgMinutes}m ({dev.deltaPct > 0 ? '+' : ''}{dev.deltaPct}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Directly-Follows Process Map */}
                <div
                  className="rounded-2xl p-5"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="font-display text-xl font-semibold">Directly-Follows Process Map</h2>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Hover any edge to inspect exact case IDs. Dynamically built from loaded SOP + Event_Log.
                      </p>
                    </div>
                    <NatureBadge nature="Observed" />
                  </div>

                  <ProcessMapSvg
                    nodes={currentAnalysis.processNodes}
                    edges={currentAnalysis.processEdges}
                    standardActivities={currentAnalysis.standardActivities}
                  />
                </div>

                {/* Bottlenecks + What-If Simulator */}
                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Bottlenecks */}
                  <div
                    className="rounded-2xl p-5 space-y-5"
                    style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-semibold">Queue Bottlenecks</h2>
                      <NatureBadge nature="Observed" />
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                        By Activity (Total &amp; Average Wait)
                      </div>
                      {currentAnalysis.activityBottlenecks.map((b) => {
                        const maxTotal = currentAnalysis.activityBottlenecks[0]?.totalWaitMinutes || 1;
                        return (
                          <div key={b.activity} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium">{b.activity}</span>
                              <span className="font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                                {b.totalWaitMinutes}m total &bull; {b.avgWaitMinutes}m avg ({b.occurrences}x)
                              </span>
                            </div>
                            <AnimatedBar
                              pct={(b.totalWaitMinutes / maxTotal) * 100}
                              color="var(--amber-accent)"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <div>
                        <div className="text-xs font-mono-data mb-2" style={{ color: 'var(--text-muted)' }}>
                          By Department
                        </div>
                        {currentAnalysis.departmentBottlenecks.map((d) => (
                          <div key={d.groupName} className="flex justify-between text-xs py-1">
                            <span>{d.groupName}</span>
                            <span className="font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                              {d.totalWaitMinutes}m ({d.avgWaitMinutes}m avg)
                            </span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <div className="text-xs font-mono-data mb-2" style={{ color: 'var(--text-muted)' }}>
                          By Actor
                        </div>
                        {currentAnalysis.actorBottlenecks.slice(0, 5).map((a) => (
                          <div key={a.groupName} className="flex justify-between text-xs py-1">
                            <span className="font-mono-data">{a.groupName}</span>
                            <span className="font-mono-data" style={{ color: 'var(--amber-accent)' }}>
                              {a.totalWaitMinutes}m ({a.avgWaitMinutes}m avg)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* What-If Simulator */}
                  <div
                    className="rounded-2xl p-5 flex flex-col justify-between gap-4"
                    style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Sliders className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
                          <h2 className="font-display text-xl font-semibold">What-If Wait Reduction</h2>
                        </div>
                        <NatureBadge nature="Assumption" />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2 mb-5">
                        <div>
                          <label htmlFor="whatif-act" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                            Target Activity
                          </label>
                          <select
                            id="whatif-act"
                            value={selectedWhatIfActivity}
                            onChange={(e) => setWhatIfActivity(e.target.value)}
                            className="w-full rounded-xl px-3 py-2 text-sm"
                            style={{
                              background: 'var(--bg-elevated)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-strong)',
                            }}
                          >
                            {currentAnalysis.activityBottlenecks.map((b) => (
                              <option key={b.activity} value={b.activity}>
                                {b.activity} ({b.totalWaitMinutes}m wait)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="whatif-pct" className="block text-xs font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                            Reduce Wait By: <strong>{whatIfReductionPct}%</strong>
                          </label>
                          <input
                            id="whatif-pct"
                            type="range"
                            min={5}
                            max={90}
                            step={5}
                            value={whatIfReductionPct}
                            onChange={(e) => setWhatIfReductionPct(Number(e.target.value))}
                            className="w-full accent-[#1951fc] mt-2 cursor-pointer"
                          />
                        </div>
                      </div>

                      {whatIfResult && (
                        <div
                          className="rounded-xl p-4 space-y-3"
                          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                            <StatusBadge label="Simulated Projection (Non-Historical)" tone="amber" />
                            <span className="text-[11px] font-mono-data text-[#94A3B8]">
                              Actual Baseline: {whatIfResult.baselineAvgCycleMinutes}m &rarr; Projected: {whatIfResult.newEstimatedAvgCycleMinutes}m
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                                Est. Saved / Case (All)
                              </div>
                              <div className="font-display text-3xl font-bold" style={{ color: 'var(--emerald)' }}>
                                <AnimatedNumber value={whatIfResult.estimatedMinutesSavedAcrossAllCases} suffix="m" decimals={1} />
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                                Projected Avg Cycle
                              </div>
                              <div className="font-display text-2xl font-bold">
                                {whatIfResult.newEstimatedAvgCycleMinutes}m{' '}
                                <span className="text-xs font-mono-data font-normal" style={{ color: 'var(--text-muted)' }}>
                                  (was {whatIfResult.baselineAvgCycleMinutes}m)
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="rounded-lg p-2.5 font-mono-data text-xs" style={{ background: 'var(--bg-canvas)' }}>
                            Formula: {whatIfResult.formula}
                          </div>

                          <div className="text-xs space-y-1.5">
                            <div className="flex items-start gap-2">
                              <NatureBadge nature="Observed" />
                              <span style={{ color: 'var(--text-secondary)' }}>{whatIfResult.observedBasis}</span>
                            </div>
                            <div className="flex items-start gap-2">
                              <NatureBadge nature="Assumption" />
                              <span style={{ color: 'var(--text-secondary)' }}>{whatIfResult.assumption}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                  </>
                )}

                {/* Backend Validation, Discovery & Bottleneck Analysis (when uploaded via API) */}
                {backendResults[activeTab] && (
                  <div
                    key={`${activeTab}-${backendResults[activeTab]!.validation.workbook_name}-${backendResults[activeTab]!.validation.total_event_records}`}
                    className="space-y-6"
                  >
                    {(sectionView === 'all' || sectionView === 'discovery') && (
                      <>
                        <BackendValidationPanel
                          validation={backendResults[activeTab]!.validation}
                        />
                        <ProcessDiscoveryPanel
                          discovery={backendResults[activeTab]!.process_discovery}
                        />
                      </>
                    )}
                    {(sectionView === 'all' || sectionView === 'sop') &&
                      (backendResults[activeTab]!.sop_comparison ||
                        backendResults[activeTab]!.process_discovery.sop_comparison) && (
                        <SopComparisonPanel
                          comparison={
                            (backendResults[activeTab]!.sop_comparison ||
                              backendResults[activeTab]!.process_discovery.sop_comparison)!
                          }
                        />
                      )}
                    {(sectionView === 'all' || sectionView === 'bottlenecks') &&
                      backendResults[activeTab]!.bottleneck_analysis && (
                        <BottleneckAnalysisPanel
                          bottlenecks={backendResults[activeTab]!.bottleneck_analysis!}
                        />
                      )}
                    {(sectionView === 'all' || sectionView === 'intelligence') &&
                      (backendResults[activeTab]!.operational_intelligence ||
                        backendResults[activeTab]!.process_discovery.operational_intelligence) && (
                        <OperationalIntelligencePanel
                          intelligence={
                            (backendResults[activeTab]!.operational_intelligence ||
                              backendResults[activeTab]!.process_discovery.operational_intelligence)!
                          }
                        />
                      )}
                    {(sectionView === 'all' || sectionView === 'intelligence') &&
                      (backendResults[activeTab]!.process_optimization ||
                        backendResults[activeTab]!.process_discovery.process_optimization) && (
                        <ProcessOptimizationPanel
                          optimization={
                            (backendResults[activeTab]!.process_optimization ||
                              backendResults[activeTab]!.process_discovery.process_optimization)!
                          }
                        />
                      )}
                  </div>
                )}

                {/* Waiting & Delay Classification Breakdown */}
                {(sectionView === 'all' || sectionView === 'bottlenecks') && (
                  <WaitingCasesBreakdownPanel
                    key={`waiting-${activeTab}-${currentAnalysis.fileName}-${currentAnalysis.cases.length}`}
                    analysis={currentAnalysis}
                    backendBottlenecks={backendBottlenecks[activeTab]}
                  />
                )}

                {/* Reconstructed Cases Table */}
                {(sectionView === 'all' || sectionView === 'cases') && (
                <div
                  className="rounded-2xl p-5 overflow-x-auto space-y-3"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h2 className="font-display text-xl font-semibold">Reconstructed Cases</h2>
                    <FilterBar className="p-3">
                      <DropdownSelect
                        id="case-status-filter"
                        label="Case Status"
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={[
                          { value: 'ALL', label: 'All Statuses' },
                          { value: 'Completed', label: 'Completed' },
                          { value: 'Incomplete', label: 'Incomplete (P4)' },
                        ]}
                      />
                      <DropdownSelect
                        id="case-class-filter"
                        label="Classification"
                        value={classificationFilter}
                        onChange={setClassificationFilter}
                        options={[
                          { value: 'ALL', label: 'All Classifications' },
                          ...Array.from(
                            new Set(currentAnalysis.cases.flatMap((c) => c.tags))
                          ).map((tag) => ({ value: tag, label: tag })),
                        ]}
                      />
                      <DropdownSelect
                        id="case-act-filter"
                        label="Activity"
                        value={activityFilter}
                        onChange={setActivityFilter}
                        options={[
                          { value: 'ALL', label: 'All Activities' },
                          ...currentAnalysis.processNodes.map((act) => ({
                            value: act,
                            label: act,
                          })),
                        ]}
                      />
                      <DropdownSelect
                        id="case-variant-filter"
                        label="Process Variant"
                        value={variantFilter}
                        onChange={setVariantFilter}
                        options={[
                          { value: 'ALL', label: 'All Variants' },
                          ...Array.from(
                            new Set(currentAnalysis.cases.map((c) => c.orderedPath.join(' → ')))
                          ).map((path) => ({
                            value: path,
                            label: path.length > 38 ? path.slice(0, 35) + '...' : path,
                          })),
                        ]}
                      />
                      <DropdownSelect
                        id="case-date-filter"
                        label="Date Range"
                        value={dateRangeFilter}
                        onChange={setDateRangeFilter}
                        options={[
                          { value: 'ALL', label: 'All Dates' },
                          { value: 'RECENT', label: 'Latest 50% Cases' },
                          { value: 'EARLY', label: 'Earliest 50% Cases' },
                        ]}
                      />
                      <input
                        type="search"
                        value={caseSearch}
                        onChange={(e) => setCaseSearch(e.target.value)}
                        placeholder="Search case ID or path..."
                        aria-label="Search reconstructed cases"
                        className="rounded-xl px-3 py-2 text-xs font-mono-data w-52"
                        style={{
                          background: 'var(--bg-elevated)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-strong)',
                        }}
                      />
                      <NatureBadge nature="Observed" />
                    </FilterBar>
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs font-mono-data" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th className="py-2 pr-3">Case ID</th>
                        <th className="py-2 pr-3">Classification</th>
                        <th className="py-2 pr-3">Elapsed</th>
                        <th className="py-2 pr-3">Longest Wait</th>
                        <th className="py-2">Ordered Path</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentAnalysis.cases
                        .filter((c, idx, arr) => {
                          if (statusFilter === 'Completed' && c.isIncomplete) return false;
                          if (statusFilter === 'Incomplete' && !c.isIncomplete) return false;
                          if (
                            classificationFilter !== 'ALL' &&
                            !c.tags.includes(classificationFilter as never)
                          ) {
                            return false;
                          }
                          if (
                            activityFilter !== 'ALL' &&
                            !c.orderedPath.includes(activityFilter)
                          ) {
                            return false;
                          }
                          if (
                            variantFilter !== 'ALL' &&
                            c.orderedPath.join(' → ') !== variantFilter
                          ) {
                            return false;
                          }
                          if (dateRangeFilter === 'RECENT' && idx < Math.floor(arr.length / 2)) {
                            return false;
                          }
                          if (dateRangeFilter === 'EARLY' && idx >= Math.ceil(arr.length / 2)) {
                            return false;
                          }
                          const q = caseSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.case_id.toLowerCase().includes(q) ||
                            c.status.toLowerCase().includes(q) ||
                            c.tags.some((t) => t.toLowerCase().includes(q)) ||
                            c.orderedPath.some((p) => p.toLowerCase().includes(q))
                          );
                        })
                        .map((c) => (
                        <tr key={c.case_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-3 pr-3 font-mono-data font-semibold">
                            <button
                              type="button"
                              onClick={() => setSelectedCaseId(c.case_id)}
                              className="text-left text-[#93C5FD] hover:text-white underline decoration-[#3B82F6]/50 underline-offset-4 cursor-pointer"
                            >
                              {c.case_id}
                            </button>
                            <div className="text-[11px] font-normal" style={{ color: 'var(--text-muted)' }}>
                              {c.status} &bull; {c.route_authorization}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex flex-wrap gap-1">
                              {c.tags.map((t) => (
                                <ClassificationBadge key={t} tag={t} />
                              ))}
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-mono-data">
                            {c.totalElapsedMinutes}m
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              wait {c.totalWaitMinutes}m / work {c.totalWorkMinutes}m
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-mono-data text-xs">
                            {c.longestWaitStep ? `${c.longestWaitStep} (${c.longestWaitMinutes}m)` : '-'}
                          </td>
                          <td className="py-3 text-xs font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                            {c.orderedPath.join(' → ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </>
            )
          )}
        </motion.div>
      </AnimatePresence>

      {/* Case Event Timeline Modal */}
      {(() => {
        const selectedCase = selectedCaseId && currentAnalysis
          ? currentAnalysis.cases.find((c) => c.case_id === selectedCaseId) ?? null
          : null;
        return (
          <GlassModal
            open={Boolean(selectedCase)}
            onClose={() => setSelectedCaseId(null)}
            title={selectedCase ? `Case Timeline: ${selectedCase.case_id}` : 'Case Timeline'}
            subtitle={
              selectedCase
                ? `${selectedCase.status} • ${selectedCase.totalElapsedMinutes}m elapsed (${selectedCase.totalWaitMinutes}m wait / ${selectedCase.totalWorkMinutes}m work)`
                : undefined
            }
          >
            {selectedCase && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {selectedCase.tags.map((t) => (
                    <ClassificationBadge key={t} tag={t} />
                  ))}
                </div>
                <div className="rounded-xl p-3.5 bg-slate-50/90 border border-slate-200/80 text-xs font-mono-data text-slate-700">
                  Ordered Path: {selectedCase.orderedPath.join(' → ')}
                </div>
                <div className="space-y-2">
                  {selectedCase.steps.map((step, idx) => (
                    <div
                      key={`${step.step_instance}-${idx}`}
                      className="rounded-xl p-3 bg-white/80 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {idx + 1}. {step.activity}{' '}
                          <span className="text-[11px] font-normal text-slate-500">
                            ({step.department} &bull; {step.actor_id})
                          </span>
                        </div>
                        <div className="font-mono-data text-[11px] text-slate-500 mt-0.5">
                          {step.startTime ? new Date(step.startTime).toISOString() : 'No Start'} →{' '}
                          {step.completeTime ? new Date(step.completeTime).toISOString() : 'In Progress'}
                        </div>
                      </div>
                      <div className="font-mono-data text-right">
                        <div className="text-[#2563EB]">Work: {step.workMinutes}m</div>
                        <div className="text-amber-600">Wait: {step.waitMinutes}m</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </GlassModal>
        );
      })()}
        </>
      )}
    </div>
  );
}
