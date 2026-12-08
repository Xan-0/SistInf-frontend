import { apiRequest } from './client';

function extractResults(data) {
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchCustomerPurchases(userId, search = '') {
  const params = new URLSearchParams();
  if (userId) params.set('delivery__customer', userId);
  if (search.trim()) params.set('search', search.trim());
  const data = await apiRequest(`/api/purchases/?${params.toString()}`);
  return extractResults(data);
}

export async function fetchCustomerDeliveries(userId) {
  const params = new URLSearchParams();
  if (userId) params.set('customer', userId);
  const data = await apiRequest(`/api/deliveries/?${params.toString()}`);
  return extractResults(data);
}

export async function createProductRating({ product, user, score, comment }) {
  return apiRequest('/api/ratings/', {
    method: 'POST',
    body: {
      product: Number(product),
      user: Number(user),
      score: Number(score),
      comment: comment.trim() || null,
    },
  });
}

export async function createDeliveryError({ delivery, product, damaged, incorrect }) {
  return apiRequest('/api/delivery-errors/', {
    method: 'POST',
    body: {
      delivery: Number(delivery),
      product: Number(product),
      damaged: Boolean(damaged),
      incorrect: Boolean(incorrect),
    },
  });
}

export async function fetchUserProfile(userId) {
  return apiRequest(`/api/users/${userId}/`);
}

export async function updateUserProfile(userId, payload) {
  return apiRequest(`/api/users/${userId}/profile/`, {
    method: 'PATCH',
    body: payload,
  });
}