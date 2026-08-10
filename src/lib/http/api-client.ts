let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function executeRefresh(): Promise<boolean> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
      });

      if (response.ok) {
        return true;
      }

      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login?reason=session_expired");
      }
      return false;
    } catch {
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login?reason=refresh_failed");
      }
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface ApiClientOptions extends RequestInit {
  retryOn401?: boolean;
}

export async function apiClient<T = unknown>(
  url: string,
  options: ApiClientOptions = {}
): Promise<{ data?: T; meta?: unknown; statusCode: number; message: string }> {
  const { retryOn401 = true, ...fetchOptions } = options;

  const init: RequestInit = {
    ...fetchOptions,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...fetchOptions.headers,
    },
  };

  let response = await fetch(url, init);

  if (response.status === 401 && retryOn401) {
    const errorClone = response.clone();
    try {
      const errorJson = await errorClone.json();
      if (errorJson?.code === "ACCESS_TOKEN_EXPIRED") {
        const refreshed = await executeRefresh();
        if (refreshed) {
          response = await fetch(url, { ...init, retryOn401: false } as ApiClientOptions);
        }
      }
    } catch {
      // Ignore parse error on 401
    }
  }

  const json = await response.json();

  if (!response.ok) {
    throw json;
  }

  return json;
}
