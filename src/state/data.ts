import { create } from 'zustand';
interface DataState { dataVersion: number; bumpDataVersion: () => void; }
export const useDataStore = create<DataState>((set) => ({ dataVersion: 0, bumpDataVersion: () => set((state) => ({ dataVersion: state.dataVersion + 1 })) }));
export const bumpDataVersion = () => useDataStore.getState().bumpDataVersion();
