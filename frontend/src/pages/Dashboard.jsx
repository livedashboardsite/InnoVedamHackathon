import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../api/client";

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.overview().then(setData);
  }, []);

  if (!data) return <div className="p-10 text-slate-500">Loading dashboard data...</div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-800">Dashboard Overview</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-sm text-slate-500">Cases analyzed</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.case_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-sm text-slate-500">Variants found</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.variant_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-sm text-slate-500">Happy-path share</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.happy_path_percent}%</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-sm text-slate-500">Avg elapsed</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.avg_elapsed_minutes} min</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-3">Variant Distribution</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.variant_distribution}>
              <XAxis dataKey="variant" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="cases" fill="#0d9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Bottlenecks List */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-3">Top Bottlenecks (By Time Lost)</h2>
          <ul className="space-y-3">
            {data.top_bottlenecks.map((b) => (
              <li key={b.id} className="flex justify-between items-center border-b pb-2 last:border-0">
                <div>
                  <div className="font-medium text-sm text-slate-800">{b.from} → {b.to}</div>
                  <div className="text-xs text-slate-500">{b.affected_cases} cases · {b.avg_wait_minutes} min avg wait</div>
                </div>
                <span className="text-sm font-semibold text-red-600">{b.total_hours_lost} h</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}