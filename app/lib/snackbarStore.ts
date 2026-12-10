import { create } from "zustand";

export type SnackbarType = "success" | "error" | "info";

export interface SnackbarItem {
  id: string;
  message: string;
  type: SnackbarType;
}

interface SnackbarState {
  items: SnackbarItem[];
  show: (message: string, type?: SnackbarType) => void;
  dismiss: (id: string) => void;
}

export const useSnackbarStore = create<SnackbarState>((set) => ({
  items: [],
  show: (message, type = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      items: [...state.items, { id, message, type }],
    }));
    setTimeout(() => {
      set((state) => ({
        items: state.items.filter((item) => item.id !== id),
      }));
    }, 4000);
  },
  dismiss: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),
}));
