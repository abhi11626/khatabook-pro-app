import type { UserRole } from '../state/role';

export class PermissionDeniedError extends Error {
  constructor() {
    super('Admin permission is required for this action.');
    this.name = 'PermissionDeniedError';
  }
}

export function assertAdminRole(role: UserRole): asserts role is 'admin' {
  if (role !== 'admin') throw new PermissionDeniedError();
}
