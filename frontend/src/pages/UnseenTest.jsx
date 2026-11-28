import { useState } from "react";
import { PlayCircle, CheckCircle2, Clock, Route, Search } from "lucide-react";
import { api } from "../api/client";
import EvidenceDrawer from "../components/EvidenceDrawer"; // Import the drawer

export default function UnseenTest({ domain }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  
  // State for the Evidence Drawer
  const [drawer, setDrawer] = useState({ open: false, title: "", items: [] });

  const runTest = async () => {
    setLoading(true);
    setResult(null);
    try {
      const data = await api.analyzeUnseen(domain);
      setResult(data);
    } catch (err) {
      console.error(err);
      alert("Backend error: Ensure the API is running and supports the unseen endpoint.");
    } finally {
      setLoading(false);
    }
  };

  // Function to handle clicking a step in the path
  const handleStepClick = (stepName) => {
    // In a real app, the backend would send specific evidence per step.
    // For our mock, we will just create a fake event for the clicked step.
    const mockEvent = {
      event_id: `U-E-${stepName.toUpperCase()}`,
      timestamp: new Date().toISOString(),
      actor: "System Automated",
      activity: stepName
    };
    
    setDrawer({
      open: true,
      title: `Evidence for: ${stepName}`,
      items: [mockEvent] // You can replace this with real data from the backend later
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Unseen Data Evaluation</h1>
        <p className="text-sm text-slate-600 mt-1">
          Passes a new, unseen case through the backend pipeline to demonstrate real-time process discovery.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm text-center">
        {!result && !loading && (
          <button 
            onClick={runTest}
            className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 mx-auto transition-transform hover:scale-105 active:scale-95 shadow-lg shadow-teal-600/20"
          >
            <PlayCircle size={24} /> Run Unseen Test for {domain.replace(/_/g, " ")}
          </button>
        )}

        {loading && (
          <div className="text-teal-600 animate-pulse font-medium text-lg flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
            Analyzing unseen event log on backend...
          </div>
        )}

        {result && (
          <div className="text-left space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center gap-2 text-emerald-600 font-bold border-b border-slate-200 pb-4">
              <CheckCircle2 size={24} /> Analysis Complete 
              <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs ml-auto">
                Case ID: {result.case_id || "UNKNOWN"}
              </span>
            </div>
            
            <div className="grid grid-cols-2 gap-6">
              
              {/* Left Box: Path & Times */}
              <div className="space-y-4">
                <div className="bg-slate-50 p-5 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500 uppercase font-bold flex items-center gap-2 mb-3">
                    <Route size={16}/> Reconstructed Ordered Path
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {result.ordered_path?.map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        {/* CHANGED: Made this a clickable button with hover effects */}
                        <button 
                          onClick={() => handleStepClick(step)}
                          className="bg-white border border-slate-300 hover:border-teal-500 hover:bg-teal-50 px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm transition group flex items-center gap-1"
                        >
                          {step}
                          <Search size={12} className="text-slate-300 group-hover:text-teal-500" />
                        </button>
                        {idx !== result.ordered_path.length - 1 && <span className="text-slate-400">→</span>}
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2">Click any step to view its evidence.</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500 uppercase font-bold">Elapsed Time</div>
                    <div className="font-bold text-2xl text-slate-800 mt-1">{result.elapsed_minutes} <span className="text-sm font-normal">mins</span></div>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg border border-red-100">
                    <div className="text-xs text-red-500 uppercase font-bold flex items-center gap-1">
                      <Clock size={14}/> Longest Wait
                    </div>
                    <div className="font-bold text-2xl text-red-700 mt-1">{result.longest_wait_minutes} <span className="text-sm font-normal">mins</span></div>
                  </div>
                </div>
              </div>

              {/* Right Box: Bottleneck & Evidence */}
              <div className="space-y-4">
                <div className="bg-amber-50 p-5 rounded-lg border border-amber-200 h-full">
                  <div className="text-xs text-amber-700 uppercase font-bold mb-2">Detected Bottleneck</div>
                  <p className="text-amber-900 font-medium">
                    {result.bottleneck?.between?.join(" → ") || "None detected"}
                  </p>
                  <p className="text-sm text-amber-700 mt-1">
                    Avg wait: {result.bottleneck?.wait_minutes || 0} mins
                  </p>
                  <div className="mt-4 text-xs text-amber-600">
                    <b>Evidence Used:</b> {result.evidence_event_ids?.join(", ")}
                  </div>
                </div>
              </div>

            </div>
            
            <button onClick={() => setResult(null)} className="text-teal-600 font-medium text-sm hover:underline mt-4">
              ← Test another case
            </button>
          </div>
        )}
      </div>

      {/* Render the Evidence Drawer at the bottom */}
      <EvidenceDrawer 
        open={drawer.open} 
        onClose={() => setDrawer({ ...drawer, open: false })} 
        title={drawer.title} 
        items={drawer.items} 
      />
    </div>
  );
}