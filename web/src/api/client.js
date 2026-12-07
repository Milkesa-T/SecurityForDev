export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001';
export const EVIL_SITE_URL = import.meta.env.VITE_EVIL_SITE_URL || 'http://127.0.0.1:4000';

let cachedCsrfToken = null;

export function setCsrfToken(token) {
  cachedCsrfToken = token;
}

export async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (cachedCsrfToken && options.method && options.method !== 'GET') {
    headers['X-CSRF-Token'] = cachedCsrfToken;
  }

  // VULNERABLE (A01, A08): In vulnerable mode, localStorage role can be sent via X-Role header
  const localRole = localStorage.getItem('tabletap_client_role');
  if (localRole) {
    headers['X-Role'] = localRole;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
