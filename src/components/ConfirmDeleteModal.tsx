import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Trash2 } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  warningTitle?: string;
  description: React.ReactNode;
  details?: React.ReactNode;
  secondWarningQuestion?: string;
  secondWarningNote?: string;
  firstConfirmLabel?: string;
  finalConfirmLabel?: string;
  isLoading?: boolean;
  loadingLabel?: string;
  blockedReason?: string | null;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * Modal reutilizable de doble advertencia para toda acción de eliminación.
 * Paso 1: Muestra advertencia inicial y detalles del elemento a eliminar.
 * Paso 2: Segunda advertencia explícita "¿Está seguro de eliminar?" antes de ejecutar.
 */
export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title,
  warningTitle = 'Advertencia de Eliminación',
  description,
  details,
  secondWarningQuestion = '¿Está seguro de eliminar este registro?',
  secondWarningNote = 'Segunda advertencia: esta acción eliminará los datos de forma permanente y no se podrá deshacer.',
  firstConfirmLabel = 'Continuar y Eliminar',
  finalConfirmLabel = 'Sí, Estoy Seguro de Eliminar',
  isLoading = false,
  loadingLabel = 'Eliminando...',
  blockedReason = null,
  onCancel,
  onConfirm,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isBlocked = Boolean(blockedReason);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
      <div
        className={`bg-[#ece9d8] border-2 w-full max-w-md shadow-2xl overflow-hidden ${
          step === 2 ? 'border-[#b91c1c]' : 'border-[#0b3c75]'
        }`}
      >
        <div
          className={`px-3 py-2 flex items-center justify-between text-xs font-bold text-white ${
            step === 2 ? 'bg-[#b91c1c]' : 'tpv-titlebar'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {step === 2 ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {step === 2 ? `Segunda Advertencia — ${title}` : title}
            </span>
          </span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              setStep(1);
              onCancel();
            }}
            className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs text-slate-900">
          {isBlocked ? (
            <div className="flex items-start gap-2.5 p-3 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-sm">Eliminación bloqueada</div>
                <p className="text-[11px]">{blockedReason}</p>
              </div>
            </div>
          ) : step === 1 ? (
            <div className="flex items-start gap-2.5 p-3 bg-[#fef3c7] border border-[#d97706] text-[#78350f]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#b45309]" />
              <div className="space-y-1">
                <div className="font-bold text-sm">{warningTitle}</div>
                <div className="text-[11px] leading-relaxed">{description}</div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 p-3 bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b]">
              <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5 text-[#dc2626]" />
              <div className="space-y-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-[#b91c1c]">
                  Segunda Advertencia (Confirmación Final)
                </div>
                <div className="font-extrabold text-sm text-[#7f1d1d]">
                  {secondWarningQuestion}
                </div>
                <p className="text-[11px] leading-relaxed text-[#991b1b]">
                  {secondWarningNote}
                </p>
              </div>
            </div>
          )}

          {details && (
            <div className="p-2.5 bg-white border border-[#94a3b8] space-y-1">
              {details}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
            {step === 2 && !isBlocked && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setStep(1)}
                className="tpv-btn-bevel px-3 py-1.5 font-semibold cursor-pointer disabled:opacity-50"
              >
                Volver
              </button>
            )}
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setStep(1);
                onCancel();
              }}
              className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>

            {!isBlocked && step === 1 && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setStep(2)}
                className="px-4 py-1.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-[#991b1b] font-bold cursor-pointer disabled:opacity-50"
              >
                {firstConfirmLabel}
              </button>
            )}

            {!isBlocked && step === 2 && (
              <button
                type="button"
                disabled={isLoading}
                onClick={async () => {
                  await onConfirm();
                }}
                className="px-4 py-1.5 bg-[#991b1b] hover:bg-[#7f1d1d] text-white border border-[#7f1d1d] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isLoading ? loadingLabel : finalConfirmLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
