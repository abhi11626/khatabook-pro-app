import { create } from 'zustand';
interface DataState { dataVersion: number; bumpDataVersion: () => void; resetCachedData: () => void; }
export const useAppStore = create<DataState>((set) => ({
  dataVersion: 0,
  bumpDataVersion: () => set((state) => ({ dataVersion: state.dataVersion + 1 })),
  resetCachedData: () => set((state) => ({ dataVersion: state.dataVersion + 1 })),
}));
export const useDataStore = useAppStore;
export const bumpDataVersion = () => useAppStore.getState().bumpDataVersion();
