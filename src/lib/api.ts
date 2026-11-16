import type { Session } from './types';

export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type RequestInitLite = Omit<RequestInit, 'body'> & { body?: unknown };

async function request<T>(path: string, init: RequestInitLite = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    ...init,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }

  if (!res.ok) {
    const code = String(body?.code || 'ERROR');
    const message =
      body?.message || body?.error ||
      (typeof body === 'string' && body.trim()) ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, code, message);
  }
  return body as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string, body?: unknown) => request<T>(path, { method: 'DELETE', body }),
  raw: (path: string) => fetch(`${API_BASE}${path}`, { credentials: 'include' }),
};

export async function loadSession(): Promise<Session | null> {
  try {
    return await api.get<Session>('/api/session');
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.code === 'UNAUTHENTICATED')) {
      return null;
    }
    throw err;
  }
}

export function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    if (err.code === 'SERVICE_DENIED' || err instanceof ApiError && err.message.toLowerCase().includes('not enabled')) {
      return 'Your administrator has not enabled this task for your account.';
    }
    if (err.code === 'OUT_OF_SCOPE') return 'This class is not assigned to you.';
    if (err.code === 'BAD_CREDENTIALS') return 'That username or password is not correct.';
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
