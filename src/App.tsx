/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { CashRegisterView } from './components/CashRegisterView';
import { Header } from './components/Header';
import { InstalacionCampoMobileView } from './components/InstalacionCampoMobileView';
import { InstalacionesView } from './components/InstalacionesView';
import { InventoryView } from './components/InventoryView';
import { LoginView } from './components/LoginView';
import { MerchandiseView } from './components/MerchandiseView';
import { ModernDashboardView } from './components/ModernDashboardView';
import { ModernShell } from './components/ModernShell';
import { EntryModal } from './components/MovementModals';
import { PagosInternetView } from './components/PagosInternetView';
import { ReportsView } from './components/ReportsView';
import { SalesView } from './components/SalesView';
import { UsersManagementView } from './components/UsersManagementView';
import { InventoryProvider, useInventory } from './context/InventoryContext';

const MainApp: React.FC = () => {
  const { activeTab, setActiveTab, currentUser, uiMode } = useInventory();

  // Movement modal (only Entry is allowed manually; Exits happen strictly via Sales & Invoicing)
  const [isEntryOpen, setIsEntryOpen] = useState(false);

  const isFieldTechnician = Boolean(
    currentUser &&
      (currentUser.role === 'tecnico' || currentUser.username.toLowerCase() === 'tecnico')
  );

  // Global F2-F8 keyboard shortcuts matching desktop toolbar badges
  useEffect(() => {
    if (!currentUser || isFieldTechnician) return;
    const role = currentUser.role;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' && (role === 'admin' || role === 'cajero' || role === 'almacen')) {
        e.preventDefault();
        setActiveTab('ventas');
      } else if (e.key === 'F3' && (role === 'admin' || role === 'almacen')) {
        e.preventDefault();
        setActiveTab('mercancia');
      } else if (e.key === 'F4' && (role === 'admin' || role === 'almacen')) {
        e.preventDefault();
        setActiveTab('inventario');
      } else if (e.key === 'F5' && (role === 'admin' || role === 'cajero')) {
        e.preventDefault();
        setActiveTab('caja');
      } else if (e.key === 'F7' && (role === 'admin' || role === 'cajero' || role === 'almacen')) {
        e.preventDefault();
        setActiveTab('reportes');
      } else if (e.key === 'F8' && role === 'admin') {
        e.preventDefault();
        setActiveTab('operadores');
      } else if (
        e.key === 'F10' &&
        (role === 'admin' ||
          role === 'cajero' ||
          role === 'almacen' ||
          currentUser.username.toLowerCase() === 'caja' ||
          currentUser.username.toLowerCase() === 'caka')
      ) {
        e.preventDefault();
        setActiveTab('pagos_internet');
      } else if (e.key === 'F11') {
        e.preventDefault();
        setActiveTab('instalaciones');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser, isFieldTechnician, setActiveTab]);

  // If operator is not logged in, show login view
  if (!currentUser) {
    return <LoginView />;
  }

  // Exclusive mobile-first field installation module for technician accounts
  if (isFieldTechnician) {
    return <InstalacionCampoMobileView />;
  }

  const activeModuleContent = (
    <>
      {activeTab === 'inicio' && <ModernDashboardView />}

      {activeTab === 'caja' && <CashRegisterView />}

      {activeTab === 'ventas' && <SalesView />}

      {activeTab === 'pagos_internet' && <PagosInternetView />}

      {activeTab === 'instalaciones' && <InstalacionesView />}

      {activeTab === 'inventario' && (
        <InventoryView onOpenEntry={() => setIsEntryOpen(true)} />
      )}

      {activeTab === 'mercancia' && <MerchandiseView />}

      {activeTab === 'reportes' && <ReportsView />}

      {activeTab === 'operadores' && <UsersManagementView />}
    </>
  );

  // MODERN DARK DASHBOARD MODE (Reversible with 1 click back to Classic TPV)
  if (uiMode === 'modern') {
    return (
      <>
        <ModernShell>{activeModuleContent}</ModernShell>
        <div className="modern-module-scope">
          <EntryModal
            isOpen={isEntryOpen}
            onClose={() => setIsEntryOpen(false)}
          />
        </div>
      </>
    );
  }

  // CLASSIC WINDOWS TPV MODE (100% Original untouched appearance)
  return (
    <div className="min-h-screen bg-[#ece9d8] text-[#0f172a] flex flex-col selection:bg-blue-600/20 selection:text-blue-900">
      {/* 3-Tier Windows Desktop TPV Header & Toolbar */}
      <Header />

      {/* Main Administrative Viewport */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-2.5 sm:px-4 py-3">
        {activeModuleContent}
      </main>

      {/* Global Modals */}
      <EntryModal
        isOpen={isEntryOpen}
        onClose={() => setIsEntryOpen(false)}
      />

      {/* Persistent Desktop Status Bar (Exact match to Screenshots 1, 3, 4) */}
      <footer className="sticky bottom-0 z-30 bg-[#ece9d8] border-t border-[#bdb9aa] text-[#334155] px-3 py-1 text-[11px] select-none">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1e293b]">
              <span className="w-2 h-2 rounded-full bg-[#16a34a] inline-block" />
              Listo
            </span>
            <span className="text-[#b5b1a2]">|</span>
            <span>
              Tienda: <strong className="text-[#0f172a]">Red Suramerica, C.A. (REDSURCA)</strong>
            </span>
            <span className="text-[#b5b1a2]">|</span>
            <span>
              Operador:{' '}
              <strong className="text-[#0f172a] font-mono">
                {currentUser.name} (Caja 01)
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3 text-[10px] font-mono text-slate-600">
            <span className="hidden lg:inline">
              Atajos: [F2] Ventas y Clientes · [F3] Compras y Proveedores · [F4] Almacén · [F5] Caja · [F7] Reportes · [F8] Operadores · [F10] Pagos Internet · [F11] Instalaciones
            </span>
            <span className="text-[#b5b1a2] hidden lg:inline">|</span>
            <span className="font-bold text-slate-700 tracking-wider">CAPS | NUM | SCROLL</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <InventoryProvider>
      <MainApp />
    </InventoryProvider>
  );
}
