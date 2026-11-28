import { useEffect, useState } from "react";
import ReactFlow, { Background, Controls, MarkerType } from "reactflow";
import "reactflow/dist/style.css";
import { api } from "../api/client";

const colorByStatus = {
  conforms: "#10b981", // Green
  authorized_alt: "#f59e0b", // Amber
  unauthorized: "#ef4444", // Red
};

export default function ProcessMap({ domain }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);

  useEffect(() => {
    api.processMap(domain).then((data) => {
      // 1. Dynamic Auto-Layout (Topological Sort approximation)
      // This assigns X/Y coordinates based on how many steps it is from the start
      const depths = {};
      data.nodes.forEach(n => depths[n.id] = 0);
      
      // Simple iterative depth calculation (assuming no infinite cycles for layout purposes)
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
      }));

      setNodes(formattedNodes);
      setEdges(formattedEdges);
    }).catch(console.error);
  }, [domain]);

  return (
    <div className="space-y-4 max-w-6xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Process Map: {domain.replace(/_/g, " ").toUpperCase()}</h1>
        <div className="flex gap-4 mt-2 text-sm font-medium">
          <span className="text-emerald-600 flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> Standard</span>
          <span className="text-amber-600 flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-amber-500"></div> Authorized Alt</span>
          <span className="text-red-600 flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500"></div> Unauthorized</span>
        </div>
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