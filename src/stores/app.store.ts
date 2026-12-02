import { create } from "zustand";

type AppState = {
  activeBusinessId: string | null;
  setActiveBusinessId: (id: string | null) => void;
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
};

export const useAppStore = create<AppState>((set) => ({
  activeBusinessId: null,
  setActiveBusinessId: (id) => set({ activeBusinessId: id }),
  isOnline: true,
  setIsOnline: (online) => set({ isOnline: online }),
}));
