import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { AlertTriangle, Activity, ShieldCheck } from "lucide-react";
import { api } from "../api/client";

export default function Dashboard({ domain }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setData(null);

    api.overview(domain)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError("Failed to connect to backend. Ensure the API is running.");
        setLoading(false);
      });
  }, [domain]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p>Fetching real-time process metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-8 max-w-2xl mx-auto mt-10 text-center">
        <AlertTriangle size={48} className="mx-auto text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-red-800 mb-2">Connection Error</h2>
        <p className="text-red-600">{error}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="mt-6 bg-red-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-red-700 transition"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 capitalize">Dashboard Overview</h1>
        <p className="text-sm text-slate-500 mt-1">Live operational metrics for the {domain.replace(/_/g, " ")} dataset.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '0ms' }}>
          <div className="text-sm text-slate-500 font-medium">Cases analyzed</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.case_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <div className="text-sm text-slate-500 font-medium">Variants found</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.variant_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <div className="text-sm text-slate-500 font-medium">Happy-path share</div>
          <div className="text-3xl font-bold mt-1 text-emerald-600">{data.happy_path_percent}%</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '300ms' }}>
          <div className="text-sm text-slate-500 font-medium">Avg elapsed time</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.avg_elapsed_minutes} <span className="text-lg text-slate-400 font-normal">min</span></div>
        </div>
      </div>

      {/* 3-Column Layout: Chart, Bottlenecks, Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Col 1: Variant Distribution */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Activity size={18} className="text-teal-500" /> Variant Distribution
          </h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.variant_distribution || []}>
              <XAxis dataKey="variant" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={70} />
              <YAxis />
              <Tooltip cursor={{fill: '#f1f5f9'}}/>
              <Bar dataKey="cases" fill="#0d9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Col 2: Top Bottlenecks */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" /> Top Bottlenecks
          </h2>
          <ul className="space-y-3">
            {(data.top_bottlenecks || []).map((b) => (
              <li key={b.id} className="bg-slate-50 rounded-lg p-3 border border-slate-100 flex justify-between items-center">
                <div>
                  <div className="font-medium text-sm text-slate-800">{b.from} → {b.to}</div>
                  <div className="text-xs text-slate-500">{b.affected_cases} cases affected</div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-red-600">{b.total_hours_lost} h</span>
                  <div className="text-[10px] text-slate-400 uppercase">Lost</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Col 3: Recent Anomalies (NEW) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <ShieldCheck size={18} className="text-blue-500" /> System Health Feed
          </h2>
          <div className="space-y-4">
            <div className="border-l-4 border-red-500 pl-3">
              <p className="text-sm font-bold text-slate-800">Missing Control Detected</p>
              <p className="text-xs text-slate-500">QA step bypassed in Case C-003.</p>
              <span className="text-[10px] font-medium text-slate-400">2 mins ago</span>
            </div>
            <div className="border-l-4 border-amber-500 pl-3">
              <p className="text-sm font-bold text-slate-800">Unauthorized Loop</p>
              <p className="text-xs text-slate-500">Approval re-entry detected in 18% of cases.</p>
              <span className="text-[10px] font-medium text-slate-400">15 mins ago</span>
            </div>
            <div className="border-l-4 border-amber-500 pl-3">
              <p className="text-sm font-bold text-slate-800">Queue Delay Increase</p>
              <p className="text-xs text-slate-500">Build → QA wait time increased by 12%.</p>
              <span className="text-[10px] font-medium text-slate-400">1 hr ago</span>
            </div>
            <div className="border-l-4 border-emerald-500 pl-3">
              <p className="text-sm font-bold text-slate-800">Fast Path Authorized</p>
              <p className="text-xs text-slate-500">New alternative route approved by Admin.</p>
              <span className="text-[10px] font-medium text-slate-400">3 hrs ago</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}