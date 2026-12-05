import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'admin' | 'member';
export type BadgeLabel = 'Me' | 'FM';

export interface UserProfile { id: string; name: string; badge_label: BadgeLabel; role: UserRole; }
interface RoleState { profile: UserProfile | null; hydrated: boolean; setProfile: (profile: UserProfile) => Promise<void>; clearProfile: () => Promise<void>; hydrate: () => Promise<void>; }
const KEY = 'khatabook.profile';

export const useRoleStore = create<RoleState>((set) => ({
  profile: null, hydrated: false,
  setProfile: async (profile) => { await AsyncStorage.setItem(KEY, JSON.stringify(profile)); set({ profile, hydrated: true }); },
  clearProfile: async () => { await AsyncStorage.removeItem(KEY); set({ profile: null, hydrated: true }); },
  hydrate: async () => { const value = await AsyncStorage.getItem(KEY); set({ profile: value ? JSON.parse(value) as UserProfile : null, hydrated: true }); },
}));
