import { useEffect, useState } from "react";
// Added MiniMap to the imports
import ReactFlow, { Background, Controls, MarkerType, MiniMap } from "reactflow";
import "reactflow/dist/style.css";
import { api } from "../api/client";
import { Activity, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";

const colorByStatus = {
  conforms: "#10b981", // Green
  authorized_alt: "#f59e0b", // Amber
  unauthorized: "#ef4444", // Red
};

export default function ProcessMap({ domain }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    api.processMap(domain).then((data) => {
      // 1. Dynamic Auto-Layout
      const depths = {};
      data.nodes.forEach(n => depths[n.id] = 0);
      for(let i=0; i<3; i++) { 
        data.edges.forEach(e => {
          depths[e.target] = Math.max(depths[e.target], depths[e.source] + 1);
        });
      }
      const levelCounts = {};
      
      const formattedNodes = data.nodes.map((n) => {
        const depth = depths[n.id] || 0;
        levelCounts[depth] = (levelCounts[depth] || 0) + 1;
        
        return {
          id: n.id,
          position: { x: depth * 250, y: levelCounts[depth] * 120 },
          data: { 
            raw: n,
            label: (
              <div className="text-center">
                <div className="font-bold text-sm">{n.label || n.id}</div>
                <div className={`text-[10px] font-medium mt-1 ${n.sop ? "text-teal-600" : "text-red-600"}`}>
                  {n.sop ? "In SOP" : "Not in SOP"}
                </div>
              </div>
            ) 
          },
          style: {
            background: n.sop ? "#ecfeff" : "#fef2f2",
            border: `2px solid ${n.sop ? "#0891b2" : "#dc2626"}`,
            borderRadius: "10px",
            padding: "10px",
            width: 160,
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
            cursor: "pointer",
          },
        };
      });

      const formattedEdges = data.edges.map((e) => ({
        id: e.id || `${e.source}-${e.target}`,
        source: e.source,
        target: e.target,
        label: `${e.frequency} runs · ${e.avg_wait_minutes}m`,
        labelStyle: { fontSize: 10, fill: "#475569", fontWeight: "bold" },
        labelBgStyle: { fill: "#ffffff", fillOpacity: 0.8 },
        style: { stroke: colorByStatus[e.status] || "#64748b", strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: colorByStatus[e.status] || "#64748b" },
        type: "smoothstep",
        // THIS MAKES THE RED EDGES MOVE
        animated: e.status === "unauthorized", 
      }));

      setNodes(formattedNodes);
      setEdges(formattedEdges);
    }).catch(console.error);
  }, [domain]);

  return (
    <div className="flex gap-4 h-[calc(100vh-8rem)] max-w-7xl mx-auto">
      
      {/* LEFT SIDE: The Map */}
      <div className="flex-1 flex flex-col space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Process Map</h1>
          <p className="text-sm text-slate-500">Click any node to inspect its operational metrics.</p>
        </div>
        
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex-1 overflow-hidden relative">
          <ReactFlow 
            nodes={nodes} 
            edges={edges} 
            fitView
            onNodeClick={(event, node) => setSelectedNode(node.data.raw)}
            onPaneClick={() => setSelectedNode(null)}
          >
            <Background color="#cbd5e1" gap={16} />
            <Controls />
            
            {/* NEW: Add the MiniMap */}
            <MiniMap 
              nodeColor={(n) => {
                return n.style.border.includes('dc2626') ? '#ef4444' : '#0d9488';
              }}
              maskColor="rgba(241, 245, 249, 0.7)"
              className="bg-white border border-slate-200 rounded-lg shadow-sm"
            />

          </ReactFlow>
        </div>
      </div>

      {/* RIGHT SIDE: The Inspector Window */}
      {selectedNode && (
        <div className="w-80 bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col animate-fade-in-up">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">{selectedNode.label || selectedNode.id}</h2>
              <p className="text-xs text-slate-500 font-mono mt-1">ID: {selectedNode.id}</p>
            </div>
            <button onClick={() => setSelectedNode(null)} className="text-slate-400 hover:text-slate-700 font-bold text-xl transition">&times;</button>
          </div>

          <div className="space-y-4 flex-1">
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-bold mb-1 flex items-center gap-1">
                <CheckCircle2 size={14} className={selectedNode.sop ? "text-emerald-500" : "text-red-500"} /> 
                SOP Conformance
              </div>
              <p className="text-sm font-medium text-slate-800">
                {selectedNode.sop ? "This is a standard, required step in the SOP." : "Warning: This activity is not in the documented SOP."}
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-bold mb-1 flex items-center gap-1">
                <Activity size={14} className="text-blue-500" /> Execution Frequency
              </div>
              <p className="text-2xl font-bold text-slate-800">{selectedNode.frequency || "—"} <span className="text-sm font-normal text-slate-500">runs</span></p>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
              <div className="text-xs text-slate-500 uppercase font-bold mb-1 flex items-center gap-1">
                <Clock size={14} className="text-amber-500" /> Avg Wait Time
              </div>
              <p className="text-2xl font-bold text-slate-800">{selectedNode.avg_wait_minutes || "—"} <span className="text-sm font-normal text-slate-500">mins</span></p>
            </div>
            
            {!selectedNode.sop && (
               <div className="bg-red-50 p-4 rounded-lg border border-red-100">
                <div className="text-xs text-red-600 uppercase font-bold mb-1 flex items-center gap-1">
                  <AlertTriangle size={14} /> Action Required
                </div>
                <p className="text-sm text-red-800">
                  Investigate why this unauthorized step is occurring and assess if it adds risk to the process.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}