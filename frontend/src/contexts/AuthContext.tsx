import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from '@/config/api';
import type { SuspensionInfo } from '@/components/AccountStatusScreen';

export class AccountSuspendedError extends Error {
  suspension: SuspensionInfo;
  constructor(suspension: SuspensionInfo) {
    super(suspension.message || "Your account is suspended.");
    this.name = "AccountSuspendedError";
    this.suspension = suspension;
  }
}

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
  approval_status?: string;
  is_active: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (
    email: string,
    username: string,
    password: string,
    extra?: { full_name?: string; organization?: string; organization_domain?: string; requested_role?: string; use_case?: string },
  ) => Promise<User>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

/** Normalise role strings to a lower‑cased, underscore‑free form. */
const normaliseRole = (raw?: string): string => {
  if (!raw) return "";
  return raw.trim().toLowerCase().replace(/_/g, "");
};

async function getApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json();
    if (typeof payload.detail === "string") return payload.detail;
    if (Array.isArray(payload.detail)) {
      const messages = payload.detail
        .map((item: { msg?: string }) => item.msg)
        .filter(Boolean);
      if (messages.length) return messages.join(" ");
    }
  } catch {
    // Keep the friendly fallback when the server did not return JSON.
  }
  return fallback;
}

async function parseLoginError(response: Response, fallback: string): Promise<Error> {
  try {
    const payload = await response.json();
    const detail = payload?.detail;
    if (detail && typeof detail === "object" && detail.code === "account_suspended") {
      return new AccountSuspendedError({
        account_status: detail.account_status === "permanent" ? "permanent" : "temporary",
        message: detail.message,
        reason: detail.reason,
        started_at: detail.started_at,
        ends_at: detail.ends_at,
        appeal_note: detail.appeal_note,
      });
    }
    if (typeof detail === "string") return new Error(detail);
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item: { msg?: string }) => item.msg)
        .filter(Boolean);
      if (messages.length) return new Error(messages.join(" "));
    }
  } catch {
    // Keep friendly fallback when the response body is not JSON.
  }
  return new Error(fallback);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readSavedUser(): User | null {
  try {
    const saved = localStorage.getItem("user");
    if (!saved) return null;
    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") return null;
    const candidate = parsed as Partial<User>;
    if (typeof candidate.username !== "string" || typeof candidate.role !== "string") {
      return null;
    }
    return candidate as User;
  } catch {
    // A damaged local profile must not prevent the application from rendering.
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keys must stay exactly "user" and "token".
  const [user, setUser] = useState<User | null>(readSavedUser);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token"),
  );

  // Re‑hydrate after a page refresh when we have a token but no user.
  useEffect(() => {
    if (token && !user) {
      setUser(readSavedUser());
    }
  }, [token, user]);

  const login = async (email: string, password: string): Promise<User> => {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      throw new Error(
        `Cannot reach the Prohori API at ${API_BASE_URL}. Make sure the backend is running and VITE_API_BASE_URL / CORS are configured.`,
      );
    }
    if (!response.ok) throw await parseLoginError(response, "Login failed");
    const data = await response.json(); // { access_token, refresh_token, user }
    setToken(data.access_token);
    setUser(data.user);
    localStorage.setItem("token", data.access_token);
    if (data.refresh_token) {
      localStorage.setItem("refresh_token", data.refresh_token);
    }
    localStorage.setItem("user", JSON.stringify(data.user));
    return data.user;
  };

  const register = async (
    email: string,
    username: string,
    password: string,
    extra?: { full_name?: string; organization?: string; use_case?: string },
  ): Promise<User> => {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password, ...extra }),
      });
    } catch {
      throw new Error(
        `Cannot reach the Prohori API at ${API_BASE_URL}. Make sure the backend is running and VITE_API_BASE_URL / CORS are configured.`,
      );
    }
    if (!response.ok) {
      throw new Error(await getApiError(response, "Registration failed"));
    }
    const data = await response.json(); // { access_token, refresh_token, user }
    setToken(data.access_token);
    setUser(data.user);
    localStorage.setItem("token", data.access_token);
    if (data.refresh_token) {
      localStorage.setItem("refresh_token", data.refresh_token);
    }
    localStorage.setItem("user", JSON.stringify(data.user));
    return data.user;
  };

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
  }, []);

  // ----- Role handling -------------------------------------------------
  const normalized = normaliseRole(user?.role);
  const isSuperAdmin = normalized === "superadmin";
  const isAdmin = isSuperAdmin || normalized === "admin" || normalized === "prohoriadmin";
  // --------------------------------------------------------------------

  useEffect(() => {
    const refreshToken = localStorage.getItem("refresh_token");
    if (!token || !refreshToken) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (res.ok) {
          const data = await res.json();
          setToken(data.access_token);
          localStorage.setItem("token", data.access_token);
          if (data.refresh_token) {
            localStorage.setItem("refresh_token", data.refresh_token);
          }
        }
      } catch {
        // Silent retry on next interval
      }
    }, 20 * 60 * 1000);
    return () => clearInterval(interval);
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        logout,
        isAuthenticated: !!token,
        isAdmin,
        isSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
