import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Calendar,
  Download,
  FileSpreadsheet,
  History,
  List,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  PAYMENT_CONCEPTS,
  PaymentConcept,
} from '../types/inventory';

type PeriodScope = 'today' | 'this_week' | 'this_month' | 'all' | 'custom';
type ViewMode = 'list' | 'table';

interface AIReportHighlight {
  label: string;
  value: string;
}

interface AIReportRow {
  title: string;
  subtitle: string;
  badge: string;
  metric: string;
  fields: string[];
}

interface GeneratedAIReport {
  title: string;
  subtitle: string;
  summary: string;
  highlights: AIReportHighlight[];
  columns: string[];
  rows: AIReportRow[];
  notes: string;
}

interface ReportHistoryItem {
  id: string;
  prompt: string;
  periodLabel: string;
  createdAt: string;
  report: GeneratedAIReport;
}

const QUICK_PROMPTS: Array<{ label: string; prompt: string; scope?: PeriodScope }> = [
  {
    label: 'Ventas e Internet de Hoy',
    prompt:
      'Genera el reporte completo de hoy con todos los pagos de mensualidades de internet, artículos vendidos y todas las entradas de dinero registradas en caja y facturación.',
    scope: 'today',
  },
  {
    label: 'Cuadres de Caja Diarios',
    prompt:
      'Muéstrame una lista de todos los cuadres de caja diarios con su desglose en dólares efectivo, Zelle, bolívares y total consolidado.',
    scope: 'this_month',
  },
  {
    label: 'Stock Bajo y Agotado',
    prompt:
      'Lista todos los artículos del almacén que están agotados o por debajo del stock mínimo, ordenados por prioridad de reposición.',
    scope: 'all',
  },
  {
    label: 'Fallas Más Comunes (Devoluciones)',
    prompt:
      'Analiza las devoluciones y reemplazos de mercancía, dime cuál es el problema o defecto más común por el que se dañan los equipos y lista los casos registrados.',
    scope: 'all',
  },
  {
    label: 'Inventario de ONTs por Estado',
    prompt:
      'Lista los equipos ONT/ONU indicando su estado actual (disponibles, instalados/salida, dañados/devueltos), serial, MAC y modelo.',
    scope: 'all',
  },
  {
    label: 'Clientes con Más Compras',
    prompt:
      'Genera un ranking en lista de los clientes con sus facturas pagadas, monto total comprado en USD y últimos artículos adquiridos.',
    scope: 'all',
  },
  {
    label: 'Entradas y Compras por Proveedor',
    prompt:
      'Lista las entradas de mercancía y compras registradas por proveedor con fecha, documento, artículo y cantidad ingresada.',
    scope: 'this_month',
  },
];

export const ReportsView: React.FC = () => {
  const {
    products,
    ontUnits,
    movements,
    dailyCashRecords,
    suppliers,
    customers,
    sales,
    warrantyReturns,
    exchangeRate,
    currentUser,
    getCategoryName,
    getDefectCategoryLabel,
  } = useInventory();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [promptInput, setPromptInput] = useState<string>('');
  const [periodScope, setPeriodScope] = useState<PeriodScope>('today');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);

  const periodLabel = useMemo(() => {
    switch (periodScope) {
      case 'today':
        return `Hoy (${todayStr})`;
      case 'this_week':
        return `Esta semana (hasta ${todayStr})`;
      case 'this_month':
        return `Este mes (${todayStr.slice(0, 7)})`;
      case 'custom':
        return `Rango personalizado (${customStart} al ${customEnd})`;
      case 'all':
      default:
        return 'Todo el historial registrado';
    }
  }, [periodScope, todayStr, customStart, customEnd]);

  const activeEntry = useMemo(() => {
    if (history.length === 0) return null;
    if (activeHistoryId) {
      return history.find((h) => h.id === activeHistoryId) || history[0];
    }
    return history[0];
  }, [history, activeHistoryId]);

  const activeReport = activeEntry?.report || null;

  // Compact live business snapshot sent to the server AI endpoint
  const buildLiveSnapshot = (scopeHintLabel: string) => {
    const activeSales = sales.filter((s) => s.status !== 'ANULADA');
    const todaySales = activeSales.filter((s) => (s.date || '').slice(0, 10) === todayStr);
    const todayCash = dailyCashRecords.find((c) => c.date === todayStr);

    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;
    const availableOntsCount = ontUnits.filter((u) => u.status === 'disponible').length;
    const damagedOntsCount = ontUnits.filter((u) => u.status === 'danado_devuelto').length;

    const compactSales = sales.slice(0, 220).map((s) => ({
      invoiceNumber: s.invoiceNumber,
      date: s.date,
      status: s.status,
      customerName: s.customer?.name || 'Mostrador',
      customerIdDoc: s.customer?.idDoc || '',
      customerPhone: s.customer?.phone || '',
      concept: PAYMENT_CONCEPTS[s.concept]?.label || s.concept,
      subtotalUSD: Number((s.subtotalUSD || 0).toFixed(2)),
      taxUSD: Number((s.taxUSD || 0).toFixed(2)),
      totalUSD: Number((s.totalUSD || 0).toFixed(2)),
      totalBs: Number((s.totalBs || 0).toFixed(2)),
      bcvRate: s.bcvRate,
      sellerName: s.sellerName,
      payment: {
        usdCash: s.splitPayment?.usdCash || 0,
        usdZelle: s.splitPayment?.usdZelle || 0,
        bsCash: s.splitPayment?.bsCash || 0,
        bsTransfer: s.splitPayment?.bsTransfer || 0,
        bsPos: s.splitPayment?.bsPos || 0,
      },
      items: (s.items || []).map((it) => ({
        productName: it.productName,
        sku: it.sku,
        brand: it.brand,
        quantity: it.quantity,
        unit: it.unit,
        unitPriceUSD: it.unitPriceUSD,
        subtotalUSD: it.subtotalUSD,
        serials: (it.selectedSerials || []).map((sr) => sr.serialNumber),
      })),
      notes: s.notes || '',
    }));

    const compactCashRecords = dailyCashRecords.slice(0, 90).map((r) => {
      const totalUSD = (r.usdCash || 0) + (r.usdZelle || 0);
      const totalBs = (r.bsCash || 0) + (r.bsTransfer || 0) + (r.bsPos || 0);
      const rate = r.exchangeRate || exchangeRate || 1;
      const consolidatedUSD = totalUSD + totalBs / rate;

      const conceptSummary: Record<string, { usd: number; bs: number }> = {};
      if (r.conceptTotals) {
        Object.entries(r.conceptTotals).forEach(([key, val]) => {
          const label = PAYMENT_CONCEPTS[key as PaymentConcept]?.label || key;
          if ((val?.usd || 0) > 0 || (val?.bs || 0) > 0) {
            conceptSummary[label] = {
              usd: Number((val.usd || 0).toFixed(2)),
              bs: Number((val.bs || 0).toFixed(2)),
            };
          }
        });
      }

      return {
        date: r.date,
        exchangeRate: r.exchangeRate,
        usdCash: r.usdCash || 0,
        usdZelle: r.usdZelle || 0,
        bsCash: r.bsCash || 0,
        bsTransfer: r.bsTransfer || 0,
        bsPos: r.bsPos || 0,
        totalUSD: Number(totalUSD.toFixed(2)),
        totalBs: Number(totalBs.toFixed(2)),
        consolidatedUSD: Number(consolidatedUSD.toFixed(2)),
        conceptSummary,
        entries: (r.entries || []).slice(0, 80).map((e) => ({
          time: e.time,
          concept: PAYMENT_CONCEPTS[e.concept]?.label || e.concept,
          conceptCustom: e.conceptCustom || '',
          paymentMethod: e.paymentMethod,
          currency: e.currency,
          amount: e.amount,
          reference: e.reference || '',
        })),
        notes: r.notes || '',
      };
    });

    const compactProducts = products.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: getCategoryName(p.category),
      brand: p.brand,
      model: p.model,
      unit: p.unit,
      isONT: p.isONT,
      stock: p.stock,
      minStock: p.minStock,
      costUnitUSD: p.costUnitUSD,
      salePriceUSD: p.salePriceUSD ?? null,
      shelfLocation: p.shelfLocation,
    }));

    const compactOnts = ontUnits.slice(0, 300).map((u) => ({
      productName: u.productName,
      brand: u.brand,
      model: u.model,
      serialNumber: u.serialNumber,
      macAddress: u.macAddress,
      status: u.status,
      entryDate: u.entryDate,
      entryDocument: u.entryDocument,
      supplierName: u.supplierName || '',
      exitDate: u.exitDate || '',
      exitDocument: u.exitDocument || '',
      recipient: u.recipient || '',
      notes: u.notes || '',
    }));

    const compactMovements = movements.slice(0, 220).map((m) => ({
      id: m.id,
      type: m.type,
      date: m.date,
      productName: m.productName,
      productSku: m.productSku,
      quantity: m.quantity,
      unit: m.unit,
      supplierName: m.supplierName || '',
      invoiceOrDoc: m.invoiceOrDoc,
      recipientName: m.recipientName || '',
      saleInvoiceId: m.saleInvoiceId || '',
      serialsCount: (m.selectedSerials || []).length,
      notes: m.notes,
      createdBy: m.createdBy,
    }));

    const compactSuppliers = suppliers.map((sup) => ({
      name: sup.name,
      taxId: sup.taxId,
      contactPerson: sup.contactPerson,
      phone: sup.phone,
      email: sup.email,
      categories: sup.categories.map((c) => getCategoryName(c)),
    }));

    const compactCustomers = customers.slice(0, 200).map((c) => ({
      name: c.name,
      idDoc: c.idDoc,
      phone: c.phone,
      email: c.email || '',
      address: c.address || '',
    }));

    const compactWarrantyReturns = warrantyReturns.slice(0, 200).map((wr) => ({
      code: wr.code,
      date: wr.date,
      type: wr.type,
      invoiceNumber: wr.invoiceNumber,
      customerName: wr.customer?.name || '',
      customerIdDoc: wr.customer?.idDoc || '',
      returnedProductName: wr.returnedProductName,
      returnedSku: wr.returnedSku,
      returnedQuantity: wr.returnedQuantity,
      returnedSerials: (wr.returnedSerials || []).map((s) => s.serialNumber),
      defectCategory: wr.defectCategory,
      defectLabel: getDefectCategoryLabel(wr.defectCategory),
      damageNote: wr.damageNote,
      replacementProductName: wr.replacementProductName || '',
      replacementQuantity: wr.replacementQuantity || 0,
      replacementSerials: (wr.replacementSerials || []).map((s) => s.serialNumber),
      operatorName: wr.operatorName,
    }));

    return {
      todayDate: todayStr,
      exchangeRate,
      periodHint: scopeHintLabel,
      summaryCounts: {
        totalProducts: products.length,
        lowOrOutOfStockProducts: lowStockCount,
        totalOntUnits: ontUnits.length,
        availableOnts: availableOntsCount,
        damagedOnts: damagedOntsCount,
        totalSalesCount: sales.length,
        todayActiveSalesCount: todaySales.length,
        todaySalesTotalUSD: Number(
          todaySales.reduce((acc, s) => acc + (s.totalUSD || 0), 0).toFixed(2)
        ),
        todayCashEntriesCount: todayCash?.entries?.length || 0,
        totalCashDaysCount: dailyCashRecords.length,
        totalSuppliersCount: suppliers.length,
        totalCustomersCount: customers.length,
        totalWarrantyReturnsCount: warrantyReturns.length,
      },
      sales: compactSales,
      dailyCashRecords: compactCashRecords,
      products: compactProducts,
      ontUnits: compactOnts,
      movements: compactMovements,
      suppliers: compactSuppliers,
      customers: compactCustomers,
      warrantyReturns: compactWarrantyReturns,
    };
  };

  const handleGenerateReport = async (overridePrompt?: string, overrideScope?: PeriodScope) => {
    const queryText = (overridePrompt ?? promptInput).trim();
    if (!queryText) {
      setErrorMsg('Escriba qué reporte o lista desea generar antes de enviar.');
      return;
    }

    const effectiveScope = overrideScope ?? periodScope;
    if (overrideScope) setPeriodScope(overrideScope);
    if (overridePrompt !== undefined) setPromptInput(overridePrompt);

    const effectiveLabel = (() => {
      switch (effectiveScope) {
        case 'today':
          return `Hoy (${todayStr})`;
        case 'this_week':
          return `Esta semana (hasta ${todayStr})`;
        case 'this_month':
          return `Este mes (${todayStr.slice(0, 7)})`;
        case 'custom':
          return `Rango personalizado (${customStart} al ${customEnd})`;
        case 'all':
        default:
          return 'Todo el historial registrado';
      }
    })();

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/ai/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request: queryText,
          snapshot: buildLiveSnapshot(effectiveLabel),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || 'Error al generar el reporte con el Asistente IA.');
      }

      if (!data?.report) {
        throw new Error('El servidor no devolvió un reporte válido.');
      }

      const generated = data.report as GeneratedAIReport;
      const newItem: ReportHistoryItem = {
        id: `REP-${Date.now()}`,
        prompt: queryText,
        periodLabel: effectiveLabel,
        createdAt: new Date().toLocaleTimeString('es-VE', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        report: {
          title: generated.title || 'Reporte Generado por IA',
          subtitle: generated.subtitle || effectiveLabel,
          summary: generated.summary || '',
          highlights: Array.isArray(generated.highlights) ? generated.highlights : [],
          columns: Array.isArray(generated.columns) ? generated.columns : [],
          rows: Array.isArray(generated.rows) ? generated.rows : [],
          notes: generated.notes || '',
        },
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 14)]);
      setActiveHistoryId(newItem.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar con el servidor de IA.';
      setErrorMsg(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportCSV = () => {
    if (!activeReport) return;

    const escapeCsv = (val: string) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers =
      activeReport.columns.length > 0
        ? activeReport.columns
        : ['Elemento', 'Detalle', 'Estado/Categoría', 'Cifra'];

    const csvRows = activeReport.rows.map((row) => {
      if (activeReport.columns.length > 0 && row.fields.length > 0) {
        return activeReport.columns.map((_, idx) => escapeCsv(row.fields[idx] ?? ''));
      }
      return [
        escapeCsv(row.title),
        escapeCsv(row.subtitle),
        escapeCsv(row.badge),
        escapeCsv(row.metric),
      ];
    });

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...csvRows.map((r) => r.join(',')),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = activeReport.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .slice(0, 40);
    link.setAttribute('download', `${safeName || 'reporte_ia'}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* 1. ASISTENTE IA DE REPORTES - PANEL PRINCIPAL DE CONSULTA */}
      <div className="tpv-panel rounded-[2px] overflow-hidden">
        <div className="bg-[#f3f3f0] border-b border-[#ccc9bc] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[2px] bg-[#155aa1] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13px] font-bold text-[#0f172a] truncate">
                Asistente IA de Reportes &amp; Consultas en Lista
              </h2>
              <p className="text-[11px] text-slate-600 truncate">
                Solicite cualquier reporte de ventas, pagos de internet, caja, inventario, clientes o devoluciones con datos reales en vivo.
              </p>
            </div>
          </div>

          {/* Period Scope Helper */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#155aa1]" />
              Alcance:
            </span>
            <select
              value={periodScope}
              onChange={(e) => setPeriodScope(e.target.value as PeriodScope)}
              aria-label="Alcance del reporte"
              className="tpv-input-yellow px-2 py-1 text-xs rounded-[2px] font-semibold text-slate-800 cursor-pointer"
            >
              <option value="today">Hoy ({todayStr})</option>
              <option value="this_week">Esta Semana</option>
              <option value="this_month">Este Mes</option>
              <option value="all">Todo el Historial</option>
              <option value="custom">Rango Personalizado</option>
            </select>

            {periodScope === 'custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="tpv-input-yellow px-1.5 py-0.5 text-xs rounded-[2px] font-mono"
                />
                <span className="text-xs text-slate-500">a</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="tpv-input-yellow px-1.5 py-0.5 text-xs rounded-[2px] font-mono"
                />
              </div>
            )}
          </div>
        </div>

        {/* Prompt Input Form */}
        <div className="p-3 bg-white space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleGenerateReport();
            }}
            className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="ai-report-prompt"
                className="block text-[11px] font-bold text-[#1e293b] mb-1"
              >
                ¿Qué reporte desea generar hoy?
              </label>
              <textarea
                id="ai-report-prompt"
                rows={2}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isGenerating) handleGenerateReport();
                  }
                }}
                placeholder="Ej: Dame la lista de ventas, pagos de mensualidad de internet y entradas de dinero de hoy... o Lista de productos con stock bajo..."
                className="w-full tpv-input-yellow px-2.5 py-2 text-xs rounded-[2px] text-slate-900 placeholder:text-slate-500 resize-none focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {promptInput && (
                <button
                  type="button"
                  onClick={() => setPromptInput('')}
                  disabled={isGenerating}
                  title="Limpiar consulta"
                  className="tpv-btn-bevel px-2.5 py-2 rounded-[2px] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 text-slate-600" />
                  <span>Limpiar</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isGenerating}
                className="tpv-btn-primary px-4 py-2 rounded-[2px] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Generando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Generar Reporte</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quick Prompt Suggestions */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#ece9d8]">
            <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-[#155aa1]" />
              Consultas rápidas:
            </span>
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={isGenerating}
                onClick={() => handleGenerateReport(qp.prompt, qp.scope)}
                className="tpv-btn-bevel px-2.5 py-1 rounded-[2px] text-[11px] font-semibold text-slate-800 hover:text-[#0d427c] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {qp.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ERROR BANNER */}
      {errorMsg && (
        <div className="tpv-panel rounded-[2px] border-red-300 bg-[#fff5f5] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">No se pudo generar el reporte</p>
              <p className="text-[11px] text-red-700">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleGenerateReport()}
            disabled={isGenerating || !promptInput.trim()}
            className="tpv-btn-bevel px-3 py-1 rounded-[2px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* MAIN CONTENT GRID: GENERATED REPORT + SESSION HISTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT / MAIN: REPORT RESULT */}
        <div className="lg:col-span-9 tpv-panel rounded-[2px] overflow-hidden bg-white">
          {isGenerating ? (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#e2dfd3] pb-3">
                <div className="space-y-1.5 w-2/3">
                  <div className="h-4 bg-[#ece9d8] rounded-[2px] w-3/4 animate-pulse" />
                  <div className="h-3 bg-[#f3f3f0] rounded-[2px] w-1/2 animate-pulse" />
                </div>
                <div className="h-6 w-28 bg-[#ece9d8] rounded-[2px] animate-pulse" />
              </div>
              <div className="h-10 bg-[#f8f7f2] rounded-[2px] animate-pulse" />
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-12 bg-[#fbfaf6] border border-[#e5e2d5] rounded-[2px] animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : activeReport ? (
            <div>
              {/* Report Header Bar */}
              <div className="bg-[#f3f3f0] border-b border-[#ccc9bc] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0f172a] truncate">
                    {activeReport.title}
                  </h3>
                  <p className="text-[11px] text-slate-600 truncate">
                    {activeReport.subtitle} · Generado a las {activeEntry?.createdAt}
                  </p>
                </div>

                {/* View Toggle & Export Actions */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <div className="flex items-center border border-[#aca899] rounded-[2px] overflow-hidden bg-[#ece9d8]">
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`px-2.5 py-1 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-[#155aa1] text-white'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Lista</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`px-2.5 py-1 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === 'table'
                          ? 'bg-[#155aa1] text-white'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>Tabla</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportCSV}
                    disabled={activeReport.rows.length === 0}
                    className="tpv-btn-bevel px-2.5 py-1 rounded-[2px] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-[#15803d]" />
                    <span>CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(true)}
                    className="tpv-btn-bevel px-2.5 py-1 rounded-[2px] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#155aa1]" />
                    <span>Imprimir</span>
                  </button>
                </div>
              </div>

              {/* Executive Summary */}
              {activeReport.summary && (
                <div className="px-3.5 py-2.5 bg-[#fcfbf7] border-b border-[#e5e2d5] text-xs text-slate-800 leading-relaxed">
                  {activeReport.summary}
                </div>
              )}

              {/* Highlights Strip */}
              {activeReport.highlights.length > 0 && (
                <div
                  className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#d5d2c5] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#e5e2d5]"
                >
                  {activeReport.highlights.slice(0, 4).map((hl, idx) => (
                    <div key={`${hl.label}-${idx}`} className="px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-slate-500 truncate">
                        {hl.label}
                      </p>
                      <p className="text-sm font-bold text-[#0f172a] font-mono tabular-nums truncate mt-0.5">
                        {hl.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Rows Content: List or Table */}
              {activeReport.rows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                  <FileSpreadsheet className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="font-semibold text-slate-700">
                    No se encontraron registros que coincidan con este reporte.
                  </p>
                  <p>
                    Intente ampliar el alcance temporal (por ejemplo a &ldquo;Todo el Historial&rdquo;) o reformule su consulta.
                  </p>
                </div>
              ) : viewMode === 'list' ? (
                <div className="divide-y divide-[#e5e2d5]">
                  {activeReport.rows.map((row, idx) => (
                    <div
                      key={`${row.title}-${idx}`}
                      className="px-3.5 py-2.5 hover:bg-[#fffdeb] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-[2px] bg-[#ece9d8] border border-[#c8c4b5] text-[11px] font-mono font-bold text-slate-700 flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#0f172a]">
                              {row.title}
                            </span>
                            {row.badge && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-[#e8eef7] border border-[#b6c7e2] text-[#0d427c] rounded-[2px]">
                                {row.badge}
                              </span>
                            )}
                          </div>
                          {row.subtitle && (
                            <p className="text-[11px] text-slate-600 leading-snug">
                              {row.subtitle}
                            </p>
                          )}
                          {activeReport.columns.length > 0 && row.fields.length > 0 && (
                            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-600">
                              {activeReport.columns.map((col, cIdx) => {
                                const val = row.fields[cIdx];
                                if (!val) return null;
                                return (
                                  <span key={`${col}-${cIdx}`}>
                                    <span className="text-slate-500">{col}:</span>{' '}
                                    <span className="font-medium text-slate-800 font-mono tabular-nums">
                                      {val}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {row.metric && (
                        <div className="sm:text-right shrink-0 pl-8 sm:pl-3">
                          <span className="text-xs font-bold text-[#0d427c] font-mono tabular-nums">
                            {row.metric}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#ece9d8] border-b border-[#b9b5a6] text-[#1e293b]">
                        <th className="px-3 py-2 font-bold text-[11px] w-10 text-center">#</th>
                        {(activeReport.columns.length > 0
                          ? activeReport.columns
                          : ['Elemento', 'Detalle', 'Estado', 'Cifra']
                        ).map((col, idx) => (
                          <th key={`${col}-${idx}`} className="px-3 py-2 font-bold text-[11px] whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e2d5]">
                      {activeReport.rows.map((row, rIdx) => {
                        const cells =
                          activeReport.columns.length > 0 && row.fields.length > 0
                            ? activeReport.columns.map((_, cIdx) => row.fields[cIdx] ?? '')
                            : [row.title, row.subtitle, row.badge, row.metric];

                        return (
                          <tr key={`${row.title}-${rIdx}`} className="hover:bg-[#fffdeb]">
                            <td className="px-3 py-2 text-center font-mono text-[11px] text-slate-500 tabular-nums">
                              {rIdx + 1}
                            </td>
                            {cells.map((cell, cIdx) => (
                              <td
                                key={`${rIdx}-${cIdx}`}
                                className="px-3 py-2 text-slate-800 font-mono tabular-nums text-[11px]"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Notes Footer */}
              {activeReport.notes && (
                <div className="px-3.5 py-2.5 bg-[#f8f7f2] border-t border-[#e2dfd3] text-[11px] text-slate-700">
                  <span className="font-bold text-[#0d427c]">Observaciones: </span>
                  {activeReport.notes}
                </div>
              )}
            </div>
          ) : (
            /* Empty Initial State */
            <div className="p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-[2px] bg-[#e8eef7] border border-[#b6c7e2] text-[#155aa1] flex items-center justify-center mx-auto">
                <Bot className="w-6 h-6" />
              </div>
              <div className="max-w-lg mx-auto space-y-1">
                <h3 className="text-sm font-bold text-[#0f172a]">
                  Asistente IA Listo para Generar Reportes
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Escriba cualquier solicitud arriba o seleccione una consulta rápida. El asistente analizará en vivo sus facturas, mensualidades de internet, cuadres de caja, inventario, equipos ONT y devoluciones, presentándolo en una lista clara lista para exportar o imprimir.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleGenerateReport(QUICK_PROMPTS[0].prompt, QUICK_PROMPTS[0].scope)
                  }
                  className="tpv-btn-primary px-4 py-2 rounded-[2px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generar Reporte del Día ({periodLabel})</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: CONSULTAS RECIENTES */}
        <div className="lg:col-span-3 tpv-panel rounded-[2px] overflow-hidden bg-white">
          <div className="bg-[#f3f3f0] border-b border-[#ccc9bc] px-3 py-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a]">
              <History className="w-3.5 h-3.5 text-[#155aa1]" />
              <span>Reportes Generados</span>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  setActiveHistoryId(null);
                }}
                title="Limpiar historial de sesión"
                className="text-[11px] text-slate-500 hover:text-red-700 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpiar</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="p-4 text-[11px] text-slate-500 text-center">
              Los reportes que genere en esta sesión aparecerán aquí para consultarlos al instante.
            </div>
          ) : (
            <div className="divide-y divide-[#e5e2d5] max-h-[520px] overflow-y-auto">
              {history.map((item) => {
                const isSelected = activeEntry?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveHistoryId(item.id)}
                    className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#e8eef7] text-[#0d427c]'
                        : 'hover:bg-[#fffdeb] text-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold truncate">{item.report.title}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                      {item.prompt}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 font-mono">
                      <span>{item.report.rows.length} ítems</span>
                      <span>{item.createdAt}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* PRINT PREVIEW MODAL */}
      {isPrintModalOpen && activeReport && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 print:bg-white print:p-0">
          <div className="bg-white border border-[#8e8b7e] rounded-[2px] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-lg print:border-0 print:shadow-none print:max-h-none">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs text-white print:hidden">
              <span className="font-bold">Vista de Impresión — {activeReport.title}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-2.5 py-1 bg-[#1d6ec2] hover:bg-[#155aa1] border border-sky-300/60 rounded-[2px] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir ahora</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="w-6 h-5 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[2px] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-slate-900 text-xs">
              <div className="border-b border-slate-300 pb-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    REDSURCA S.A. — Reporte Generado por Asistente IA
                  </p>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">
                    {activeReport.title}
                  </h2>
                  <p className="text-[11px] text-slate-600">{activeReport.subtitle}</p>
                </div>
                <div className="text-right text-[11px] text-slate-600 font-mono">
                  <p>Fecha: {todayStr}</p>
                  <p>Tasa BCV: {exchangeRate.toFixed(2)} Bs/$</p>
                  <p>Operador: {currentUser?.name || 'Sistema'}</p>
                </div>
              </div>

              {activeReport.summary && (
                <p className="text-xs text-slate-800 bg-slate-50 border border-slate-200 p-2.5 rounded-[2px]">
                  {activeReport.summary}
                </p>
              )}

              {activeReport.highlights.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {activeReport.highlights.map((h, i) => (
                    <div key={i} className="border border-slate-300 p-2 rounded-[2px]">
                      <p className="text-[10px] text-slate-500 font-semibold">{h.label}</p>
                      <p className="text-sm font-bold font-mono tabular-nums">{h.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeReport.rows.length > 0 && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-center">#</th>
                      {(activeReport.columns.length > 0
                        ? activeReport.columns
                        : ['Elemento', 'Detalle', 'Estado', 'Cifra']
                      ).map((col, idx) => (
                        <th key={idx} className="border border-slate-300 px-2 py-1.5 text-left font-bold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeReport.rows.map((row, rIdx) => {
                      const cells =
                        activeReport.columns.length > 0 && row.fields.length > 0
                          ? activeReport.columns.map((_, cIdx) => row.fields[cIdx] ?? '')
                          : [row.title, row.subtitle, row.badge, row.metric];
                      return (
                        <tr key={rIdx}>
                          <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                            {rIdx + 1}
                          </td>
                          {cells.map((c, cIdx) => (
                            <td key={cIdx} className="border border-slate-300 px-2 py-1 font-mono tabular-nums">
                              {c}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {activeReport.notes && (
                <p className="text-[11px] text-slate-700 border-t border-slate-200 pt-2">
                  <strong>Observaciones:</strong> {activeReport.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
