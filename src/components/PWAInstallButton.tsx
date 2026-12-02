import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  /** 'compact' for header bars, 'banner' for prominent mobile install card */
  variant?: 'compact' | 'banner';
  /** When true, always shows the button (with manual browser guide fallback if prompt not yet fired) */
  alwaysShowManualFallback?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  alwaysShowManualFallback = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress automatically when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const shouldRender = isInstallable || isIOS || alwaysShowManualFallback;
  if (!shouldRender) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'banner' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#636be8]/20 hover:bg-[#636be8]/30 border border-[#636be8]/45 text-white flex items-center justify-between gap-3 transition active:scale-[0.99] cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#636be8] flex items-center justify-center shrink-0 shadow-sm">
              <Smartphone className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-bold text-white truncate">
                Instalar REDSURCA Campo en este teléfono
              </div>
              <div className="text-[11px] text-[#bfc4ff] truncate">
                {isInstallable
                  ? 'Toca aquí para agregar el ícono directo'
                  : isIOS
                  ? 'Ver pasos rápidos para iPhone / iPad'
                  : 'Agregar acceso directo a la pantalla de inicio'}
              </div>
            </div>
          </div>
          <Download className="w-4.5 h-4.5 text-[#bfc4ff] shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          title="Instalar App en el teléfono"
          className="min-h-[44px] px-3 rounded-xl bg-[#636be8] hover:bg-[#555de0] active:scale-95 transition text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-[#636be8]/30 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span className="hidden xs:inline sm:inline">Instalar</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#242736] border border-white/15 p-5 shadow-2xl text-white space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#636be8] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white leading-tight">
                    {isIOS ? 'Instalar en iPhone / iPad' : 'Instalar App en Android'}
                  </h3>
                  <p className="text-[11px] text-[#a0a6bd]">REDSURCA · Técnico en Campo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-[#cfd4e6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-[#dce0ee] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Abre este enlace en <strong>Safari</strong> y toca el botón{' '}
                    <strong className="inline-flex items-center gap-1 text-white">
                      Compartir <Share className="w-3.5 h-3.5 text-[#8d94f5]" />
                    </strong>{' '}
                    en la barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Desliza hacia abajo y toca <strong>«Añadir a pantalla de inicio»</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Toca <strong>«Añadir»</strong>. El ícono <strong>REDSURCA</strong> abrirá
                    directamente el módulo de campo.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-[#dce0ee] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Abre este enlace en <strong>Google Chrome</strong> en tu teléfono Android.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Toca el menú{' '}
                    <strong className="inline-flex items-center gap-0.5 text-white">
                      <MoreVertical className="w-3.5 h-3.5 text-[#8d94f5]" /> (3 puntos)
                    </strong>{' '}
                    en la esquina superior derecha.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#636be8]/25 text-[#bfc4ff] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Selecciona <strong>«Instalar aplicación»</strong> o{' '}
                    <strong>«Añadir a pantalla de inicio»</strong> y confirma.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#636be8] hover:bg-[#555de0] text-white text-xs font-bold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-bold text-[#181920] shadow-xl">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Sin conexión — Mostrando órdenes guardadas en el teléfono.</span>
    </div>
  );
};
