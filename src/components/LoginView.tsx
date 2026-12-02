import React, { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  KeyRound,
  LayoutDashboard,
  Lock,
  RotateCcw,
  Shield,
  User,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { isFieldPortalUrl } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

export const LoginView: React.FC = () => {
  const { login, isCloudSynced, isSyncing, uiMode, setUiMode } = useInventory();
  const isCampoPortal = isFieldPortalUrl();
  const [username, setUsername] = useState(() => (isCampoPortal ? 'tecnico' : ''));
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError('Por favor ingresa usuario y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(username, password);
      if (!res.success) {
        setError(res.error || 'Credenciales inválidas.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dedicated mobile-first login screen when opened via direct field link (/?modo=campo) or installed PWA
  if (isCampoPortal) {
    return (
      <div className="min-h-screen bg-[#181920] text-slate-100 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-[420px] bg-[#262936] border border-white/10 rounded-[22px] p-6 shadow-2xl space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#636be8] flex items-center justify-center text-white shadow-md shadow-[#636be8]/30">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-[17px] font-extrabold text-white tracking-tight leading-tight">
                  REDSURCA <span className="text-[#8d94f5]">· Campo</span>
                </h1>
                <p className="text-[12px] text-[#9ea3b5]">Instalaciones en Campo</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                isCloudSynced
                  ? 'bg-[#8cd965]/15 text-[#9ce876]'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{isSyncing ? 'Sincronizando...' : isCloudSynced ? 'En Línea' : 'Local'}</span>
            </span>
          </div>

          {/* In-App Install Banner (hidden automatically once installed in standalone mode) */}
          <PWAInstallButton variant="banner" alwaysShowManualFallback />

          <div className="border-t border-white/10 pt-4">
            <h2 className="text-[15px] font-bold text-white mb-1">
              Acceso Técnico en Campo
            </h2>
            <p className="text-[12px] text-[#9ea3b5]">
              Ingresa tu clave para abrir tus órdenes de instalación. Tu sesión quedará guardada en este teléfono.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[#eb6767]/15 border border-[#eb6767]/40 flex items-center gap-2 text-[12.5px] text-[#ff9494] font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-[#cbd5e1] mb-1.5">
                Usuario Técnico
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8d95ae]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="tecnico"
                  className="w-full min-h-[48px] bg-[#1c1f2b] border border-white/15 focus:border-[#636be8] rounded-xl pl-10 pr-3.5 py-2.5 text-[16px] text-white placeholder:text-[#6e7691] font-mono focus:outline-none transition-colors"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#cbd5e1] mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8d95ae]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  className="w-full min-h-[48px] bg-[#1c1f2b] border border-white/15 focus:border-[#636be8] rounded-xl pl-10 pr-3.5 py-2.5 text-[16px] text-white placeholder:text-[#6e7691] font-mono focus:outline-none transition-colors"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[50px] bg-[#636be8] hover:bg-[#555de0] active:scale-[0.99] text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-[14px] shadow-lg shadow-[#636be8]/25 transition cursor-pointer disabled:opacity-60"
            >
              <Shield className="w-4.5 h-4.5" />
              <span>{isSubmitting ? 'Ingresando...' : 'Abrir Instalaciones en Campo'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 text-center text-[11px] text-[#8d95ae]">
            Red Suramerica, C.A. (REDSURCA) · Módulo Exclusivo Móvil
          </div>
        </div>
      </div>
    );
  }

  if (uiMode === 'modern') {
    return (
      <div className="min-h-screen bg-[#181920] text-slate-100 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-[420px] bg-[#2b2e3b] border border-[#3a3f52] rounded-[22px] p-6 sm:p-7 shadow-2xl space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#636be8] flex items-center justify-center text-white shadow-sm">
                <Wifi className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-[17px] font-extrabold text-white tracking-tight leading-tight">
                  REDSURCA
                </h1>
                <p className="text-[12px] text-[#949cb8]">Red Suramerica, C.A.</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                isCloudSynced
                  ? 'bg-[#8cd965]/15 text-[#9ce876]'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{isSyncing ? 'Sincronizando...' : isCloudSynced ? 'En Línea' : 'Local'}</span>
            </span>
          </div>

          <div className="border-t border-[#3a3f52] pt-5">
            <h2 className="text-[15px] font-bold text-white mb-1">
              Acceso de Operadores
            </h2>
            <p className="text-[12.5px] text-[#8d95ae]">
              Ingresa tus credenciales para abrir el panel de gestión comercial y red.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[#eb6767]/15 border border-[#eb6767]/40 flex items-center gap-2 text-[12.5px] text-[#ff9494] font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-[#cbd5e1] mb-1.5">
                Nombre de Usuario
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8d95ae]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. admin, caja, tecnico"
                  className="w-full min-h-[46px] bg-[#222531] border border-[#3e4358] focus:border-[#636be8] rounded-xl pl-10 pr-3.5 py-2.5 text-[16px] sm:text-[14px] text-white placeholder:text-[#6e7691] font-mono focus:outline-none transition-colors"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#cbd5e1] mb-1.5">
                Contraseña de Acceso
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8d95ae]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] bg-[#222531] border border-[#3e4358] focus:border-[#636be8] rounded-xl pl-10 pr-3.5 py-2.5 text-[16px] sm:text-[14px] text-white placeholder:text-[#6e7691] font-mono focus:outline-none transition-colors"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] bg-[#636be8] hover:bg-[#555de0] text-white font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-[14px] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Shield className="w-4 h-4" />
              <span>{isSubmitting ? 'Verificando acceso...' : 'Ingresar al Sistema'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#3a3f52] flex items-center justify-between gap-2 text-[11.5px] text-[#8d95ae]">
            <span className="font-mono">Caja 01 Principal</span>
            <button
              type="button"
              onClick={() => setUiMode('classic')}
              className="inline-flex items-center gap-1.5 text-[#a9b0f7] hover:text-white font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Usar Vista Clásica</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b3c75] via-[#155aa1] to-[#1e6ec0] flex flex-col justify-center items-center p-4 font-sans">
      <div className="w-full max-w-md bg-[#ece9d8] border-2 border-[#0b3c75] shadow-2xl overflow-hidden">
        {/* Windows Titlebar */}
        <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-white text-[#0b3c75] font-black text-[11px] flex items-center justify-center rounded-xs">
              $
            </span>
            <span>Sistema de Gestión Comercial & TPV Profesional - [RED SURAMERICA, C.A. · REDSURCA]</span>
          </div>
          <span className="text-[10px] text-sky-200 font-normal">Acceso Seguro</span>
        </div>

        {/* Window Body */}
        <div className="p-5 space-y-4 text-xs text-slate-900">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#c8c3b4]">
            <span className="font-bold text-[#0b3c75] flex items-center gap-1.5 text-sm">
              <Lock className="w-4 h-4" />
              <span>Control de Acceso de Operadores</span>
            </span>
            <span
              className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 border ${
                isCloudSynced
                  ? 'text-[#15803d] bg-[#dcfce7] border-[#86efac]'
                  : 'text-[#92400e] bg-[#fef3c7] border-[#fcd34d]'
              }`}
            >
              <Cloud className="w-3 h-3" />
              <span>{isSyncing ? 'Sincronizando...' : isCloudSynced ? 'En Línea' : 'Modo Local'}</span>
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="p-2.5 bg-[#fee2e2] border border-[#fca5a5] flex items-center gap-2 text-xs text-[#991b1b] font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-800 mb-1">Nombre de Usuario:</label>
              <div className="relative">
                <User className="absolute left-2.5 top-2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. admin, caja, almacen"
                  className="w-full bg-[#fefce8] border border-[#94a3b8] pl-9 pr-3 py-1.5 text-sm text-slate-900 font-mono focus:outline-none focus:border-[#0b3c75]"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Contraseña de Acceso:</label>
              <div className="relative">
                <KeyRound className="absolute left-2.5 top-2 w-4 h-4 text-slate-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#fefce8] border border-[#94a3b8] pl-9 pr-3 py-1.5 text-sm text-slate-900 font-mono focus:outline-none focus:border-[#0b3c75]"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="tpv-btn-primary w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold cursor-pointer mt-2 disabled:opacity-60"
            >
              <Shield className="w-4 h-4" />
              <span>{isSubmitting ? 'Verificando acceso en la nube...' : 'Ingresar al Sistema TPV'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-[#c8c3b4] flex items-center justify-between text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5">
              <Wifi className={`w-3.5 h-3.5 ${isCloudSynced ? 'text-[#15803d]' : 'text-[#b45309]'}`} />
              <span>Base de datos centralizada Firestore</span>
            </span>
            <button
              type="button"
              onClick={() => setUiMode('modern')}
              className="inline-flex items-center gap-1 text-[#0b3c75] hover:underline font-bold cursor-pointer"
            >
              <LayoutDashboard className="w-3 h-3" />
              <span>Vista Moderna</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
