import { create } from 'zustand';

export type SettingTab =
  | 'storage'
  | 'byok'
  | 'developer'
  | 'decoding'
  | 'thumbnails'
  | 'profile';
export type StorageView = 'overview' | 'plans';

interface SettingStore {
  isOpen: boolean;
  activeTab: SettingTab;
  storageView: StorageView;
  isByokDialogOpen: boolean;

  openDialog: () => void;
  closeDialog: () => void;
  setActiveTab: (tab: SettingTab) => void;
  setStorageView: (view: StorageView) => void;
  openByokDialog: () => void;
  closeByokDialog: () => void;
}

export const useSettingStore = create<SettingStore>((set) => ({
  isOpen: false,
  activeTab: 'storage',
  storageView: 'overview',
  isByokDialogOpen: false,

  openDialog: () => set({ isOpen: true, storageView: 'overview' }),
  closeDialog: () => set({ isOpen: false }),
  setActiveTab: (tab) => set({ activeTab: tab, storageView: 'overview' }),
  setStorageView: (view) => set({ storageView: view }),
  openByokDialog: () => set({ isByokDialogOpen: true }),
  closeByokDialog: () => set({ isByokDialogOpen: false }),
}));
