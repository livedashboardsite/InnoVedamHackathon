import { useEffect, useState } from "react";
import { Lightbulb, TrendingDown, AlertCircle, FileText, CheckCircle2 } from "lucide-react";
import { api } from "../api/client";

export default function Insights({ domain }) {
  const [opts, setOpts] = useState([]);

  useEffect(() => {
    api.optimizations(domain).then(setOpts).catch(console.error);
  }, [domain]);

  if (!opts.length) return <div className="p-10 text-slate-500">Loading insights or none available for this domain...</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Lightbulb className="text-amber-500" /> Evidence-Based Optimizations
        </h1>
        <p className="text-sm text-slate-600 mt-1">Recommendations derived from statistical analysis of event logs.</p>
      </div>

      <div className="space-y-6">
        {opts.map((o) => (
          <div key={o.id} className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            
            <div className="bg-slate-50 p-5 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-800">{o.recommendation}</h2>
            </div>
            
            <div className="p-5 grid grid-cols-2 gap-6">
              {/* LEFT: Evidence & Observation */}
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                    <FileText size={14} /> Factual Observation (Basis)
                  </div>
                  <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">{o.basis}</p>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                    <CheckCircle2 size={14} /> Evidence Citations
                  </div>
                  <div className="flex flex-wrap gap-2">
                     {/* Dynamic generation of evidence tags */}
                     {(o.evidence_event_ids || []).map(id => (
                        <span key={id} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-md border border-blue-100 font-mono">
                          Event: {id}
                        </span>
                     ))}
                  </div>
                </div>
              </div>

              {/* RIGHT: Impact & Assumptions */}
              <div className="space-y-4">
                <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-100">
                  <div className="text-xs font-bold text-emerald-600 uppercase mb-1 flex items-center gap-1">
                    <TrendingDown size={14} /> Quantified Benefit
                  </div>
                  <p className="text-sm text-emerald-900 font-medium">{o.quantified_benefit}</p>
                </div>
                
                <div className="bg-amber-50 p-4 rounded-lg border border-amber-100">
                  <div className="text-xs font-bold text-amber-700 uppercase mb-1 flex items-center gap-1">
                    <AlertCircle size={14} /> Analytical Assumption
                  </div>
                  <p className="text-xs text-amber-800">{o.risk}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}