const API_BASE = '/server/itdesk_api/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined' || typeof window.localStorage?.getItem !== 'function') {
    return null;
  }
  return window.localStorage.getItem('itdesk_token');
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined' || typeof window.localStorage?.setItem !== 'function') {
    return;
  }
  if (token) {
    window.localStorage.setItem('itdesk_token', token);
  } else {
    window.localStorage.removeItem('itdesk_token');
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['X-ITDesk-Auth'] = token;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const json = text ? JSON.parse(text) : null;

  if (!res.ok || !json?.success) {
    throw new ApiError(
      res.status,
      json?.error?.code || 'API_ERROR',
      json?.error?.message || `Request failed with status ${res.status}`
    );
  }

  return json.data as T;
}
