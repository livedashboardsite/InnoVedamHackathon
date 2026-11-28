import { useEffect, useState } from "react";
import ReactFlow, { Background, Controls, MarkerType } from "reactflow";
import "reactflow/dist/style.css";
import { api } from "../api/client";

const colorByStatus = {
  conforms: "#10b981", // Green
  authorized_alt: "#f59e0b", // Amber
  unauthorized: "#ef4444", // Red
};

export default function ProcessMap() {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);

  useEffect(() => {
    api.processMap().then((data) => {
      // 1. Manually position the nodes for a clean left-to-right flow
      const layout = {
        "Intake": { x: 0, y: 150 },
        "Build": { x: 250, y: 150 },
        "Approval loop": { x: 250, y: 0 }, // Placed above Build
        "QA": { x: 500, y: 150 },
        "Release": { x: 750, y: 150 }
      };

      // 2. Format Nodes
      const formattedNodes = data.nodes.map((n) => ({
        id: n.id,
        position: layout[n.id] || { x: 0, y: 0 },
        data: { 
          label: (
            <div className="text-center">
              <div className="font-bold text-sm">{n.label}</div>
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
          width: 140,
          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
        },
      }));

      // 3. Format Edges (Arrows)
      const formattedEdges = data.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: `${e.frequency} runs · ${e.avg_wait_minutes}m wait`,
        labelStyle: { fontSize: 10, fill: "#475569", fontWeight: "bold" },
        labelBgStyle: { fill: "#ffffff", fillOpacity: 0.8 },
        style: { stroke: colorByStatus[e.status] || "#64748b", strokeWidth: 2 },
        markerEnd: { 
          type: MarkerType.ArrowClosed, 
          color: colorByStatus[e.status] || "#64748b" 
        },
        type: "smoothstep",
      }));

      setNodes(formattedNodes);
      setEdges(formattedEdges);
    });
  }, []);

  return (
    <div className="space-y-4 max-w-6xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Interactive Process Map</h1>
        <p className="text-sm text-slate-600 mt-1">
          Visualizing the actual event flow. 
          <span className="text-emerald-600 font-bold ml-2">Green = Standard</span>, 
          <span className="text-amber-600 font-bold ml-2">Amber = Authorized Alt</span>, 
          <span className="text-red-600 font-bold ml-2">Red = Unauthorized</span>.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex-1 overflow-hidden relative">
        <ReactFlow nodes={nodes} edges={edges} fitView>
          <Background color="#cbd5e1" gap={16} />
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
}