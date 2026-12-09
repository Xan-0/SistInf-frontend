import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from '../components/ui';

const ROLES = [
  { value: 'cliente', label: 'Cliente' },
  { value: 'repartidor', label: 'Repartidor' },
  { value: 'administrador', label: 'Administrador' },
];

export default function AuthPage({ onSuccess }) {
  const { login, signup, logout, loading, error, clearError } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('cliente');
  const [distance, setDistance] = useState('');
  const [roleError, setRoleError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const handleSwitchMode = (nextMode) => {
    setMode(nextMode);
    setRoleError(null);
    setStatusMessage(null);
    clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setRoleError(null);
    setStatusMessage(null);
    clearError();

    if (mode === 'login') {
      try {
        const data = await login({ name: identifier.trim(), password });
        if (data?.role && data.role !== selectedRole) {
          const roleLabel =
            ROLES.find((r) => r.value === selectedRole)?.label || selectedRole;
          await logout();
          setRoleError(`Usuario no tiene rol de ${roleLabel}`);
          return;
        }
        onSuccess?.(data);
      } catch {
        // El error de API queda expuesto en `error` desde AuthContext
      }
    } else {
      try {
        const payload = {
          name: identifier.trim(),
          password,
          role: selectedRole,
        };
        if (distance !== '') {
          payload.distance = Number(distance);
        }
        await signup(payload);
        setStatusMessage('Cuenta creada correctamente. Ya puedes iniciar sesión.');
        setMode('login');
        setPassword('');
      } catch {
        // El error de API queda expuesto en `error` desde AuthContext
      }
    }
  };

  const displayedError = roleError || error;


  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <img src="/logo-techmarket-sm.png" alt="" className="w-14 h-14 object-contain" />
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            Tech<span className="text-blue-600">Market</span>
          </p>
          <p className="text-sm text-slate-500 mt-1">Tienda de productos tecnológicos</p>
        </div>

        <div className="tm-card p-8">
          <h1 className="text-xl font-semibold text-slate-900">
            {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            {mode === 'login'
              ? 'Ingresa con tu usuario y elige tu rol.'
              : 'Completa los datos para registrarte.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="auth-identifier" className="tm-label">
                Usuario
              </label>
              <input
                id="auth-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Tu nombre de usuario"
                className="tm-input"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="tm-label">
                Contraseña
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tu contraseña"
                className="tm-input"
              />
            </div>

            <fieldset>
              <legend className="tm-label">
                {mode === 'login' ? 'Entrar como' : 'Registrarme como'}
              </legend>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
                {ROLES.map((roleOption) => (
                  <label
                    key={roleOption.value}
                    className={`text-center text-sm font-medium py-2 rounded-lg cursor-pointer transition-colors ${
                      selectedRole === roleOption.value
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={roleOption.value}
                      checked={selectedRole === roleOption.value}
                      onChange={() => setSelectedRole(roleOption.value)}
                      className="sr-only"
                    />
                    {roleOption.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {mode === 'signup' && selectedRole === 'repartidor' && (
              <div>
                <label htmlFor="auth-distance" className="tm-label">
                  Distancia (opcional)
                </label>
                <input
                  id="auth-distance"
                  type="number"
                  step="any"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  placeholder="Ej. 10"
                  className="tm-input"
                />
              </div>
            )}

            {displayedError && (
              <p role="alert" className="tm-alert-error flex items-center gap-2">
                <Icon name="alert" className="w-4 h-4 shrink-0" />
                <span>{displayedError}</span>
              </p>
            )}

            {statusMessage && (
              <p role="status" className="tm-alert-success flex items-center gap-2">
                <Icon name="check" className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="tm-btn tm-btn-primary w-full py-3"
            >
              {loading
                ? 'Procesando...'
                : mode === 'login'
                  ? 'Iniciar sesión'
                  : 'Crear cuenta'}
            </button>

            {mode === 'login' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() =>
                    setStatusMessage(
                      'Recuperación de contraseña no disponible en este entorno.'
                    )
                  }
                  className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            )}
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
          <button
            type="button"
            onClick={() => handleSwitchMode(mode === 'login' ? 'signup' : 'login')}
            className="font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
          </button>
        </p>
      </div>
    </main>
  );
}
