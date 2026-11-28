import { useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, Network, FolderSearch, Lightbulb, FlaskConical, Database, 
  Bell, UserCircle2, Activity, Settings, LogOut, CheckCircle2, X, Save
} from "lucide-react";

import Dashboard from "./pages/Dashboard";
import CaseExplorer from "./pages/CaseExplorer";
import CaseDetail from "./pages/CaseDetail";
import ProcessMap from "./pages/ProcessMap";
import Insights from "./pages/Insights";
import UnseenTest from "./pages/UnseenTest";
import Login from "./pages/Login";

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
  
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState({ name: "Admin User", email: "admin@hackathon.local" });

  // UI States
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Form States
  const [tempName, setTempName] = useState(user.name);
  const [tempEmail, setTempEmail] = useState(user.email);

  const closeMenus = () => {
    setShowNotifications(false);
    setShowProfile(false);
  };

  const handleOpenSettings = () => {
    setTempName(user.name);
    setTempEmail(user.email);
    setShowProfile(false);
    setShowSettingsModal(true);
  };

  const handleSaveSettings = () => {
    setUser({ name: tempName, email: tempEmail });
    setShowSettingsModal(false);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setShowProfile(false);
  };

  // --- RENDER LOGIN SCREEN IF NOT AUTHENTICATED ---
  if (!isAuthenticated) {
    return (
      <Login 
        onLogin={(userData) => {
          setUser(userData);
          setIsAuthenticated(true);
        }} 
      />
    );
  }

  // --- RENDER MAIN APP IF AUTHENTICATED ---
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-slate-50 text-slate-800 relative">
        
        {(showNotifications || showProfile) && (
          <div className="fixed inset-0 z-40 bg-transparent" onClick={closeMenus} />
        )}

        <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 z-50">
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
              className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-700 focus:outline-none focus:border-teal-500 cursor-pointer"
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
          
          <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 shadow-sm z-50">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold text-slate-800 capitalize">
                {domain.replace(/_/g, " ")} Workspace
              </h2>
              <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
                <Activity size={12} /> System Live
              </span>
            </div>
            
            <div className="flex items-center gap-6 text-slate-500">
              
              <div className="relative">
                <button 
                  onClick={() => { setShowNotifications(!showNotifications); setShowProfile(false); }}
                  className="hover:text-slate-800 transition p-2 rounded-full hover:bg-slate-100 relative"
                >
                  <Bell size={20} />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-fade-in-up">
                    <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-800 flex justify-between items-center">
                      Notifications <span className="bg-red-100 text-red-600 text-xs px-2 py-0.5 rounded-full">2 New</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      <div className="p-4 hover:bg-slate-50 transition cursor-pointer">
                        <p className="text-sm font-bold text-slate-800 flex items-center gap-2"><CheckCircle2 size={14} className="text-emerald-500"/> Unauthorized loop detected</p>
                        <p className="text-xs text-slate-500 mt-1">Approval loop found in 18% of Client Delivery cases.</p>
                      </div>
                      <div className="p-4 hover:bg-slate-50 transition cursor-pointer">
                        <p className="text-sm font-bold text-slate-800 flex items-center gap-2"><CheckCircle2 size={14} className="text-amber-500"/> Queue delay increased</p>
                        <p className="text-xs text-slate-500 mt-1">Build → QA wait time went up by 12%.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button 
                  onClick={() => { setShowProfile(!showProfile); setShowNotifications(false); }}
                  className="flex items-center gap-2 border-l border-slate-200 pl-6 hover:text-slate-800 transition"
                >
                  <UserCircle2 size={28} className="text-teal-600" />
                  <span className="text-sm font-medium text-slate-700">{user.name}</span>
                </button>

                {showProfile && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-fade-in-up">
                    <div className="p-4 border-b border-slate-100 bg-slate-50">
                      <p className="text-sm font-bold text-slate-800">{user.name}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    <div className="p-2">
                      <button 
                        onClick={handleOpenSettings}
                        className="w-full flex items-center gap-3 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg transition text-left"
                      >
                        <Settings size={16} /> Account Settings
                      </button>
                      
                      <button 
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition text-left mt-1"
                      >
                        <LogOut size={16} /> Log Out
                      </button>
                    </div>
                  </div>
                )}
              </div>

            </div>
          </header>

          <div className="flex-1 p-8 overflow-auto bg-slate-50">
            <AnimatedRoutes domain={domain} />
          </div>

        </main>

        {showSettingsModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in-up">
              <div className="flex justify-between items-center p-6 border-b border-slate-200 bg-slate-50">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Settings className="text-teal-600" /> Account Settings
                </h2>
                <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-slate-700 transition">
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Display Name</label>
                  <input 
                    type="text" 
                    value={tempName} 
                    onChange={(e) => setTempName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-teal-500" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={tempEmail} 
                    onChange={(e) => setTempEmail(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-teal-500" 
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input type="checkbox" defaultChecked id="alerts" className="accent-teal-600 w-4 h-4 cursor-pointer" />
                  <label htmlFor="alerts" className="text-sm text-slate-600 cursor-pointer">Receive live anomaly alerts</label>
                </div>
              </div>

              <div className="p-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
                <button onClick={() => setShowSettingsModal(false)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition">
                  Cancel
                </button>
                <button 
                  onClick={handleSaveSettings} 
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition flex items-center gap-2 shadow-md shadow-teal-600/20"
                >
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </BrowserRouter>
  );
}