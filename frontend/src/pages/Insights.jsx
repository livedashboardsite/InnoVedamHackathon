import { useEffect, useState } from "react";
import { Lightbulb, TrendingDown, AlertCircle } from "lucide-react";
import { api } from "../api/client";

export default function Insights() {
  const [opts, setOpts] = useState([]);

  useEffect(() => {
    api.optimizations().then(setOpts);
  }, []);

  if (!opts.length) return <div className="p-10 text-slate-500">Loading insights...</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Lightbulb className="text-amber-500" /> Evidence-Based Optimizations
        </h1>
        <p className="text-sm text-slate-600 mt-1">Actionable recommendations derived from event statistics.</p>
      </div>

      <div className="space-y-4">
        {opts.map((o) => (
          <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-2">{o.recommendation}</h2>
            
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className="bg-slate-50 p-4 rounded-lg">
                <div className="text-xs font-bold text-slate-500 uppercase mb-1">The Problem</div>
                <p className="text-sm text-slate-700">{o.basis}</p>
              </div>
              <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-100">
                <div className="text-xs font-bold text-emerald-600 uppercase mb-1 flex items-center gap-1">
                  <TrendingDown size={14} /> Quantified Benefit
                </div>
                <p className="text-sm text-emerald-900 font-medium">{o.quantified_benefit}</p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 text-xs text-amber-700 bg-amber-50 p-3 rounded-lg">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <p><b>Risk to consider:</b> {o.risk}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}