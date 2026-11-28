import { useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, useLocation } from "react-router-dom";
// FIXED: Single import for all icons
import { LayoutDashboard, Network, FolderSearch, Lightbulb, FlaskConical, Database, Bell, UserCircle2, Activity } from "lucide-react";

import Dashboard from "./pages/Dashboard";
import CaseExplorer from "./pages/CaseExplorer";
import CaseDetail from "./pages/CaseDetail";
import ProcessMap from "./pages/ProcessMap";
import Insights from "./pages/Insights";
import UnseenTest from "./pages/UnseenTest";

function AnimatedRoutes({ domain }) {
  const location = useLocation();
  return (
    <div key={location.pathname} className="animate-fade-in-up h-full">
      <Routes location={location}>
         <Route path="/" element={<Dashboard domain={domain} />} />
         <Route path="/map" element={<ProcessMap domain={domain} />} />
         <Route path="/cases" element={<CaseExplorer domain={domain} />} />
         <Route path="/cases/:id" element={<CaseDetail domain={domain} />} />
         <Route path="/insights" element={<Insights domain={domain} />} />
         <Route path="/unseen" element={<UnseenTest domain={domain} />} />
      </Routes>
    </div>
  );
}

export default function App() {
  const [domain, setDomain] = useState("client_delivery");

  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-slate-50 text-slate-800">
        
        <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
          <div className="p-6 border-b border-slate-800">
            <h1 className="text-lg font-bold text-white leading-tight">The Unwritten Process</h1>
            <p className="text-xs text-slate-400 mt-1">PS-03 · Operational Intelligence</p>
          </div>
          
          <div className="p-4 border-b border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Database size={14} /> Active Dataset
            </label>
            <select 
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-700 focus:outline-none focus:border-teal-500"
            >
              <option value="client_delivery">Client Delivery</option>
              <option value="procure_to_pay">Procure-to-Pay</option>
              <option value="it_incident_management">IT Incident</option>
              <option value="employee_onboarding">Onboarding</option>
            </select>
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

          <div className="mt-auto p-4 border-t border-slate-800">
            <div className="bg-slate-800 rounded-lg p-3">
              <p className="text-[10px] text-slate-400 leading-tight">
                ⚠️ <b>Note:</b> This system is running on synthetic hackathon data for evaluation purposes. Not for production use.
              </p>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col h-screen overflow-hidden">
          
          {/* TOP HEADER BAR */}
          <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 shadow-sm z-10">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold text-slate-800 capitalize">
                {domain.replace(/_/g, " ")} Workspace
              </h2>
              <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
                <Activity size={12} /> System Live
              </span>
            </div>
            
            <div className="flex items-center gap-6 text-slate-500">
              <button className="hover:text-slate-800 transition"><Bell size={20} /></button>
              <div className="flex items-center gap-2 border-l border-slate-200 pl-6">
                <UserCircle2 size={28} className="text-teal-600" />
                <span className="text-sm font-medium text-slate-700">Admin User</span>
              </div>
            </div>
          </header>

          {/* SCROLLABLE CONTENT AREA */}
          <div className="flex-1 p-8 overflow-auto bg-slate-50">
            <AnimatedRoutes domain={domain} />
          </div>

        </main>

      </div>
    </BrowserRouter>
  );
}