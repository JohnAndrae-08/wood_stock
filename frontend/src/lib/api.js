const TOKEN_KEY = 'woodstock.token';

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function handleUnauthorized(path) {
  if (path === '/auth/login' || path === '/setup/status' || path === '/setup/owner') return;
  clearToken();
  window.dispatchEvent(new Event('woodstock:unauthorized'));
}

async function readBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: payload, signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server. Check that the backend is running.', 0);
  }

  if (response.status === 401) handleUnauthorized(path);

  const data = await readBody(response);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message || `Request failed with status ${response.status}.`,
      response.status,
      data?.error?.details || []
    );
  }
  return data;
}

export async function downloadFile(path, filename) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api${path}`, { headers });
  if (response.status === 401) handleUnauthorized(path);

  if (!response.ok) {
    const data = await readBody(response);
    throw new ApiError(
      data?.error?.message || 'The file could not be downloaded.',
      response.status
    );
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function fieldError(error, field) {
  return error?.details?.find((detail) => detail.field === field)?.message || null;
}
