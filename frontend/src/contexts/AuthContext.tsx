import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from '@/config/api';

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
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
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) throw new Error(await getApiError(response, "Login failed"));
    const data = await response.json(); // { access_token, user }
    setToken(data.access_token);
    setUser(data.user);
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("user", JSON.stringify(data.user));
    return data.user;
  };

  const register = async (
    email: string,
    username: string,
    password: string,
  ): Promise<User> => {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, username, password }),
    });
    if (!response.ok) {
      throw new Error(await getApiError(response, "Registration failed"));
    }
    const data = await response.json(); // { access_token, user }
    setToken(data.access_token);
    setUser(data.user);
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("user", JSON.stringify(data.user));
    return data.user;
  };

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }, []);

  // ----- Role handling -------------------------------------------------
  const normalized = normaliseRole(user?.role);
  const isSuperAdmin = normalized === "superadmin";
  const isAdmin = isSuperAdmin || normalized === "admin";
  // --------------------------------------------------------------------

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
