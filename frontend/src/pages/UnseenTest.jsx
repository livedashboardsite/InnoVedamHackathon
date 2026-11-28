import { useState } from "react";
import { PlayCircle, CheckCircle2 } from "lucide-react";
import { api } from "../api/client";

export default function UnseenTest() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const runTest = async () => {
    setLoading(true);
    setResult(null);
    const data = await api.analyzeUnseen();
    setResult(data);
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Unseen Data Test</h1>
        <p className="text-sm text-slate-600 mt-1">
          Simulates the jury's evaluation by passing an unseen event log through the exact same pipeline.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm text-center">
        {!result && !loading && (
          <button 
            onClick={runTest}
            className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 mx-auto transition"
          >
            <PlayCircle size={24} /> Run Unseen Test
          </button>
        )}

        {loading && (
          <div className="text-slate-500 animate-pulse font-medium text-lg">
            Analyzing unseen event log...
          </div>
        )}

        {result && (
          <div className="text-left space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center gap-2 text-emerald-600 font-bold border-b pb-4">
              <CheckCircle2 size={24} /> Analysis Complete for Case {result.case_id}
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-lg">
                <div className="text-xs text-slate-500 uppercase font-bold">Predicted Path</div>
                <div className="font-medium text-slate-800 mt-1">{result.ordered_path.join(" → ")}</div>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg">
                <div className="text-xs text-slate-500 uppercase font-bold">Elapsed Time</div>
                <div className="font-medium text-slate-800 mt-1">{result.elapsed_minutes} min</div>
              </div>
              <div className="bg-red-50 p-4 rounded-lg border border-red-100">
                <div className="text-xs text-red-500 uppercase font-bold">Longest Wait</div>
                <div className="font-medium text-red-700 mt-1">{result.longest_wait_minutes} min</div>
              </div>
            </div>

            <div className="text-xs text-slate-500 bg-slate-100 p-4 rounded-lg">
              <b>Detected Bottleneck:</b> {result.bottleneck.between.join(" → ")} ({result.bottleneck.wait_minutes} mins) <br/>
              <b>Evidence Events Used:</b> {result.evidence_event_ids.join(", ")}
            </div>
            
            <button onClick={() => setResult(null)} className="text-teal-600 font-medium text-sm hover:underline">
              Run again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}