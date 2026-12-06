import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchUserProfile, updateUserProfile } from '../api/orders';
import { setStoredSession, getStoredSession } from '../api/client';

export default function AccountSettingsPage({ onNavigate = () => {} }) {
  const { user, logout } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [password, setPassword] = useState('');
  const [distance, setDistance] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    fetchUserProfile(user.id)
      .then((profile) => {
        setName(profile.name || '');
        setDistance(
          profile.distance !== null && profile.distance !== undefined
            ? String(profile.distance)
            : ''
        );
      })
      .catch((err) => {
        setFeedback({
          type: 'error',
          text: err.message || 'No se pudieron cargar los datos de la cuenta.',
        });
      })
      .finally(() => setLoading(false));
  }, [user?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    setFeedback(null);

    try {
      const payload = {
        name: name.trim(),
        distance: distance === '' ? null : Math.round(Number(distance)),
      };
      if (password.trim()) {
        payload.password = password;
      }

      const updated = await updateUserProfile(user.id, payload);

      // Actualizamos el nombre en la sesión almacenada si cambió
      const currentSession = getStoredSession();
      if (currentSession) {
        setStoredSession({
          ...currentSession,
          name: updated.name,
        });
      }

      setPassword('');
      setFeedback({
        type: 'success',
        text: 'Datos de la cuenta actualizados correctamente.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudieron guardar los cambios.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col">
      {/* Barra superior */}
      <header className="border-b border-slate-300 bg-slate-50 px-6 py-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="text-xs font-medium text-blue-700 underline cursor-pointer"
        >
          ← Volver al Catálogo
        </button>

        <button
          type="button"
          onClick={logout}
          className="border border-slate-500 bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-medium px-3 py-1.5 rounded-xs cursor-pointer"
        >
          Cerrar Sesión
        </button>
      </header>

      {/* Tarjeta centrada tipo Login/Register sin logo */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-300 p-6">
          <h1 className="text-lg font-medium text-slate-800 pb-3 mb-5 border-b border-slate-200">
            Ajustes de la cuenta
          </h1>

          {loading ? (
            <p className="text-xs text-slate-600">Cargando datos...</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="account-name"
                  className="block text-xs text-slate-600 mb-1"
                >
                  Nombre de Usuario o Correo Electrónico
                </label>
                <input
                  id="account-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="nombre o nombre@email.com"
                  className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="account-password"
                  className="block text-xs text-slate-600 mb-1"
                >
                  Nueva Password (dejar vacío para mantener):
                </label>
                <input
                  id="account-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="account-distance"
                  className="block text-xs text-slate-600 mb-1"
                >
                  Distancia desde origen (metros):
                </label>
                <input
                  id="account-distance"
                  type="number"
                  min="0"
                  step="1"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  placeholder="Ej. 4500"
                  className="w-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="text-xs text-slate-600">
                Rol actual: <strong className="capitalize">{user?.role}</strong>
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`text-xs ${
                    feedback.type === 'error'
                      ? 'text-red-600'
                      : 'text-emerald-700'
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-500 hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-xs cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="border border-slate-400 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm px-3.5 py-2 rounded-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}