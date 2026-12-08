import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    fetchDriverDeliveries,
    updateDeliveryStatus,
    fetchProductsForLookup,
    fetchProductRatings,
} from '../api/driver';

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

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Barra superior */}
      <header className="border-b border-slate-300 bg-slate-50 px-6 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/logo-techmarket.png"
            alt="TechMarket"
            className="w-9 h-9 object-contain"
          />
          <span className="text-sm font-semibold text-slate-900">
            TechMarket — Reparto
          </span>
        </div>

        <button
          type="button"
          onClick={logout}
          className="tm-btn tm-btn-secondary text-xs px-3 py-1.5"
        >
          Cerrar Sesión
        </button>
      </header>

      {/* Banner de bienvenida */}
      <div className="px-6 pt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-block bg-slate-100 border border-slate-500 text-slate-900 text-sm font-medium px-4 py-1.5 rounded-xs">
          Bienvenido Repartidor {user?.name || 'n°nnnn'}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={showAllStates}
            onChange={(e) => setShowAllStates(e.target.checked)}
          />
          <span>Mostrar también entregados</span>
        </label>
      </div>

      <main className="px-6 py-5 max-w-6xl mx-auto">
        {feedback && (
          <div
            role="status"
            className={`mb-4 ${
              feedback.type === 'error' ? 'tm-alert-error' : 'tm-alert-success'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="tm-card p-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-2xl font-semibold text-slate-900 leading-tight">
              Entregas
              <br />
              Pendientes
            </h1>

            <div className="flex items-center border border-slate-400 bg-white">
              <label htmlFor="driver-sort" className="sr-only">
                Ordenar por
              </label>
              <select
                id="driver-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 text-sm text-slate-800 bg-white focus:outline-none cursor-pointer"
              >
                <option value="delivery_id">ordenar por..</option>
                <option value="customer_name">Nombre Cliente</option>
                <option value="state">Estado</option>
              </select>
              <span className="px-2 py-1.5 bg-sky-200 border-l border-slate-400 text-xs">
                ▼
              </span>
            </div>
          </div>

          {/* Tabla + Mapa esquemático de ruta */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 overflow-x-auto">
              <table className="w-full border-collapse border border-slate-400 text-sm">
                <thead>
                  <tr className="bg-slate-50 text-sky-700 font-medium">
                    <th className="border border-slate-400 px-3 py-2 text-center">
                      ID
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-center">
                      Direccion
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-center">
                      Nombre Cliente
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan="3"
                        className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                      >
                        Cargando entregas...
                      </td>
                    </tr>
                  ) : displayedDeliveries.length === 0 ? (
                    <tr>
                      <td
                        colSpan="3"
                        className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                      >
                        No hay entregas pendientes asignadas.
                      </td>
                    </tr>
                  ) : (
                    displayedDeliveries.map((del) => {
                      const isSelected =
                        selectedDelivery?.delivery_id === del.delivery_id;
                      const addressText = `Sector cliente #${del.customer} (${del.state})`;

                      return (
                        <tr
                          key={del.delivery_id}
                          onClick={() => setSelectedDelivery(del)}
                          className={`cursor-pointer ${
                            isSelected ? 'bg-sky-100/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="border border-slate-400 px-3 py-2 text-sky-800 font-medium">
                            #{del.delivery_id}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-sky-800">
                            {addressText}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-sky-800">
                            {del.customer_name || `Cliente #${del.customer}`}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mapa de referencia de reparto */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="w-64 h-64 border border-slate-400 bg-amber-50 p-3 flex flex-col justify-between">
                <div className="grid grid-cols-4 gap-1.5 opacity-85">
                  <div className="h-9 bg-emerald-200 border border-emerald-400" />
                  <div className="h-9 bg-orange-200 border border-orange-300" />
                  <div className="h-9 bg-amber-200 border border-amber-300" />
                  <div className="h-9 bg-orange-200 border border-orange-300" />
                  <div className="h-10 bg-orange-200 border border-orange-300 col-span-2 flex items-center justify-center text-base">
                    🚶
                  </div>
                  <div className="h-10 bg-emerald-200 border border-emerald-400" />
                  <div className="h-10 bg-orange-300 border border-orange-400" />
                </div>

                <div className="bg-white/95 border border-slate-400 p-2 text-xs text-slate-800">
                  <p className="font-semibold">Base: Coquimbo, Chile</p>
                  {selectedDelivery ? (
                    <p>
                      Pedido #{selectedDelivery.delivery_id} · Estado:{' '}
                      <strong>{selectedDelivery.state}</strong> · Est:{' '}
                      {selectedDelivery.est_delivery_time ?? '—'} min
                    </p>
                  ) : (
                    <p>Selecciona un pedido para ver su detalle.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Botones inferiores */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
                type="button"
                onClick={openRegisterModal}
                className="bg-lime-400 hover:bg-lime-500 text-slate-900 font-medium text-sm px-6 py-3 rounded-xl border border-lime-700 cursor-pointer"
            >
                Registrar Entrega
            </button>

            <button
                type="button"
                onClick={() =>
                isLookupOpen
                    ? setIsLookupOpen(false)
                    : handleInspectProduct(lookupProductId)
                }
                className="tm-btn tm-btn-secondary px-5 py-3 rounded-xl"
            >
                {isLookupOpen ? 'Ocultar Stock y Ratings' : 'Consultar Stock y Ratings'}
            </button>
            </div>
          
        </div>
      </main>

      {/* Ventana / Modal "Registro" (editar-pedido.png) */}
      {isRegisterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Registro de estado de entrega"
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
        >
          <div className="w-full max-w-xl bg-white border border-slate-500 shadow-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-300 pb-2">
              <h2 className="text-lg font-normal text-slate-600">Registro</h2>
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                aria-label="Cerrar ventana de registro"
                className="w-6 h-6 rounded-full border-2 border-sky-500 text-sky-600 text-xs flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="space-y-4">
              <div className="flex items-center border border-slate-300 rounded-md overflow-hidden">
                <label
                  htmlFor="reg-delivery-id"
                  className="w-24 bg-slate-100 border-r border-slate-300 px-3 py-2 text-center text-sm text-slate-600"
                >
                  ID
                </label>
                <input
                  id="reg-delivery-id"
                  type="number"
                  required
                  value={editId}
                  onChange={(e) => setEditId(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center border border-slate-300 rounded-md overflow-hidden">
                <span className="w-24 bg-slate-100 border-r border-slate-300 px-3 py-2 text-center text-sm text-slate-600">
                  Hora
                </span>
                <span className="flex-1 px-3 py-2 text-sm text-slate-800">
                  Hora automatica ({autoTimeLabel})
                </span>
              </div>

              <div className="pt-1">
                <p className="text-sm text-slate-900 mb-2">Estado del Pedido</p>
                <fieldset className="border border-slate-400 p-4 max-w-64 space-y-2.5">
                  {DELIVERY_STATES.map((st) => (
                    <label
                      key={st.value}
                      className={`flex items-center gap-2.5 text-sm cursor-pointer ${
                        selectedState === st.value
                          ? 'text-sky-600 font-medium'
                          : 'text-slate-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery_state"
                        value={st.value}
                        checked={selectedState === st.value}
                        onChange={() => setSelectedState(st.value)}
                        className="w-4 h-4 accent-sky-600"
                      />
                      <span>{st.label}</span>
                    </label>
                  ))}
                </fieldset>
              </div>

              <div className="pt-3 flex items-center justify-center gap-6">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-slate-200 hover:bg-slate-300 border border-slate-400 text-slate-700 font-medium text-base px-6 py-2.5 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="bg-slate-200 hover:bg-slate-300 border border-slate-400 text-slate-700 font-medium text-base px-6 py-2.5 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    
    {/* Tarjeta / Subventana de Stock y Ratings */}
    {isLookupOpen && (
    <section
        aria-label="Consulta de stock y ratings de producto"
        className="border border-slate-400 bg-slate-50 rounded-xl p-4 space-y-4"
    >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
            <label
            htmlFor="lookup-product-select"
            className="text-xs font-semibold text-slate-900"
            >
            Producto:
            </label>
            <select
            id="lookup-product-select"
            value={lookupProductId}
            onChange={(e) => handleInspectProduct(e.target.value)}
            className="tm-input w-auto min-w-56"
            >
            {productsList.map((prod) => (
                <option key={prod.product_id} value={prod.product_id}>
                #{prod.product_id} — {prod.name}
                </option>
            ))}
            </select>
        </div>

        <button
            type="button"
            onClick={() => setIsLookupOpen(false)}
            className="tm-btn tm-btn-secondary text-xs px-3 py-1"
        >
            Cerrar
        </button>
        </div>

        {selectedLookupProduct && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-slate-300 p-3 rounded-sm">
            <p className="text-slate-500">Stock disponible</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
                {selectedLookupProduct.stock} unidades
            </p>
            </div>

            <div className="bg-white border border-slate-300 p-3 rounded-sm">
            <p className="text-slate-500">Promedio de rating</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
                {averageScore ? `${averageScore} / 5 ⭐` : 'Sin calificaciones'}
            </p>
            </div>

            <div className="bg-white border border-slate-300 p-3 rounded-sm">
            <p className="text-slate-500">Total de reseñas</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
                {lookupRatings.length}
            </p>
            </div>
        </div>
        )}

        <div className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">
            Comentarios y puntuaciones
        </h3>
        {loadingLookup ? (
            <p className="text-xs text-slate-600">Cargando ratings...</p>
        ) : lookupRatings.length === 0 ? (
            <p className="text-xs text-slate-600">
            Este producto aún no tiene calificaciones registradas.
            </p>
        ) : (
            <ul className="space-y-2">
            {lookupRatings.map((r) => (
                <li
                key={r.id}
                className="bg-white border border-slate-300 p-2.5 rounded-sm text-xs text-slate-800"
                >
                <div className="flex items-center justify-between font-medium">
                    <span>Usuario #{r.user}</span>
                    <span>Puntuación: {r.score} / 5</span>
                </div>
                <p className="text-slate-600 mt-1">
                    {r.comment || 'Sin comentario escrito.'}
                </p>
                </li>
            ))}
            </ul>
        )}
        </div>
    </section>
    )}

    </div>
  );
}