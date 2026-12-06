import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  clearCartRequest,
  fetchCart,
  removeCartItem,
  updateCartItemAmount,
} from '../api/cart';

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
            className="flex items-center gap-1.5 text-sm font-bold text-blue-700 cursor-pointer"
          >
            <span>Mi Carrito</span>
            <span aria-hidden="true">🛒</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-sm font-medium text-slate-800 hover:text-blue-600 cursor-pointer"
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

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar producto..."
            aria-label="Buscar producto en el carrito"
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

      {/* Cabecera de acción: Comprar y controles adicionales de carrito */}
      <main className="px-6 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
            <span>
              Seleccionados: <strong>{selectedItems.length}</strong> de{' '}
              <strong>{items.length}</strong>
            </span>
            <span>|</span>
            <span>
              Subtotal seleccionado: <strong>${selectedTotal}</strong>
            </span>
            {items.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearCart}
                className="ml-2 border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 px-2.5 py-1 rounded-xs cursor-pointer disabled:opacity-50"
              >
                {clearing ? 'Vaciando...' : 'Vaciar carrito'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleBuyClick}
            className="bg-lime-600 hover:bg-lime-700 text-white text-sm font-medium px-8 py-2.5 rounded-md border border-lime-800 cursor-pointer"
          >
            Comprar
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mb-5 px-3 py-2 text-xs border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-lime-50 border-lime-400 text-slate-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-600 py-8">Cargando carrito...</p>
        ) : filteredItems.length === 0 ? (
          <div className="py-10 text-center border border-slate-200 bg-slate-50">
            <p className="text-sm text-slate-600 mb-3">
              Tu carrito está vacío.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="bg-lime-200 hover:bg-lime-300 border border-lime-700 text-slate-900 text-sm px-4 py-1.5 rounded-xs cursor-pointer"
            >
              Ir al catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 max-w-5xl">
            {filteredItems.map((item) => {
              const isSelected = selectedIds.includes(item.productId);
              const isBusy = busyId === item.productId;

              return (
                <article
                  key={item.productId}
                  className="flex flex-col justify-between"
                >
                  <div>
                    <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer mb-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectItem(item.productId)}
                        className="w-4 h-4 accent-blue-600 cursor-pointer"
                      />
                      <span>Seleccionar</span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      <div className="sm:col-span-5 text-xs text-slate-700 space-y-1.5">
                        <p className="font-semibold text-sm text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-slate-600">
                          {item.info ||
                            'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt'}
                        </p>
                        <p className="font-medium text-slate-900">
                          Precio unitario: ${item.price} — Subtotal: $
                          {item.subtotal}
                        </p>

                        {/* Controles adicionales de la API de carrito (cantidad y quitar) */}
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleChangeAmount(item, item.amount - 1)
                            }
                            aria-label={`Disminuir cantidad de ${item.name}`}
                            className="w-6 h-6 border border-slate-400 bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            -
                          </button>
                          <span className="text-xs font-semibold px-1">
                            Cant: {item.amount}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleChangeAmount(item, item.amount + 1)
                            }
                            aria-label={`Aumentar cantidad de ${item.name}`}
                            className="w-6 h-6 border border-slate-400 bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            +
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveItem(item.productId)}
                            className="ml-1 text-xs text-red-600 underline hover:text-red-800 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? 'Actualizando...' : 'Quitar'}
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-7 flex flex-col items-center">
                        <div className="aspect-4/3 w-full max-w-64 bg-slate-400 text-white flex flex-col items-center justify-center p-3 text-center">
                          <span className="text-base">Image cap</span>
                          <span className="text-xs mt-1">{item.name}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="mt-2.5 w-full max-w-64 bg-lime-200 hover:bg-lime-300 border border-lime-700 text-slate-900 text-sm py-1.5 rounded-sm cursor-pointer"
                        >
                          Ver Detalles
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Panel rápido de detalles al pulsar "Ver Detalles" */}
        {detailItem && (
          <section
            aria-label="Detalles del producto en el carrito"
            className="mt-8 max-w-3xl border border-slate-300 bg-slate-50 p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Detalles: {detailItem.name}
                </h2>
                <p className="text-xs text-slate-700 mt-1">
                  {detailItem.info || 'Sin descripción adicional registrada.'}
                </p>
                <p className="text-xs text-slate-800 mt-2">
                  Precio unitario: <strong>${detailItem.price}</strong> |
                  Cantidad: <strong>{detailItem.amount}</strong> | Subtotal:{' '}
                  <strong>${detailItem.subtotal}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="text-xs border border-slate-400 bg-white px-2.5 py-1 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}