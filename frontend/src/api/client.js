const USE_MOCK = true;
const BASE = "http://localhost:8000";

export const api = {
  overview: async () => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/overview.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/process/overview`);
    return res.json();
  },
  cases: async () => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/cases.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/cases`);
    return res.json();
  },
  caseDetail: async (id) => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/caseDetail.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/cases/${id}`);
    return res.json();
  },
  processMap: async () => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/processMap.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/process/map`);
    return res.json();
  },
  optimizations: async () => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      return import("../mock/optimizations.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/optimizations`);
    return res.json();
  },
  analyzeUnseen: async () => {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 1000)); 
      return import("../mock/unseenResult.json").then(m => m.default);
    }
    const res = await fetch(`${BASE}/api/unseen`, { method: "POST" });
    return res.json();
  }
};