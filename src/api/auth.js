import { apiRequest, setStoredSession } from './client';

export async function loginRequest(credentials) {
  // credentials: { name, password }
  const data = await apiRequest('/api/auth/login/', {
    method: 'POST',
    body: credentials,
  });

  if (data?.sesion_id) {
    setStoredSession({
      sesion_id: data.sesion_id,
      user_id: data.user_id,
      name: data.name,
      role: data.role,
      started_at: data.started_at,
    });
  }

  return data;
}

export async function signupRequest(payload) {
  // payload: datos de registro + rol (ej. 'cliente')
  return apiRequest('/api/auth/signup/', {
    method: 'POST',
    body: payload,
  });
}

export async function logoutRequest() {
  try {
    await apiRequest('/api/auth/logout/', {
      method: 'POST',
    });
  } finally {
    // Limpiamos la sesión local incluso si el token/sesión ya había expirado en servidor
    setStoredSession(null);
  }
}