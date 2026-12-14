/// <reference types="vite/client" />

const configuredApiOrigin = import.meta.env.VITE_API_BASE_URL?.trim();

/** API origin is injected at build time for hosted deployments. */
export const API_ORIGIN = (
  configuredApiOrigin || (import.meta.env.DEV ? 'http://localhost:8000' : window.location.origin)
).replace(/\/+$/, '');

export const API_BASE_URL = `${API_ORIGIN}/api/v1`;

export function apiUrl(path: string): string {
  return `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}
