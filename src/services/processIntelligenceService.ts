import { apiRequest } from './apiClient';
import type {
  DatasetAnalyzeResponse,
  LiveAnalysisRequest,
  LiveAnalysisResponse,
  SopCreateRequest,
  SopPublic,
  SopUpdateRequest,
} from '../types/processIntelligence';

export const processIntelligenceService = {
  async analyzeDataset(file: File): Promise<DatasetAnalyzeResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<DatasetAnalyzeResponse>('/process-intelligence/datasets/analyze', {
      method: 'POST',
      body: formData,
      authenticated: true,
    });
  },

  async analyzeLive(
    payload: LiveAnalysisRequest = {}
  ): Promise<LiveAnalysisResponse> {
    return apiRequest<LiveAnalysisResponse>('/process-intelligence/analyze/live', {
      method: 'POST',
      body: JSON.stringify(payload),
      authenticated: true,
    });
  },

  async listSops(processName?: string): Promise<SopPublic[]> {
    const query = processName ? `?process_name=${encodeURIComponent(processName)}` : '';
    return apiRequest<SopPublic[]>(`/process-intelligence/sops${query}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  async createSop(payload: SopCreateRequest): Promise<SopPublic> {
    return apiRequest<SopPublic>('/process-intelligence/sops', {
      method: 'POST',
      body: JSON.stringify(payload),
      authenticated: true,
    });
  },

  async updateSop(sopId: string, payload: SopUpdateRequest): Promise<SopPublic> {
    return apiRequest<SopPublic>(`/process-intelligence/sops/${sopId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      authenticated: true,
    });
  },

  async activateSop(sopId: string): Promise<SopPublic> {
    return apiRequest<SopPublic>(`/process-intelligence/sops/${sopId}/activate`, {
      method: 'POST',
      authenticated: true,
    });
  },

  async deactivateSop(sopId: string): Promise<SopPublic> {
    return apiRequest<SopPublic>(`/process-intelligence/sops/${sopId}/deactivate`, {
      method: 'POST',
      authenticated: true,
    });
  },

  async deleteSop(sopId: string): Promise<{ status: string; sop_id: string }> {
    return apiRequest<{ status: string; sop_id: string }>(
      `/process-intelligence/sops/${sopId}`,
      {
        method: 'DELETE',
        authenticated: true,
      }
    );
  },
};
