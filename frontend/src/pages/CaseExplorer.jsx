import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Download } from "lucide-react"; 
import { api } from "../api/client";

export default function CaseExplorer({ domain }) {
  const [cases, setCases] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [variantFilter, setVariantFilter] = useState("All");

  useEffect(() => {
    setCases([]);
    api.cases(domain).then(setCases).catch(console.error);
  }, [domain]);

  if (!cases.length) return <div className="p-10 text-slate-500 text-center animate-pulse">Loading cases from backend...</div>;

  const variants = ["All", ...new Set(cases.map(c => c.variant))];

  const filteredCases = cases.filter(c => {
    const matchesSearch = c.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesVariant = variantFilter === "All" || c.variant === variantFilter;
    return matchesSearch && matchesVariant;
  });

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 capitalize">Case Explorer: {domain.replace(/_/g, " ")}</h1>
          <p className="text-sm text-slate-500 mt-1">Showing {filteredCases.length} of {cases.length} cases</p>
        </div>
        
        <div className="flex gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search Case ID..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
            />
          </div>
          <select 
            value={variantFilter}
            onChange={(e) => setVariantFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-teal-500 bg-white"
          >
            {variants.map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
          <button 
            onClick={() => {
              const headers = "Case ID,Variant,Status,Elapsed (mins),Longest Wait (mins)\n";
              const csvData = filteredCases.map(c => `${c.id},${c.variant},${c.status},${c.elapsed_minutes},${c.longest_wait_minutes}`).join("\n");
              const blob = new Blob([headers + csvData], { type: 'text/csv' });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Process_Report_${domain}.csv`;
              a.click();
            }}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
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
            {filteredCases.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-8 text-center text-slate-500">No cases match your filters.</td>
              </tr>
            ) : (
              filteredCases.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50 transition">
                  <td className="p-4 font-mono text-xs font-medium text-slate-800">{c.id}</td>
                  <td className="p-4 text-slate-700">{c.variant}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      c.status === "complete" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}>
                      {c.status?.replace("_", " ")}
                    </span>
                  </td>
                  <td className="p-4 text-slate-700">{c.elapsed_minutes} min</td>
                  <td className={`p-4 font-medium ${c.longest_wait_minutes > 60 ? "text-red-600" : "text-slate-700"}`}>
                    {c.longest_wait_minutes} min
                  </td>
                  <td className="p-4">
                    <Link to={`/cases/${c.id}`} className="text-teal-600 hover:text-teal-800 font-medium">
                      View Detail →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}