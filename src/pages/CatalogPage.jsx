import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  addProductToCart,
  fetchCategories,
  fetchProducts,
  fetchSuppliers,
} from '../api/catalog';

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

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Barra superior: Cerrar Sesión */}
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

      {/* Barra de navegación principal + buscador */}
      <nav
        aria-label="Navegación principal"
        className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setActiveSearch('');
              setSearchInput('');
              onNavigate('catalog');
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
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
            className="flex items-center gap-1.5 text-sm font-medium text-slate-800 hover:text-blue-600 cursor-pointer"
          >
            <span>Mi carrito</span>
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
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar producto..."
            aria-label="Buscar producto"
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

      {/* Contenido principal: Catálogo y Filtro */}
      <main className="px-6 py-5">
        <div className="flex items-center justify-between gap-4 mb-5">
          <span className="inline-block bg-lime-200 border border-lime-700 text-slate-900 text-base font-medium px-5 py-1 rounded-sm">
            Catálogo
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              className="inline-flex items-stretch border border-slate-500 bg-white text-sm text-slate-900 cursor-pointer"
            >
              <span className="px-3 py-1">Filtro</span>
              <span className="px-2 py-1 bg-sky-200 border-l border-slate-500 text-xs flex items-center">
                ▼
              </span>
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-1 w-72 bg-white border border-slate-400 shadow-md p-4 z-20 space-y-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Categoría
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      setPage(1);
                      setSelectedCategory(e.target.value);
                    }}
                    className="w-full border border-slate-300 px-2 py-1 text-sm"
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
                  <label className="block text-xs text-slate-600 mb-1">
                    Marca / Proveedor
                  </label>
                  <select
                    value={selectedSupplier}
                    onChange={(e) => {
                      setPage(1);
                      setSelectedSupplier(e.target.value);
                    }}
                    className="w-full border border-slate-300 px-2 py-1 text-sm"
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
                  <label className="block text-xs text-slate-600 mb-1">
                    Precio máximo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => {
                      setPage(1);
                      setMaxPrice(e.target.value);
                    }}
                    placeholder="Ej. 250000"
                    className="w-full border border-slate-300 px-2 py-1 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Ordenar por
                  </label>
                  <select
                    value={ordering}
                    onChange={(e) => {
                      setPage(1);
                      setOrdering(e.target.value);
                    }}
                    className="w-full border border-slate-300 px-2 py-1 text-sm"
                  >
                    <option value="">Por defecto</option>
                    <option value="price">Precio: menor a mayor</option>
                    <option value="-price">Precio: mayor a menor</option>
                    <option value="name">Nombre: A - Z</option>
                  </select>
                </div>

                <div className="flex justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('');
                      setSelectedSupplier('');
                      setMaxPrice('');
                      setOrdering('');
                      setPage(1);
                    }}
                    className="text-xs text-slate-600 underline cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    className="text-xs bg-slate-200 px-2.5 py-1 border border-slate-400 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mb-4 px-3 py-2 text-xs border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-lime-50 border-lime-400 text-slate-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-600 py-8">Cargando productos...</p>
        ) : visibleProducts.length === 0 ? (
          <p className="text-sm text-slate-600 py-8">
            No se encontraron productos con los criterios actuales.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleProducts.map((product) => (
              <article
                key={product.product_id}
                className="flex flex-col"
              >
                <div className="aspect-4/3 w-full bg-slate-400 text-white flex flex-col items-center justify-center p-4 text-center">
                  <span className="text-base font-normal">Image cap</span>
                  <span className="text-xs mt-1 font-medium">
                    {product.name}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">
                    Precio: ${product.price}
                  </p>

                  <button
                    type="button"
                    disabled={addingId === product.product_id || product.stock <= 0}
                    onClick={() => handleAddToCart(product)}
                    title={
                      product.stock <= 0
                        ? 'Sin stock'
                        : `Agregar ${product.name} al carrito`
                    }
                    className="text-lg leading-none px-1.5 py-0.5 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    {addingId === product.product_id ? '⏳' : '🛒'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Paginación */}
        <footer className="mt-8 flex items-center justify-center gap-2 text-sm text-slate-800">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="underline disabled:opacity-40 cursor-pointer"
          >
            &lt;&lt; Prev
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
            (pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`px-1 cursor-pointer ${
                  pageNum === page
                    ? 'font-bold underline text-blue-700'
                    : 'underline'
                }`}
              >
                {pageNum}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="underline disabled:opacity-40 cursor-pointer"
          >
            Next &gt;&gt;
          </button>
        </footer>
      </main>
    </div>
  );
}