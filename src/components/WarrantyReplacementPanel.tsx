import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  Package,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  DefectCategory,
  ONTUnit,
  Product,
  SaleInvoice,
  SaleItem,
  WarrantyActionType,
  WarrantyReturn,
} from '../types/inventory';
import { matchesSearchQuery } from '../utils/searchMatch';

interface WarrantyReplacementPanelProps {
  preselectedInvoiceId?: string | null;
  onClearPreselectedInvoice?: () => void;
  onBackToPos: () => void;
}

export const WarrantyReplacementPanel: React.FC<WarrantyReplacementPanelProps> = ({
  preselectedInvoiceId,
  onClearPreselectedInvoice,
  onBackToPos,
}) => {
  const {
    sales,
    products,
    getAvailableONTs,
    warrantyReturns,
    registerWarrantyReturn,
    defectCategories,
    addDefectCategory,
    getDefectCategoryLabel,
  } = useInventory();

  // Step 1: Invoice Lookup
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<SaleInvoice | null>(null);

  // Step 2: Selected returned item & serials/qty
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [returnedQty, setReturnedQty] = useState<number>(1);
  const [selectedReturnedSerials, setSelectedReturnedSerials] = useState<
    Array<{ serialNumber: string; macAddress: string; unitId?: string }>
  >([]);

  // Step 3: Action type, Defect category & Damage note
  const [actionType, setActionType] = useState<WarrantyActionType>('REEMPLAZO');
  const [defectCategory, setDefectCategory] = useState<DefectCategory>('SIN_SENAL_OPTICA_LOS');
  const [damageNote, setDamageNote] = useState('');
  const [isAddingDefectCat, setIsAddingDefectCat] = useState(false);
  const [newDefectCatLabel, setNewDefectCatLabel] = useState('');

  // Step 4: Replacement product & serials
  const [replacementProductId, setReplacementProductId] = useState<string>('');
  const [replacementQty, setReplacementQty] = useState<number>(1);
  const [replacementSerialSearch, setReplacementSerialSearch] = useState('');
  const [selectedReplacementUnitIds, setSelectedReplacementUnitIds] = useState<string[]>([]);

  // Feedback & Receipt Modal
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [printedReceipt, setPrintedReceipt] = useState<WarrantyReturn | null>(null);

  // Sync preselected invoice when jumped from Historial
  useEffect(() => {
    if (preselectedInvoiceId) {
      const found = sales.find((s) => s.id === preselectedInvoiceId && s.status !== 'ANULADA');
      if (found) {
        handleSelectInvoice(found);
      }
      onClearPreselectedInvoice?.();
    }
  }, [preselectedInvoiceId, sales]);

  const activeInvoices = useMemo(
    () => sales.filter((s) => s.status !== 'ANULADA'),
    [sales]
  );

  const matchingInvoices = useMemo(() => {
    const q = invoiceSearch.trim();
    if (!q) return activeInvoices.slice(0, 15);
    return activeInvoices.filter((s) => {
      const itemFields: Array<string | undefined> = [];
      (s.items || []).forEach((it) => {
        itemFields.push(it.productName, it.sku, it.brand, it.model);
        (it.selectedSerials || []).forEach((sn) => {
          itemFields.push(sn.serialNumber, sn.macAddress);
        });
      });
      return matchesSearchQuery(q, [
        s.invoiceNumber,
        s.customer?.name,
        s.customer?.idDoc,
        s.customer?.phone,
        s.sellerName,
        ...itemFields,
      ]);
    });
  }, [activeInvoices, invoiceSearch]);

  const selectedReturnedItem: SaleItem | null = useMemo(() => {
    if (!selectedInvoice) return null;
    return selectedInvoice.items.find((it) => it.id === selectedItemId) || null;
  }, [selectedInvoice, selectedItemId]);

  const replacementProduct: Product | null = useMemo(() => {
    return products.find((p) => p.id === replacementProductId) || null;
  }, [products, replacementProductId]);

  const availableReplacementONTs: ONTUnit[] = useMemo(() => {
    if (!replacementProduct || !replacementProduct.isONT) return [];
    const list = getAvailableONTs(replacementProduct.id);
    const term = replacementSerialSearch.trim().toLowerCase();
    if (!term) return list;
    return list.filter(
      (u) =>
        u.serialNumber.toLowerCase().includes(term) ||
        u.macAddress.toLowerCase().includes(term)
    );
  }, [replacementProduct, getAvailableONTs, replacementSerialSearch]);

  const getProductStock = (p: Product): number => {
    if (p.isONT) return getAvailableONTs(p.id).length;
    return p.stock;
  };

  const handleSelectInvoice = (inv: SaleInvoice) => {
    setSelectedInvoice(inv);
    setFormError(null);
    const firstItem = inv.items[0] || null;
    if (firstItem) {
      handleSelectReturnedItem(firstItem);
    } else {
      setSelectedItemId('');
      setSelectedReturnedSerials([]);
      setReplacementProductId('');
    }
  };

  const handleSelectReturnedItem = (item: SaleItem) => {
    setSelectedItemId(item.id);
    setFormError(null);
    setReplacementProductId(item.productId);
    setSelectedReplacementUnitIds([]);
    setReplacementSerialSearch('');

    if (item.isONT && item.selectedSerials && item.selectedSerials.length > 0) {
      if (item.selectedSerials.length === 1) {
        setSelectedReturnedSerials([item.selectedSerials[0]]);
        setReturnedQty(1);
        setReplacementQty(1);
      } else {
        setSelectedReturnedSerials([]);
        setReturnedQty(0);
        setReplacementQty(1);
      }
    } else {
      setSelectedReturnedSerials([]);
      setReturnedQty(1);
      setReplacementQty(1);
    }
  };

  const handleToggleReturnedSerial = (sn: {
    serialNumber: string;
    macAddress: string;
    unitId?: string;
  }) => {
    setSelectedReturnedSerials((prev) => {
      const exists = prev.some((s) => s.serialNumber === sn.serialNumber);
      const next = exists
        ? prev.filter((s) => s.serialNumber !== sn.serialNumber)
        : [...prev, sn];
      setReturnedQty(next.length);
      if (next.length > 0) {
        setReplacementQty(next.length);
      }
      return next;
    });
  };

  const handleToggleReplacementUnit = (unitId: string) => {
    setSelectedReplacementUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const handleResetWorkflow = () => {
    setSelectedInvoice(null);
    setSelectedItemId('');
    setSelectedReturnedSerials([]);
    setReturnedQty(1);
    setDamageNote('');
    setReplacementProductId('');
    setReplacementQty(1);
    setSelectedReplacementUnitIds([]);
    setReplacementSerialSearch('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedInvoice) {
      setFormError('Debe buscar y seleccionar primero la factura del cliente.');
      return;
    }
    if (!selectedReturnedItem) {
      setFormError('Debe seleccionar el artículo facturado que se va a devolver o reemplazar.');
      return;
    }

    if (
      selectedReturnedItem.isONT &&
      selectedReturnedItem.selectedSerials &&
      selectedReturnedItem.selectedSerials.length > 0 &&
      selectedReturnedSerials.length === 0
    ) {
      setFormError('Seleccione al menos un serial (S/N) devuelto de la factura.');
      return;
    }

    const effectiveReturnedQty = selectedReturnedItem.isONT
      ? selectedReturnedSerials.length || returnedQty
      : returnedQty;

    if (effectiveReturnedQty <= 0 || effectiveReturnedQty > selectedReturnedItem.quantity) {
      setFormError(
        `La cantidad devuelta debe estar entre 1 y ${selectedReturnedItem.quantity}.`
      );
      return;
    }

    if (damageNote.trim().length < 3) {
      setFormError(
        'Debe escribir una nota explicando por qué se dañó o qué falla presenta la mercancía.'
      );
      return;
    }

    let repUnits: ONTUnit[] = [];
    if (actionType === 'REEMPLAZO') {
      if (!replacementProduct) {
        setFormError('Seleccione el producto de reemplazo a entregar al cliente.');
        return;
      }
      const stockAvail = getProductStock(replacementProduct);
      if (replacementProduct.isONT) {
        const allAvail = getAvailableONTs(replacementProduct.id);
        repUnits = allAvail.filter((u) => selectedReplacementUnitIds.includes(u.id));
        if (repUnits.length === 0) {
          setFormError(
            `Debe seleccionar el serial (S/N) de reemplazo para entregar (${replacementProduct.name}).`
          );
          return;
        }
        if (repUnits.length > stockAvail) {
          setFormError('No hay suficientes seriales ONT disponibles en almacén.');
          return;
        }
      } else {
        if (replacementQty <= 0) {
          setFormError('La cantidad de reemplazo debe ser mayor a 0.');
          return;
        }
        if (replacementQty > stockAvail) {
          setFormError(
            `Stock insuficiente para reemplazo de "${replacementProduct.name}" (Disponible: ${stockAvail} ${replacementProduct.unit}).`
          );
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      const created = await registerWarrantyReturn({
        type: actionType,
        invoice: selectedInvoice,
        returnedItem: selectedReturnedItem,
        returnedQuantity: effectiveReturnedQty,
        returnedSerials: selectedReturnedSerials,
        defectCategory,
        damageNote: damageNote.trim(),
        replacementProduct: actionType === 'REEMPLAZO' ? replacementProduct || undefined : undefined,
        replacementQuantity:
          actionType === 'REEMPLAZO'
            ? replacementProduct?.isONT
              ? repUnits.length
              : replacementQty
            : 0,
        replacementONTUnits: repUnits,
      });

      handleResetWorkflow();
      setPrintedReceipt(created);
    } catch (err: any) {
      setFormError(`Error al registrar la operación: ${err?.message || String(err)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 text-slate-900">
      {/* Cabecera del Módulo de Reemplazo & Devolución */}
      <div className="tpv-panel p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#0f2d6b] flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#155aa1]" />
            <span>Módulo de Reemplazo &amp; Devolución por Garantía / Defecto</span>
          </h2>
          <p className="text-xs text-slate-600">
            Busque la factura emitida al cliente, indique el defecto y motivo del daño, y realice el reemplazo o devolución.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToPos}
          className="tpv-btn-bevel px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#155aa1]" />
          <span>Volver al TPV</span>
        </button>
      </div>

      {/* PASO 1: BUSCAR FACTURA DEL CLIENTE */}
      <div className="tpv-panel p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#d4d0c2] pb-2">
          <div className="text-xs font-bold text-[#0f2d6b] uppercase flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#155aa1]" />
            <span>1. Buscar Factura Facturada al Cliente</span>
          </div>
          {selectedInvoice && (
            <button
              type="button"
              onClick={handleResetWorkflow}
              className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0f2d6b] rounded-[2px] cursor-pointer"
            >
              Cambiar Factura
            </button>
          )}
        </div>

        {!selectedInvoice ? (
          <div className="space-y-2.5">
            <div className="relative max-w-2xl">
              <Search className="absolute left-2.5 top-2 w-4 h-4 text-slate-500 pointer-events-none" />
              <input
                type="text"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                placeholder="Buscar por N° Factura (ej. FAC-2026-0001), Cédula/RIF, Nombre del Cliente, Artículo o Serial S/N..."
                className="tpv-input-yellow w-full rounded-[2px] pl-9 pr-8 py-1.5 text-xs font-semibold focus:outline-hidden focus:border-[#155aa1]"
              />
              {invoiceSearch && (
                <button
                  type="button"
                  onClick={() => setInvoiceSearch('')}
                  className="absolute right-2.5 top-1.5 text-slate-500 hover:text-slate-900 font-bold text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="bg-white border border-[#c5c2b4] max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#e8e5d8] text-[#1e293b] font-bold text-[11px] uppercase border-b border-[#c5c2b4] sticky top-0">
                  <tr>
                    <th className="py-1.5 px-3 border-r border-[#d4d0c2]">N° Factura</th>
                    <th className="py-1.5 px-3 border-r border-[#d4d0c2]">Fecha</th>
                    <th className="py-1.5 px-3 border-r border-[#d4d0c2]">Cliente / C.I.</th>
                    <th className="py-1.5 px-3 border-r border-[#d4d0c2]">Artículos Facturados</th>
                    <th className="py-1.5 px-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2d5]">
                  {matchingInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        {activeInvoices.length === 0
                          ? 'Aún no hay facturas generadas en Ventas y Facturación.'
                          : 'No se encontró ninguna factura con ese criterio de búsqueda.'}
                      </td>
                    </tr>
                  ) : (
                    matchingInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        onClick={() => handleSelectInvoice(inv)}
                        className="tpv-row-yellow cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono font-bold text-[#0f2d6b] whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {new Date(inv.date).toLocaleDateString('es-VE')}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e2d5]">
                          <div className="font-bold text-slate-900">{inv.customer?.name}</div>
                          <div className="text-[10px] font-mono text-slate-600">
                            {inv.customer?.idDoc}
                            {inv.customer?.phone ? ` · ${inv.customer.phone}` : ''}
                          </div>
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e2d5]">
                          {(inv.items || []).map((it, idx) => (
                            <div key={idx} className="text-[11px]">
                              <strong className="text-[#155aa1]">{it.quantity}x</strong> {it.productName}
                              {it.selectedSerials && it.selectedSerials.length > 0 && (
                                <span className="block text-[10px] font-mono text-slate-500">
                                  S/N: {it.selectedSerials.map((s) => s.serialNumber).join(', ')}
                                </span>
                              )}
                            </div>
                          ))}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectInvoice(inv);
                            }}
                            className="tpv-btn-primary px-2.5 py-1 rounded-[2px] text-[11px] font-bold cursor-pointer"
                          >
                            Seleccionar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Resumen de Factura Seleccionada */}
            <div className="bg-[#eff6ff] border border-[#93c5fd] rounded-[2px] p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Factura N°</span>
                <strong className="font-mono text-sm text-[#0f2d6b]">{selectedInvoice.invoiceNumber}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Fecha Emisión</span>
                <strong className="font-mono text-slate-800">
                  {new Date(selectedInvoice.date).toLocaleString('es-VE')}
                </strong>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Cliente</span>
                <strong className="text-slate-900">{selectedInvoice.customer?.name}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">C.I. / RIF &amp; Telf</span>
                <strong className="font-mono text-slate-800">
                  {selectedInvoice.customer?.idDoc} {selectedInvoice.customer?.phone ? `· ${selectedInvoice.customer.phone}` : ''}
                </strong>
              </div>
            </div>

            {/* PASO 2: SELECCIONAR ARTÍCULO FACTURADO */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0f2d6b] uppercase flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#155aa1]" />
                <span>2. Seleccione el Artículo / Equipo de esta Factura que Presenta Falla</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {selectedInvoice.items.map((item) => {
                  const isPicked = selectedItemId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectReturnedItem(item)}
                      className={`p-2.5 border-2 rounded-[2px] cursor-pointer transition-colors ${
                        isPicked
                          ? 'bg-[#fef9c3] border-[#0f2d6b]'
                          : 'bg-white border-[#c5c2b4] hover:bg-[#fefdf0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-xs text-slate-900">
                            {item.quantity}x {item.productName}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            SKU: {item.sku} · {item.brand} {item.model}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-xs text-[#155aa1]">
                          ${item.subtotalUSD.toFixed(2)}
                        </span>
                      </div>

                      {isPicked && item.isONT && item.selectedSerials && item.selectedSerials.length > 0 && (
                        <div
                          className="mt-2 pt-2 border-t border-[#d4d0c2] space-y-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-[10px] font-bold text-[#0f2d6b] uppercase">
                            Marque el/los Serial(es) S/N devueltos:
                          </div>
                          {item.selectedSerials.map((sn) => {
                            const checked = selectedReturnedSerials.some(
                              (s) => s.serialNumber === sn.serialNumber
                            );
                            return (
                              <label
                                key={sn.serialNumber}
                                className="flex items-center gap-2 text-[11px] font-mono bg-white border border-[#cbd5e1] px-2 py-1 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleReturnedSerial(sn)}
                                />
                                <span className="font-bold text-[#0f2d6b]">S/N: {sn.serialNumber}</span>
                                <span className="text-slate-500">MAC: {sn.macAddress}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {isPicked && !item.isONT && item.quantity > 1 && (
                        <div
                          className="mt-2 pt-2 border-t border-[#d4d0c2] flex items-center gap-2 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="font-bold text-slate-700">Cantidad a devolver:</label>
                          <input
                            type="number"
                            min={1}
                            max={item.quantity}
                            value={returnedQty}
                            onChange={(e) => {
                              const val = Math.min(
                                item.quantity,
                                Math.max(1, parseInt(e.target.value) || 1)
                              );
                              setReturnedQty(val);
                              setReplacementQty(val);
                            }}
                            className="w-20 bg-white border border-[#94a3b8] px-2 py-0.5 font-mono font-bold text-center"
                          />
                          <span className="text-[11px] text-slate-500">
                            (de {item.quantity} {item.unit})
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PASO 3: TIPO DE GESTIÓN + DEFECTO + NOTA DE POR QUÉ SE DAÑÓ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
              <div className="lg:col-span-6 bg-white border border-[#c5c2b4] p-3 space-y-2.5">
                <div className="text-xs font-bold text-[#0f2d6b] uppercase flex items-center gap-1.5 border-b border-[#e5e2d5] pb-1.5">
                  <Wrench className="w-4 h-4 text-[#155aa1]" />
                  <span>3. Tipo de Gestión, Defecto y Nota de Daño</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Operación a realizar *
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setActionType('REEMPLAZO')}
                      className={`px-3 py-2 border font-bold rounded-[2px] cursor-pointer text-left ${
                        actionType === 'REEMPLAZO'
                          ? 'bg-[#dbeafe] border-[#155aa1] text-[#0f2d6b]'
                          : 'bg-[#f8f7f2] border-[#c5c2b4] text-slate-700'
                      }`}
                    >
                      <div>Reemplazo de Mercancía</div>
                      <div className="text-[10px] font-normal text-slate-600">
                        Entrega equipo nuevo en garantía
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionType('DEVOLUCION')}
                      className={`px-3 py-2 border font-bold rounded-[2px] cursor-pointer text-left ${
                        actionType === 'DEVOLUCION'
                          ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                          : 'bg-[#f8f7f2] border-[#c5c2b4] text-slate-700'
                      }`}
                    >
                      <div>Solo Devolución</div>
                      <div className="text-[10px] font-normal text-slate-600">
                        Registra falla sin salida nueva
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Categoría del Defecto / Falla *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setNewDefectCatLabel('');
                        setIsAddingDefectCat((prev) => !prev);
                      }}
                      className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAddingDefectCat ? 'Cerrar' : 'Nueva Categoría'}</span>
                    </button>
                  </div>
                  <select
                    value={defectCategory}
                    onChange={(e) => setDefectCategory(e.target.value as DefectCategory)}
                    className="tpv-input-yellow w-full rounded-[2px] px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {defectCategories.map((info) => (
                      <option key={info.id} value={info.id}>
                        {info.label}
                      </option>
                    ))}
                  </select>
                  {isAddingDefectCat && (
                    <div className="mt-1.5 flex items-center gap-1.5 bg-[#f8f7f2] border border-[#0b3c75] p-1.5 rounded-[2px]">
                      <input
                        type="text"
                        value={newDefectCatLabel}
                        onChange={(e) => setNewDefectCatLabel(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newDefectCatLabel.trim().length >= 2) {
                              const created = await addDefectCategory(newDefectCatLabel);
                              setDefectCategory(created.id);
                              setIsAddingDefectCat(false);
                              setNewDefectCatLabel('');
                            }
                          }
                        }}
                        placeholder="Nombre de nueva categoría de falla..."
                        autoFocus
                        className="flex-1 bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (newDefectCatLabel.trim().length < 2) return;
                          const created = await addDefectCategory(newDefectCatLabel);
                          setDefectCategory(created.id);
                          setIsAddingDefectCat(false);
                          setNewDefectCatLabel('');
                        }}
                        className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Crear
                      </button>
                    </div>
                  )}
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {defectCategories.find((d) => d.id === defectCategory)?.description || ''}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nota técnica: ¿Por qué se dañó la mercancía? *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={damageNote}
                    onChange={(e) => setDamageNote(e.target.value)}
                    placeholder="Describa detalladamente qué pasó o por qué falló (ej. Se quemó la fuente tras bajón eléctrico, LED LOS rojo intermitente, puerto LAN 1 sin enlace...)"
                    className="tpv-input-yellow w-full rounded-[2px] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* PASO 4: MERCANCÍA DE REEMPLAZO */}
              <div className="lg:col-span-6 bg-white border border-[#c5c2b4] p-3 space-y-2.5">
                <div className="text-xs font-bold text-[#0f2d6b] uppercase flex items-center gap-1.5 border-b border-[#e5e2d5] pb-1.5">
                  <QrCode className="w-4 h-4 text-[#155aa1]" />
                  <span>4. Mercancía de Reemplazo a Entregar (Salida por Factura)</span>
                </div>

                {actionType === 'DEVOLUCION' ? (
                  <div className="p-4 bg-[#fef2f2] border border-[#fca5a5] text-xs text-[#991b1b] space-y-1">
                    <div className="font-bold">Modo: Solo Devolución por Defecto</div>
                    <p>
                      Se registrará la falla en el reporte de devoluciones y se marcarán los seriales devueltos como{' '}
                      <strong>Dañado / Devuelto</strong> sin descontar mercancía nueva del inventario.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Artículo de Reemplazo *
                      </label>
                      <select
                        value={replacementProductId}
                        onChange={(e) => {
                          setReplacementProductId(e.target.value);
                          setSelectedReplacementUnitIds([]);
                          setReplacementSerialSearch('');
                        }}
                        className="w-full bg-[#fefce8] border border-[#94a3b8] rounded-[2px] px-2.5 py-1.5 text-xs font-semibold"
                      >
                        {products.map((p) => {
                          const stock = getProductStock(p);
                          return (
                            <option key={p.id} value={p.id}>
                              [{p.sku}] {p.name} — Stock disponible: {stock} {p.unit}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {replacementProduct && replacementProduct.isONT ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700">
                            Seleccione el Serial (S/N) de reemplazo a entregar:
                          </span>
                          <span className="font-mono font-bold text-[#155aa1]">
                            Seleccionados: {selectedReplacementUnitIds.length}
                          </span>
                        </div>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                          <input
                            type="text"
                            value={replacementSerialSearch}
                            onChange={(e) => setReplacementSerialSearch(e.target.value)}
                            placeholder="Filtrar serial S/N o MAC disponible..."
                            className="w-full bg-white border border-[#94a3b8] pl-7 pr-2 py-1 text-xs font-mono uppercase"
                          />
                        </div>
                        <div className="max-h-40 overflow-y-auto border border-[#cbd5e1] divide-y divide-[#e5e2d5]">
                          {availableReplacementONTs.length === 0 ? (
                            <div className="p-3 text-center text-xs text-[#b91c1c] font-semibold">
                              No hay seriales S/N disponibles para este producto.
                            </div>
                          ) : (
                            availableReplacementONTs.map((unit) => {
                              const checked = selectedReplacementUnitIds.includes(unit.id);
                              return (
                                <label
                                  key={unit.id}
                                  className={`flex items-center justify-between px-2.5 py-1.5 text-xs font-mono cursor-pointer ${
                                    checked ? 'bg-[#fef9c3] font-bold' : 'hover:bg-[#f8fafc]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => handleToggleReplacementUnit(unit.id)}
                                    />
                                    <span className="text-[#0f2d6b]">S/N: {unit.serialNumber}</span>
                                    <span className="text-[10px] text-slate-500">MAC: {unit.macAddress}</span>
                                  </div>
                                  <span className="text-[10px] text-[#15803d]">Disponible</span>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </div>
                    ) : replacementProduct ? (
                      <div className="flex items-center gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Cantidad a entregar ({replacementProduct.unit}) *
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, getProductStock(replacementProduct))}
                            value={replacementQty}
                            onChange={(e) => setReplacementQty(parseInt(e.target.value) || 1)}
                            className="w-28 bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 font-mono font-bold"
                          />
                        </div>
                        <div className="text-xs text-slate-600 pt-4 font-mono">
                          Disponible en almacén: <strong>{getProductStock(replacementProduct)}</strong>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {formError && (
              <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] text-xs font-bold flex items-center gap-2 rounded-[2px]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#d4d0c2]">
              <button
                type="button"
                onClick={handleResetWorkflow}
                className="tpv-btn-bevel px-4 py-1.5 rounded-[2px] text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="tpv-btn-primary disabled:opacity-50 px-5 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Registrando...'
                    : actionType === 'REEMPLAZO'
                    ? 'Confirmar Reemplazo de Mercancía'
                    : 'Registrar Devolución por Defecto'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* HISTORIAL DE REEMPLAZOS & DEVOLUCIONES REGISTRADAS */}
      <div className="tpv-panel p-3.5 space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#d4d0c2] pb-2">
          <h3 className="text-xs font-bold text-[#0f2d6b] uppercase flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#15803d]" />
            <span>Reemplazos &amp; Devoluciones Registradas ({warrantyReturns.length})</span>
          </h3>
        </div>

        <div className="bg-white border border-[#c5c2b4] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#e8e5d8] text-[#1e293b] font-bold text-[11px] uppercase border-b border-[#c5c2b4]">
              <tr>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Código / Fecha</th>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Tipo</th>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Factura / Cliente</th>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Mercancía Devuelta</th>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Defecto &amp; Nota de Daño</th>
                <th className="py-2 px-3 border-r border-[#d4d0c2]">Reemplazo Entregado</th>
                <th className="py-2 px-3 text-center">Comprobante</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e2d5]">
              {warrantyReturns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No hay devoluciones ni reemplazos registrados todavía.
                  </td>
                </tr>
              ) : (
                warrantyReturns.map((wr) => (
                  <tr key={wr.id} className="tpv-row-yellow transition-colors">
                    <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono whitespace-nowrap">
                      <div className="font-bold text-[#0f2d6b]">{wr.code}</div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(wr.date).toLocaleDateString('es-VE')}
                      </div>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e2d5] whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold border ${
                          wr.type === 'REEMPLAZO'
                            ? 'bg-[#dbeafe] border-[#60a5fa] text-[#1d4ed8]'
                            : 'bg-[#fee2e2] border-[#fca5a5] text-[#991b1b]'
                        }`}
                      >
                        {wr.type}
                      </span>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e2d5]">
                      <div className="font-mono font-bold text-[#0f2d6b]">{wr.invoiceNumber}</div>
                      <div className="font-semibold text-slate-900">{wr.customer?.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">{wr.customer?.idDoc}</div>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e2d5]">
                      <div className="font-bold text-slate-900">
                        {wr.returnedQuantity}x {wr.returnedProductName}
                      </div>
                      {wr.returnedSerials && wr.returnedSerials.length > 0 && (
                        <div className="text-[10px] font-mono text-[#b91c1c]">
                          S/N Dañado: {wr.returnedSerials.map((s) => s.serialNumber).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e2d5] max-w-xs">
                      <div className="font-bold text-[#991b1b] text-[11px]">
                        {getDefectCategoryLabel(wr.defectCategory)}
                      </div>
                      <div className="text-[11px] text-slate-700 italic">
                        &ldquo;{wr.damageNote}&rdquo;
                      </div>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e2d5]">
                      {wr.type === 'REEMPLAZO' && wr.replacementProductName ? (
                        <div>
                          <div className="font-bold text-[#15803d]">
                            {wr.replacementQuantity}x {wr.replacementProductName}
                          </div>
                          {wr.replacementSerials && wr.replacementSerials.length > 0 && (
                            <div className="text-[10px] font-mono text-[#0f2d6b]">
                              S/N Entregado: {wr.replacementSerials.map((s) => s.serialNumber).join(', ')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Solo devolución</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setPrintedReceipt(wr)}
                        className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3 h-3 text-[#155aa1]" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL COMPROBANTE DE REEMPLAZO / DEVOLUCIÓN */}
      {printedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 border-2 border-[#0d427c] w-full max-w-md shadow-2xl overflow-hidden print:m-0 print:w-full print:shadow-none">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Printer className="w-4 h-4" />
                <span>Comprobante de {printedReceipt.type} — {printedReceipt.code}</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintedReceipt(null)}
                className="w-5 h-4 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="p-6 text-xs font-mono space-y-3 print:p-2">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <h2 className="text-base font-black">RED SURAMERICA, C.A. (REDSURCA)</h2>
                <p className="text-[11px] font-sans text-slate-600">
                  Comprobante de Garantía / {printedReceipt.type}
                </p>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">DOCUMENTO:</span>
                  <strong>{printedReceipt.code}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">FACTURA REF.:</span>
                  <strong>{printedReceipt.invoiceNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">FECHA:</span>
                  <span>{new Date(printedReceipt.date).toLocaleString('es-VE')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">CLIENTE:</span>
                  <strong>{printedReceipt.customer?.name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">C.I. / RIF:</span>
                  <span>{printedReceipt.customer?.idDoc}</span>
                </div>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
                <div className="font-bold text-[#991b1b] uppercase">Mercancía Devuelta:</div>
                <div>
                  {printedReceipt.returnedQuantity}x {printedReceipt.returnedProductName}
                </div>
                {printedReceipt.returnedSerials && printedReceipt.returnedSerials.length > 0 && (
                  <div className="text-[10px] text-slate-600">
                    S/N: {printedReceipt.returnedSerials.map((s) => s.serialNumber).join(', ')}
                  </div>
                )}
                <div className="pt-1 font-bold text-slate-800">
                  Defecto: {getDefectCategoryLabel(printedReceipt.defectCategory)}
                </div>
                <div className="font-sans italic text-slate-700">
                  Nota: &ldquo;{printedReceipt.damageNote}&rdquo;
                </div>
              </div>

              {printedReceipt.type === 'REEMPLAZO' && printedReceipt.replacementProductName && (
                <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
                  <div className="font-bold text-[#15803d] uppercase">Mercancía Entregada en Reemplazo:</div>
                  <div>
                    {printedReceipt.replacementQuantity}x {printedReceipt.replacementProductName}
                  </div>
                  {printedReceipt.replacementSerials && printedReceipt.replacementSerials.length > 0 && (
                    <div className="text-[10px] text-slate-600">
                      S/N: {printedReceipt.replacementSerials.map((s) => s.serialNumber).join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="text-[10px] text-slate-500 flex justify-between">
                <span>OPERADOR:</span>
                <span>{printedReceipt.operatorName}</span>
              </div>
            </div>

            <div className="p-3 bg-[#ece9d8] border-t border-[#c5c2b4] flex justify-between print:hidden">
              <button
                type="button"
                onClick={() => setPrintedReceipt(null)}
                className="tpv-btn-bevel px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="tpv-btn-primary px-4 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
