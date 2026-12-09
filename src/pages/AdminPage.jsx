import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminCategories,
  fetchAdminProducts,
  fetchAdminSuppliers,
  fetchAllKpis,
  updateAdminProduct,
} from '../api/admin';

const API_PAGE_SIZE = 20;

const KPI_METADATA = {
  'transaction-error-rate': {
    label: 'Tasa de Errores de Transacción',
    formatValue: (d) => `${d.transaction_error_rate_pct}%`,
    formatDetail: (d) =>
      `Intentos: ${d.total_attempts} | Exitosas: ${d.successful_transactions} | Fallidas: ${d.failed_transactions} (Usuario: ${d.breakdown?.user_errors ?? 0}, Sistema: ${d.breakdown?.system_errors ?? 0})`,
    formatTarget: (g) =>
      `Target <= ${g?.target_max_pct}% | Stretch <= ${g?.stretch_max_pct}%`,
  },
  'on-time-delivery': {
    label: 'Tasa de Entregas a Tiempo (OTIF)',
    formatValue: (d) => `${d.otif_rate_pct}%`,
    formatDetail: (d) =>
      `A tiempo: ${d.on_time_deliveries} / ${d.total_deliveries} | Atrasadas: ${d.late_deliveries}`,
    formatTarget: (g) =>
      `Target >= ${g?.target_min_pct}% | Stretch >= ${g?.stretch_min_pct}%`,
  },
  'retention-rate': {
    label: 'Tasa de Retención',
    formatValue: (d) => `${d.retention_rate_pct}%`,
    formatDetail: (d) =>
      `Clientes recurrentes: ${d.recurrent_customers} / ${d.total_customers}`,
    formatTarget: (g) =>
      `Target >= ${g?.target_min_pct}% | Stretch >= ${g?.stretch_min_pct}%`,
  },
  'user-response-latency': {
    label: 'Tiempo Promedio de Respuesta del Sitio Web',
    formatValue: (d) => `${d.global_avg_response_time_ms} ms`,
    formatDetail: (d) =>
      `Sesiones: ${d.total_sessions} (Activas: ${d.active_sessions}) | Requests: ${d.total_requests}`,
    formatTarget: (g) =>
      `Target <= ${g?.target_max_ms} ms | Stretch <= ${g?.stretch_max_ms} ms`,
  },
  'daily-web-visits': {
    label: 'Promedio de Ingresos Diarios',
    formatValue: (d) => `${d.average_daily_visits} / día`,
    formatDetail: (d) =>
      `Hoy (${d.today_date}): ${d.today_visits} | Total 30d: ${d.total_visits_30d}`,
    formatTarget: (g) =>
      `Target >= ${g?.target_min} | Stretch >= ${g?.stretch_min}`,
  },
  'good-condition-deliveries': {
    label: 'Tasa de Entregas en Buenas Condiciones',
    formatValue: (d) => `${d.good_condition_rate_pct}%`,
    formatDetail: (d) =>
      `Buenas: ${d.good_condition_deliveries} / ${d.total_deliveries} | Dañadas: ${d.breakdown?.damaged_deliveries ?? 0} | Incorrectas: ${d.breakdown?.incorrect_deliveries ?? 0}`,
    formatTarget: (g) =>
      `Target >= ${g?.target_min_pct}% | Stretch >= ${g?.stretch_min_pct}%`,
  },
  'gross-profit-margin': {
    label: 'Tasa de Beneficio Promedio por Venta (Bruto)',
    formatValue: (d) => `${d.gross_profit_margin_pct}%`,
    formatDetail: (d) =>
      `Ingresos: $${d.total_revenue} | Costo+IVA: $${d.total_cost_with_iva} | Beneficio: $${d.gross_profit} (${d.total_items_sold} ítems)`,
    formatTarget: (g) =>
      `Target >= ${g?.target_min_pct}% | Stretch >= ${g?.stretch_min_pct}%`,
  },
  'out-of-stock': {
    label: 'Promedio de Productos Acabados (Stock Agotado)',
    formatValue: (d) => `${d.avg_out_of_stock_90d} / día`,
    formatDetail: (d) =>
      `Agotados actuales: ${d.current_out_of_stock_products} / ${d.total_products} | Eventos 90d: ${d.out_of_stock_events_90d}`,
    formatTarget: (g) =>
      `Target <= ${g?.target_max} | Stretch <= ${g?.stretch_max}`,
  },
};

export default function AdminPage() {
  const { user, logout, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('kpis'); // 'kpis' | 'products'

  // Estado pestaña KPIs
  const [kpis, setKpis] = useState([]);
  const [loadingKpis, setLoadingKpis] = useState(true);
  const [kpiError, setKpiError] = useState(null);

  // Estado pestaña Productos
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [productPage, setProductPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productFeedback, setProductFeedback] = useState(null);

  // Estado modal edición de producto
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    info: '',
    category: '',
    supplier: '',
    price: '',
    cost: '',
    stock: '',
    guarantee: '',
  });
  const [savingProduct, setSavingProduct] = useState(false);

  // Carga inicial de KPIs
  useEffect(() => {
    let active = true;
    fetchAllKpis()
      .then((rows) => {
        if (!active) return;
        setKpis(rows);
        setKpiError(null);
      })
      .catch((err) => {
        if (!active) return;
        setKpiError(err.message || 'No se pudieron cargar los KPIs desde Django.');
      })
      .finally(() => {
        if (active) setLoadingKpis(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Carga inicial de categorías y proveedores
  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminCategories(), fetchAdminSuppliers()])
      .then(([cats, sups]) => {
        if (!active) return;
        setCategories(cats);
        setSuppliers(sups);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Carga de productos según página y búsqueda
  useEffect(() => {
    let active = true;
    fetchAdminProducts({ page: productPage, search: activeSearch })
      .then(({ items, totalCount }) => {
        if (!active) return;
        setProducts(items);
        setTotalProducts(totalCount);
      })
      .catch((err) => {
        if (!active) return;
        setProductFeedback({
          type: 'error',
          text: err.message || 'No se pudieron cargar los productos.',
        });
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });

    return () => {
      active = false;
    };
  }, [productPage, activeSearch]);

  const handleRefreshKpis = async () => {
    setLoadingKpis(true);
    setKpiError(null);
    try {
      const rows = await fetchAllKpis();
      setKpis(rows);
    } catch (err) {
      setKpiError(err.message || 'No se pudieron cargar los KPIs desde Django.');
    } finally {
      setLoadingKpis(false);
    }
  };

  const handleRefreshProducts = async () => {
    setLoadingProducts(true);
    setProductFeedback(null);
    try {
      const [{ items, totalCount }, cats, sups] = await Promise.all([
        fetchAdminProducts({ page: productPage, search: activeSearch }),
        fetchAdminCategories().catch(() => categories),
        fetchAdminSuppliers().catch(() => suppliers),
      ]);
      setProducts(items);
      setTotalProducts(totalCount);
      setCategories(cats);
      setSuppliers(sups);
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: err.message || 'No se pudieron cargar los productos.',
      });
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const nextSearch = searchInput.trim();
    if (nextSearch !== activeSearch || productPage !== 1) {
      setLoadingProducts(true);
      setProductFeedback(null);
      setProductPage(1);
      setActiveSearch(nextSearch);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    if (activeSearch !== '' || productPage !== 1) {
      setLoadingProducts(true);
      setProductFeedback(null);
      setProductPage(1);
      setActiveSearch('');
    }
  };

  const handleChangePage = (nextPage) => {
    setLoadingProducts(true);
    setProductPage(nextPage);
  };

  const openEditModal = (product) => {
    setProductFeedback(null);
    setEditingProduct(product);
    setEditForm({
      name: product.name ?? '',
      info: product.info ?? '',
      category: product.category !== null && product.category !== undefined ? String(product.category) : '',
      supplier: product.supplier !== null && product.supplier !== undefined ? String(product.supplier) : '',
      price: String(product.price ?? 0),
      cost: String(product.cost ?? 0),
      stock: String(product.stock ?? 0),
      guarantee: String(product.guarantee ?? 0),
    });
  };

  const handleEditFieldChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    setSavingProduct(true);
    setProductFeedback(null);

    const payload = {
      name: editForm.name.trim(),
      info: editForm.info.trim() || null,
      category: Number(editForm.category),
      supplier: editForm.supplier === '' ? null : Number(editForm.supplier),
      price: Number(editForm.price),
      cost: Number(editForm.cost),
      stock: Number(editForm.stock),
      guarantee: Number(editForm.guarantee),
    };

    try {
      const updated = await updateAdminProduct(editingProduct.product_id, payload);
      setProducts((prev) =>
        prev.map((item) =>
          item.product_id === updated.product_id ? updated : item
        )
      );
      setEditingProduct(null);
      setProductFeedback({
        type: 'success',
        text: `Producto #${updated.product_id} ("${updated.name}") actualizado correctamente.`,
      });
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: err.message || 'No se pudo actualizar el producto.',
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const categoryNameById = (categoryId) => {
    const found = categories.find((c) => Number(c.category_id) === Number(categoryId));
    return found ? found.name : `#${categoryId}`;
  };

  const supplierNameById = (supplierId) => {
    if (supplierId === null || supplierId === undefined || supplierId === '') {
      return 'Sin proveedor';
    }
    const found = suppliers.find((s) => Number(s.supplier_id) === Number(supplierId));
    return found ? found.name : `#${supplierId}`;
  };

  const totalPages = Math.max(1, Math.ceil(totalProducts / API_PAGE_SIZE));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Barra superior */}
      <header className="border-b border-slate-300 bg-slate-50 px-6 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/logo-techmarket.png"
            alt="TechMarket"
            className="w-9 h-9 object-contain"
          />
          <span className="text-sm font-semibold text-slate-900">
            TechMarket — Administración
          </span>
        </div>

        <button
          type="button"
          onClick={logout}
          disabled={authLoading}
          className="tm-btn tm-btn-secondary text-xs px-3 py-1.5"
        >
          Cerrar Sesión
        </button>
      </header>

      {/* Banner de bienvenida + Navegación de pestañas */}
      <div className="px-6 pt-3 max-w-6xl w-full mx-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-block bg-slate-100 border border-slate-500 text-slate-900 text-sm font-medium px-4 py-1.5 rounded-xs">
            Bienvenido Administrador {user?.name || ''}
          </div>
        </div>

        <nav aria-label="Secciones de administración" className="flex gap-2 border-b border-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('kpis')}
            className={`px-4 py-2 text-sm font-medium border border-b-0 rounded-t-sm cursor-pointer ${
              activeTab === 'kpis'
                ? 'bg-white border-slate-300 text-sky-700'
                : 'bg-slate-200 border-transparent text-slate-700 hover:bg-slate-300'
            }`}
          >
            KPIs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 text-sm font-medium border border-b-0 rounded-t-sm cursor-pointer ${
              activeTab === 'products'
                ? 'bg-white border-slate-300 text-sky-700'
                : 'bg-slate-200 border-transparent text-slate-700 hover:bg-slate-300'
            }`}
          >
            Productos
          </button>
        </nav>
      </div>

      <main className="px-6 py-4 max-w-6xl w-full mx-auto flex-1 flex flex-col">
        {activeTab === 'kpis' && (
          <>
            {kpiError && (
              <div role="alert" className="tm-alert-error mb-4">
                {kpiError}
              </div>
            )}

            <section
              aria-label="Tabla de KPIs"
              className="tm-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <h1 className="text-xl font-semibold text-slate-900">
                  KPIs del Sistema
                </h1>
                <button
                  type="button"
                  onClick={handleRefreshKpis}
                  disabled={loadingKpis}
                  className="tm-btn tm-btn-secondary text-xs px-3 py-1.5"
                >
                  {loadingKpis ? 'Actualizando...' : 'Actualizar KPIs'}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-400 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-800 font-semibold text-left">
                      <th className="border border-slate-400 px-3 py-2">KPI</th>
                      <th className="border border-slate-400 px-3 py-2">Valor</th>
                      <th className="border border-slate-400 px-3 py-2">Estado</th>
                      <th className="border border-slate-400 px-3 py-2">Metas</th>
                      <th className="border border-slate-400 px-3 py-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingKpis && kpis.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                        >
                          Cargando KPIs...
                        </td>
                      </tr>
                    ) : kpis.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                        >
                          No hay KPIs disponibles.
                        </td>
                      </tr>
                    ) : (
                      kpis.map(({ slug, payload, error }) => {
                        const meta = KPI_METADATA[slug];
                        const label = meta?.label || slug;

                        if (error || !payload) {
                          return (
                            <tr key={slug}>
                              <td className="border border-slate-400 px-3 py-2 font-medium">
                                {label}
                              </td>
                              <td
                                colSpan="4"
                                className="border border-slate-400 px-3 py-2 text-red-600 text-xs"
                              >
                                {error || 'Sin datos'}
                              </td>
                            </tr>
                          );
                        }

                        const valueText = meta
                          ? meta.formatValue(payload)
                          : JSON.stringify(payload);
                        const statusText = payload.goals?.status || '—';
                        const targetText = meta
                          ? meta.formatTarget(payload.goals)
                          : JSON.stringify(payload.goals || {});
                        const detailText = meta
                          ? meta.formatDetail(payload)
                          : JSON.stringify(payload);

                        return (
                          <tr key={slug} className="hover:bg-slate-50">
                            <td className="border border-slate-400 px-3 py-2 font-medium">
                              <div>{label}</div>
                              <div className="text-xs text-slate-500">{slug}</div>
                            </td>
                            <td className="border border-slate-400 px-3 py-2 font-semibold whitespace-nowrap">
                              {valueText}
                            </td>
                            <td className="border border-slate-400 px-3 py-2 whitespace-nowrap">
                              {statusText}
                            </td>
                            <td className="border border-slate-400 px-3 py-2 text-xs text-slate-700">
                              {targetText}
                            </td>
                            <td className="border border-slate-400 px-3 py-2 text-xs text-slate-700">
                              {detailText}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {activeTab === 'products' && (
          <>
            {productFeedback && (
              <div
                role="status"
                className={`mb-4 ${
                  productFeedback.type === 'error'
                    ? 'tm-alert-error'
                    : 'tm-alert-success'
                }`}
              >
                {productFeedback.text}
              </div>
            )}

            <section
              aria-label="Gestión de Productos"
              className="tm-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <h1 className="text-xl font-semibold text-slate-900">
                  Productos ({totalProducts})
                </h1>

                <div className="flex flex-wrap items-center gap-2">
                  <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Buscar por nombre o descripción..."
                      className="tm-input w-56 text-xs py-1.5"
                    />
                    <button
                      type="submit"
                      className="tm-btn tm-btn-primary text-xs px-3 py-1.5"
                    >
                      Buscar
                    </button>
                    {activeSearch && (
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="tm-btn tm-btn-secondary text-xs px-2.5 py-1.5"
                      >
                        Limpiar
                      </button>
                    )}
                  </form>

                  <button
                    type="button"
                    onClick={handleRefreshProducts}
                    disabled={loadingProducts}
                    className="tm-btn tm-btn-secondary text-xs px-3 py-1.5"
                  >
                    {loadingProducts ? 'Cargando...' : 'Actualizar'}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-400 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-800 font-semibold text-left">
                      <th className="border border-slate-400 px-3 py-2">ID</th>
                      <th className="border border-slate-400 px-3 py-2">Nombre</th>
                      <th className="border border-slate-400 px-3 py-2">Categoría</th>
                      <th className="border border-slate-400 px-3 py-2">Proveedor</th>
                      <th className="border border-slate-400 px-3 py-2">Precio</th>
                      <th className="border border-slate-400 px-3 py-2">Costo</th>
                      <th className="border border-slate-400 px-3 py-2">Stock</th>
                      <th className="border border-slate-400 px-3 py-2">Garantía</th>
                      <th className="border border-slate-400 px-3 py-2 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingProducts && products.length === 0 ? (
                      <tr>
                        <td
                          colSpan="9"
                          className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                        >
                          Cargando productos...
                        </td>
                      </tr>
                    ) : products.length === 0 ? (
                      <tr>
                        <td
                          colSpan="9"
                          className="border border-slate-400 px-3 py-6 text-center text-xs text-slate-600"
                        >
                          No se encontraron productos.
                        </td>
                      </tr>
                    ) : (
                      products.map((prod) => (
                        <tr key={prod.product_id} className="hover:bg-slate-50">
                          <td className="border border-slate-400 px-3 py-2 font-medium whitespace-nowrap">
                            #{prod.product_id}
                          </td>
                          <td className="border border-slate-400 px-3 py-2">
                            <div className="font-medium text-slate-900">{prod.name}</div>
                            {prod.info && (
                              <div className="text-xs text-slate-500">{prod.info}</div>
                            )}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-xs">
                            {categoryNameById(prod.category)}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-xs">
                            {supplierNameById(prod.supplier)}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 whitespace-nowrap">
                            ${prod.price}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 whitespace-nowrap">
                            ${prod.cost}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 whitespace-nowrap">
                            {prod.stock}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 whitespace-nowrap">
                            {prod.guarantee} meses
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => openEditModal(prod)}
                              className="tm-btn tm-btn-primary text-xs px-3 py-1"
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-700">
                  <span>
                    Página {productPage} de {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={productPage <= 1 || loadingProducts}
                      onClick={() => handleChangePage(productPage - 1)}
                      className="tm-btn tm-btn-secondary text-xs px-3 py-1"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={productPage >= totalPages || loadingProducts}
                      onClick={() => handleChangePage(productPage + 1)}
                      className="tm-btn tm-btn-secondary text-xs px-3 py-1"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Modal de Edición de Producto */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Editar producto #${editingProduct.product_id}`}
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
        >
          <div className="w-full max-w-lg bg-white border border-slate-400 rounded-md shadow-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-base font-semibold text-slate-900">
                Editar Producto #{editingProduct.product_id}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Cerrar ventana de edición"
                className="text-slate-500 hover:text-slate-800 text-sm cursor-pointer px-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3">
              <div>
                <label htmlFor="edit-prod-name" className="tm-label">
                  Nombre
                </label>
                <input
                  id="edit-prod-name"
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => handleEditFieldChange('name', e.target.value)}
                  className="tm-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-prod-category" className="tm-label">
                    Categoría
                  </label>
                  {categories.length > 0 ? (
                    <select
                      id="edit-prod-category"
                      required
                      value={editForm.category}
                      onChange={(e) => handleEditFieldChange('category', e.target.value)}
                      className="tm-input"
                    >
                      <option value="" disabled>
                        Seleccionar categoría...
                      </option>
                      {categories.map((cat) => (
                        <option key={cat.category_id} value={cat.category_id}>
                          {cat.name} (#{cat.category_id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="edit-prod-category"
                      type="number"
                      required
                      value={editForm.category}
                      onChange={(e) => handleEditFieldChange('category', e.target.value)}
                      className="tm-input"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="edit-prod-supplier" className="tm-label">
                    Proveedor
                  </label>
                  {suppliers.length > 0 ? (
                    <select
                      id="edit-prod-supplier"
                      value={editForm.supplier}
                      onChange={(e) => handleEditFieldChange('supplier', e.target.value)}
                      className="tm-input"
                    >
                      <option value="">Sin proveedor</option>
                      {suppliers.map((sup) => (
                        <option key={sup.supplier_id} value={sup.supplier_id}>
                          {sup.name} (#{sup.supplier_id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="edit-prod-supplier"
                      type="number"
                      placeholder="ID proveedor (opcional)"
                      value={editForm.supplier}
                      onChange={(e) => handleEditFieldChange('supplier', e.target.value)}
                      className="tm-input"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="edit-prod-price" className="tm-label">
                    Precio ($)
                  </label>
                  <input
                    id="edit-prod-price"
                    type="number"
                    min="0"
                    required
                    value={editForm.price}
                    onChange={(e) => handleEditFieldChange('price', e.target.value)}
                    className="tm-input"
                  />
                </div>

                <div>
                  <label htmlFor="edit-prod-cost" className="tm-label">
                    Costo ($)
                  </label>
                  <input
                    id="edit-prod-cost"
                    type="number"
                    min="0"
                    required
                    value={editForm.cost}
                    onChange={(e) => handleEditFieldChange('cost', e.target.value)}
                    className="tm-input"
                  />
                </div>

                <div>
                  <label htmlFor="edit-prod-stock" className="tm-label">
                    Stock
                  </label>
                  <input
                    id="edit-prod-stock"
                    type="number"
                    min="0"
                    required
                    value={editForm.stock}
                    onChange={(e) => handleEditFieldChange('stock', e.target.value)}
                    className="tm-input"
                  />
                </div>

                <div>
                  <label htmlFor="edit-prod-guarantee" className="tm-label">
                    Garantía (meses)
                  </label>
                  <input
                    id="edit-prod-guarantee"
                    type="number"
                    min="0"
                    required
                    value={editForm.guarantee}
                    onChange={(e) => handleEditFieldChange('guarantee', e.target.value)}
                    className="tm-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-prod-info" className="tm-label">
                  Descripción / Info
                </label>
                <textarea
                  id="edit-prod-info"
                  rows="3"
                  value={editForm.info}
                  onChange={(e) => handleEditFieldChange('info', e.target.value)}
                  className="tm-input"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  disabled={savingProduct}
                  className="tm-btn tm-btn-secondary text-xs px-4 py-2"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="tm-btn tm-btn-primary text-xs px-4 py-2"
                >
                  {savingProduct ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
