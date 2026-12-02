import React from 'react';
import { Minus, Square, X } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

interface ErpWindowHeaderProps {
  title?: string;
  windowTitle?: string;
  icon?: React.ReactNode;
  subtitle?: string;
  menuItems?: string[];
  docBanner?: {
    type?: string;
    controlNo?: string;
    date?: string;
    station?: string;
  };
  statusBanner?: {
    docType?: string;
    controlNumber?: string;
    date?: string;
    station?: string;
  };
  documentBanner?: {
    tipo?: string;
    nroControl?: string;
    fecha?: string;
    estacion?: string;
  };
  onClose?: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  children?: React.ReactNode;
}

export const ErpWindowHeader: React.FC<ErpWindowHeaderProps> = ({
  title,
  windowTitle,
  icon,
  subtitle,
  menuItems = ['Archivo', 'Operaciones', 'Ver', 'Opciones', 'Ayuda'],
  docBanner,
  statusBanner,
  documentBanner,
  onClose,
  onMinimize,
  onMaximize,
  children,
}) => {
  const { uiMode } = useInventory();
  const displayTitle = title || windowTitle || 'Módulo del Sistema';
  const banner = docBanner || (statusBanner ? {
    type: statusBanner.docType,
    controlNo: statusBanner.controlNumber,
    date: statusBanner.date,
    station: statusBanner.station,
  } : documentBanner ? {
    type: documentBanner.tipo,
    controlNo: documentBanner.nroControl,
    date: documentBanner.fecha,
    station: documentBanner.estacion,
  } : undefined);

  if (uiMode === 'modern') {
    return (
      <div className="bg-[#2b2e3b] border border-[#363a4b] rounded-[18px] px-4 py-3.5 mb-3 select-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <span className="w-9 h-9 rounded-xl bg-[#636be8]/20 border border-[#636be8]/40 text-[#a9b0f7] flex items-center justify-center shrink-0">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16px] font-bold text-white tracking-tight truncate">
                {displayTitle}
              </h1>
              {subtitle && (
                <p className="text-[12px] text-[#8d95ae] truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {banner && (
              <div className="flex items-center gap-2.5 flex-wrap text-[11px] font-mono bg-[#222531] border border-[#3a3f52] rounded-xl px-3 py-1.5 text-[#cbd5e1]">
                {banner.type && (
                  <span>
                    <span className="text-[#8d95ae]">TIPO:</span>{' '}
                    <strong className="text-white">{banner.type}</strong>
                  </span>
                )}
                {banner.controlNo && (
                  <span>
                    <span className="text-[#8d95ae]">CONTROL:</span>{' '}
                    <strong className="text-[#a9b0f7]">{banner.controlNo}</strong>
                  </span>
                )}
                {banner.date && (
                  <span>
                    <span className="text-[#8d95ae]">FECHA:</span>{' '}
                    <strong className="text-white">{banner.date}</strong>
                  </span>
                )}
                {banner.station && (
                  <span className="text-[#8cd965] font-semibold">{banner.station}</span>
                )}
              </div>
            )}
            {children && <div className="flex items-center gap-2">{children}</div>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-[#004d80] rounded-t-lg overflow-hidden shadow-sm bg-white select-none">
      {/* 1. Classic Windows Window Title Bar */}
      <div className="bg-gradient-to-r from-[#005596] via-[#0066b2] to-[#0074ba] text-white px-3 py-1.5 flex items-center justify-between text-xs font-semibold shadow-xs">
        <div className="flex items-center gap-2">
          {icon && <span className="text-white drop-shadow-xs">{icon}</span>}
          <span className="tracking-wide text-white drop-shadow-xs font-bold">{displayTitle}</span>
          {subtitle && (
            <span className="text-sky-200 text-[11px] font-normal border-l border-sky-400/40 pl-2 ml-1">
              {subtitle}
            </span>
          )}
        </div>

        {/* Windows 3-button control group */}
        <div className="flex items-center gap-1 -mr-1">
          <button
            type="button"
            onClick={onMinimize}
            title="Minimizar ventana"
            className="w-5 h-4 flex items-center justify-center hover:bg-white/20 active:bg-white/30 rounded-xs text-white/90 cursor-pointer"
          >
            <Minus className="w-3 h-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={onMaximize}
            title="Maximizar / Restaurar"
            className="w-5 h-4 flex items-center justify-center hover:bg-white/20 active:bg-white/30 rounded-xs text-white/90 cursor-pointer"
          >
            <Square className="w-2.5 h-2.5 stroke-[2]" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar módulo"
            className="w-6 h-4 flex items-center justify-center hover:bg-red-600 active:bg-red-700 rounded-xs text-white cursor-pointer ml-0.5"
          >
            <X className="w-3 h-3 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* 2. Classic ERP Menu Bar (Image 3 style: "Editar | Opciones") */}
      {menuItems && menuItems.length > 0 && (
        <div className="bg-[#f0f2f5] border-b border-[#cbd5e1] px-3 py-1 flex items-center gap-4 text-[11px] text-[#334155]">
          {menuItems.map((item, index) => (
            <span
              key={index}
              className="hover:text-[#005596] hover:underline cursor-pointer select-none font-medium"
            >
              {item}
            </span>
          ))}
          {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
        </div>
      )}

      {/* 3. Upper Status / Document Banner (Exact replica of Image 3 top blue banner) */}
      {banner && (
        <div className="bg-[#0074ba] text-white px-4 py-2 border-b border-[#005d96] flex flex-wrap items-center justify-between gap-3 text-xs font-mono shadow-inner">
          <div className="flex items-center gap-4 flex-wrap">
            {banner.type && (
              <span className="font-bold tracking-wider">
                TIPO: <span className="text-sky-200">{banner.type}</span>
              </span>
            )}
            {banner.controlNo && (
              <>
                <span className="text-sky-300/60">|</span>
                <span className="font-bold">
                  NRO. CONTROL: <span className="text-white bg-blue-900/60 px-1.5 py-0.5 rounded border border-blue-400/40">{banner.controlNo}</span>
                </span>
              </>
            )}
            {banner.date && (
              <>
                <span className="text-sky-300/60">|</span>
                <span>
                  FECHA: <span className="text-white font-semibold">{banner.date}</span>
                </span>
              </>
            )}
          </div>
          {banner.station && (
            <div className="text-[11px] text-sky-100 bg-blue-900/50 px-2 py-0.5 rounded border border-blue-400/30">
              {banner.station}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
