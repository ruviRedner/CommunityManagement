import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_BASE_URL?.trim();

if (!API_BASE_URL) {
  throw new Error('VITE_BASE_URL is required. See apps/client/.env.example.');
}

try {
  const url = new URL(API_BASE_URL);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Invalid API URL');
  }
} catch {
  throw new Error(
    'VITE_BASE_URL must be an absolute HTTP(S) API URL without credentials, query, or fragment.',
  );
}

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Each authentication boundary invalidates both old successful responses and 401s.
let generation = 0;
let csrfToken: string | undefined;
const generations = new WeakMap<object, number>();
let onUnauthorized: (() => void) | undefined;
export function advanceAuthGeneration(token?: string): number {
  generation++; csrfToken = token; return generation;
}
export const authGeneration = () => generation;
export function listenForUnauthorized(listener: () => void): () => void {
  onUnauthorized = listener;
  return () => { if (onUnauthorized === listener) onUnauthorized = undefined; };
}
axiosInstance.defaults.withCredentials = true;
axiosInstance.interceptors.request.use(config => {
  const target = new URL(config.url ?? '', `${API_BASE_URL}/`);
  if (target.origin !== new URL(API_BASE_URL).origin) throw new axios.CanceledError('Unsupported API origin');
  generations.set(config, generation);
  config.headers.set('X-Requested-With', 'CommunityManagement');
  if (!['get', 'head', 'options'].includes((config.method ?? 'get').toLowerCase()) && csrfToken) config.headers.set('X-CSRF-Token', csrfToken);
  return config;
}, error => { throw error; }, { synchronous: true });
axiosInstance.interceptors.response.use(response => {
  if (generations.get(response.config) !== generation) throw new axios.CanceledError('Superseded authentication lifecycle');
  return response;
}, error => {
  if (axios.isAxiosError(error) && error.config) {
    if (generations.get(error.config) !== generation) return Promise.reject(new axios.CanceledError('Superseded authentication lifecycle'));
    if (error.response?.status === 401 && !error.config.url?.startsWith('/auth/')) onUnauthorized?.();
  }
  return Promise.reject(error);
});
