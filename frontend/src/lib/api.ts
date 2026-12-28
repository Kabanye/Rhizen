import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

/**
 * Base URL for API calls.
 * - Local dev:   VITE_API_URL is unset → uses relative /api/v1 → Vite proxy → localhost:8000
 * - Production:  VITE_API_URL set (Vercel env) → full URL of the Render API
 *
 * Accepts either:
 *   VITE_API_URL=https://rhizen-api.onrender.com
 *   VITE_API_URL=https://rhizen-api.onrender.com/api/v1
 * Both resolve to the same baseURL.
 */
const RAW_API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").trim();
const API_ORIGIN = RAW_API_URL
  .replace(/\/+$/, "")          // strip trailing slashes
  .replace(/\/api\/v1$/i, "");  // strip /api/v1 if the user included it

const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api/v1` : "/api/v1";

const api = axios.create({
  baseURL: API_BASE,
});

// ── Attach the access token to every request ────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("rhizen_access");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Auto-refresh on 401 ─────────────────────────────────────
type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem("rhizen_refresh");
  if (!refresh) return null;
  try {
    const refreshURL = API_ORIGIN
      ? `${API_ORIGIN}/api/v1/auth/refresh/`
      : "/api/v1/auth/refresh/";
    // Use bare axios (no interceptors) so we don't recurse
    const { data } = await axios.post(
      refreshURL,
      { refresh },
      { headers: { "Content-Type": "application/json" } }
    );
    if (data?.access) {
      localStorage.setItem("rhizen_access", data.access);
      if (data.refresh) localStorage.setItem("rhizen_refresh", data.refresh);
      return data.access as string;
    }
    return null;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    const status = error.response?.status;

    // Only handle 401 that hasn't been retried yet
    if (status === 401 && original && !original._retry) {
      original._retry = true;

      // Coalesce concurrent 401s into one refresh call
      if (!refreshing) {
        refreshing = refreshAccessToken().finally(() => {
          refreshing = null;
        });
      }
      const newToken = await refreshing;

      if (newToken) {
        original.headers = original.headers ?? {};
        (original.headers as Record<string, string>).Authorization =
          `Bearer ${newToken}`;
        return api(original);
      }

      // Refresh failed → clear everything and bounce to login
      localStorage.removeItem("rhizen_access");
      localStorage.removeItem("rhizen_refresh");
      if (
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/login")
      ) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Fix media URLs returned by the Django serializer.
 * - Production: Django returns absolute URLs (https://rhizen-api.onrender.com/media/...)
 *               → use as-is (Render serves /media from the same origin)
 * - Local dev:  Django returns http://localhost:8000/media/... → strip host → relative
 *               → goes through Vite's /media proxy so it works when accessed via ngrok.
 */
export function fixMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (API_ORIGIN) return url; // prod — absolute URL from Render API
  return url.replace(/^https?:\/\/[^/]+(?=\/media\/)/, ""); // dev — strip localhost
}

export default api;