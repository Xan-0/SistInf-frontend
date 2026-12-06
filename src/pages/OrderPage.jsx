import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  createDeliveryError,
  createProductRating,
  fetchCustomerDeliveries,
  fetchCustomerPurchases,
} from '../api/orders';

const ROW_WINDOW_SIZE = 4;

export default function OrdersPage({ onNavigate = () => {} }) {
  const { user, logout } = useAuth();

  const [purchases, setPurchases] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [purchaseOffset, setPurchaseOffset] = useState(0);
  const [deliveryOffset, setDeliveryOffset] = useState(0);

  // Sub-ventana activa: 'none' | 'rate' | 'report' | 'support'
  const [activeSubpanel, setActiveSubpanel] = useState('none');

  // Formulario Calificar productos (POST /api/ratings/)
  const [ratingProductId, setRatingProductId] = useState('');
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  // Formulario Reportar extravíos/daños (POST /api/delivery-errors/)
  const [errorDeliveryId, setErrorDeliveryId] = useState('');
  const [errorProductId, setErrorProductId] = useState('');
  const [isDamaged, setIsDamaged] = useState(false);
  const [isIncorrect, setIsIncorrect] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadOrdersData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [purchasesList, deliveriesList] = await Promise.all([
        fetchCustomerPurchases(user.id, searchQuery),
        fetchCustomerDeliveries(user.id),
      ]);
      setPurchases(purchasesList);
      setDeliveries(deliveriesList);
      setPurchaseOffset(0);
      setDeliveryOffset(0);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo cargar el historial de pedidos.',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id, searchQuery]);

  useEffect(() => {
    loadOrdersData();
  }, [loadOrdersData]);

  // Productos únicos comprados por el usuario para facilitar el selector
  const purchasedProducts = useMemo(() => {
    const map = new Map();
    purchases.forEach((p) => {
      if (!map.has(p.product)) {
        map.set(p.product, {
          productId: p.product,
          productName: p.product_name || `Producto #${p.product}`,
        });
      }
    });
    return Array.from(map.values());
  }, [purchases]);

  const handleNextPurchases = () => {
    if (purchases.length <= ROW_WINDOW_SIZE) return;
    setPurchaseOffset((prev) =>
      prev + ROW_WINDOW_SIZE >= purchases.length ? 0 : prev + ROW_WINDOW_SIZE
    );
  };

  const handleNextDeliveries = () => {
    if (deliveries.length <= ROW_WINDOW_SIZE) return;
    setDeliveryOffset((prev) =>
      prev + ROW_WINDOW_SIZE >= deliveries.length ? 0 : prev + ROW_WINDOW_SIZE
    );
  };

  const handleRatingSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!ratingProductId) {
      setFeedback({ type: 'error', text: 'Selecciona un producto para calificar.' });
      return;
    }
    setSubmitting(true);
    try {
      await createProductRating({
        product: ratingProductId,
        user: user.id,
        score: ratingScore,
        comment: ratingComment,
      });
      setFeedback({
        type: 'success',
        text: 'Calificación registrada correctamente.',
      });
      setRatingComment('');
      setActiveSubpanel('none');
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'No se pudo registrar la calificación (verifica si ya calificaste este producto).',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!errorDeliveryId || !errorProductId || (!isDamaged && !isIncorrect)) {
      setFeedback({
        type: 'error',
        text: 'Completa el pedido, el producto y marca al menos una causa (dañado o incorrecto).',
      });
      return;
    }
    setSubmitting(true);
    try {
      await createDeliveryError({
        delivery: errorDeliveryId,
        product: errorProductId,
        damaged: isDamaged,
        incorrect: isIncorrect,
      });
      setFeedback({
        type: 'success',
        text: 'Reporte de entrega enviado correctamente.',
      });
      setIsDamaged(false);
      setIsIncorrect(false);
      setActiveSubpanel('none');
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err.message ||
          'No se pudo registrar el reporte de entrega.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const visiblePurchases = purchases.slice(
    purchaseOffset,
    purchaseOffset + ROW_WINDOW_SIZE
  );
  const visibleDeliveries = deliveries.slice(
    deliveryOffset,
    deliveryOffset + ROW_WINDOW_SIZE
  );

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Barra superior */}
      <header className="border-b border-slate-300 bg-slate-50 px-6 py-2.5 flex justify-end">
        <button
          type="button"
          onClick={logout}
          className="border border-slate-500 bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-medium px-3 py-1.5 rounded-xs cursor-pointer"
        >
          Cerrar Sesión
        </button>
      </header>

      {/* Banner de bienvenida */}
      <div className="px-6 pt-3">
        <div className="inline-block bg-lime-500 border border-lime-700 text-slate-900 text-sm font-medium px-4 py-1.5 rounded-sm">
          Bienvenido Sr/a {user?.name || '--------'}
        </div>
      </div>

      {/* Navegación + Buscador */}
      <nav
        aria-label="Navegación principal"
        className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="flex items-center gap-2 cursor-pointer"
            title="TechMarket"
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 120 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="60" cy="60" r="46" stroke="#0284c7" strokeWidth="7" />
              <path
                d="M60 14C46 28 46 42 60 56C74 70 74 84 60 106"
                stroke="#0284c7"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M62 42H88M62 60H96M62 78H84"
                stroke="#0284c7"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="text-sm font-medium text-slate-800 hover:text-blue-600 cursor-pointer"
          >
            Inicio
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-800 hover:text-blue-600 cursor-pointer"
          >
            <span>Mi carrito</span>
            <span aria-hidden="true">🛒</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-sm font-bold text-blue-700 cursor-pointer"
          >
            Mis pedidos
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-800 hover:text-blue-600 leading-tight text-left cursor-pointer"
          >
            <span>
              Ajustes de
              <br />
              cuenta
            </span>
            <span aria-hidden="true">✏️</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrdersData();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar producto..."
            aria-label="Buscar en mis pedidos"
            className="w-56 sm:w-64 border border-slate-400 px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="border border-lime-700 bg-lime-100 hover:bg-lime-200 text-slate-900 text-sm px-3.5 py-1.5 rounded-xs cursor-pointer"
          >
            Buscar
          </button>
        </form>
      </nav>

      <main className="px-6 pb-10 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`px-4 py-2 text-xs border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-lime-50 border-lime-500 text-slate-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Sección 1: Historial de compras */}
        <section aria-label="Historial de compras">
          <div className="flex justify-end mb-1">
            <button
              type="button"
              onClick={handleNextPurchases}
              title="Siguientes compras"
              className="border border-slate-400 bg-white hover:bg-slate-100 px-2.5 py-0.5 text-xs font-semibold cursor-pointer"
            >
              &gt;&gt;
            </button>
          </div>

          <div className="border border-slate-400 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch gap-4">
            <div className="lg:w-36 border border-slate-400 rounded-xl p-3 flex flex-col items-center justify-center text-center text-sm font-medium text-slate-900 shrink-0">
              <span>Historial</span>
              <span>de</span>
              <span>compras</span>
              <span className="mt-1 text-xs">&gt;&gt;</span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500 self-center">
                Cargando historial...
              </p>
            ) : visiblePurchases.length === 0 ? (
              <p className="text-xs text-slate-500 self-center">
                Aún no tienes compras registradas.
              </p>
            ) : (
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {visiblePurchases.map((purchase) => (
                  <article
                    key={purchase.id}
                    className="border border-slate-300 bg-slate-50 flex flex-col justify-between"
                  >
                    <div className="h-20 bg-slate-400 text-white flex items-center justify-center text-xs">
                      Image cap
                    </div>
                    <div className="p-2 text-xs text-slate-800 space-y-0.5">
                      <p className="font-semibold truncate">
                        {purchase.product_name || `Producto #${purchase.product}`}
                      </p>
                      <p>
                        Pedido #{purchase.delivery} · Cant: {purchase.amount}
                      </p>
                      <p>Estado: {purchase.delivery_state || 'N/A'}</p>
                      <p className="text-[11px] text-slate-500">
                        {purchase.delivery_datetime
                          ? new Date(purchase.delivery_datetime).toLocaleDateString()
                          : ''}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Botones centrales: Calificar, Reportar y Servicio al Cliente */}
        <section className="flex flex-wrap items-center justify-center gap-6 sm:gap-12 py-2">
          <button
            type="button"
            onClick={() =>
              setActiveSubpanel((prev) => (prev === 'rate' ? 'none' : 'rate'))
            }
            className="bg-lime-200 hover:bg-lime-300 border border-lime-700 text-slate-900 text-sm font-medium px-6 py-3 rounded-lg cursor-pointer"
          >
            Calificar
            <br />
            productos
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSubpanel((prev) =>
                prev === 'report' ? 'none' : 'report'
              )
            }
            className="bg-red-200 hover:bg-red-300 border border-red-400 text-slate-900 text-sm font-medium px-6 py-3 rounded-lg cursor-pointer"
          >
            Reportar
            <br />
            extravíos/daños
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSubpanel((prev) =>
                prev === 'support' ? 'none' : 'support'
              )
            }
            className="bg-sky-200 hover:bg-sky-300 border border-sky-400 text-slate-900 text-sm font-medium px-6 py-3 rounded-lg cursor-pointer"
          >
            Servicio al
            <br />
            Cliente 📢
          </button>
        </section>

        {/* Sub-ventanas simples según acción */}
        {activeSubpanel === 'rate' && (
          <section
            aria-label="Formulario para calificar productos"
            className="max-w-lg mx-auto border border-lime-700 bg-lime-50/60 p-4 rounded-md"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Calificar producto
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubpanel('none')}
                className="text-xs underline cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleRatingSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block mb-1 text-slate-700">Producto:</label>
                {purchasedProducts.length > 0 ? (
                  <select
                    value={ratingProductId}
                    onChange={(e) => setRatingProductId(e.target.value)}
                    required
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  >
                    <option value="">Selecciona un producto...</option>
                    {purchasedProducts.map((item) => (
                      <option key={item.productId} value={item.productId}>
                        {item.productName} (#{item.productId})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min="1"
                    required
                    value={ratingProductId}
                    onChange={(e) => setRatingProductId(e.target.value)}
                    placeholder="ID de producto"
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  />
                )}
              </div>

              <div>
                <label className="block mb-1 text-slate-700">
                  Puntuación (1 a 5):
                </label>
                <select
                  value={ratingScore}
                  onChange={(e) => setRatingScore(Number(e.target.value))}
                  className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} estrella{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 text-slate-700">
                  Comentario (opcional):
                </label>
                <textarea
                  rows="2"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Escribe tu opinión sobre el producto..."
                  className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-lime-600 hover:bg-lime-700 text-white font-medium px-4 py-1.5 rounded-xs cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Enviando...' : 'Guardar calificación'}
              </button>
            </form>
          </section>
        )}

        {activeSubpanel === 'report' && (
          <section
            aria-label="Formulario para reportar extravíos o daños"
            className="max-w-lg mx-auto border border-red-400 bg-red-50/60 p-4 rounded-md"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Reportar extravíos o daños en entrega
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubpanel('none')}
                className="text-xs underline cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block mb-1 text-slate-700">
                  Pedido (Delivery):
                </label>
                {deliveries.length > 0 ? (
                  <select
                    value={errorDeliveryId}
                    onChange={(e) => setErrorDeliveryId(e.target.value)}
                    required
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  >
                    <option value="">Selecciona un pedido...</option>
                    {deliveries.map((d) => (
                      <option key={d.delivery_id} value={d.delivery_id}>
                        Pedido #{d.delivery_id} ({d.state})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min="1"
                    required
                    value={errorDeliveryId}
                    onChange={(e) => setErrorDeliveryId(e.target.value)}
                    placeholder="ID de entrega"
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  />
                )}
              </div>

              <div>
                <label className="block mb-1 text-slate-700">Producto:</label>
                {purchasedProducts.length > 0 ? (
                  <select
                    value={errorProductId}
                    onChange={(e) => setErrorProductId(e.target.value)}
                    required
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  >
                    <option value="">Selecciona un producto...</option>
                    {purchasedProducts.map((item) => (
                      <option key={item.productId} value={item.productId}>
                        {item.productName} (#{item.productId})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min="1"
                    required
                    value={errorProductId}
                    onChange={(e) => setErrorProductId(e.target.value)}
                    placeholder="ID de producto"
                    className="w-full border border-slate-400 bg-white px-2.5 py-1.5"
                  />
                )}
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDamaged}
                    onChange={(e) => setIsDamaged(e.target.checked)}
                  />
                  <span>Producto dañado</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isIncorrect}
                    onChange={(e) => setIsIncorrect(e.target.checked)}
                  />
                  <span>Producto incorrecto / extraviado</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-red-600 hover:bg-red-700 text-white font-medium px-4 py-1.5 rounded-xs cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Enviando...' : 'Enviar reporte'}
              </button>
            </form>
          </section>
        )}

        {activeSubpanel === 'support' && (
          <section
            aria-label="Información de Servicio al Cliente"
            className="max-w-md mx-auto border border-sky-400 bg-sky-50 p-4 rounded-md text-xs text-slate-800"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Contacto Servicio al Cliente
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubpanel('none')}
                className="underline cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <p className="mb-1">
              <strong>Correo:</strong> techmarket@client-service.cl
            </p>
            <p>
              <strong>Teléfono:</strong> +56 9 0000 0000
            </p>
          </section>
        )}

        {/* Sección 2: Ver estado de entregas */}
        <section aria-label="Ver estado de entregas">
          <div className="flex justify-end mb-1">
            <button
              type="button"
              onClick={handleNextDeliveries}
              title="Siguientes entregas"
              className="border border-slate-400 bg-white hover:bg-slate-100 px-2.5 py-0.5 text-xs font-semibold cursor-pointer"
            >
              &gt;&gt;
            </button>
          </div>

          <div className="border border-slate-400 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch gap-4">
            <div className="lg:w-36 border border-slate-400 rounded-xl p-3 flex flex-col items-center justify-center text-center text-sm font-medium text-slate-900 shrink-0">
              <span>Ver estado de</span>
              <span>entregas &gt;&gt;</span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500 self-center">
                Cargando entregas...
              </p>
            ) : visibleDeliveries.length === 0 ? (
              <p className="text-xs text-slate-500 self-center">
                No tienes entregas asociadas todavía.
              </p>
            ) : (
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {visibleDeliveries.map((delivery) => (
                  <article
                    key={delivery.delivery_id}
                    className="border border-slate-300 bg-slate-50 flex flex-col justify-between"
                  >
                    <div className="h-20 bg-slate-400 text-white flex items-center justify-center text-xs">
                      Image cap
                    </div>
                    <div className="p-2 text-xs text-slate-800 space-y-0.5">
                      <p className="font-semibold">
                        Pedido #{delivery.delivery_id}
                      </p>
                      <p>
                        Estado: <strong>{delivery.state}</strong>
                      </p>
                      <p>Pago: {delivery.pay_method || 'No especificado'}</p>
                      <p>
                        Tiempo est.:{' '}
                        {delivery.est_delivery_time != null
                          ? `${delivery.est_delivery_time} min`
                          : 'Pendiente'}
                      </p>
                      {delivery.real_delivery_time != null && (
                        <p>Tiempo real: {delivery.real_delivery_time} min</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}