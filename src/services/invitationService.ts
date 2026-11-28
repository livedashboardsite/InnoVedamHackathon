import { apiRequest } from './apiClient';
import type {
  CreateInvitationPayload,
  Invitation,
  InvitationValidation,
} from '../types/auth';

/**
 * Service wrapper for organization invitation operations.
 */
export const invitationService = {
  /** Create a new invitation (admin only) */
  create: (payload: CreateInvitationPayload): Promise<Invitation> => {
    return apiRequest<Invitation>('/auth/invitations', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  /** List all invitations belonging to the current user's organization */
  list: (): Promise<Invitation[]> => {
    return apiRequest<Invitation[]>('/auth/invitations', {
      method: 'GET',
      authenticated: true,
    });
  },

  /** Revoke (delete) an invitation */
  revoke: (invitationId: string): Promise<{ status: string }> => {
    return apiRequest<{ status: string }>(
      `/auth/invitations/${encodeURIComponent(invitationId)}`,
      {
        method: 'DELETE',
        authenticated: true,
      }
    );
  },

  /** Validate an invitation code (used by join flow) */
  validate: (code: string): Promise<InvitationValidation> => {
    return apiRequest<InvitationValidation>(
      `/auth/invitations/validate/${encodeURIComponent(code.trim())}`,
      { method: 'GET' }
    );
  },
};
