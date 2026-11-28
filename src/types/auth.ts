export type UserRole = 'employee' | 'hr_manager' | 'it_manager' | 'org_admin';

export const ROLE_LABELS: Record<UserRole, string> = {
  employee: 'Employee',
  hr_manager: 'HR Manager',
  it_manager: 'IT Manager',
  org_admin: 'Organization Admin',
};

export const ROLE_DASHBOARD_PATHS: Record<UserRole, string> = {
  employee: '/dashboard/employee',
  hr_manager: '/dashboard/hr',
  it_manager: '/dashboard/it',
  org_admin: '/dashboard/admin',
};

export const ROLE_BACKEND_CHECK_PATHS: Record<UserRole, string> = {
  employee: '/dashboards/employee',
  hr_manager: '/dashboards/hr',
  it_manager: '/dashboards/it',
  org_admin: '/dashboards/admin',
};

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  organization_id: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  industry: string;
  size: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
  organization: Organization;
}

export interface MeResponse {
  user: User;
  organization: Organization;
}

export interface CreateOrganizationPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  organization_name: string;
  industry: string;
  organization_size: string;
}

export interface JoinOrganizationPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  invitation_code: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember_me: boolean;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
  dev_reset_token?: string;
}

export interface ResetPasswordPayload {
  token: string;
  new_password: string;
  confirm_password: string;
}

export interface Invitation {
  id: string;
  code: string;
  organization_id: string;
  role: UserRole;
  invited_email: string | null;
  max_uses: number;
  uses_count: number;
  status: string;
  created_by: string;
  created_at: string;
  expires_at: string;
}

export interface InvitationValidation {
  valid: boolean;
  code: string;
  organization_name: string;
  assigned_role: UserRole;
  invited_email: string | null;
  expires_at: string;
}

export interface CreateInvitationPayload {
  role: UserRole;
  invited_email?: string | null;
  max_uses: number;
  expires_in_days: number;
}

export interface DashboardEntryResponse {
  authorized: boolean;
  workspace: string;
  user: User;
  organization: Organization;
}
