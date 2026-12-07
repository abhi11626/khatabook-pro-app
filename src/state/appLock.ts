import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export const APP_LOCK_KEY = 'khatabook.app_lock_enabled';

interface AppLockState {
  enabled: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setEnabled: (enabled: boolean) => Promise<void>;
}

export const useAppLockStore = create<AppLockState>((set) => ({
  enabled: false,
  hydrated: false,
  hydrate: async () => {
    const value = await AsyncStorage.getItem(APP_LOCK_KEY);
    set({ enabled: value === 'true', hydrated: true });
  },
  setEnabled: async (enabled) => {
    await AsyncStorage.setItem(APP_LOCK_KEY, String(enabled));
    set({ enabled, hydrated: true });
  },
}));
