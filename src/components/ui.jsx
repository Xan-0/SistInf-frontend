// Componentes visuales compartidos (iconos, encabezado, formato de precio).

export function formatCLP(value) {
  const n = Number(value);
  if (Number.isNaN(n)) return '$0';
  return `$${n.toLocaleString('es-CL')}`;
}

const ICON_PATHS = {
  cart: (
    <>
      <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6" />
      <circle cx="9" cy="20" r="1.2" />
      <circle cx="17" cy="20" r="1.2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),
  box: (
    <>
      <path d="M21 8l-9-5-9 5v8l9 5 9-5z" />
      <path d="M3 8l9 5 9-5" />
      <path d="M12 13v8" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  check: <path d="M5 13l4 4L19 7" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5" />
      <path d="M12 16h.01" />
    </>
  ),
  chevronLeft: <path d="M15 18l-6-6 6-6" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12" />
      <path d="M9 7V4h6v3" />
    </>
  ),
  home: <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  truck: (
    <>
      <path d="M1 4h14v12H1z" />
      <path d="M15 8h4l3 3v5h-7" />
      <circle cx="6" cy="18" r="1.8" />
      <circle cx="18" cy="18" r="1.8" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
};

export function Icon({ name, className = 'w-5 h-5', strokeWidth = 1.8 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

const ROLE_LABELS = {
  cliente: 'Cliente',
  repartidor: 'Repartidor',
  administrador: 'Administrador',
};

export function Avatar({ name }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-blue-50 text-blue-700 text-sm font-semibold">
      {initial}
    </span>
  );
}

const NAV_ITEMS = [
  { key: 'catalog', label: 'Inicio', icon: 'home' },
  { key: 'cart', label: 'Mi carrito', icon: 'cart' },
  { key: 'orders', label: 'Mis pedidos', icon: 'list' },
  { key: 'account', label: 'Mi cuenta', icon: 'user' },
];

/**
 * Encabezado principal de la tienda.
 * - active: clave de la vista actual ('catalog' | 'cart' | 'orders' | 'account')
 * - nav: si es false muestra solo logo y usuario (por ejemplo, vista de repartidor)
 */
export function AppHeader({ active, onNavigate = () => {}, user, onLogout, nav = true }) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="tm-container flex items-center justify-between gap-4 h-16">
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="flex items-center gap-2.5 cursor-pointer"
            title="TechMarket"
          >
            <img src="/logo-techmarket-sm.png" alt="" className="w-9 h-9 object-contain" />
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Tech<span className="text-blue-600">Market</span>
            </span>
          </button>

          {nav && (
            <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = item.key === active;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onNavigate(item.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon name={item.icon} className="w-4.5 h-4.5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5">
            <Avatar name={user?.name} />
            <div className="leading-tight">
              <p className="text-sm font-medium text-slate-900">{user?.name || 'Usuario'}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user?.role] || ''}</p>
            </div>
          </div>
          <button type="button" onClick={onLogout} className="tm-btn tm-btn-secondary tm-btn-sm">
            <Icon name="logout" className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </div>

      {nav && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                item.key === active ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}

// Emoji provisional por producto (solo para la presentacion): se elige por
// palabras clave del nombre. Si no coincide ninguna, se muestra el icono de caja.
const PRODUCT_EMOJIS = [
  [['teclado', 'keyboard'], '⌨️'],
  [['mouse', 'raton', 'ratón'], '🖱️'],
  [['monitor', 'pantalla'], '🖥️'],
  [['lampara', 'lámpara', 'luz'], '💡'],
  [['silla'], '🪑'],
  [['notebook', 'laptop', 'portatil', 'portátil'], '💻'],
  [['audifono', 'audífono', 'auricular', 'headset', 'headphone'], '🎧'],
  [['webcam', 'camara', 'cámara'], '📷'],
  [['microfono', 'micrófono'], '🎙️'],
  [['parlante', 'altavoz', 'speaker'], '🔊'],
  [['celular', 'smartphone', 'telefono', 'teléfono'], '📱'],
  [['tablet'], '📱'],
  [['impresora'], '🖨️'],
  [['router', 'wifi', 'wi-fi'], '📡'],
  [['disco', 'ssd', 'pendrive', 'memoria', 'usb'], '💾'],
  [['cargador', 'bateria', 'batería', 'power bank'], '🔋'],
  [['cable', 'adaptador', 'hub'], '🔌'],
  [['control', 'gamepad', 'joystick'], '🎮'],
  [['reloj', 'smartwatch'], '⌚'],
  [['televisor', 'tv'], '📺'],
  [['escritorio', 'mesa'], '🪑'],
];

export function productEmoji(name) {
  const text = String(name || '').toLowerCase();
  const hit = PRODUCT_EMOJIS.find(([keys]) => keys.some((k) => text.includes(k)));
  return hit ? hit[1] : null;
}

/**
 * Miniatura de producto. Muestra un emoji segun el nombre o, si no hay
 * coincidencia, el icono de caja. `className` define tamano y forma del cuadro.
 */
export function ProductThumb({ name, className = '', emojiClass = 'text-5xl', iconClass = 'w-10 h-10', children }) {
  const emoji = productEmoji(name);
  return (
    <div
      className={`relative flex items-center justify-center bg-linear-to-br from-slate-100 to-blue-50 text-slate-300 ${className}`}
    >
      {emoji ? (
        <span className={`${emojiClass} leading-none select-none`} role="img" aria-label={name}>
          {emoji}
        </span>
      ) : (
        <Icon name="box" className={iconClass} strokeWidth={1.2} />
      )}
      {children}
    </div>
  );
}
