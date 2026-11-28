import { Info } from 'lucide-react';

export interface MockMetric {
  label: string;
  value: string;
  delta: string;
}

export interface MockRow {
  primary: string;
  secondary: string;
  status: string;
  meta: string;
}

export interface PlaceholderSectionData {
  title: string;
  description: string;
  metrics: MockMetric[];
  tableTitle: string;
  rows: MockRow[];
}

export function MockDataNotice({
  text = 'Displayed metrics and records below are clearly labeled mock placeholder data for Phase 1 authentication verification.',
}: {
  text?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-violet-50/80 px-4 py-2.5 text-xs text-violet-900">
      <Info className="h-4 w-4 shrink-0 text-violet-700" />
      <span>
        <strong>Mock Data (Phase 1):</strong> {text}
      </span>
    </div>
  );
}

export function PlaceholderSectionView({ data }: { data: PlaceholderSectionData }) {
  return (
    <div className="space-y-6">
      <MockDataNotice />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {data.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{data.description}</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {data.metrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="text-xs font-medium text-slate-500">
                {metric.label}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">
                {metric.value}
              </div>
              <div className="mt-1 text-xs font-medium text-violet-700">
                {metric.delta}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {data.tableTitle}
          </h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            Mock Sample
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {data.rows.map((row, idx) => (
            <div
              key={`${row.primary}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-6 py-3.5"
            >
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {row.primary}
                </div>
                <div className="text-xs text-slate-500">{row.secondary}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 font-mono-data">
                  {row.meta}
                </span>
                <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-800">
                  {row.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
