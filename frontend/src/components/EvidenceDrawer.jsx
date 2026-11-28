import { X, Clock, AlertTriangle } from "lucide-react";
import { createPortal } from "react-dom";

export default function EvidenceDrawer({ open, onClose, title, subtitle, type, items }) {
  if (!open) return null;

  const isBottleneck = type === "bottleneck";

  const drawerContent = (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex justify-end"
      style={{ zIndex: 99999 }} 
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dynamic Header based on type */}
        <div className={`p-6 border-b flex justify-between items-start ${isBottleneck ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
              {isBottleneck ? <Clock size={20} className="text-amber-600"/> : <AlertTriangle size={20} className="text-red-600"/>}
              {title}
            </h3>
            <p className="text-sm mt-1 text-slate-600">{subtitle}</p>
          </div>
          <button onClick={onClose} className="p-2 bg-white/50 hover:bg-white rounded-full transition text-slate-600">
            <X size={20} />
          </button>
        </div>
        
        <div className="flex-1 overflow-auto p-6">
          <div className="mb-4 flex items-center gap-2">
             <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wide ${isBottleneck ? 'bg-amber-200 text-amber-900' : 'bg-red-200 text-red-900'}`}>
                {isBottleneck ? "Bottleneck Evidence" : "Deviation Evidence"}
             </span>
             <span className="text-xs text-slate-500">{items.length} events found</span>
          </div>

          <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100 text-slate-600 font-medium">
              <tr>
                <th className="p-3 border-b">Event ID</th>
                <th className="p-3 border-b">Timestamp</th>
                <th className="p-3 border-b">Actor</th>
                <th className="p-3 border-b">Activity</th>
              </tr>
            </thead>
            <tbody>
              {items && items.length > 0 ? (
                items.map((e, index) => (
                  <tr key={index} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="p-3 font-mono text-xs text-teal-600 font-bold">{e?.event_id || "N/A"}</td>
                    <td className="p-3 text-xs text-slate-600">{e?.timestamp ? new Date(e.timestamp).toLocaleString() : "N/A"}</td>
                    <td className="p-3 text-xs text-slate-600">{e?.actor || "N/A"}</td>
                    <td className="p-3 text-xs font-medium text-slate-800">{e?.activity || "N/A"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-slate-500 italic">No specific event data found for this evidence.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return createPortal(drawerContent, document.body);
}