// Axios client for the Express API.
// Requests go to /api on the app's own origin (Vite proxy in dev, Vercel rewrite
// in production), so the httpOnly auth cookie is first-party. withCredentials
// also lets it work if VITE_API_URL points at another origin.
import axios, { AxiosError } from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20_000,
});

interface ApiErrorBody {
  error?: { message?: string; details?: { field: string; message: string }[] };
}

let onUnauthorized: (() => void) | null = null;
/** Called when a protected request returns 401 (expired or missing session). */
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<ApiErrorBody>) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.startsWith('/auth/')) onUnauthorized?.();
    return Promise.reject(error);
  },
);

/** A human-readable message for any request error. */
/** An error whose message is written for the user (shown as-is by getErrorMessage). */
export class UserError extends Error {}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) return 'Can’t reach the server. Check your connection and try again.';
    const body = error.response.data;
    const first = body?.error?.details?.[0];
    if (body?.error?.message === 'Validation failed' && first) return first.message;
    return body?.error?.message ?? fallback;
  }
  if (error instanceof UserError) return error.message;
  return fallback;
}

/** Field-level validation messages from a 400 response, keyed by field name. */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return {};
  const out: Record<string, string> = {};
  for (const d of error.response?.data?.error?.details ?? []) {
    if (d.field && !out[d.field]) out[d.field] = d.message;
  }
  return out;
}
