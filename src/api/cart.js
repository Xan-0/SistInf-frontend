import { apiRequest } from './client';

export function normalizeCartItem(raw) {
  const productObj =
    typeof raw?.product === 'object' && raw.product !== null
      ? raw.product
      : null;

  const productId =
    raw?.product_id ??
    productObj?.product_id ??
    productObj?.id ??
    raw?.id;

  const name =
    raw?.name ??
    raw?.product_name ??
    productObj?.name ??
    `Producto #${productId}`;

  const info =
    raw?.info ??
    raw?.description ??
    productObj?.info ??
    '';

  const price = Number(
    raw?.price ?? raw?.unit_price ?? productObj?.price ?? 0
  );

  const amount = Number(raw?.amount ?? raw?.quantity ?? 1);

  const stock =
    raw?.stock ?? productObj?.stock ?? null;

  const subtotal = Number(
    raw?.subtotal ?? raw?.total_price ?? price * amount
  );

  return {
    productId,
    name,
    info,
    price: Number.isNaN(price) ? 0 : price,
    amount: Number.isNaN(amount) ? 1 : amount,
    stock: stock !== null ? Number(stock) : null,
    subtotal: Number.isNaN(subtotal) ? 0 : subtotal,
  };
}

export function normalizeCartResponse(data) {
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.cart_items)
        ? data.cart_items
        : Array.isArray(data?.products)
          ? data.products
          : [];

  const items = rawList.map(normalizeCartItem);
  const computedTotal = items.reduce((acc, item) => acc + item.subtotal, 0);
  const total =
  typeof data?.total_amount === 'number' ||
  typeof data?.total === 'number' ||
  typeof data?.total_price === 'number'
    ? Number(data?.total_amount ?? data?.total ?? data?.total_price)
    : computedTotal;

  return { items, total };
}

export async function fetchCart() {
  const data = await apiRequest('/api/cart/');
  return normalizeCartResponse(data);
}

export async function updateCartItemAmount(productId, amount) {
  const data = await apiRequest(`/api/cart/items/${productId}/`, {
    method: 'PATCH',
    body: { amount },
  });
  return normalizeCartResponse(data);
}

export async function removeCartItem(productId) {
  const data = await apiRequest(`/api/cart/items/${productId}/`, {
    method: 'DELETE',
  });
  return normalizeCartResponse(data);
}

export async function clearCartRequest() {
  const data = await apiRequest('/api/cart/', {
    method: 'DELETE',
  });
  return normalizeCartResponse(data);
}