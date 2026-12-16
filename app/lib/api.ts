const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const TOKEN_KEY = "resumind_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(", ");
      } else if (errBody.message) {
        message = errBody.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export const api = {
  signup(payload: { name: string; email: string; password: string }) {
    return request<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ success: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  },

  me() {
    return request<User>("/api/auth/me");
  },

  getResumes() {
    return request<Resume[]>("/api/resumes");
  },

  getResume(id: string) {
    return request<Resume>(`/api/resumes/${encodeURIComponent(id)}`);
  },

  createResume(formData: FormData) {
    return request<Resume>("/api/resumes", {
      method: "POST",
      body: formData,
    });
  },

  updateResume(
    id: string,
    payload: {
      companyName?: string;
      jobTitle?: string;
      jobDescription?: string;
      reanalyze?: boolean;
    },
  ) {
    return request<Resume>(`/api/resumes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteResume(id: string) {
    return request<{ deleted: boolean }>(
      `/api/resumes/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  },

  wipeResumes() {
    return request<{ deletedCount: number }>("/api/resumes", {
      method: "DELETE",
    });
  },

  async fetchFileBlob(filePath: string): Promise<Blob | null> {
    if (!filePath) return null;
    const isExternal = filePath.startsWith("http");
    const token = getStoredToken();
    const url = isExternal ? filePath : `${API_BASE}${filePath}`;

    const res = await fetch(url, {
      headers: !isExternal && token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return res.blob();
  },
};
