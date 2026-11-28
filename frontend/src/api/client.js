const USE_MOCK = false; // SWITCHED TO REAL BACKEND
const BASE = "http://localhost:8000";

export const api = {
  overview: async (domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/overview.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/process/overview?domain=${domain}`);
    if (!res.ok) throw new Error("Failed to fetch overview");
    return res.json();
  },
  cases: async (domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/cases.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/cases?domain=${domain}`);
    if (!res.ok) throw new Error("Failed to fetch cases");
    return res.json();
  },
  caseDetail: async (id, domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/caseDetail.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/cases/${id}?domain=${domain}`);
    if (!res.ok) throw new Error("Failed to fetch case detail");
    return res.json();
  },
  processMap: async (domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/processMap.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/process/map?domain=${domain}`);
    if (!res.ok) throw new Error("Failed to fetch process map");
    return res.json();
  },
  optimizations: async (domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/optimizations.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/optimizations?domain=${domain}`);
    if (!res.ok) throw new Error("Failed to fetch optimizations");
    return res.json();
  },
  analyzeUnseen: async (domain) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 1000)); 
      return import("../mock/unseenResult.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/unseen`, { 
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain })
    });
    if (!res.ok) throw new Error("Failed to analyze unseen data");
    return res.json();
  }
};