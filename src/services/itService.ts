import { ApiError, apiRequest, getStoredToken } from './apiClient';
import type {
  ItTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../types/it';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const itService = {
  listMyTickets(): Promise<ItTicket[]> {
    return apiRequest<ItTicket[]>('/it/me/tickets', {
      method: 'GET',
      authenticated: true,
    });
  },

  listOrgTickets(params?: {
    status?: string;
    category?: string;
    assigned_to_me?: boolean;
  }): Promise<ItTicket[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.assigned_to_me) qs.set('assigned_to_me', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<ItTicket[]>(`/it/tickets${suffix}`, {
      method: 'GET',
      authenticated: true,
    });
  },

  createTicket(payload: {
    title: string;
    category: TicketCategory;
    description: string;
    priority: TicketPriority;
  }): Promise<ItTicket> {
    return apiRequest<ItTicket>('/it/tickets', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  async uploadAttachment(ticketId: string, file: File): Promise<ItTicket> {
    const formData = new FormData();
    formData.append('file', file);
    const headers = new Headers();
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(
      `${API_BASE_URL}/it/tickets/${encodeURIComponent(ticketId)}/attachment`,
      { method: 'POST', headers, body: formData }
    );
    const parsed = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        (parsed && typeof parsed.detail === 'string' && parsed.detail) || 'Attachment upload failed',
        response.status
      );
    }
    return parsed as ItTicket;
  },

  async downloadAttachment(ticketId: string, filename: string): Promise<void> {
    const headers = new Headers();
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(
      `${API_BASE_URL}/it/tickets/${encodeURIComponent(ticketId)}/attachment`,
      { method: 'GET', headers }
    );
    if (!response.ok) throw new ApiError('Download failed', response.status);
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  assignTicket(ticketId: string, assignedToUserId?: string): Promise<ItTicket> {
    return apiRequest<ItTicket>(`/it/tickets/${encodeURIComponent(ticketId)}/assign`, {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify({ assigned_to_user_id: assignedToUserId || null }),
    });
  },

  updateTicket(
    ticketId: string,
    payload: {
      status?: TicketStatus;
      priority?: TicketPriority;
      resolution_notes?: string;
    }
  ): Promise<ItTicket> {
    return apiRequest<ItTicket>(`/it/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  addComment(ticketId: string, comment: string): Promise<ItTicket> {
    return apiRequest<ItTicket>(`/it/tickets/${encodeURIComponent(ticketId)}/comments`, {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify({ comment }),
    });
  },

  confirmResolution(ticketId: string): Promise<ItTicket> {
    return apiRequest<ItTicket>(
      `/it/tickets/${encodeURIComponent(ticketId)}/confirm-resolution`,
      { method: 'POST', authenticated: true }
    );
  },

  reopenTicket(ticketId: string, reason: string): Promise<ItTicket> {
    return apiRequest<ItTicket>(`/it/tickets/${encodeURIComponent(ticketId)}/reopen`, {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify({ reason }),
    });
  },
};
