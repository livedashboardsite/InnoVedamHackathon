import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, AlertTriangle, Clock, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../api/client";
import EvidenceDrawer from "../components/EvidenceDrawer";

export default function CaseDetail({ domain }) {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [drawer, setDrawer] = useState({ open: false, title: "", subtitle: "", type: "", items: [] });

  useEffect(() => {
    setData(null);
    setError(null);
    
    api.caseDetail(id, domain)
      .then((res) => {
        if (!res || Object.keys(res).length === 0) {
          setError("Case not found in the current dataset.");
        } else {
          setData(res);
        }
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to connect to backend.");
      });
  }, [id, domain]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500">
        <XCircle size={48} className="text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-800 mb-2">Error</h2>
        <p className="text-red-600 mb-4">{error}</p>
        <Link to="/cases" className="bg-slate-800 text-white px-6 py-2 rounded-lg">Back to Explorer</Link>
      </div>
    );
  }

  if (!data) return <div className="p-10 text-slate-500 text-center">Loading case data...</div>;

  const safePath = Array.isArray(data.path) ? data.path : [];
  const safeSop = Array.isArray(data.sop) ? data.sop : [];
  const safeDeviations = Array.isArray(data.deviations) ? data.deviations : [];

  const openEvidence = (title, subtitle, type, ids) => {
    const safeIds = Array.isArray(ids) ? ids : [];
    let items = safePath.filter((e) => safeIds.includes(e?.event_id));
    
    if (items.length === 0 && safeIds.length > 0) {
        items = [{ event_id: safeIds[0], timestamp: new Date().toISOString(), actor: "System", activity: "Data missing from backend" }];
    }
    setDrawer({ open: true, title, subtitle, type, items });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <Link to="/cases" className="text-sm text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-4">
          <ArrowLeft size={14} /> Back to Explorer
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-slate-800">Case {data.id || id}</h1>
          <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold uppercase">
            {data.variant || "Unknown"}
          </span>
          <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold uppercase">
            {data.elapsed_minutes || 0} min
          </span>
        </div>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <CheckCircle2 size={20} className="text-teal-600" /> SOP Conformance
        </h2>
        <div className="flex gap-3 flex-wrap">
          {safeSop.map((step, i) => {
            const observed = safePath.some((p) => p?.activity === step);
            return (
              <div key={i} className={`px-4 py-2 rounded-lg text-sm font-medium border-2 ${observed ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-800 line-through"}`}>
                {step}
              </div>
            );
          })}
        </div>
      </section>

      {/* BOTTLENECK SECTION */}
      {data.bottleneck && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-bold text-amber-900 mb-2 flex items-center gap-2">
            <Clock size={20} /> Major Bottleneck Detected
          </h2>
          <p className="text-sm text-amber-800 mb-4">
            Longest wait was <b>{data.bottleneck.wait_minutes || 0} min</b> between <b>{data.bottleneck.between?.[0]}</b> and <b>{data.bottleneck.between?.[1]}</b>.
          </p>
          <button 
            onClick={() => openEvidence("Bottleneck Analysis", `Longest wait time between ${data.bottleneck.between?.[0]} and ${data.bottleneck.between?.[1]}`, "bottleneck", data.bottleneck.evidence_event_ids)} 
            className="bg-amber-200 hover:bg-amber-300 text-amber-900 px-4 py-2 rounded-lg text-sm font-bold transition"
          >
            View Event Evidence
          </button>
        </section>
      )}

      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-6">Reconstructed Path (From Event Log)</h2>
        <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-4">
          {safePath.map((e, i) => {
            const isInSop = safeSop.includes(e?.activity);
            return (
              <div key={i} className="ml-8 relative">
                <span className={`absolute -left-[41px] top-1 w-5 h-5 rounded-full border-4 border-white shadow-sm ${isInSop ? "bg-teal-500" : "bg-red-500"}`} />
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                      {e?.activity || "Unknown"} 
                      {!isInSop && <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded">NOT IN SOP</span>}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      {e?.timestamp ? new Date(e.timestamp).toLocaleString() : "No timestamp"} · Actor {e?.actor || "Unknown"} · ID {e?.event_id || "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* DEVIATION SECTION */}
      {safeDeviations.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-800">Identified Deviations</h2>
          {safeDeviations.map((d, i) => (
            <div key={i} className="bg-red-50 border border-red-200 rounded-xl p-6 shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-red-900 text-lg flex items-center gap-2">
                  <AlertTriangle size={20} /> {d?.label || "Unauthorized Deviation"}
                </h3>
                <span className="bg-red-200 text-red-900 px-3 py-1 rounded-full text-xs font-bold uppercase">
                  {d?.harmful ? "Harmful" : "Beneficial"}
                </span>
              </div>
              <p className="text-sm text-red-800 mb-4">{d?.rationale || "No rationale provided."}</p>
              <button 
                onClick={() => openEvidence("Deviation Details", `Evidence for: ${d?.label || "Unauthorized step"}`, "deviation", d?.evidence_event_ids)} 
                className="bg-red-200 hover:bg-red-300 text-red-900 px-4 py-2 rounded-lg text-sm font-bold transition"
              >
                View Evidence
              </button>
            </div>
          ))}
        </section>
      )}

      <EvidenceDrawer 
        open={drawer.open} 
        onClose={() => setDrawer({ ...drawer, open: false })} 
        title={drawer.title} 
        subtitle={drawer.subtitle}
        type={drawer.type}
        items={drawer.items} 
      />
    </div>
  );
}