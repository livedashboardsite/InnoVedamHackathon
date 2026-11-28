import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import { LayoutDashboard, Network, FolderSearch, Lightbulb, FlaskConical } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import CaseExplorer from "./pages/CaseExplorer";
import CaseDetail from "./pages/CaseDetail";
import ProcessMap from "./pages/ProcessMap";
import Insights from "./pages/Insights";
import UnseenTest from "./pages/UnseenTest";

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-slate-50 text-slate-800">
        
        <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col">
          <div className="p-6 border-b border-slate-800">
            <h1 className="text-lg font-bold text-white leading-tight">The Unwritten Process</h1>
            <p className="text-xs text-slate-400 mt-1">PS-03 · Operational Intelligence</p>
          </div>
          
          <nav className="flex-1 p-4 space-y-2">
            <NavLink to="/" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive ? "bg-teal-600 text-white" : "hover:bg-slate-800 text-slate-300"}`}>
              <LayoutDashboard size={18} /> Dashboard
            </NavLink>
            
            <NavLink to="/map" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive ? "bg-teal-600 text-white" : "hover:bg-slate-800 text-slate-300"}`}>
              <Network size={18} /> Process Map
            </NavLink>

            <NavLink to="/cases" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive ? "bg-teal-600 text-white" : "hover:bg-slate-800 text-slate-300"}`}>
              <FolderSearch size={18} /> Case Explorer
            </NavLink>

            <NavLink to="/insights" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive ? "bg-teal-600 text-white" : "hover:bg-slate-800 text-slate-300"}`}>
              <Lightbulb size={18} /> Insights
            </NavLink>

            <NavLink to="/unseen" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive ? "bg-teal-600 text-white" : "hover:bg-slate-800 text-slate-300"}`}>
              <FlaskConical size={18} /> Unseen Test
            </NavLink>
          </nav>
        </aside>

        <main className="flex-1 p-8 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/map" element={<ProcessMap />} />
            <Route path="/cases" element={<CaseExplorer />} />
            <Route path="/cases/:id" element={<CaseDetail />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/unseen" element={<UnseenTest />} />
          </Routes>
        </main>

      </div>
    </BrowserRouter>
  );
}