import { describe, expect, it } from 'vitest';
import { ROLE_DASHBOARD_PATHS, type UserRole } from '../types/auth';

describe('Phase J RBAC & route regression guards', () => {
  it('maps every authenticated role to its isolated dashboard path', () => {
    const expected: Record<UserRole, string> = {
      org_admin: '/dashboard/admin',
      hr_manager: '/dashboard/hr',
      it_manager: '/dashboard/it',
      employee: '/dashboard/employee',
    };
    expect(ROLE_DASHBOARD_PATHS).toEqual(expected);
  });
});
