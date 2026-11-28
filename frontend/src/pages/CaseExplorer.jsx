import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

export default function CaseExplorer() {
  const [cases, setCases] = useState([]);

  useEffect(() => {
    api.cases().then(setCases);
  }, []);

  if (!cases.length) return <div className="p-10 text-slate-500">Loading cases...</div>;

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Case Explorer</h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100 text-slate-600 font-medium">
            <tr>
              <th className="p-4">Case ID</th>
              <th className="p-4">Variant</th>
              <th className="p-4">Status</th>
              <th className="p-4">Elapsed Time</th>
              <th className="p-4">Longest Wait</th>
              <th className="p-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                <td className="p-4 font-mono text-xs font-medium text-slate-800">{c.id}</td>
                <td className="p-4 text-slate-700">{c.variant}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    c.status === "complete" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                  }`}>
                    {c.status.replace("_", " ")}
                  </span>
                </td>
                <td className="p-4 text-slate-700">{c.elapsed_minutes} min</td>
                <td className={`p-4 font-medium ${c.longest_wait_minutes > 60 ? "text-red-600" : "text-slate-700"}`}>
                  {c.longest_wait_minutes} min
                </td>
                <td className="p-4">
                  {/* We will build this page later */}
                  <Link to={`/cases/${c.id}`} className="text-teal-600 hover:text-teal-800 font-medium">
                    View Detail →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}