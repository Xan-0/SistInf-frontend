import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  clearCartRequest,
  fetchCart,
  removeCartItem,
  updateCartItemAmount,
} from '../api/cart';
import { AppHeader, Icon, formatCLP, ProductThumb } from '../components/ui';

export default function CartPage({
  onNavigate = () => {},
  onProceedToCheckout = () => {},
}) {
  const { user, logout } = useAuth();

  const [items, setItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [detailItem, setDetailItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const syncSelectionWithItems = useCallback((nextItems, preserveExisting = true) => {
    setSelectedIds((prev) => {
      const validIds = new Set(nextItems.map((i) => i.productId));
      if (!preserveExisting) {
        return nextItems.map((i) => i.productId);
      }
      const kept = prev.filter((id) => validIds.has(id));
      return kept.length > 0 || prev.length === 0
        ? kept.length > 0
          ? kept
          : nextItems.map((i) => i.productId)
        : kept;
    });
  }, []);

  const loadCart = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const cart = await fetchCart();
      setItems(cart.items);
      setSelectedIds(cart.items.map((item) => item.productId));
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo cargar el carrito.',
      });
      setItems([]);
      setSelectedIds([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const toggleSelectItem = (productId) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleChangeAmount = async (item, nextAmount) => {
    if (nextAmount < 1) {
      await handleRemoveItem(item.productId);
      return;
    }

    setBusyId(item.productId);
    setFeedback(null);
    try {
        if (item.stock !== null && nextAmount > item.stock) {
            throw new Error("La cantidad no debe superar el stock disponible.");
        }

        const updatedCart = await updateCartItemAmount(item.productId, nextAmount);
        setItems(updatedCart.items);
        syncSelectionWithItems(updatedCart.items, true);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo actualizar la cantidad.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveItem = async (productId) => {
    setBusyId(productId);
    setFeedback(null);
    try {
      const updatedCart = await removeCartItem(productId);
      setItems(updatedCart.items);
      setSelectedIds((prev) => prev.filter((id) => id !== productId));
      if (detailItem?.productId === productId) {
        setDetailItem(null);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo eliminar el producto del carrito.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleClearCart = async () => {
    setClearing(true);
    setFeedback(null);
    try {
      const updatedCart = await clearCartRequest();
      setItems(updatedCart.items);
      setSelectedIds([]);
      setDetailItem(null);
      setFeedback({
        type: 'success',
        text: 'Se vació el carrito correctamente.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo vaciar el carrito.',
      });
    } finally {
      setClearing(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
  };

  const filteredItems = searchQuery.trim()
    ? items.filter((item) =>
        item.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : items;

  const selectedItems = items.filter((item) =>
    selectedIds.includes(item.productId)
  );
  const selectedTotal = selectedItems.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  const handleBuyClick = () => {
    if (selectedItems.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Selecciona al menos un producto para continuar con la compra.',
      });
      return;
    }
    onProceedToCheckout(selectedItems);
    onNavigate('checkout');
  };

  return (
    <div className="tm-page">
      <AppHeader active="cart" onNavigate={onNavigate} user={user} onLogout={logout} />

      <main className="tm-container py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="tm-title">Mi carrito</h1>
            <p className="tm-subtitle">
              {loading
                ? 'Cargando carrito...'
                : `${items.length} ${items.length === 1 ? 'producto' : 'productos'} en tu carrito`}
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <Icon name="search" className="w-4 h-4" />
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar en el carrito"
                aria-label="Buscar producto en el carrito"
                className="tm-input w-60 sm:w-72 pl-10"
              />
            </div>
            <button type="submit" className="tm-btn tm-btn-secondary">
              Buscar
            </button>
          </form>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mb-5 flex items-center gap-2 ${
              feedback.type === 'error' ? 'tm-alert-error' : 'tm-alert-success'
            }`}
          >
            <Icon name={feedback.type === 'error' ? 'alert' : 'check'} className="w-4 h-4 shrink-0" />
            {feedback.text}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500 py-12 text-center">Cargando carrito...</p>
        ) : filteredItems.length === 0 ? (
          <div className="tm-card py-16 text-center">
            <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Icon name="cart" className="w-6 h-6" />
            </div>
            <p className="font-medium text-slate-800">Tu carrito está vacío</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Agrega productos desde el catálogo para comenzar tu compra.
            </p>
            <button type="button" onClick={() => onNavigate('catalog')} className="tm-btn tm-btn-primary">
              Ir al catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-4">
              {filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.productId);
                const isBusy = busyId === item.productId;

                return (
                  <article
                    key={item.productId}
                    className={`tm-card p-4 flex gap-4 transition-colors ${
                      isSelected ? 'border-blue-200' : ''
                    }`}
                  >
                    <div className="flex items-start pt-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectItem(item.productId)}
                        aria-label={`Seleccionar ${item.name}`}
                        className="w-4 h-4 accent-blue-600 cursor-pointer"
                      />
                    </div>

                    <ProductThumb
                      name={item.name}
                      className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-xl"
                      emojiClass="text-5xl"
                    />

                    <div className="grow min-w-0 flex flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                            {item.name}
                          </h2>
                          <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">
                            {item.info || 'Sin descripción registrada.'}
                          </p>
                        </div>
                        <p className="text-base font-semibold text-slate-900 whitespace-nowrap">
                          {formatCLP(item.subtotal)}
                        </p>
                      </div>

                      <p className="text-xs text-slate-500 mt-1">
                        Precio unitario: {formatCLP(item.price)}
                      </p>

                      <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-xl border border-slate-200">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeAmount(item, item.amount - 1)}
                            aria-label={`Disminuir cantidad de ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-l-xl cursor-pointer disabled:opacity-50"
                          >
                            <Icon name="minus" className="w-4 h-4" />
                          </button>
                          <span className="min-w-8 text-center text-sm font-medium text-slate-900">
                            {item.amount}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeAmount(item, item.amount + 1)}
                            aria-label={`Aumentar cantidad de ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-r-xl cursor-pointer disabled:opacity-50"
                          >
                            <Icon name="plus" className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="tm-btn tm-btn-ghost tm-btn-sm"
                          >
                            Ver detalles
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveItem(item.productId)}
                            className="tm-btn tm-btn-danger tm-btn-sm"
                          >
                            <Icon name="trash" className="w-4 h-4" />
                            {isBusy ? 'Actualizando...' : 'Quitar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="tm-section-box lg:sticky lg:top-24 space-y-4">
              <h2 className="tm-panel-title">Resumen</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Productos seleccionados</dt>
                  <dd className="font-medium text-slate-900">
                    {selectedItems.length} de {items.length}
                  </dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-100">
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="text-lg font-semibold text-slate-900">{formatCLP(selectedTotal)}</dd>
                </div>
              </dl>

              <button type="button" onClick={handleBuyClick} className="tm-btn tm-btn-primary w-full py-3">
                Comprar
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearCart}
                className="tm-btn tm-btn-secondary w-full"
              >
                {clearing ? 'Vaciando...' : 'Vaciar carrito'}
              </button>
            </aside>
          </div>
        )}

        {detailItem && (
          <section
            aria-label="Detalles del producto en el carrito"
            className="tm-section-box mt-6 max-w-3xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="tm-panel-title">{detailItem.name}</h2>
                <p className="text-sm text-slate-600 mt-1">
                  {detailItem.info || 'Sin descripción adicional registrada.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="tm-badge tm-badge-neutral">
                    Precio unitario: {formatCLP(detailItem.price)}
                  </span>
                  <span className="tm-badge tm-badge-neutral">Cantidad: {detailItem.amount}</span>
                  <span className="tm-badge tm-badge-info">
                    Subtotal: {formatCLP(detailItem.subtotal)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Cerrar detalles"
                className="tm-btn tm-btn-ghost tm-btn-sm"
              >
                <Icon name="close" className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
