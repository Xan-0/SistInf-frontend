import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchUserProfile, updateUserProfile } from '../api/orders';
import { AppHeader, Icon } from '../components/ui';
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
    <div className="tm-page">
      <AppHeader active="account" onNavigate={onNavigate} user={user} onLogout={logout} />

      <main className="tm-container py-8">
        <div className="max-w-xl mx-auto">
          <h1 className="tm-title">Mi cuenta</h1>
          <p className="tm-subtitle">Actualiza tus datos de acceso y de entrega.</p>

          <div className="tm-card p-6 mt-6">
            {loading ? (
              <p className="text-sm text-slate-500">Cargando datos...</p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="account-name" className="tm-label">
                    Usuario
                  </label>
                  <input
                    id="account-name"
                    type="text"
                    required
                    autoComplete="username"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre de usuario"
                    className="tm-input"
                  />
                </div>

                <div>
                  <label htmlFor="account-password" className="tm-label">
                    Nueva contraseña
                  </label>
                  <input
                    id="account-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Déjala vacía para mantener la actual"
                    className="tm-input"
                  />
                </div>

                <div>
                  <label htmlFor="account-distance" className="tm-label">
                    Distancia desde el origen (metros)
                  </label>
                  <input
                    id="account-distance"
                    type="number"
                    min="0"
                    step="1"
                    value={distance}
                    onChange={(e) => setDistance(e.target.value)}
                    placeholder="Ej. 4500"
                    className="tm-input"
                  />
                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600">
                  Rol actual
                  <span className="tm-badge tm-badge-info capitalize">{user?.role}</span>
                </div>

                {feedback && (
                  <p
                    role="status"
                    className={`flex items-center gap-2 ${
                      feedback.type === 'error' ? 'tm-alert-error' : 'tm-alert-success'
                    }`}
                  >
                    <Icon
                      name={feedback.type === 'error' ? 'alert' : 'check'}
                      className="w-4 h-4 shrink-0"
                    />
                    {feedback.text}
                  </p>
                )}

                <div className="pt-1 flex items-center gap-3">
                  <button type="submit" disabled={saving} className="tm-btn tm-btn-primary">
                    {saving ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('catalog')}
                    className="tm-btn tm-btn-secondary"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
