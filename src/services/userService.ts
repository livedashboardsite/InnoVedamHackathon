// Service wrapper for user management actions (admin only)
import { apiRequest } from './apiClient';
import { type User, type UserRole } from '../types/auth';

export const userService = {
  /**
   * Update a member's role and/or active status.
   * @param userId ID of the user to update
   * @param payload Partial fields to update
   */
  async updateMember(
    userId: string,
    payload: Partial<{ role: UserRole; is_active: boolean }>
  ): Promise<User> {
    // Backend expects a generic dict payload
    return apiRequest<User>(`/auth/members/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      authenticated: true,
      body: JSON.stringify(payload),
    });
  },
};
