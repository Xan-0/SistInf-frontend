import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    fetchDriverDeliveries,
    updateDeliveryStatus,
    fetchProductsForLookup,
    fetchProductRatings,
} from '../api/driver';
import { AppHeader, Icon } from '../components/ui';

const DELIVERY_STATES = [
  { value: 'en camino', label: 'En camino' },
  { value: 'entregado', label: 'Entregado' },
  { value: 'rechazado', label: 'Rechazado' },
  {
    value: 'perdido / direccion no encontrada',
    label: 'Perdido/ Dirección no encontrada',
  },
];

function computeElapsedMinutes(deliveryDatetime) {
  if (!deliveryDatetime) return 15;
  const start = new Date(deliveryDatetime).getTime();
  if (Number.isNaN(start)) return 15;
  const diffMins = Math.round((Date.now() - start) / 60000);
  return Math.max(1, diffMins);
}

export default function DriverPage() {
  const { user, logout } = useAuth();

  const [deliveries, setDeliveries] = useState([]);
  const [selectedDelivery, setSelectedDelivery] = useState(null);
  const [sortBy, setSortBy] = useState('delivery_id');
  const [showAllStates, setShowAllStates] = useState(false);

  // Modal "Registro" (editar-pedido.png)
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [autoTimeLabel, setAutoTimeLabel] = useState('');
  const [selectedState, setSelectedState] = useState('rechazado');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

    // Estados adicionales dentro de DriverPage:
    const [productsList, setProductsList] = useState([]);
    const [isLookupOpen, setIsLookupOpen] = useState(false);
    const [lookupProductId, setLookupProductId] = useState('');
    const [lookupRatings, setLookupRatings] = useState([]);
    const [loadingLookup, setLoadingLookup] = useState(false);

    useEffect(() => {
    fetchProductsForLookup()
        .then((list) => {
        setProductsList(list);
        if (list.length > 0) {
            setLookupProductId(String(list[0].product_id));
        }
        })
        .catch(() => {});
    }, []);

    const handleInspectProduct = async (productIdToLoad) => {
    const targetId = Number(productIdToLoad || lookupProductId);
    if (!targetId) return;
    setLookupProductId(String(targetId));
    setIsLookupOpen(true);
    setLoadingLookup(true);
    try {
        const ratings = await fetchProductRatings(targetId);
        setLookupRatings(ratings);
    } catch {
        setLookupRatings([]);
    } finally {
        setLoadingLookup(false);
    }
    };

    const selectedLookupProduct = productsList.find(
    (p) => Number(p.product_id) === Number(lookupProductId)
    );

    const averageScore =
    lookupRatings.length > 0
        ? (
            lookupRatings.reduce((acc, r) => acc + Number(r.score || 0), 0) /
            lookupRatings.length
        ).toFixed(1)
        : null;



  const loadDeliveries = useCallback(async (isBackground = false) => {
    if (!user?.id) return;
    if (!isBackground) {
        setLoading(true);
    }
    try {
        const list = await fetchDriverDeliveries(user.id, sortBy);
        setDeliveries(list);
        setSelectedDelivery((prev) => {
        if (!prev) return list[0] || null;
        return list.find((d) => d.delivery_id === prev.delivery_id) || list[0] || null;
        });
    } catch (err) {
        if (!isBackground) {
        setFeedback({
            type: 'error',
            text: err.message || 'No se pudieron cargar las entregas.',
        });
        }
    } finally {
        if (!isBackground) {
        setLoading(false);
        }
    }
    }, [user?.id, sortBy]);

    useEffect(() => {
    loadDeliveries(false);

    // Refresco suave opcional cada 30 segundos (sin poner loading = true)
    const intervalId = setInterval(() => {
        loadDeliveries(true);
    }, 30000);

    return () => clearInterval(intervalId);
    }, [loadDeliveries]);

  const displayedDeliveries = useMemo(() => {
    const base = showAllStates
      ? deliveries
      : deliveries.filter(
          (d) => (d.state || '').toLowerCase() !== 'entregado'
        );

    const copy = [...base];
    if (sortBy === 'customer_name') {
      copy.sort((a, b) =>
        String(a.customer_name || a.customer).localeCompare(
          String(b.customer_name || b.customer)
        )
      );
    } else if (sortBy === 'state') {
      copy.sort((a, b) =>
        String(a.state || '').localeCompare(String(b.state || ''))
      );
    } else {
      copy.sort((a, b) => Number(a.delivery_id) - Number(b.delivery_id));
    }
    return copy;
  }, [deliveries, showAllStates, sortBy]);

  const openRegisterModal = () => {
    const target = selectedDelivery || displayedDeliveries[0];
    if (!target) {
      setFeedback({
        type: 'error',
        text: 'Selecciona una entrega de la tabla para registrar su estado.',
      });
      return;
    }

    setFeedback(null);
    setSelectedDelivery(target);
    setEditId(String(target.delivery_id));
    setAutoTimeLabel(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );

    const matched = DELIVERY_STATES.find(
      (st) => st.value.toLowerCase() === String(target.state || '').toLowerCase()
    );
    setSelectedState(matched ? matched.value : 'en camino');
    setIsRegisterOpen(true);
  };

  const handleSaveDelivery = async (e) => {
    e.preventDefault();
    const targetId = Number(editId || selectedDelivery?.delivery_id);
    if (!targetId) return;

    const currentObj =
      deliveries.find((d) => Number(d.delivery_id) === targetId) ||
      selectedDelivery;

    setSaving(true);
    setFeedback(null);

    const payload = { state: selectedState };
    if (selectedState === 'entregado') {
      payload.real_delivery_time = computeElapsedMinutes(currentObj?.datetime);
    }

    try {
      await updateDeliveryStatus(targetId, payload);
      setIsRegisterOpen(false);
      setFeedback({
        type: 'success',
        text: `Pedido #${targetId} actualizado a "${selectedState}".`,
      });
      await loadDeliveries();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo actualizar el pedido.',
      });
    } finally {
      setSaving(false);
    }
  };


  const stateBadge = (state) => {
    const s = String(state || '').toLowerCase();
    if (s === 'entregado') return 'tm-badge tm-badge-ok';
    if (s === 'en camino') return 'tm-badge tm-badge-info';
    if (s === 'rechazado' || s.startsWith('perdido')) return 'tm-badge tm-badge-bad';
    return 'tm-badge tm-badge-neutral';
  };

  return (
    <div className="tm-page">
      <AppHeader nav={false} user={user} onLogout={logout} />

      <main className="tm-container py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="tm-title">Mis entregas</h1>
            <p className="tm-subtitle">
              Revisa tus pedidos asignados y registra su estado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showAllStates}
                onChange={(e) => setShowAllStates(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Mostrar también entregados</span>
            </label>

            <div>
              <label htmlFor="driver-sort" className="sr-only">
                Ordenar por
              </label>
              <select
                id="driver-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="tm-input w-auto cursor-pointer"
              >
                <option value="delivery_id">Ordenar por…</option>
                <option value="customer_name">Nombre del cliente</option>
                <option value="state">Estado</option>
              </select>
            </div>
          </div>
        </div>

        {feedback && (
          <div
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
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 tm-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="tm-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Dirección</th>
                    <th>Cliente</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="4" className="py-10 text-center text-slate-500">
                        Cargando entregas...
                      </td>
                    </tr>
                  ) : displayedDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-10 text-center text-slate-500">
                        No hay entregas pendientes asignadas.
                      </td>
                    </tr>
                  ) : (
                    displayedDeliveries.map((del) => {
                      const isSelected =
                        selectedDelivery?.delivery_id === del.delivery_id;
                      const addressText = `Sector cliente #${del.customer}`;

                      return (
                        <tr
                          key={del.delivery_id}
                          onClick={() => setSelectedDelivery(del)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="font-medium text-slate-900">
                            #{del.delivery_id}
                          </td>
                          <td>{addressText}</td>
                          <td>{del.customer_name || `Cliente #${del.customer}`}</td>
                          <td>
                            <span className={stateBadge(del.state)}>{del.state}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="lg:col-span-4 tm-card p-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 text-blue-700">
                <Icon name="truck" className="w-5 h-5" />
              </span>
              <div>
                <p className="tm-panel-title">Detalle del pedido</p>
                <p className="text-xs text-slate-500">Base: Coquimbo, Chile</p>
              </div>
            </div>

            {selectedDelivery ? (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Pedido</dt>
                  <dd className="font-medium text-slate-900">
                    #{selectedDelivery.delivery_id}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Estado</dt>
                  <dd>
                    <span className={stateBadge(selectedDelivery.state)}>
                      {selectedDelivery.state}
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Tiempo estimado</dt>
                  <dd className="font-medium text-slate-900">
                    {selectedDelivery.est_delivery_time ?? '—'} min
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-slate-500">
                Selecciona un pedido para ver su detalle.
              </p>
            )}
          </aside>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openRegisterModal}
            className="tm-btn tm-btn-primary px-5 py-3"
          >
            <Icon name="check" className="w-4 h-4" />
            Registrar entrega
          </button>

          <button
            type="button"
            onClick={() =>
              isLookupOpen
                ? setIsLookupOpen(false)
                : handleInspectProduct(lookupProductId)
            }
            className="tm-btn tm-btn-secondary px-5 py-3"
          >
            <Icon name="box" className="w-4 h-4" />
            {isLookupOpen ? 'Ocultar stock y ratings' : 'Consultar stock y ratings'}
          </button>
        </div>

        {/* Consulta de stock y ratings de producto */}
        {isLookupOpen && (
          <section
            aria-label="Consulta de stock y ratings de producto"
            className="tm-card p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="lookup-product-select" className="tm-label mb-0">
                  Producto
                </label>
                <select
                  id="lookup-product-select"
                  value={lookupProductId}
                  onChange={(e) => handleInspectProduct(e.target.value)}
                  className="tm-input w-auto min-w-56"
                >
                  {productsList.map((prod) => (
                    <option key={prod.product_id} value={prod.product_id}>
                      #{prod.product_id} · {prod.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setIsLookupOpen(false)}
                className="tm-btn tm-btn-secondary tm-btn-sm"
              >
                <Icon name="close" className="w-4 h-4" />
                Cerrar
              </button>
            </div>

            {selectedLookupProduct && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Stock disponible</p>
                  <p className="text-lg font-semibold text-slate-900 mt-1">
                    {selectedLookupProduct.stock} unidades
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Promedio de rating</p>
                  <p className="text-lg font-semibold text-slate-900 mt-1">
                    {averageScore ? `${averageScore} / 5` : 'Sin calificaciones'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Total de reseñas</p>
                  <p className="text-lg font-semibold text-slate-900 mt-1">
                    {lookupRatings.length}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Comentarios y puntuaciones
              </h3>
              {loadingLookup ? (
                <p className="text-sm text-slate-500">Cargando ratings...</p>
              ) : lookupRatings.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Este producto aún no tiene calificaciones registradas.
                </p>
              ) : (
                <ul className="space-y-2">
                  {lookupRatings.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-sm text-slate-800"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>Usuario #{r.user}</span>
                        <span className="tm-badge tm-badge-info">
                          Puntuación: {r.score} / 5
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1.5">
                        {r.comment || 'Sin comentario escrito.'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Modal de registro de estado */}
      {isRegisterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Registro de estado de entrega"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Registrar estado de entrega
              </h2>
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                aria-label="Cerrar ventana de registro"
                className="tm-btn tm-btn-ghost tm-btn-sm"
              >
                <Icon name="close" className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-delivery-id" className="tm-label">
                    ID del pedido
                  </label>
                  <input
                    id="reg-delivery-id"
                    type="number"
                    required
                    value={editId}
                    onChange={(e) => setEditId(e.target.value)}
                    className="tm-input"
                  />
                </div>

                <div>
                  <span className="tm-label">Hora</span>
                  <p className="tm-input bg-slate-50 text-slate-600">
                    Automática ({autoTimeLabel})
                  </p>
                </div>
              </div>

              <fieldset>
                <legend className="tm-label">Estado del pedido</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DELIVERY_STATES.map((st) => (
                    <label
                      key={st.value}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm cursor-pointer transition-colors ${
                        selectedState === st.value
                          ? 'border-blue-500 bg-blue-50 text-blue-700 font-medium'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery_state"
                        value={st.value}
                        checked={selectedState === st.value}
                        onChange={() => setSelectedState(st.value)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>{st.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="tm-btn tm-btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="tm-btn tm-btn-primary">
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
