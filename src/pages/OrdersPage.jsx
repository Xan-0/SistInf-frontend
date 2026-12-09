import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  createDeliveryError,
  createProductRating,
  fetchCustomerDeliveries,
  fetchCustomerPurchases,
} from '../api/orders';
import { AppHeader, Icon, ProductThumb } from '../components/ui';

const ROW_WINDOW_SIZE = 4;

function stateBadgeClass(state) {
  const s = String(state || '').toLowerCase();
  if (s.includes('entregado')) return 'tm-badge-ok';
  if (s.includes('camino')) return 'tm-badge-info';
  if (s.includes('rechazado') || s.includes('perdido')) return 'tm-badge-bad';
  return 'tm-badge-neutral';
}

function SubpanelHeader({ title, onClose }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className="tm-panel-title">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar"
        className="tm-btn tm-btn-ghost tm-btn-sm"
      >
        <Icon name="close" className="w-4 h-4" />
      </button>
    </div>
  );
}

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

  const productsForSelectedDelivery = useMemo(() => {
    if (!errorDeliveryId) return [];
    const map = new Map();
    purchases
      .filter((p) => String(p.delivery) === String(errorDeliveryId))
      .forEach((p) => {
        if (!map.has(p.product)) {
          map.set(p.product, {
            productId: p.product,
            productName: p.product_name || `Producto #${p.product}`,
          });
        }
      });
    return Array.from(map.values());
  }, [purchases, errorDeliveryId]);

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
    <div className="tm-page">
      <AppHeader active="orders" onNavigate={onNavigate} user={user} onLogout={logout} />

      <main className="tm-container py-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="tm-title">Mis pedidos</h1>
            <p className="tm-subtitle">Revisa tus compras, el estado de tus entregas y reporta problemas.</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadOrdersData();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <Icon name="search" className="w-4 h-4" />
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar producto"
                aria-label="Buscar en mis pedidos"
                className="tm-input w-60 sm:w-72 pl-10"
              />
            </div>
            <button type="submit" className="tm-btn tm-btn-primary">
              Buscar
            </button>
          </form>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-2 ${
              feedback.type === 'error' ? 'tm-alert-error' : 'tm-alert-success'
            }`}
          >
            <Icon name={feedback.type === 'error' ? 'alert' : 'check'} className="w-4 h-4 shrink-0" />
            {feedback.text}
          </div>
        )}

        {/* Acciones */}
        <section aria-label="Acciones" className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSubpanel((prev) => (prev === 'rate' ? 'none' : 'rate'))}
            className={`tm-btn ${activeSubpanel === 'rate' ? 'tm-btn-primary' : 'tm-btn-secondary'}`}
          >
            <Icon name="star" className="w-4 h-4" />
            Calificar productos
          </button>

          <button
            type="button"
            onClick={() => setActiveSubpanel((prev) => (prev === 'report' ? 'none' : 'report'))}
            className={`tm-btn ${activeSubpanel === 'report' ? 'tm-btn-primary' : 'tm-btn-secondary'}`}
          >
            <Icon name="alert" className="w-4 h-4" />
            Reportar extravíos o daños
          </button>

          <button
            type="button"
            onClick={() => setActiveSubpanel((prev) => (prev === 'support' ? 'none' : 'support'))}
            className={`tm-btn ${activeSubpanel === 'support' ? 'tm-btn-primary' : 'tm-btn-secondary'}`}
          >
            <Icon name="user" className="w-4 h-4" />
            Servicio al cliente
          </button>
        </section>

        {/* Sub-paneles */}
        {activeSubpanel === 'rate' && (
          <section aria-label="Formulario para calificar productos" className="tm-section-box max-w-xl">
            <SubpanelHeader title="Calificar producto" onClose={() => setActiveSubpanel('none')} />

            <form onSubmit={handleRatingSubmit} className="space-y-4">
              <div>
                <label className="tm-label">Producto</label>
                {productsForSelectedDelivery.length > 0 ? (
                  <select
                    value={ratingProductId}
                    onChange={(e) => setRatingProductId(e.target.value)}
                    required
                    className="tm-input"
                  >
                    <option value="">Selecciona un producto...</option>
                    {productsForSelectedDelivery.map((item) => (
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
                    className="tm-input"
                  />
                )}
              </div>

              <div>
                <label className="tm-label">Puntuación (1 a 5)</label>
                <select
                  value={ratingScore}
                  onChange={(e) => setRatingScore(Number(e.target.value))}
                  className="tm-input"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} estrella{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="tm-label">Comentario (opcional)</label>
                <textarea
                  rows="3"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Escribe tu opinión sobre el producto"
                  className="tm-input"
                />
              </div>

              <button type="submit" disabled={submitting} className="tm-btn tm-btn-primary">
                {submitting ? 'Enviando...' : 'Guardar calificación'}
              </button>
            </form>
          </section>
        )}

        {activeSubpanel === 'report' && (
          <section aria-label="Formulario para reportar extravíos o daños" className="tm-section-box max-w-xl">
            <SubpanelHeader
              title="Reportar extravíos o daños en entrega"
              onClose={() => setActiveSubpanel('none')}
            />

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <label className="tm-label">Pedido</label>
                {deliveries.length > 0 ? (
                  <select
                    value={errorDeliveryId}
                    onChange={(e) => setErrorDeliveryId(e.target.value)}
                    required
                    className="tm-input"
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
                    className="tm-input"
                  />
                )}
              </div>

              <div>
                <label className="tm-label">Producto</label>
                {purchasedProducts.length > 0 ? (
                  <select
                    value={errorProductId}
                    onChange={(e) => setErrorProductId(e.target.value)}
                    required
                    className="tm-input"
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
                    className="tm-input"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDamaged}
                    onChange={(e) => setIsDamaged(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span>Producto dañado</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isIncorrect}
                    onChange={(e) => setIsIncorrect(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span>Producto incorrecto o extraviado</span>
                </label>
              </div>

              <button type="submit" disabled={submitting} className="tm-btn tm-btn-primary">
                {submitting ? 'Enviando...' : 'Enviar reporte'}
              </button>
            </form>
          </section>
        )}

        {activeSubpanel === 'support' && (
          <section aria-label="Información de Servicio al Cliente" className="tm-section-box max-w-md">
            <SubpanelHeader title="Contacto de servicio al cliente" onClose={() => setActiveSubpanel('none')} />
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="tm-label mb-0.5">Correo</dt>
                <dd className="text-slate-900">techmarket@client-service.cl</dd>
              </div>
              <div>
                <dt className="tm-label mb-0.5">Teléfono</dt>
                <dd className="text-slate-900">+56 9 0000 0000</dd>
              </div>
            </dl>
          </section>
        )}

        {/* Historial de compras */}
        <section aria-label="Historial de compras">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Historial de compras</h2>
            {purchases.length > ROW_WINDOW_SIZE && (
              <button
                type="button"
                onClick={handleNextPurchases}
                title="Siguientes compras"
                className="tm-btn tm-btn-secondary tm-btn-sm"
              >
                Ver más
                <Icon name="chevronRight" className="w-4 h-4" />
              </button>
            )}
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-6">Cargando historial...</p>
          ) : visiblePurchases.length === 0 ? (
            <div className="tm-card py-12 text-center">
              <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Icon name="box" className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-500">Aún no tienes compras registradas.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visiblePurchases.map((purchase) => (
                <article key={purchase.id} className="tm-card p-4 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <ProductThumb
                      name={purchase.product_name}
                      className="w-11 h-11 shrink-0 rounded-xl"
                      emojiClass="text-2xl"
                      iconClass="w-6 h-6"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                        {purchase.product_name || `Producto #${purchase.product}`}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pedido #{purchase.delivery} · Cantidad: {purchase.amount}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`tm-badge ${stateBadgeClass(purchase.delivery_state)}`}>
                      {purchase.delivery_state || 'Sin estado'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {purchase.delivery_datetime
                        ? new Date(purchase.delivery_datetime).toLocaleDateString()
                        : ''}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Estado de entregas */}
        <section aria-label="Ver estado de entregas">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Estado de entregas</h2>
            {deliveries.length > ROW_WINDOW_SIZE && (
              <button
                type="button"
                onClick={handleNextDeliveries}
                title="Siguientes entregas"
                className="tm-btn tm-btn-secondary tm-btn-sm"
              >
                Ver más
                <Icon name="chevronRight" className="w-4 h-4" />
              </button>
            )}
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-6">Cargando entregas...</p>
          ) : visibleDeliveries.length === 0 ? (
            <div className="tm-card py-12 text-center">
              <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Icon name="truck" className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-500">No tienes entregas asociadas todavía.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleDeliveries.map((delivery) => (
                <article key={delivery.delivery_id} className="tm-card p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      Pedido #{delivery.delivery_id}
                    </p>
                    <span className={`tm-badge ${stateBadgeClass(delivery.state)}`}>
                      {delivery.state}
                    </span>
                  </div>
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Pago</dt>
                      <dd className="text-slate-900">{delivery.pay_method || 'No especificado'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Tiempo estimado</dt>
                      <dd className="text-slate-900">
                        {delivery.est_delivery_time != null
                          ? `${delivery.est_delivery_time} min`
                          : 'Pendiente'}
                      </dd>
                    </div>
                    {delivery.real_delivery_time != null && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Tiempo real</dt>
                        <dd className="text-slate-900">{delivery.real_delivery_time} min</dd>
                      </div>
                    )}
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
