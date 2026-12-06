import { apiRequest } from './client';

export async function fetchProducts({
  search = '',
  category = '',
  supplier = '',
  maxPrice = '',
  ordering = '',
  page = 1,
} = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (category) params.set('category', category);
  if (supplier) params.set('supplier', supplier);
  if (maxPrice !== '' && maxPrice !== null) params.set('price__lte', maxPrice);
  if (ordering) params.set('ordering', ordering);
  if (page > 1) params.set('page', page);

  const query = params.toString();
  const data = await apiRequest(`/api/products/${query ? `?${query}` : ''}`);

  if (Array.isArray(data)) {
    return { items: data, totalCount: data.length };
  }

  return {
    items: Array.isArray(data?.results) ? data.results : [],
    totalCount: typeof data?.count === 'number' ? data.count : 0,
  };
}

export async function fetchCategories() {
  const data = await apiRequest('/api/categories/');
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchSuppliers() {
  const data = await apiRequest('/api/suppliers/');
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

export async function addProductToCart(productId, amount = 1) {
  return apiRequest('/api/cart/items/', {
    method: 'POST',
    body: { product_id: productId, amount },
  });
}