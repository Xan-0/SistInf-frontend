import { createContext, useContext, useState, useCallback } from 'react';
import { getStoredSession } from '../api/client';
import { loginRequest, signupRequest, logoutRequest } from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const login = useCallback(async ({ name, password, expectedRole, expectedRoleLabel }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await loginRequest({ name, password });
      if (expectedRole && data?.role && data.role !== expectedRole) {
        await logoutRequest();
        throw new Error(`Usuario no tiene rol de ${expectedRoleLabel || expectedRole}`);
      }
      const nextSession = {
        sesion_id: data.sesion_id,
        user_id: data.user_id,
        name: data.name,
        role: data.role,
      };
      setSession(nextSession);
      return data;
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const data = await signupRequest(payload);
      return data;
    } catch (err) {
      setError(err.message || 'No se pudo completar el registro');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await logoutRequest();
    } finally {
      setSession(null);
      setLoading(false);
    }
  }, []);

  const value = {
    session,
    user: session
      ? { id: session.user_id, name: session.name, role: session.role, sesionId: session.sesion_id }
      : null,
    isAuthenticated: Boolean(session?.sesion_id),
    loading,
    error,
    clearError: () => setError(null),
    login,
    signup,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return ctx;
}