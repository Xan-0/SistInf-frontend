import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  addProductToCart,
  fetchCategories,
  fetchProducts,
  fetchSuppliers,
} from '../api/catalog';
import { AppHeader, Icon, formatCLP, ProductThumb } from '../components/ui';

//const PAGE_SIZE = 8; //si se quiere hacer 4x2
const API_PAGE_SIZE = 20; //de acuerdo con PAGE_SIZE en backend/config/settings.py

export default function CatalogPage({
  onNavigate = () => {},
  onCartUpdated = () => {},
}) {
  const { user, logout } = useAuth();

  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [ordering, setOrdering] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [addingId, setAddingId] = useState(null);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchSuppliers()])
      .then(([cats, sups]) => {
        setCategories(cats);
        setSuppliers(sups);
      })
      .catch(() => {
        // Si el backend aún no expone categorías/proveedores, no bloquea el catálogo
      });
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const { items, totalCount: count } = await fetchProducts({
        search: activeSearch,
        category: selectedCategory,
        supplier: selectedSupplier,
        maxPrice,
        ordering,
        page,
      });
      setProducts(items);
      setTotalCount(count);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudieron cargar los productos.',
      });
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [activeSearch, selectedCategory, selectedSupplier, maxPrice, ordering, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput);
  };

  const handleAddToCart = async (product) => {
    setAddingId(product.product_id);
    setFeedback(null);
    try {
      const updatedCart = await addProductToCart(product.product_id, 1);
      onCartUpdated(updatedCart);
      setFeedback({
        type: 'success',
        text: `"${product.name}" agregado al carrito.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo agregar el producto al carrito.',
      });
    } finally {
      setAddingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / API_PAGE_SIZE));
  const visibleProducts = products;


  const categoryName = (id) => categories.find((c) => c.category_id === id)?.name;
  const supplierName = (id) => suppliers.find((s) => s.supplier_id === id)?.name;
  const hasFilters = Boolean(selectedCategory || selectedSupplier || maxPrice || ordering);

  const fieldClass = 'tm-input';

  return (
    <div className="tm-page">
      <AppHeader active="catalog" onNavigate={onNavigate} user={user} onLogout={logout} />

      <main className="tm-container py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="tm-title">Catálogo</h1>
            <p className="tm-subtitle">
              {loading
                ? 'Cargando productos...'
                : `${totalCount} ${totalCount === 1 ? 'producto disponible' : 'productos disponibles'}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <Icon name="search" className="w-4 h-4" />
                </span>
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar producto"
                  aria-label="Buscar producto"
                  className="tm-input w-60 sm:w-72 pl-10"
                />
              </div>
              <button type="submit" className="tm-btn tm-btn-primary">
                Buscar
              </button>
            </form>

            <div className="relative">
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                aria-expanded={filterOpen}
                className={`tm-btn tm-btn-secondary ${hasFilters ? 'border-blue-300 text-blue-700' : ''}`}
              >
                <Icon name="filter" className="w-4 h-4" />
                Filtros
                {hasFilters && <span className="w-2 h-2 rounded-full bg-blue-600" />}
              </button>

              {filterOpen && (
                <div className="absolute right-0 mt-2 w-80 tm-card p-5 z-20 space-y-4 shadow-lg">
                  <div>
                    <label className="tm-label">Categoría</label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => {
                        setPage(1);
                        setSelectedCategory(e.target.value);
                      }}
                      className={fieldClass}
                    >
                      <option value="">Todas</option>
                      {categories.map((cat) => (
                        <option key={cat.category_id} value={cat.category_id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="tm-label">Marca / Proveedor</label>
                    <select
                      value={selectedSupplier}
                      onChange={(e) => {
                        setPage(1);
                        setSelectedSupplier(e.target.value);
                      }}
                      className={fieldClass}
                    >
                      <option value="">Todos</option>
                      {suppliers.map((sup) => (
                        <option key={sup.supplier_id} value={sup.supplier_id}>
                          {sup.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="tm-label">Precio máximo</label>
                    <input
                      type="number"
                      min="0"
                      value={maxPrice}
                      onChange={(e) => {
                        setPage(1);
                        setMaxPrice(e.target.value);
                      }}
                      placeholder="Ej. 250000"
                      className={fieldClass}
                    />
                  </div>

                  <div>
                    <label className="tm-label">Ordenar por</label>
                    <select
                      value={ordering}
                      onChange={(e) => {
                        setPage(1);
                        setOrdering(e.target.value);
                      }}
                      className={fieldClass}
                    >
                      <option value="">Por defecto</option>
                      <option value="price">Precio: menor a mayor</option>
                      <option value="-price">Precio: mayor a menor</option>
                      <option value="name">Nombre: A - Z</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('');
                        setSelectedSupplier('');
                        setMaxPrice('');
                        setOrdering('');
                        setPage(1);
                      }}
                      className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="tm-btn tm-btn-soft tm-btn-sm"
                    >
                      Listo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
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
          <p className="text-sm text-slate-500 py-12 text-center">Cargando productos...</p>
        ) : visibleProducts.length === 0 ? (
          <div className="tm-card py-16 text-center">
            <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Icon name="search" className="w-6 h-6" />
            </div>
            <p className="font-medium text-slate-800">No encontramos productos</p>
            <p className="text-sm text-slate-500 mt-1">
              Prueba con otra búsqueda o cambia los filtros.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              const lowStock = !outOfStock && product.stock <= 5;
              const category = categoryName(product.category);
              const supplier = supplierName(product.supplier);
              return (
                <article
                  key={product.product_id}
                  className="tm-card p-3 flex flex-col transition-shadow hover:shadow-md"
                >
                  <ProductThumb
                    name={product.name}
                    className="aspect-4/3 w-full rounded-xl"
                    emojiClass="text-6xl"
                    iconClass="w-14 h-14"
                  >
                    {(outOfStock || lowStock) && (
                      <span
                        className={`absolute top-2.5 left-2.5 tm-badge ${
                          outOfStock ? 'tm-badge-bad' : 'tm-badge-warn'
                        }`}
                      >
                        {outOfStock ? 'Sin stock' : `Quedan ${product.stock}`}
                      </span>
                    )}
                  </ProductThumb>

                  <div className="px-1.5 pt-3 pb-1 flex flex-col grow">
                    {(category || supplier) && (
                      <p className="text-xs text-slate-500 truncate">
                        {[category, supplier].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <h2 className="mt-0.5 text-sm font-semibold text-slate-900 leading-snug line-clamp-2 min-h-10">
                      {product.name}
                    </h2>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="text-lg font-semibold text-slate-900">
                        {formatCLP(product.price)}
                      </p>
                      <button
                        type="button"
                        disabled={addingId === product.product_id || outOfStock}
                        onClick={() => handleAddToCart(product)}
                        title={outOfStock ? 'Sin stock' : `Agregar ${product.name} al carrito`}
                        className="tm-btn tm-btn-primary tm-btn-sm"
                      >
                        <Icon name="cart" className="w-4 h-4" />
                        {addingId === product.product_id ? 'Agregando' : 'Agregar'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav aria-label="Paginación" className="mt-10 flex items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="tm-btn tm-btn-secondary tm-btn-sm"
              aria-label="Página anterior"
            >
              <Icon name="chevronLeft" className="w-4 h-4" />
            </button>

            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                aria-current={pageNum === page ? 'page' : undefined}
                className={`min-w-9 h-9 rounded-lg text-sm font-medium cursor-pointer ${
                  pageNum === page
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="tm-btn tm-btn-secondary tm-btn-sm"
              aria-label="Página siguiente"
            >
              <Icon name="chevronRight" className="w-4 h-4" />
            </button>
          </nav>
        )}
      </main>
    </div>
  );
}
