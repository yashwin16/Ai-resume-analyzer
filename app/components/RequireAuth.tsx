import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { getStoredToken } from "~/lib/api";
import { useAuthStore } from "~/lib/authStore";

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, initialized } = useAuthStore();
  const location = useLocation();
  const next = encodeURIComponent(`${location.pathname}${location.search}`);

  if (typeof window === "undefined") {
    return null;
  }

  const hasToken = Boolean(getStoredToken());
  if (!hasToken) {
    return <Navigate to={`/auth?next=${next}`} replace />;
  }

  if (initialized && !isLoading && !isAuthenticated) {
    return <Navigate to={`/auth?next=${next}`} replace />;
  }

  if (!initialized || isLoading || !isAuthenticated) {
    return (
      <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex items-center justify-center !pt-0">
        <div className="w-8 h-8 rounded-full border-3 border-indigo-200 border-t-indigo-600 animate-spin" />
      </main>
    );
  }

  return <>{children}</>;
}
