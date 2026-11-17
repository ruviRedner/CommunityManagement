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
