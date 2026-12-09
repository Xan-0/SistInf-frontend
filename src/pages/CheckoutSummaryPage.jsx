import { useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { clearCartRequest } from '../api/cart';
import { useAuth } from '../context/AuthContext';
import { AppHeader, Icon, formatCLP, ProductThumb } from '../components/ui';

// Coordenadas de referencia para el origen de reparto en Coquimbo, Chile
const COQUIMBO_ORIGIN = {
  label: 'Coquimbo, Chile',
  lat: -29.9533,
  lng: -71.3436,
};

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 1000);
}

export default function CheckoutSummaryPage({
  selectedItems = [],
  user = null,
  onNavigate = () => {},
  onOrderConfirmed = () => {},
}) {
  const { logout } = useAuth();
  const [items, setItems] = useState(() =>
    selectedItems.map((item) => ({
      ...item,
      amount: Math.max(1, Number(item.amount) || 1),
    }))
  );

  // Campos con placeholders del mockup (sin sustento en modelo, innecesarios para confirmar)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [rut, setRut] = useState('');

  // Dirección y distancia desde Coquimbo, Chile
  const [address, setAddress] = useState('los rios #122');
  const [coords, setCoords] = useState({ lat: -29.9027, lng: -71.252 }); // Referencia sector local
  const [distanceMeters, setDistanceMeters] = useState(() =>
    haversineMeters(
        COQUIMBO_ORIGIN.lat,
        COQUIMBO_ORIGIN.lng,
        -29.9027,
        -71.252
    )
  );
  const [mapStatus, setMapStatus] = useState('');

  // Método de pago (coincide con Delivery.pay_method)
  const [payMethod, setPayMethod] = useState('Mercado Libre');
  const [cardNumber, setCardNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cvv, setCvv] = useState('');

  const [detailProduct, setDetailProduct] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (acc, item) => acc + Number(item.price || 0) * Number(item.amount || 1),
        0
      ),
    [items]
  );

  const handleQuantityChange = (productId, nextQty) => {
    const parsed = Number(nextQty);
    if (Number.isNaN(parsed) || parsed < 1) return;
    setErrorMessage('');
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, amount: parsed } : item
      )
    );
  };

  const handleLocateOnMap = () => {
    setErrorMessage('');
    const normalized = address.trim().toLowerCase();
    if (!normalized) {
      setMapStatus('Ingresa una dirección para ubicar en el mapa.');
      return;
    }

    // Cálculo determinista de coordenadas aproximadas según dirección ingresada + origen en Coquimbo, Chile
    let hash = 0;
    for (let i = 0; i < normalized.length; i += 1) {
      hash = (hash * 31 + normalized.charCodeAt(i)) % 10000;
    }
    const latOffset = ((hash % 120) - 40) * 0.0012;
    const lngOffset = (((hash >> 3) % 120) - 40) * 0.0012;

    const targetLat = Number((COQUIMBO_ORIGIN.lat + latOffset).toFixed(5));
    const targetLng = Number((COQUIMBO_ORIGIN.lng + lngOffset).toFixed(5));
    const dist = haversineMeters(
      COQUIMBO_ORIGIN.lat,
      COQUIMBO_ORIGIN.lng,
      targetLat,
      targetLng
    );

    setCoords({ lat: targetLat, lng: targetLng });
    setDistanceMeters(dist);
    setMapStatus(
      `Ubicado "${address.trim()}" (${targetLat}, ${targetLng}) — Distancia desde ${COQUIMBO_ORIGIN.label}: ${dist} m.`
    );
  };

  const isPaymentValid = () => {
    if (!['Debito', 'Credito', 'Mercado Libre'].includes(payMethod)) {
      return false;
    }
    if (payMethod === 'Debito' || payMethod === 'Credito') {
      const digits = cardNumber.replace(/\s+/g, '');
      // Si el usuario ingresó datos de tarjeta, validamos formato básico; si está vacío, lo tratamos como error solo si se ingresó inválido
      if (digits.length > 0 && (digits.length < 12 || !/^\d+$/.test(digits))) {
        return false;
      }
      if (expiryDate.trim().length > 0 && !/^\d{2}-\d{2}$/.test(expiryDate.trim())) {
        return false;
      }
      if (cvv.trim().length > 0 && !/^\d{3,4}$/.test(cvv.trim())) {
        return false;
      }
    }
    return true;
  };

  const areUnitsAvailable = () => {
    if (items.length === 0) return false;
    return items.every((item) => {
      const qty = Number(item.amount);
      if (Number.isNaN(qty) || qty < 1) return false;
      if (typeof item.stock === 'number' && qty > item.stock) return false;
      return true;
    });
  };

  const handleConfirmPurchase = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!areUnitsAvailable()) {
      setErrorMessage('Error: Unidades no disponibles');
      return;
    }

    if (!isPaymentValid()) {
      setErrorMessage('Error: Pago erróneo');
      return;
    }

    setSubmitting(true);
    try {
      // Intento de envío al backend si existe el endpoint de checkout, con respaldo a /api/deliveries/
      try {
        await apiRequest('/api/cart/checkout/', {
          method: 'POST',

          body: {
            pay_method: payMethod,
            address: address.trim(),
            distance_meters: Number(distanceMeters),
            items: items.map((i) => ({
              product_id: i.productId,
              amount: i.amount,
            })),
            card_number: cardNumber,
            expiry_date: expiryDate,
            cvv: cvv,
          },

      });
      } catch (checkoutErr) {
        if (checkoutErr?.status === 404) {
          await apiRequest('/api/deliveries/', {
            method: 'POST',
            body: {
              customer: user?.id ?? null,
              driver: 2, // (temporal) Reemplazar o parametrizar con un user_id válido con rol 'repartidor'
              pay_method: payMethod,
              state: 'pendiente',
              datetime: new Date().toISOString(),
              distance: distanceMeters,
            },
          });
          await clearCartRequest().catch(() => {});
        } else {
          throw checkoutErr;
        }
      }

      setSuccessMessage('Compra confirmada correctamente.');
      onOrderConfirmed({
        items,
        totalAmount,
        payMethod,
        address: address.trim(),
        distanceMeters: Number(distanceMeters),
      });
    } catch {
      setErrorMessage('Error: Unidades no disponibles o Pago erróneo');
    } finally {
      setSubmitting(false);
    }
  };

  const PAY_LABELS = { Debito: 'Débito', Credito: 'Crédito', 'Mercado Libre': 'Mercado Libre' };

  return (
    <div className="tm-page">
      <AppHeader active="cart" onNavigate={onNavigate} user={user} onLogout={logout} />

      <main className="tm-container py-8 space-y-6">
        <div>
          <h1 className="tm-title">Resumen del pedido</h1>
          <p className="tm-subtitle">Revisa tus productos, completa los datos y confirma la compra.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <section aria-label="Productos seleccionados" className="tm-section-box">
              <h2 className="tm-panel-title mb-4">Productos seleccionados</h2>

              {items.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No hay productos seleccionados en el resumen.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <li key={item.productId} className="py-3 first:pt-0 last:pb-0 flex items-center gap-4">
                      <ProductThumb
                        name={item.name}
                        className="w-16 h-16 shrink-0 rounded-xl"
                        emojiClass="text-3xl"
                        iconClass="w-8 h-8"
                      />

                      <div className="min-w-0 grow">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-sm text-slate-500">{formatCLP(item.price)} c/u</p>
                        <button
                          type="button"
                          onClick={() => setDetailProduct({ ...item })}
                          className="mt-1 text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Ver detalles
                        </button>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <input
                          type="number"
                          min="1"
                          max={item.stock ?? undefined}
                          value={item.amount}
                          onChange={(e) => handleQuantityChange(item.productId, e.target.value)}
                          aria-label={`Cantidad de ${item.name}`}
                          className="tm-input w-20 text-center py-2"
                        />
                        <p className="text-sm font-semibold text-slate-900">
                          {formatCLP(Number(item.price || 0) * Number(item.amount || 1))}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {detailProduct && (
                <section
                  aria-label="Tarjeta de detalles del producto"
                  className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-slate-900">{detailProduct.name}</h3>
                      <p className="text-sm text-slate-600">
                        {detailProduct.info || 'Sin descripción adicional registrada.'}
                      </p>
                      <p className="text-sm font-medium text-slate-800 pt-1">
                        Precio unitario: {formatCLP(detailProduct.price)} · Cantidad: {detailProduct.amount} ·
                        Subtotal: {formatCLP(Number(detailProduct.price || 0) * Number(detailProduct.amount || 1))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailProduct(null)}
                      className="tm-btn tm-btn-ghost tm-btn-sm"
                      aria-label="Cerrar detalle"
                    >
                      <Icon name="close" className="w-4 h-4" />
                    </button>
                  </div>
                </section>
              )}
            </section>

            <section className="tm-section-box">
              <h2 className="tm-panel-title mb-4">Datos de contacto</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-name" className="tm-label">Nombre</label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nombre completo"
                    className="tm-input"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-phone" className="tm-label">Teléfono</label>
                  <input
                    id="checkout-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+56 9 1234 5678"
                    className="tm-input"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-email" className="tm-label">Correo</label>
                  <input
                    id="checkout-email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@email.com"
                    className="tm-input"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-rut" className="tm-label">RUT</label>
                  <input
                    id="checkout-rut"
                    type="text"
                    value={rut}
                    onChange={(e) => setRut(e.target.value)}
                    placeholder="12345678-9"
                    className="tm-input"
                  />
                </div>
              </div>
            </section>

            <section className="tm-section-box">
              <h2 className="tm-panel-title mb-4">Método de pago</h2>
              <fieldset>
                <legend className="sr-only">Seleccione método de pago</legend>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
                  {['Debito', 'Credito', 'Mercado Libre'].map((method) => (
                    <label
                      key={method}
                      className={`text-center text-sm font-medium py-2 rounded-lg cursor-pointer transition-colors ${
                        payMethod === method
                          ? 'bg-white text-blue-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pay_method"
                        value={method}
                        checked={payMethod === method}
                        onChange={() => setPayMethod(method)}
                        className="sr-only"
                      />
                      {PAY_LABELS[method]}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="checkout-card" className="tm-label">Número de tarjeta</label>
                  <input
                    id="checkout-card"
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="0000 0000 0000 0000"
                    className="tm-input"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-expiry" className="tm-label">Vencimiento (mm-yy)</label>
                  <input
                    id="checkout-expiry"
                    type="text"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    placeholder="mm-yy"
                    aria-label="Fecha vencimiento (mm-yy)"
                    className="tm-input"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-cvv" className="tm-label">CVV</label>
                  <input
                    id="checkout-cvv"
                    type="text"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    placeholder="3 o 4 dígitos"
                    aria-label="CVV: 3-4 dígitos"
                    className="tm-input"
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <section className="tm-section-box">
              <h2 className="tm-panel-title mb-4">Dirección de entrega</h2>
              <label htmlFor="checkout-address" className="tm-label">Dirección</label>
              <div className="flex gap-2">
                <input
                  id="checkout-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle y número"
                  className="tm-input"
                />
                <button type="button" onClick={handleLocateOnMap} className="tm-btn tm-btn-soft shrink-0">
                  Ubicar en mapa
                </button>
              </div>

              <div className="mt-4 rounded-xl bg-linear-to-br from-slate-100 to-blue-50 border border-slate-200 p-4 space-y-1.5 text-sm">
                <p className="font-semibold text-slate-900">Origen: {COQUIMBO_ORIGIN.label}</p>
                <p className="text-slate-600">Destino: {coords.lat}, {coords.lng}</p>
                <p className="font-medium text-blue-700">Distancia: {distanceMeters} m</p>
              </div>

              {mapStatus && <p className="mt-3 text-sm text-slate-600">{mapStatus}</p>}
            </section>

            <section className="tm-section-box">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">Total a pagar</span>
                <span className="text-2xl font-semibold text-slate-900">{formatCLP(totalAmount)}</span>
              </div>

              {errorMessage && (
                <div role="alert" className="tm-alert-error mt-4 flex items-center gap-2">
                  <Icon name="alert" className="w-4 h-4 shrink-0" />
                  {errorMessage}
                </div>
              )}

              {successMessage && (
                <div role="status" className="tm-alert-success mt-4 flex items-center gap-2">
                  <Icon name="check" className="w-4 h-4 shrink-0" />
                  {successMessage}
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmPurchase}
                  className="tm-btn tm-btn-primary w-full py-3"
                >
                  {submitting ? 'Confirmando...' : 'Confirmar Compra'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="tm-btn tm-btn-secondary w-full py-3"
                >
                  Cancelar
                </button>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
