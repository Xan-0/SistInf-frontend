import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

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
    <main className="min-h-screen grid grid-cols-1 md:grid-cols-12 bg-slate-100">
      {/* Columna izquierda: Tarjeta de Login / Sign Up */}
      <section className="md:col-span-5 lg:col-span-4 flex items-center justify-center p-6 border-b md:border-b-0 md:border-r border-slate-300 bg-slate-50">
        <div className="w-full max-w-sm bg-white border border-slate-300 p-6">
          <h1 className="text-lg font-medium text-slate-800 pb-3 mb-5 border-b border-slate-200">
            {mode === 'login' ? 'Iniciar Sesión' : 'Registrarse'}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="auth-identifier"
                className="block text-xs text-slate-600 mb-1"
              >
                Nombre de Usuario o Correo Electrónico
              </label>
              <input
                id="auth-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nombre o nombre@email.com"
                className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs text-slate-600 mb-1"
              >
                Password:
              </label>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>

            {displayedError && (
              <p role="alert" className="text-xs text-red-600 flex items-center gap-1.5">
                <span aria-hidden="true">✕</span>
                <span>{displayedError}</span>
              </p>
            )}

            {statusMessage && (
              <p role="status" className="text-xs text-emerald-700">
                {statusMessage}
              </p>
            )}

            <fieldset className="border border-slate-300 p-3">
              <legend className="text-xs text-slate-700 px-1">
                {mode === 'login' ? 'Iniciar sesión como:' : 'Registrarse como:'}
              </legend>
              <div className="space-y-2 mt-1">
                {ROLES.map((roleOption) => (
                  <label
                    key={roleOption.value}
                    className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="role"
                      value={roleOption.value}
                      checked={selectedRole === roleOption.value}
                      onChange={() => setSelectedRole(roleOption.value)}
                      className="accent-blue-600"
                    />
                    <span>{roleOption.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {mode === 'signup' && selectedRole === 'repartidor' && (
              <div>
                <label
                  htmlFor="auth-distance"
                  className="block text-xs text-slate-600 mb-1"
                >
                  Distancia (opcional):
                </label>
                <input
                  id="auth-distance"
                  type="number"
                  step="any"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  placeholder="Ej. 10"
                  className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-500 hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-xs cursor-pointer"
              >
                {loading
                  ? 'Procesando...'
                  : mode === 'login'
                    ? 'Iniciar sesión'
                    : 'Crear cuenta'}
              </button>
            </div>

            {mode === 'login' && (
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setStatusMessage(
                      'Recuperación de contraseña no disponible en este entorno.'
                    )
                  }
                  className="text-xs text-blue-600 underline hover:text-blue-800 cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            )}
          </form>

          <hr className="my-5 border-slate-200" />

          <div>
            <p className="text-xs text-slate-700 mb-2">
              {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}
            </p>
            <button
              type="button"
              onClick={() =>
                handleSwitchMode(mode === 'login' ? 'signup' : 'login')
              }
              className="bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium px-4 py-1.5 rounded-xs cursor-pointer"
            >
              {mode === 'login' ? 'Registrar' : 'Volver a Iniciar sesión'}
            </button>
          </div>
        </div>
      </section>

      {/* Columna derecha: Branding TechMarket */}
      <section className="md:col-span-7 lg:col-span-8 flex items-center justify-center p-8">
        <div className="bg-white border border-slate-200 px-10 py-8 flex flex-col items-center gap-4">
          {/* Logo esquemático de circuito/red */}
          <svg
            width="140"
            height="140"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="46" stroke="#0284c7" strokeWidth="6" />
            <path
              d="M60 14C46 28 46 42 60 56C74 70 74 84 60 106"
              stroke="#0284c7"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M62 42H88M62 60H96M62 78H84"
              stroke="#0284c7"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="91" cy="42" r="4" fill="#0284c7" />
            <circle cx="99" cy="60" r="4" fill="#0284c7" />
            <circle cx="87" cy="78" r="4" fill="#0284c7" />
          </svg>
          <span className="text-4xl font-semibold tracking-tight text-slate-800">
            Tech<span className="font-normal">Market</span>
          </span>
        </div>
      </section>
    </main>
  );
}