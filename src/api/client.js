const SESSION_STORAGE_KEY = 'techmarket_session';

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(sessionData) {
  if (sessionData) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {} } = {}) {
  const session = getStoredSession();
  const finalHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (session?.sesion_id) {
    finalHeaders['X-Session-Id'] = session.sesion_id;
  }

  const response = await fetch(endpoint, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message = data?.detail || data?.message || `Error HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}