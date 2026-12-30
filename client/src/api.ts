const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";
const TOKEN_KEY = "portfolio_token";

export const assetUrl = (url: string) => {
  if (/^(https?:\/\/|data:|blob:)/i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
};

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api${path}`, {
  ...options,
  headers
});

  if (res.status === 401 && path !== "/auth/login") {
    setToken(null);
    window.dispatchEvent(new Event("auth-expired"));
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status}) at ${path}. Please try again.`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const json = (body: unknown) => (body instanceof FormData ? body : JSON.stringify(body));

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body: json(body) }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body: json(body) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", ...(body === undefined ? {} : { body: json(body) }) }),
  del: <T = void>(path: string) => request<T>(path, { method: "DELETE" }),
};

export const formatDate = (iso: string, withDay = false) =>
  new Date(iso).toLocaleDateString("en-GB", withDay ? { day: "numeric", month: "short", year: "numeric" } : { month: "long", year: "numeric" });
