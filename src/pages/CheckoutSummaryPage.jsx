import { useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { clearCartRequest } from '../api/cart';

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

  return (
    <div className="min-h-screen bg-white text-slate-800 p-6">
      <div className="max-w-5xl mx-auto border border-slate-300 bg-white p-6 space-y-6">
        {/* Encabezado de ventana tipo mockup */}
        <div className="flex items-center justify-between border-b border-slate-300 pb-2">
          <h1 className="text-base font-normal text-slate-800">
            Resumen del pedido
          </h1>
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-full border border-slate-500 inline-block"
          />
        </div>

        {/* Fila superior: Productos seleccionados */}
        <section
          aria-label="Productos seleccionados"
          className="border border-slate-300 grid grid-cols-1 sm:grid-cols-12"
        >
          <div className="sm:col-span-2 bg-slate-100 border-b sm:border-b-0 sm:border-r border-slate-300 flex items-center justify-center p-3 text-center text-xs text-slate-700">
            Productos
            <br />
            seleccionados
          </div>

          <div className="sm:col-span-10 p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
            {items.length === 0 ? (
              <p className="text-xs text-slate-500 col-span-2">
                No hay productos seleccionados en el resumen.
              </p>
            ) : (
              items.map((item) => (
                <div key={item.productId} className="space-y-2">
                  <div className="aspect-16/9 w-full bg-slate-400 text-white flex flex-col items-center justify-center p-3 text-center">
                    <span className="text-base">Image cap</span>
                    <span className="text-xs mt-1">{item.name}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailProduct({ ...item })}
                      className="flex-1 bg-lime-200 hover:bg-lime-300 border border-lime-700 text-slate-900 text-sm font-medium py-1.5 rounded-sm cursor-pointer"
                    >
                      Ver Detalles
                    </button>

                    <input
                      type="number"
                      min="1"
                      max={item.stock ?? undefined}
                      value={item.amount}
                      onChange={(e) =>
                        handleQuantityChange(item.productId, e.target.value)
                      }
                      aria-label={`Cantidad de ${item.name}`}
                      className="w-16 border border-slate-400 px-2 py-1 text-sm text-center text-slate-800"
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Detalle rápido de producto */}
        {detailProduct && (
          <section
            aria-label="Tarjeta de detalles del producto"
            className="border border-slate-400 bg-slate-50 p-4 rounded-sm text-slate-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900">
                  {detailProduct.name}
                </h2>
                <p className="text-xs text-slate-800">
                  {detailProduct.info || 'Sin descripción adicional registrada.'}
                </p>
                <p className="text-xs font-medium text-slate-900 pt-1">
                  Precio unitario: ${detailProduct.price} · Cantidad: {detailProduct.amount} ·
                  Subtotal: ${Number(detailProduct.price || 0) * Number(detailProduct.amount || 1)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="border border-slate-500 bg-white hover:bg-slate-100 text-slate-900 text-xs font-medium px-3 py-1 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </section>
        )}

        {/* Total */}
        <div className="border border-slate-400 px-4 py-2 max-w-xs text-base font-medium text-slate-900">
          Total: ${totalAmount}
        </div>

        {/* Datos de contacto (placeholders sin sustento) y Dirección + Mapa */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Columna izquierda: Datos personales y Método de pago */}
          <div className="md:col-span-6 space-y-5">
            <div className="border border-slate-400 divide-y divide-slate-400 text-sm">
              <div className="grid grid-cols-12">
                <label
                  htmlFor="checkout-name"
                  className="col-span-4 px-2.5 py-1.5 text-slate-800 border-r border-slate-400"
                >
                  Nombre:
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="nnnnn"
                  className="col-span-8 px-2.5 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-12">
                <label
                  htmlFor="checkout-phone"
                  className="col-span-4 px-2.5 py-1.5 text-slate-800 border-r border-slate-400"
                >
                  Telefono:
                </label>
                <input
                  id="checkout-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+56 9 15664892"
                  className="col-span-8 px-2.5 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-12">
                <label
                  htmlFor="checkout-email"
                  className="col-span-4 px-2.5 py-1.5 text-slate-800 border-r border-slate-400"
                >
                  Correo:
                </label>
                <input
                  id="checkout-email"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alala@email.com"
                  className="col-span-8 px-2.5 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-12">
                <label
                  htmlFor="checkout-rut"
                  className="col-span-4 px-2.5 py-1.5 text-slate-800 border-r border-slate-400"
                >
                  Rut:
                </label>
                <input
                  id="checkout-rut"
                  type="text"
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  placeholder="1234578-9"
                  className="col-span-8 px-2.5 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Método de pago */}
            <div className="space-y-2">
              <p className="text-sm text-slate-900">Seleccione método de pago:</p>
              <fieldset className="border border-slate-400 p-3 max-w-44 space-y-2 text-sm">
                {['Debito', 'Credito', 'Mercado Libre'].map((method) => (
                  <label
                    key={method}
                    className="flex items-center gap-2 text-slate-800 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="pay_method"
                      value={method}
                      checked={payMethod === method}
                      onChange={() => setPayMethod(method)}
                      className="accent-slate-700"
                    />
                    <span>{method}</span>
                  </label>
                ))}
              </fieldset>

              {/* Campos visuales de tarjeta con placeholders */}
              <div className="border border-slate-400 divide-y divide-slate-400 text-xs max-w-80">
                <div className="grid grid-cols-12 items-center">
                  <label
                    htmlFor="checkout-card"
                    className="col-span-5 px-2 py-1.5 border-r border-slate-400 text-slate-800"
                  >
                    Numero de tarjeta:
                  </label>
                  <input
                    id="checkout-card"
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="0000 0000 0000 0000"
                    className="col-span-7 px-2 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-12 items-center">
                  <input
                    type="text"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    placeholder="Fecha vencimiento (mm-yy)"
                    aria-label="Fecha vencimiento (mm-yy)"
                    className="col-span-6 px-2 py-1.5 border-r border-slate-400 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    placeholder="CVV: 3-4 dígitos"
                    aria-label="CVV: 3-4 dígitos"
                    className="col-span-6 px-2 py-1.5 text-slate-600 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Columna derecha: Dirección, Ubicar en mapa y mapa de distancia desde Coquimbo */}
          <div className="md:col-span-6 flex flex-col items-center space-y-3">
            <div className="w-full max-w-xs border border-slate-400 grid grid-cols-12 text-sm">
              <label
                htmlFor="checkout-address"
                className="col-span-4 px-2 py-1.5 border-r border-slate-400 text-slate-800"
              >
                Direccion:
              </label>
              <input
                id="checkout-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="los rios #122"
                className="col-span-8 px-2 py-1.5 text-slate-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleLocateOnMap}
              className="bg-lime-200 hover:bg-lime-300 border border-lime-700 text-slate-900 text-sm px-4 py-1.5 rounded-sm cursor-pointer"
            >
              Ubicar en mapa
            </button>

            {/* Contenedor de mapa + cálculo de distancia desde Coquimbo, Chile */}
            <div className="w-60 h-60 border border-slate-400 bg-amber-50 p-3 flex flex-col justify-between relative overflow-hidden">
              <div className="grid grid-cols-4 gap-1.5 opacity-80">
                <div className="h-8 bg-emerald-200 border border-emerald-400" />
                <div className="h-8 bg-orange-200 border border-orange-300" />
                <div className="h-8 bg-amber-200 border border-amber-300" />
                <div className="h-8 bg-orange-200 border border-orange-300" />
                <div className="h-10 bg-orange-200 border border-orange-300 col-span-2" />
                <div className="h-10 bg-emerald-200 border border-emerald-400" />
                <div className="h-10 bg-orange-300 border border-orange-400" />
              </div>

              <div className="bg-white/95 border border-slate-400 p-2 text-xs text-slate-800 space-y-0.5">
                <p className="font-semibold">
                  Origen: {COQUIMBO_ORIGIN.label}
                </p>
                <p>
                  Destino: {coords.lat}, {coords.lng}
                </p>
                <p className="font-medium text-blue-800">
                  Distancia: {distanceMeters} m
                </p>
              </div>
            </div>

            {mapStatus && (
              <p className="text-xs text-slate-700 text-center max-w-xs">
                {mapStatus}
              </p>
            )}
          </div>
        </section>

        {/* Mensajes de error o confirmación */}
        {errorMessage && (
          <div
            role="alert"
            className="border border-red-400 bg-red-50 text-red-700 text-sm px-4 py-2"
          >
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="border border-lime-600 bg-lime-50 text-slate-900 text-sm px-4 py-2"
          >
            {successMessage}
          </div>
        )}

        {/* Botones inferiores: Confirmar Compra y Cancelar */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-10">
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmPurchase}
            className="bg-lime-600 hover:bg-lime-700 disabled:opacity-50 text-white text-sm font-medium px-6 py-2.5 rounded-md border border-lime-800 cursor-pointer"
          >
            {submitting ? 'Confirmando...' : 'Confirmar Compra'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            className="bg-lime-600 hover:bg-lime-700 text-white text-sm font-medium px-8 py-2.5 rounded-md border border-lime-800 cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}