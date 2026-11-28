import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { AlertTriangle } from "lucide-react";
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
          className="mt-6 bg-red-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-red-700"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-800 capitalize">Dashboard Overview: {domain.replace(/_/g, " ")}</h1>

           <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '0ms' }}>
          <div className="text-sm text-slate-500">Cases analyzed</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.case_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <div className="text-sm text-slate-500">Variants found</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.variant_count}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <div className="text-sm text-slate-500">Happy-path share</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.happy_path_percent}%</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm animate-fade-in-up" style={{ animationDelay: '300ms' }}>
          <div className="text-sm text-slate-500">Avg elapsed</div>
          <div className="text-3xl font-bold mt-1 text-slate-800">{data.avg_elapsed_minutes} min</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-3">Variant Distribution</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.variant_distribution || []}>
              <XAxis dataKey="variant" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="cases" fill="#0d9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800 mb-3">Top Bottlenecks</h2>
          <ul className="space-y-3">
            {(data.top_bottlenecks || []).map((b) => (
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