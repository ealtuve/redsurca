import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Boxes,
  CreditCard,
  Home,
  LogOut,
  Menu,
  PackagePlus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { ActiveTabType, useInventory } from '../context/InventoryContext';
import { USER_ROLES } from '../types/inventory';

interface ModernShellProps {
  children: React.ReactNode;
}

export const ModernShell: React.FC<ModernShellProps> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    setUiMode,
    currentUser,
    logout,
    isSyncing,
    lastSyncTime,
    refreshFromCloud,
    exchangeRate,
    fetchLiveBCVRate,
    isFetchingBCV,
    customers,
    products,
    globalSearchQuery,
    setGlobalSearchQuery,
    triggerGlobalSearch,
  } = useInventory();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const role = currentUser?.role || 'admin';
  const roleConfig = USER_ROLES[role];
  const usernameLower = (currentUser?.username || '').toLowerCase();

  const canAccessCaja =
    role === 'admin' || role === 'cajero' || usernameLower === 'caja' || usernameLower === 'caka';
  const canAccessVentas = role === 'admin' || role === 'cajero' || role === 'almacen';
  const canAccessPagosInternet =
    role === 'admin' ||
    role === 'cajero' ||
    role === 'almacen' ||
    usernameLower === 'caja' ||
    usernameLower === 'caka';
  const canAccessInstalaciones =
    role === 'admin' || role === 'cajero' || role === 'almacen' || role === 'tecnico';
  const canAccessAlmacen = role === 'admin' || role === 'almacen' || role === 'tecnico';
  const canAccessCompras = canAccessAlmacen && role !== 'tecnico';
  const canAccessReportes = role === 'admin' || role === 'cajero' || role === 'almacen';
  const canAccessAdmin = role === 'admin';

  const allNavItems: Array<{
    id: ActiveTabType;
    label: string;
    shortcut?: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      id: 'inicio',
      label: 'Inicio',
      icon: <Home className="w-[18px] h-[18px]" />,
      visible: true,
    },
    {
      id: 'pagos_internet',
      label: 'Pagos Internet',
      shortcut: 'F10',
      icon: <CreditCard className="w-[18px] h-[18px]" />,
      visible: canAccessPagosInternet,
    },
    {
      id: 'ventas',
      label: 'Ventas y TPV',
      shortcut: 'F2',
      icon: <ShoppingCart className="w-[18px] h-[18px]" />,
      visible: canAccessVentas,
    },
    {
      id: 'instalaciones',
      label: 'Instalaciones',
      shortcut: 'F11',
      icon: <Wrench className="w-[18px] h-[18px]" />,
      visible: canAccessInstalaciones,
    },
    {
      id: 'inventario',
      label: 'Almacén',
      shortcut: 'F4',
      icon: <Boxes className="w-[18px] h-[18px]" />,
      visible: canAccessAlmacen,
    },
    {
      id: 'mercancia',
      label: 'Compras',
      shortcut: 'F3',
      icon: <PackagePlus className="w-[18px] h-[18px]" />,
      visible: canAccessCompras,
    },
    {
      id: 'caja',
      label: 'Cuadre de Caja',
      shortcut: 'F5',
      icon: <Receipt className="w-[18px] h-[18px]" />,
      visible: canAccessCaja,
    },
    {
      id: 'reportes',
      label: 'Reportes',
      shortcut: 'F7',
      icon: <BarChart3 className="w-[18px] h-[18px]" />,
      visible: canAccessReportes,
    },
    {
      id: 'operadores',
      label: 'Operadores',
      shortcut: 'F8',
      icon: <Users className="w-[18px] h-[18px]" />,
      visible: canAccessAdmin,
    },
  ];
  const navItems = allNavItems.filter((item) => item.visible);

  // Live global search across modules, customers, and products (appears automatically only when typing a query)
  const searchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) {
      return { modules: [], clients: [], items: [] };
    }
    const matchedModules = navItems.filter((n) => n.label.toLowerCase().includes(q));
    const matchedClients =
      canAccessPagosInternet || canAccessVentas || canAccessInstalaciones
        ? customers
            .filter(
              (c) =>
                (c.name || '').toLowerCase().includes(q) ||
                (c.idDoc || '').toLowerCase().includes(q) ||
                (c.phone || '').toLowerCase().includes(q) ||
                (c.contractNumber || '').toLowerCase().includes(q)
            )
            .slice(0, 6)
        : [];
    const matchedItems =
      canAccessAlmacen || canAccessVentas || canAccessCompras
        ? products
            .filter(
              (p) =>
                (p.name || '').toLowerCase().includes(q) ||
                (p.sku || '').toLowerCase().includes(q) ||
                (p.brand || '').toLowerCase().includes(q) ||
                (p.model || '').toLowerCase().includes(q)
            )
            .slice(0, 5)
        : [];

    return {
      modules: matchedModules,
      clients: matchedClients,
      items: matchedItems,
    };
  }, [
    globalSearchQuery,
    navItems,
    customers,
    products,
    canAccessPagosInternet,
    canAccessVentas,
    canAccessInstalaciones,
    canAccessAlmacen,
    canAccessCompras,
  ]);

  const hasSearchResults =
    searchResults.modules.length > 0 ||
    searchResults.clients.length > 0 ||
    searchResults.items.length > 0;

  const firstName = (currentUser?.name || 'Operador').split(' ')[0];
  const initials = (currentUser?.name || 'OP')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  const handleSelectNav = (tab: ActiveTabType) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header matching "YOUR LOGO" slot in screenshot */}
      <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-6">
        <button
          type="button"
          onClick={() => handleSelectNav('inicio')}
          className="flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[#636be8] flex items-center justify-center text-white shadow-sm shrink-0">
            <Wifi className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-extrabold tracking-wide text-white leading-tight truncate">
              REDSURCA
            </div>
            <div className="text-[10px] text-[#949cb8] truncate">
              Red Suramerica, C.A.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#949cb8] hover:text-white hover:bg-[#35394a] cursor-pointer"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[12px] text-[13.5px] transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#636be8] text-white font-semibold shadow-sm'
                  : 'text-[#cfd5e8] hover:bg-[#35394a] hover:text-white font-medium'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={isActive ? 'text-white' : 'text-[#9aa2be]'}>{item.icon}</span>
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {item.shortcut && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#222531] text-[#8d95ae]'
                  }`}
                >
                  {item.shortcut}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Controls: 1-Click Revert to Classic View + Logout */}
      <div className="pt-4 mt-4 border-t border-[#3a3f52] space-y-2">
        <button
          type="button"
          onClick={() => setUiMode('classic')}
          title="Reversar al diseño clásico de escritorio tal como estaba antes"
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#222531] hover:bg-[#35394a] border border-[#424860] hover:border-[#636be8] text-[#e2e8f0] text-[12px] font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#a9b0f7] shrink-0" />
          <span className="truncate">Volver a Vista Clásica</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-[#949cb8] hover:text-[#ff8a8a] hover:bg-[#eb6767]/10 text-[12px] font-medium transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#181920] text-[#f1f5f9] flex flex-col lg:flex-row p-2.5 sm:p-4 gap-4 selection:bg-[#636be8]/30 selection:text-white">
      {/* Desktop Floating Rounded Sidebar (Exact match to screenshot) */}
      <aside className="hidden lg:flex lg:flex-col w-[234px] shrink-0 bg-[#2b2e3b] border border-[#363a4b] rounded-[22px] p-3.5 sticky top-4 h-[calc(100vh-2rem)]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-xs flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[260px] max-w-[82vw] bg-[#2b2e3b] border-r border-[#3a3f52] h-full p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        {/* TOP HEADER BAR (Matches Screenshot: Search bar left + Action Icons + Hello User right) */}
        <header className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl bg-[#2b2e3b] border border-[#383c4e] flex items-center justify-center text-white shrink-0 cursor-pointer"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Functional Global Search Bar (auto-filters active module + quick jump) */}
            <div ref={searchContainerRef} className="relative flex-1 max-w-[480px]">
              <Search className="w-4 h-4 text-[#8d95ae] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearchQuery}
                onClick={() => setSearchFocused(true)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    triggerGlobalSearch({
                      query: globalSearchQuery.trim(),
                      tab: activeTab,
                    });
                    setSearchFocused(false);
                  } else if (e.key === 'Escape') {
                    setSearchFocused(false);
                    searchInputRef.current?.blur();
                  }
                }}
                placeholder="Buscar módulo, cliente, cédula o equipo..."
                className="w-full bg-[#2b2e3b] border border-[#363a4b] focus:border-[#636be8] rounded-[14px] pl-10 pr-8 py-2.5 text-[13px] text-white placeholder:text-[#8d95ae] focus:outline-none transition-colors"
              />
              {globalSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearchQuery('');
                    triggerGlobalSearch({ query: '', tab: activeTab });
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8d95ae] hover:text-white p-0.5 cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Search Dropdown Results (appears automatically only when typing a query) */}
              {searchFocused && globalSearchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-[#252836] border border-[#3e4358] rounded-2xl shadow-2xl p-2 space-y-2 max-h-[380px] overflow-y-auto">
                  {!hasSearchResults ? (
                    <div className="px-3 py-4 text-center text-[12px] text-[#8d95ae]">
                      Sin coincidencias para "{globalSearchQuery}"
                    </div>
                  ) : (
                    <>
                      {searchResults.clients.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[10px] font-semibold text-[#8d95ae] uppercase">
                            Clientes (Clic para buscar automáticamente)
                          </div>
                          {searchResults.clients.map((c) => {
                            const targetTab: ActiveTabType =
                              activeTab === 'ventas' ||
                              activeTab === 'instalaciones' ||
                              activeTab === 'pagos_internet'
                                ? activeTab
                                : 'pagos_internet';
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  triggerGlobalSearch({
                                    query: c.name || c.idDoc,
                                    tab: targetTab,
                                    customerId: c.id,
                                  });
                                  setSearchFocused(false);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-[#35394a] text-left text-[12.5px] text-white cursor-pointer"
                              >
                                <span className="truncate font-medium uppercase">{c.name}</span>
                                <span className="font-mono text-[11px] text-[#8d95ae] shrink-0">
                                  {c.idDoc}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {searchResults.items.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[10px] font-semibold text-[#8d95ae] uppercase">
                            Productos / Equipos
                          </div>
                          {searchResults.items.map((p) => {
                            const targetTab: ActiveTabType =
                              activeTab === 'ventas' ||
                              activeTab === 'mercancia' ||
                              activeTab === 'inventario'
                                ? activeTab
                                : 'inventario';
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  triggerGlobalSearch({
                                    query: p.sku || p.name,
                                    tab: targetTab,
                                    productId: p.id,
                                  });
                                  setSearchFocused(false);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-[#35394a] text-left text-[12.5px] text-white cursor-pointer"
                              >
                                <span className="truncate font-medium">{p.name}</span>
                                <span className="font-mono text-[11px] text-[#8cd965] shrink-0">
                                  Stock: {p.stock}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {searchResults.modules.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[10px] font-semibold text-[#8d95ae] uppercase">
                            Módulos
                          </div>
                          {searchResults.modules.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setActiveTab(m.id);
                                setSearchFocused(false);
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#35394a] text-left text-[13px] text-white cursor-pointer"
                            >
                              <span className="text-[#a9b0f7]">{m.icon}</span>
                              <span>{m.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Header Controls: BCV, Cloud Sync, Quick Revert Button, User Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Live BCV Rate Button */}
            <button
              type="button"
              onClick={() => fetchLiveBCVRate()}
              disabled={isFetchingBCV}
              title="Actualizar Tasa Oficial BCV en vivo"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2b2e3b] hover:bg-[#35394a] border border-[#363a4b] text-[12px] text-[#d4d9eb] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="text-[#8d95ae] hidden sm:inline">BCV</span>
              <span className="font-mono font-bold text-[#a9b0f7] tabular-nums">
                {exchangeRate.toFixed(2)}
              </span>
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#8d95ae] ${isFetchingBCV ? 'animate-spin text-[#636be8]' : ''}`}
              />
            </button>

            {/* Cloud Sync Circular Icon Button */}
            <button
              type="button"
              onClick={() => refreshFromCloud()}
              disabled={isSyncing}
              title={
                lastSyncTime
                  ? `En línea · Última sincronización: ${lastSyncTime}`
                  : 'Sincronizar datos desde Firestore'
              }
              className="relative w-10 h-10 rounded-full bg-[#2b2e3b] hover:bg-[#35394a] border border-[#363a4b] flex items-center justify-center text-[#cbd5e1] transition-colors cursor-pointer shrink-0"
            >
              <Wifi
                className={`w-4 h-4 ${
                  isSyncing ? 'animate-pulse text-[#636be8]' : 'text-[#8cd965]'
                }`}
              />
            </button>

            {/* 1-Click Revert to Classic Screen (Always visible on top right too) */}
            <button
              type="button"
              onClick={() => setUiMode('classic')}
              title="Reversar cambios y volver a la pantalla clásica anterior"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2b2e3b] hover:bg-[#35394a] border border-[#424860] hover:border-[#636be8] text-[12px] font-semibold text-[#e2e8f0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#a9b0f7]" />
              <span>Vista Clásica</span>
            </button>

            {/* User Profile Lockup ("Hola, <Nombre>" matching "Hello Andy" in screenshot) */}
            <div className="flex items-center gap-2.5 pl-1">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#636be8] to-[#818cf8] flex items-center justify-center text-white text-[13px] font-bold shadow-sm shrink-0">
                {initials}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-[11px] text-[#8d95ae]">Hola,</div>
                <div className="text-[13px] font-bold text-white whitespace-nowrap">
                  {firstName}
                </div>
                <div className="text-[10px] text-[#8d95ae] truncate max-w-[115px]">
                  {roleConfig.label}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Active Module Viewport */}
        <main className={`flex-1 min-w-0 ${activeTab !== 'inicio' ? 'modern-module-scope' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  );
};
