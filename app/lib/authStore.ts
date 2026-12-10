import { create } from "zustand";
import { api, getStoredToken, setStoredToken } from "./api";
import { useSnackbarStore } from "./snackbarStore";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  initialized: boolean;
  error: string | null;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  initialized: false,
  error: null,

  init: async () => {
    if (get().initialized && get().user) return;
    const token = getStoredToken();
    if (!token) {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        initialized: true,
      });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const user = await api.me();
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        initialized: true,
      });
    } catch {
      setStoredToken(null);
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        initialized: true,
      });
    }
  },

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const { accessToken, user } = await api.login({ email, password });
      setStoredToken(accessToken);
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        initialized: true,
      });
      useSnackbarStore.getState().show(`Welcome back, ${user.name}!`, "success");
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      set({
        error: message,
        isLoading: false,
      });
      useSnackbarStore.getState().show(message, "error");
      return false;
    }
  },

  signup: async (name: string, email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const { accessToken, user } = await api.signup({ name, email, password });
      setStoredToken(accessToken);
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        initialized: true,
      });
      useSnackbarStore
        .getState()
        .show("Account created successfully!", "success");
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign up failed";
      set({
        error: message,
        isLoading: false,
      });
      useSnackbarStore.getState().show(message, "error");
      return false;
    }
  },

  signOut: async () => {
    try {
      await api.logout();
    } catch {
      // ignore network error on logout
    } finally {
      setStoredToken(null);
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
      useSnackbarStore.getState().show("Logged out successfully.", "info");
    }
  },

  clearError: () => set({ error: null }),
}));
