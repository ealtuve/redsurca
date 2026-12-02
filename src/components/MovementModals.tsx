import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  QrCode,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

// ==========================================
// MODAL DE REGISTRO DE ENTRADA (INGRESO)
// ==========================================
interface EntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProductId?: string;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  onClose,
  defaultProductId,
}) => {
  const { products, suppliers, registerEntry } = useInventory();

  const [productId, setProductId] = useState<string>(defaultProductId || products[0]?.id || '');
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [invoiceOrDoc, setInvoiceOrDoc] = useState<string>('');
  const [regularQuantity, setRegularQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [ontRows, setOntRows] = useState<Array<{ serialNumber: string; macAddress: string }>>([
    { serialNumber: '', macAddress: '' },
  ]);
  const [batchSerialsText, setBatchSerialsText] = useState('');
  const [isBatchMode, setIsBatchMode] = useState(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId]
  );

  if (!isOpen) return null;

  const handleAddOntRow = () => {
    setOntRows([...ontRows, { serialNumber: '', macAddress: '' }]);
  };

  const handleRemoveOntRow = (index: number) => {
    if (ontRows.length > 1) {
      setOntRows(ontRows.filter((_, i) => i !== index));
    }
  };

  const handleUpdateOntRow = (index: number, field: 'serialNumber' | 'macAddress', value: string) => {
    const updated = [...ontRows];
    updated[index] = { ...updated[index], [field]: value };
    setOntRows(updated);
  };

  const handleApplyBatchText = () => {
    const lines = batchSerialsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const parsed: Array<{ serialNumber: string; macAddress: string }> = [];
    lines.forEach((line) => {
      const parts = line.split(/[,;\t|]+|\s+/).filter(Boolean);
      const sn = parts[0]?.trim().toUpperCase().slice(0, 64) || '';
      const mac = parts[1]?.trim().toUpperCase() || '';
      if (sn) {
        parsed.push({ serialNumber: sn, macAddress: mac });
      }
    });

    if (parsed.length > 0) {
      setOntRows(parsed);
      setIsBatchMode(false);
      setBatchSerialsText('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedProduct) {
      setErrorMsg('Selecciona una mercancía válida.');
      return;
    }

    if (!invoiceOrDoc.trim()) {
      setErrorMsg('Debes ingresar el número de factura, remisión o guía de entrada.');
      return;
    }

    if (selectedProduct.isONT) {
      const validRows = ontRows
        .map((r) => ({
          serialNumber: r.serialNumber.trim().toUpperCase(),
          macAddress: r.macAddress.trim().toUpperCase(),
        }))
        .filter((r) => r.serialNumber.length > 0);

      if (validRows.length === 0) {
        setErrorMsg('Debes ingresar al menos un número de serie (S/N) para la ONT.');
        return;
      }

      registerEntry({
        productId: selectedProduct.id,
        supplierId,
        invoiceOrDoc: invoiceOrDoc.trim(),
        quantity: validRows.length,
        serials: validRows,
        notes: notes.trim(),
      });
    } else {
      if (regularQuantity <= 0) {
        setErrorMsg('La cantidad debe ser mayor a 0.');
        return;
      }

      registerEntry({
        productId: selectedProduct.id,
        supplierId,
        invoiceOrDoc: invoiceOrDoc.trim(),
        quantity: Number(regularQuantity),
        notes: notes.trim(),
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl my-8 text-slate-900 shadow-2xl overflow-hidden">
        <div className="tpv-titlebar flex items-center justify-between px-3 py-1.5 text-xs font-bold">
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="w-4 h-4 text-emerald-300" />
            <span>Registrar Entrada de Mercancía / Seriales S/N - Red Suramerica, C.A. (REDSURCA)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              Mercancía / Producto que ingresa *
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.isONT ? 'ONT' : p.unit}] {p.name} — Stock actual: {p.stock}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">Proveedor</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                N° Factura / Guía / Remisión *
              </label>
              <input
                type="text"
                value={invoiceOrDoc}
                onChange={(e) => setInvoiceOrDoc(e.target.value)}
                placeholder="Ej. FACT-2026-9912"
                className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                required
              />
            </div>
          </div>

          {selectedProduct?.isONT ? (
            <div className="tpv-groupbox pt-3 pb-2.5 px-3 space-y-2.5">
              <span className="tpv-groupbox-title">Registro de Seriales (S/N) y MAC</span>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <QrCode className="w-4 h-4 text-[#0b3c75]" />
                  <span>
                    Total a ingresar:{' '}
                    <strong className="font-mono text-[#15803d]">
                      {ontRows.filter((r) => r.serialNumber.trim()).length} ONTs
                    </strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBatchMode(!isBatchMode)}
                    className="tpv-btn-bevel px-2.5 py-1 font-semibold text-[#0b3c75] cursor-pointer"
                  >
                    {isBatchMode ? 'Modo Fila' : 'Pegar Lista Masiva'}
                  </button>
                  {!isBatchMode && (
                    <button
                      type="button"
                      onClick={handleAddOntRow}
                      className="tpv-btn-primary px-2.5 py-1 font-bold cursor-pointer"
                    >
                      + Otra ONT
                    </button>
                  )}
                </div>
              </div>

              {isBatchMode ? (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={batchSerialsText}
                    onChange={(e) => setBatchSerialsText(e.target.value)}
                    placeholder="SERIAL[,MAC opcional] (uno por línea)"
                    className="w-full bg-white border border-[#94a3b8] p-2 font-mono"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsBatchMode(false)}
                      className="tpv-btn-bevel px-3 py-1 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyBatchText}
                      className="tpv-btn-primary px-3 py-1 font-bold cursor-pointer"
                    >
                      Cargar Lista
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {ontRows.map((row, idx) => (
                    <div key={idx} className="tpv-row-yellow flex items-center gap-2 p-1.5 border border-[#cbd5e1]">
                      <span className="font-mono text-slate-600 w-6 text-right font-bold">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={row.serialNumber}
                        onChange={(e) => handleUpdateOntRow(idx, 'serialNumber', e.target.value)}
                        placeholder="Número de Serie (S/N)"
                        className="flex-1 bg-white border border-[#94a3b8] px-2 py-1 font-mono uppercase"
                        required={idx === 0}
                      />
                      <input
                        type="text"
                        value={row.macAddress}
                        onChange={(e) => handleUpdateOntRow(idx, 'macAddress', e.target.value)}
                        placeholder="MAC (opcional) ej. 74:B5:7E:..."
                        className="flex-1 bg-white border border-[#94a3b8] px-2 py-1 font-mono uppercase"
                      />
                      {ontRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOntRow(idx)}
                          className="text-[#b91c1c] font-bold px-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Cantidad a Ingresar ({selectedProduct?.unit}) *
              </label>
              <input
                type="number"
                min="1"
                value={regularQuantity}
                onChange={(e) => setRegularQuantity(parseInt(e.target.value) || 1)}
                className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono font-bold"
                required
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Observaciones</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas de recepción en almacén"
              className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
            />
          </div>

          {errorMsg && (
            <div className="p-2 bg-[#fee2e2] border border-[#fca5a5] flex items-center gap-2 text-[#991b1b] font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
            <button
              type="button"
              onClick={onClose}
              className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
              Registrar Entrada y Aumentar Stock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

