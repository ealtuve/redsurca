import React from 'react';
import {
  BarChart3,
  Boxes,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Minus,
  PackagePlus,
  Receipt,
  RefreshCw,
  ShoppingCart,
  Square,
  Store,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { USER_ROLES } from '../types/inventory';

export const Header: React.FC = () => {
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
  } = useInventory();

  const role = currentUser?.role || 'admin';
  const roleConfig = USER_ROLES[role];

  const usernameLower = (currentUser?.username || '').toLowerCase();
  const canAccessCaja = role === 'admin' || role === 'cajero' || usernameLower === 'caja' || usernameLower === 'caka';
  const canAccessVentas = role === 'admin' || role === 'cajero' || role === 'almacen';
  const canAccessPagosInternet =
    role === 'admin' || role === 'cajero' || role === 'almacen' || usernameLower === 'caja' || usernameLower === 'caka';
  const canAccessInstalaciones = role === 'admin' || role === 'cajero' || role === 'almacen' || role === 'tecnico';
  const canAccessAlmacen = role === 'admin' || role === 'almacen' || role === 'tecnico';
  const canAccessCompras = canAccessAlmacen && role !== 'tecnico';
  const canAccessReportes = role === 'admin' || role === 'cajero' || role === 'almacen';
  const canAccessAdmin = role === 'admin';

  const currentYear = new Date().getFullYear();

  return (
    <header className="sticky top-0 z-40 select-none shadow-xs">
      {/* 1. TIER 1: WINDOW TITLE BAR (Blue Gradient Desktop Frame) */}
      <div className="tpv-titlebar px-2.5 py-1 flex items-center justify-between text-xs border-b border-[#092b54]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-5 h-5 rounded-[2px] bg-[#1d6ec2] border border-sky-300/60 flex items-center justify-center text-white font-bold shadow-2xs shrink-0">
            <DollarSign className="w-3.5 h-3.5 text-amber-300 stroke-[2.5]" />
          </div>
          <span className="font-bold tracking-tight text-white truncate text-[12px]">
            Sistema de Gestión Comercial &amp; TPV Profesional - [RED SURAMERICA, C.A. · REDSURCA]
          </span>
          {currentUser && (
            <span className="hidden md:inline-block text-[10px] text-sky-200 font-normal border-l border-sky-300/30 pl-2">
              {roleConfig.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[11px] text-sky-100 font-mono mr-1">
            Ejercicio: {currentYear}
          </span>

          {/* Classic Windows Controls */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => refreshFromCloud()}
              title="Sincronizar datos desde la nube"
              className="w-5 h-4 bg-[#e8e5d8] hover:bg-white border border-[#7e7b70] rounded-[1px] flex items-center justify-center text-slate-800 cursor-pointer"
            >
              <Minus className="w-3 h-3 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                } else {
                  document.documentElement.requestFullscreen?.().catch(() => {});
                }
              }}
              title="Pantalla completa"
              className="w-5 h-4 bg-[#e8e5d8] hover:bg-white border border-[#7e7b70] rounded-[1px] flex items-center justify-center text-slate-800 cursor-pointer"
            >
              <Square className="w-2.5 h-2.5 stroke-[2]" />
            </button>
            <button
              type="button"
              onClick={logout}
              title="Cerrar sesión de operador"
              className="w-6 h-4 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-3 h-3 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. TIER 2: CLASSIC MENU STRIP (#f3f3f0) */}
      <div className="bg-[#f3f3f0] border-b border-[#cac6b8] px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1e293b]">
        <nav className="flex items-center gap-3.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => refreshFromCloud()}
            className="hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap"
          >
            Archivo
          </button>
          {canAccessCompras && (
            <button
              type="button"
              onClick={() => setActiveTab('mercancia')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'mercancia' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Compras
            </button>
          )}
          {canAccessVentas && (
            <button
              type="button"
              onClick={() => setActiveTab('ventas')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'ventas' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Ventas
            </button>
          )}
          {canAccessPagosInternet && (
            <button
              type="button"
              onClick={() => setActiveTab('pagos_internet')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'pagos_internet' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Pagos Internet
            </button>
          )}
          {canAccessInstalaciones && (
            <button
              type="button"
              onClick={() => setActiveTab('instalaciones')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'instalaciones' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Instalaciones
            </button>
          )}
          {canAccessAlmacen && (
            <button
              type="button"
              onClick={() => setActiveTab('inventario')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'inventario' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Almacén
            </button>
          )}
          {canAccessCaja && (
            <button
              type="button"
              onClick={() => setActiveTab('caja')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'caja' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Caja
            </button>
          )}
          {canAccessReportes && (
            <button
              type="button"
              onClick={() => setActiveTab('reportes')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'reportes' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Reportes IA
            </button>
          )}
          {canAccessAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('operadores')}
              className={`hover:text-[#0d427c] hover:underline cursor-pointer whitespace-nowrap ${
                activeTab === 'operadores' ? 'font-bold text-[#0d427c]' : ''
              }`}
            >
              Operadores
            </button>
          )}
        </nav>

        {/* Right Store, Currency / BCV & Cloud Status */}
        <div className="flex items-center gap-3 text-[11px] shrink-0">
          <div className="hidden sm:flex items-center gap-1 text-slate-700">
            <Store className="w-3.5 h-3.5 text-[#155aa1]" />
            <span className="font-semibold">Red Suramerica, C.A. (REDSURCA)</span>
          </div>

          <span className="text-[#c5c2b4] hidden sm:inline">|</span>

          <button
            type="button"
            onClick={() => fetchLiveBCVRate()}
            disabled={isFetchingBCV}
            title="Sincronizar tasa BCV oficial en vivo"
            className="flex items-center gap-1 cursor-pointer hover:bg-[#e5e2d5] px-1.5 py-0.5 rounded-[2px] transition-colors"
          >
            <span className="text-slate-600">BCV:</span>
            <span className="px-1.5 py-0.2 bg-[#e8eef7] border border-[#b6c7e2] text-[#0d427c] font-mono font-bold rounded-[2px]">
              {exchangeRate.toFixed(2)} Bs/$
            </span>
            <RefreshCw className={`w-3 h-3 text-[#155aa1] ${isFetchingBCV ? 'animate-spin' : ''}`} />
          </button>

          <span className="text-[#c5c2b4]">|</span>

          <button
            type="button"
            onClick={() => refreshFromCloud()}
            disabled={isSyncing}
            title={
              lastSyncTime
                ? `Última sincronización nube: ${lastSyncTime}. Clic para actualizar.`
                : 'Sincronizar cambios desde la nube'
            }
            className="flex items-center gap-1 text-[#15803d] font-semibold cursor-pointer hover:underline"
          >
            <Wifi className={`w-3.5 h-3.5 ${isSyncing ? 'animate-pulse text-[#155aa1]' : 'text-[#16a34a]'}`} />
            <span>{isSyncing ? 'Sincronizando...' : 'En Línea'}</span>
          </button>

          <button
            type="button"
            onClick={() => setUiMode('modern')}
            title="Activar Pantalla Moderna Oscura"
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#2b2e3b] hover:bg-[#1c1f2b] text-white border border-[#181920] rounded-[3px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <LayoutDashboard className="w-3 h-3 text-[#a9b0f7]" />
            <span>Vista Moderna</span>
          </button>

          <button
            type="button"
            onClick={logout}
            title="Cerrar Sesión"
            className="hidden md:inline-flex items-center gap-1 text-slate-600 hover:text-red-700 border-l border-[#c5c2b4] pl-2 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      {/* 3. TIER 3: RAISED 3D BEVEL MODULE TOOLBAR WITH [F2]–[F8] KEYCAPS */}
      <div className="bg-[#ece9d8] border-b border-[#b9b5a6] px-2.5 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 flex-nowrap">
          {canAccessCompras && (
            <button
              type="button"
              onClick={() => setActiveTab('mercancia')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'mercancia' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Agregar Mercancía (Compras)</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F3
              </span>
            </button>
          )}

          {canAccessVentas && (
            <button
              type="button"
              onClick={() => setActiveTab('ventas')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'ventas' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Ventas y Facturación (TPV)</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F2
              </span>
            </button>
          )}

          {canAccessPagosInternet && (
            <button
              type="button"
              onClick={() => setActiveTab('pagos_internet')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'pagos_internet' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Pagos Internet</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F10
              </span>
            </button>
          )}

          {canAccessInstalaciones && (
            <button
              type="button"
              onClick={() => setActiveTab('instalaciones')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'instalaciones' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Instalaciones</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F11
              </span>
            </button>
          )}

          {canAccessAlmacen && (
            <button
              type="button"
              onClick={() => setActiveTab('inventario')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'inventario' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <Boxes className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Almacén &amp; Inventario</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F4
              </span>
            </button>
          )}

          {canAccessCaja && (
            <button
              type="button"
              onClick={() => setActiveTab('caja')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'caja' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Cuadre de Caja</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F5
              </span>
            </button>
          )}

          {canAccessReportes && (
            <button
              type="button"
              onClick={() => setActiveTab('reportes')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'reportes' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Reportes IA</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F7
              </span>
            </button>
          )}

          {canAccessAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('operadores')}
              className={`px-2.5 py-1.5 rounded-[2px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'operadores' ? 'tpv-btn-active font-bold' : 'tpv-btn-bevel'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Operadores</span>
              <span className="px-1 py-0.2 text-[9px] font-mono bg-[#f4f3ee] border border-[#bdb9ab] rounded-[2px] text-slate-600">
                F8
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
