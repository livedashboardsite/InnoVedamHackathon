import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { api } from "../api/client";
import EvidenceDrawer from "../components/EvidenceDrawer";

export default function CaseDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [drawer, setDrawer] = useState({ open: false, title: "", items: [] });

  useEffect(() => {
    api.caseDetail(id).then(setData);
  }, [id]);

  if (!data) return <div className="p-10 text-slate-500">Loading case details...</div>;

  const openEvidence = (title, ids) => {
    const items = data.path.filter((e) => ids.includes(e.event_id));
    setDrawer({ open: true, title, items });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div>
        <Link to="/cases" className="text-sm text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-4">
          <ArrowLeft size={14} /> Back to Explorer
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-slate-800">Case {data.id}</h1>
          <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
            {data.variant}
          </span>
          <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
            {data.elapsed_minutes} min total
          </span>
        </div>
      </div>

      {/* SOP vs Observed Strip */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <CheckCircle2 size={20} className="text-teal-600" />
          SOP Conformance
        </h2>
        <div className="flex gap-3 flex-wrap">
          {data.sop.map((step) => {
            const observed = data.path.some((p) => p.activity === step);
            return (
              <div key={step} className={`px-4 py-2 rounded-lg text-sm font-medium border-2 ${
                observed 
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                  : "bg-red-50 border-red-200 text-red-800 line-through"
              }`}>
                {step}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Steps struck through did not occur. Extra unauthorized steps appear below in the timeline.
        </p>
      </section>

      {/* Bottleneck Callout */}
      <section className="bg-amber-50 border border-amber-200 rounded-xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-amber-900 mb-2 flex items-center gap-2">
          <Clock size={20} />
          Major Bottleneck Detected
        </h2>
        <p className="text-sm text-amber-800 mb-4">
          The longest wait in this case was <b>{data.bottleneck.wait_minutes} minutes</b> between <b>{data.bottleneck.between[0]}</b> and <b>{data.bottleneck.between[1]}</b>.
        </p>
        <button
          onClick={() => openEvidence("Bottleneck Evidence", data.bottleneck.evidence_event_ids)}
          className="bg-amber-200 hover:bg-amber-300 text-amber-900 px-4 py-2 rounded-lg text-sm font-bold transition"
        >
          View Event Evidence
        </button>
      </section>

      {/* Reconstructed Timeline */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-6">Reconstructed Path (From Event Log)</h2>
        <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-4">
          {data.path.map((e) => {
            const isInSop = data.sop.includes(e.activity);
            const isLongWait = e.wait_before_minutes > 60;
            
            return (
              <div key={e.event_id} className="ml-8 relative">
                <span className={`absolute -left-[41px] top-1 w-5 h-5 rounded-full border-4 border-white shadow-sm ${isInSop ? "bg-teal-500" : "bg-red-500"}`} />
                
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                      {e.activity} 
                      {!isInSop && <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded">NOT IN SOP</span>}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      {new Date(e.timestamp).toLocaleString()} · Actor {e.actor} · ID {e.event_id}
                    </p>
                  </div>
                  <div className={`text-sm px-3 py-1 rounded-full font-bold ${isLongWait ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                    {e.wait_before_minutes === 0 ? "Start" : `Waited ${e.wait_before_minutes} min`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Deviations */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-800">Identified Deviations</h2>
        {data.deviations.map((d) => (
          <div key={d.id} className="bg-red-50 border border-red-200 rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold text-red-900 text-lg flex items-center gap-2">
                <AlertTriangle size={20} />
                {d.label}
              </h3>
              <span className="bg-red-200 text-red-900 px-3 py-1 rounded-full text-xs font-bold uppercase">
                {d.harmful ? "Harmful" : "Beneficial"}
              </span>
            </div>
            <p className="text-sm text-red-800 mb-4">{d.rationale}</p>
            <button
              onClick={() => openEvidence(d.label, d.evidence_event_ids)}
              className="bg-red-200 hover:bg-red-300 text-red-900 px-4 py-2 rounded-lg text-sm font-bold transition"
            >
              View Evidence
            </button>
          </div>
        ))}
      </section>

      {/* The Drawer Component */}
      <EvidenceDrawer
        open={drawer.open}
        onClose={() => setDrawer({ ...drawer, open: false })}
        title={drawer.title}
        items={drawer.items}
      />
    </div>
  );
}