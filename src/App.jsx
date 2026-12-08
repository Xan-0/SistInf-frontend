import { useEffect, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext';
import { apiRequest } from './api/client';
import AuthPage from './pages/AuthPage';
import CatalogPage from './pages/CatalogPage';
import CartPage from './pages/CartPage';
import CheckoutSummaryPage from './pages/CheckoutSummaryPage';
import OrdersPage from './pages/OrdersPage';
import AccountSettingsPage from './pages/AccountSettingsPage';
import DriverPage from './pages/DriverPage';

export default function App() {
  const { user, isAuthenticated } = useAuth();
  const [currentView, setCurrentView] = useState('catalog');
  const [selectedCheckoutItems, setSelectedCheckoutItems] = useState([]);
  const [lastOrderSummary, setLastOrderSummary] = useState(null);
  const visitTrackedRef = useRef(false);

  // Registra la visita diaria en Redis (KPI 5) una vez por carga inicial
  useEffect(() => {
    if (visitTrackedRef.current) return;
    visitTrackedRef.current = true;
    apiRequest('/api/visits/track/', { method: 'POST' }).catch(() => {
      // Si el backend no está levantado aún, no interrumpe la renderización
    });
  }, []);

  // Al iniciar sesión o cerrar sesión, volvemos a la vista base ('catalog')
  useEffect(() => {
    setCurrentView('catalog');
    if (!isAuthenticated) {
      setSelectedCheckoutItems([]);
      setLastOrderSummary(null);
    }
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return <AuthPage onSuccess={() => setCurrentView('catalog')} />;
  }

  if (user?.role === 'repartidor') {
    return <DriverPage />;
  }

  return (
    <div className="min-h-screen bg-white">
      {lastOrderSummary && currentView === 'catalog' && (
        <div className="bg-lime-100 border-b border-lime-500 px-6 py-2 text-xs text-slate-900 flex items-center justify-between">
          <span>
            Último pedido registrado — Total: <strong>${lastOrderSummary.totalAmount}</strong> ·
            Método: <strong>{lastOrderSummary.payMethod}</strong> ·
            Distancia: <strong>{lastOrderSummary.distanceMeters} m</strong>
          </span>
          <button
            type="button"
            onClick={() => setLastOrderSummary(null)}
            className="underline cursor-pointer"
          >
            Ocultar
          </button>
        </div>
      )}

      {currentView === 'catalog' && (
        <CatalogPage
          onNavigate={setCurrentView}
          onCartUpdated={() => {}}
        />
      )}

      {currentView === 'cart' && (
        <CartPage
          onNavigate={setCurrentView}
          onProceedToCheckout={(items) => setSelectedCheckoutItems(items)}
        />
      )}

      {currentView === 'checkout' && (
        <CheckoutSummaryPage
          selectedItems={selectedCheckoutItems}
          user={user}
          onNavigate={setCurrentView}
          onOrderConfirmed={(summary) => {
            setLastOrderSummary(summary);
            setSelectedCheckoutItems([]);
            setCurrentView('orders');
          }}
        />
      )}

      {currentView === 'orders' && (
        <OrdersPage onNavigate={setCurrentView} />
      )}

      {currentView === 'account' && (
        <AccountSettingsPage onNavigate={setCurrentView} />
      )}
    </div>
  );
}