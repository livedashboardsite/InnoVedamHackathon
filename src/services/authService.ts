import { apiRequest } from './apiClient';
import {
  ROLE_BACKEND_CHECK_PATHS,
  type AuthResponse,
  type CreateInvitationPayload,
  type CreateOrganizationPayload,
  type DashboardEntryResponse,
  type ForgotPasswordPayload,
  type ForgotPasswordResponse,
  type Invitation,
  type InvitationValidation,
  type JoinOrganizationPayload,
  type LoginPayload,
  type MeResponse,
  type ResetPasswordPayload,
  type User,
  type UserRole,
} from '../types/auth';

export const authService = {
  signupCreateOrganization(payload: CreateOrganizationPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/signup/create-organization', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  signupJoinOrganization(payload: JoinOrganizationPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/signup/join-organization', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  validateInvitationCode(code: string): Promise<InvitationValidation> {
    return apiRequest<InvitationValidation>(
      `/auth/invitations/validate/${encodeURIComponent(code.trim())}`,
      { method: 'GET' }
    );
  },

  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  fetchCurrentUser(): Promise<MeResponse> {
    return apiRequest<MeResponse>('/auth/me', {
      method: 'GET',
      authenticated: true,
    });
  },

  forgotPassword(payload: ForgotPasswordPayload): Promise<ForgotPasswordResponse> {
    return apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetPassword(payload: ResetPasswordPayload): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/change-password', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  createInvitation(payload: CreateInvitationPayload): Promise<Invitation> {
    return apiRequest<Invitation>('/auth/invitations', {
      method: 'POST',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },

  listInvitations(): Promise<Invitation[]> {
    return apiRequest<Invitation[]>('/auth/invitations', {
      method: 'GET',
      authenticated: true,
    });
  },

  revokeInvitation(invitationId: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(
      `/auth/invitations/${encodeURIComponent(invitationId)}`,
      {
        method: 'DELETE',
        authenticated: true,
      }
    );
  },

  listOrganizationMembers(): Promise<User[]> {
    return apiRequest<User[]>('/auth/members', {
      method: 'GET',
      authenticated: true,
    });
  },

  verifyRoleDashboard(role: UserRole): Promise<DashboardEntryResponse> {
    return apiRequest<DashboardEntryResponse>(ROLE_BACKEND_CHECK_PATHS[role], {
      method: 'GET',
      authenticated: true,
    });
  },
};
