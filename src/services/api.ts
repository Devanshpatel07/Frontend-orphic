import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const rawConfiguredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();

function normalizeApiBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return 'http://localhost:8080/api';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const BASE_URL = normalizeApiBaseUrl(rawConfiguredBaseUrl);

function isMissingProdApiUrl(): boolean {
  if (rawConfiguredBaseUrl) return false;
  const host = window.location.hostname;
  return host !== 'localhost' && host !== '127.0.0.1';
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retryCount?: number;
}

const MAX_WAKE_RETRIES = 4;
const RETRY_DELAYS_MS = [2500, 4000, 6000, 9000];

let wakeUpPromise: Promise<void> | null = null;

/**
 * Quietly pings the backend health endpoint in the background so sleeping
 * cloud instances start waking up before the user submits forms.
 */
export function wakeUpBackend(): Promise<void> {
  if (isMissingProdApiUrl()) return Promise.resolve();
  if (wakeUpPromise) return wakeUpPromise;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 90000);

  wakeUpPromise = fetch(`${BASE_URL}/health`, {
    method: 'GET',
    signal: controller.signal,
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      window.clearTimeout(timer);
      window.setTimeout(() => {
        wakeUpPromise = null;
      }, 15000);
    });

  return wakeUpPromise;
}

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 90000,
});

// Request interceptor — attach JWT
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — retry transient cold-start errors and normalize messages
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const isTransientWakeError = !error.response || status === 502 || status === 503 || status === 504;

    if (config && isTransientWakeError && !isMissingProdApiUrl()) {
      const retryCount = config._retryCount ?? 0;
      if (retryCount < MAX_WAKE_RETRIES) {
        config._retryCount = retryCount + 1;
        const delay = RETRY_DELAYS_MS[retryCount] ?? 5000;
        await new Promise((resolve) => window.setTimeout(resolve, delay));
        return api(config);
      }
    }

    if (status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }

    if (!error.response || status === 502 || status === 503 || status === 504) {
      if (isMissingProdApiUrl()) {
        console.error('[API] VITE_API_BASE_URL is not configured for this deployed site; falling back to localhost failed.');
        error.message = 'Backend API URL (VITE_API_BASE_URL) is not configured for this deployment. Add it in Vercel and redeploy.';
      } else {
        console.error('[API] Request failed against', BASE_URL, 'status:', status ?? 'NETWORK_ERROR');
        error.message = 'Could not reach the backend service. Please make sure the server is online and try again.';
      }
    } else if (error.response.data) {
      const data = error.response.data as any;
      if (data.errors && typeof data.errors === 'object') {
        const fieldErrorMsgs = Object.values(data.errors).filter(Boolean).join('. ');
        error.message = fieldErrorMsgs || data.message || 'Validation failed';
      } else if (data.message) {
        error.message = data.message;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
