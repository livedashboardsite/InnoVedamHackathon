import { X } from "lucide-react";

export default function EvidenceDrawer({ open, onClose, title, items }) {
  if (!open) return null;
  return (
    // Added animate-fade-in to the background overlay
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        // Added animate-slide-in-right to the main drawer panel
        className="w-[500px] bg-white h-full p-6 overflow-auto shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6 border-b pb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800">{title}</h3>
            <p className="text-xs text-slate-500 mt-1">Raw event evidence supporting this finding.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition">
            <X size={20} className="text-slate-500" />
          </button>
        </div>
        
        <div className="flex-1">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-medium">
              <tr>
                <th className="p-3">Event ID</th>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Activity</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.event_id} className="border-b border-slate-100 last:border-0">
                  <td className="p-3 font-mono text-xs text-teal-600 font-bold">{e.event_id}</td>
                  <td className="p-3 text-xs text-slate-600">{new Date(e.timestamp).toLocaleString()}</td>
                  <td className="p-3 text-xs text-slate-600">{e.actor}</td>
                  <td className="p-3 text-xs font-medium text-slate-800">{e.activity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}