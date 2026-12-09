import { apiRequest } from './client';

export const DEFAULT_KPI_SLUGS = [
  'transaction-error-rate',
  'on-time-delivery',
  'retention-rate',
  'user-response-latency',
  'daily-web-visits',
  'good-condition-deliveries',
  'gross-profit-margin',
  'out-of-stock',
];

export async function fetchAvailableKpis() {
  const data = await apiRequest('/api/kpis/');
  if (Array.isArray(data?.available_kpis) && data.available_kpis.length > 0) {
    return data.available_kpis;
  }
  return DEFAULT_KPI_SLUGS;
}

export async function fetchKpiDetail(slug) {
  return apiRequest(`/api/kpis/${slug}/`);
}

export async function fetchAllKpis() {
  const slugs = await fetchAvailableKpis();
  const settled = await Promise.allSettled(
    slugs.map(async (slug) => {
      const payload = await fetchKpiDetail(slug);
      return { slug, payload, error: null };
    })
  );

  return settled.map((result, idx) => {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    return {
      slug: slugs[idx],
      payload: null,
      error: result.reason?.message || 'Error al consultar KPI',
    };
  });
}

export async function fetchAdminProducts({ page = 1, search = '' } = {}) {
  const params = new URLSearchParams();
  params.set('ordering', 'product_id');
  if (search.trim()) params.set('search', search.trim());
  if (page > 1) params.set('page', String(page));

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

async function fetchAllPaginated(endpoint) {
  const collected = [];
  let page = 1;

  while (true) {
    const sep = endpoint.includes('?') ? '&' : '?';
    const url = page === 1 ? endpoint : `${endpoint}${sep}page=${page}`;
    const data = await apiRequest(url);

    if (Array.isArray(data)) {
      return data;
    }

    if (Array.isArray(data?.results)) {
      collected.push(...data.results);
    }

    if (!data?.next) {
      break;
    }
    page += 1;
  }

  return collected;
}

export async function fetchAdminCategories() {
  return fetchAllPaginated('/api/categories/');
}

export async function fetchAdminSuppliers() {
  return fetchAllPaginated('/api/suppliers/');
}

export async function updateAdminProduct(productId, payload) {
  return apiRequest(`/api/products/${productId}/`, {
    method: 'PATCH',
    body: payload,
  });
}
