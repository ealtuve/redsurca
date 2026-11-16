import React, { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  KeyRound,
  Lock,
  Shield,
  User,
  Wifi,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

export const LoginView: React.FC = () => {
  const { login, isCloudSynced, isSyncing } = useInventory();
  const [username, setUsername] = useState('');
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b3c75] via-[#155aa1] to-[#1e6ec0] flex flex-col justify-center items-center p-4 font-sans">
      <div className="w-full max-w-md bg-[#ece9d8] border-2 border-[#0b3c75] shadow-2xl overflow-hidden">
        {/* Windows Titlebar */}
        <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-white text-[#0b3c75] font-black text-[11px] flex items-center justify-center rounded-xs">
              $
            </span>
            <span>Sistema de Gestión Comercial & TPV Profesional - [REDSURCA S.A.]</span>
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
            <span className="font-mono">Caja 01 Principal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
