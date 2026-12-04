import { create } from 'zustand';

export type UserRole = 'admin' | 'member';
export type BadgeLabel = 'Me' | 'FM';

interface RoleState {
  role: UserRole;
  setRole: (role: UserRole) => void;
}

export const useRoleStore = create<RoleState>((set) => ({
  role: 'admin',
  setRole: (role) => set({ role }),
}));
