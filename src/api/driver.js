import { apiRequest } from './client';

export async function fetchDriverDeliveries(driverId, ordering = 'delivery_id') {
  const params = new URLSearchParams();
  if (driverId) params.set('driver', driverId);
  if (ordering) params.set('ordering', ordering);

  const data = await apiRequest(`/api/deliveries/?${params.toString()}`);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

export async function updateDeliveryStatus(deliveryId, payload) {
  return apiRequest(`/api/deliveries/${deliveryId}/`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function fetchProductsForLookup() {
  const data = await apiRequest('/api/products/');
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchProductRatings(productId) {
  const data = await apiRequest(`/api/ratings/?product=${Number(productId)}`);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}