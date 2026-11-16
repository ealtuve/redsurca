import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  CheckCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  Edit3,
  Eraser,
  Info,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  DailyCashRecord,
  PAYMENT_CONCEPTS,
  PaymentConcept,
} from '../types/inventory';

// Helper to format initial input values: if 0, return empty string so input is completely blank
const formatBlankValue = (num: number | undefined): string => {
  if (num === undefined || num === null || num === 0) return '';
  return num.toString();
};

export const CashRegisterView: React.FC = () => {
  const {
    dailyCashRecords,
    exchangeRate,
    setExchangeRate,
    bcvUpdatedAt,
    isFetchingBCV,
    fetchLiveBCVRate,
    saveDailyCash,
    getDailyCashRecord,
  } = useInventory();

  // Current selected date (default to today: 2026-11-04 or current date)
  const todayStr = useMemo(() => {
    return new Date().toISOString().slice(0, 10);
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Mode: 'window' (clean overview window) vs 'edit' (form for typing figures)
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);

  // Form editable states (ALL IN BLANK initially so user can type figures directly)
  const [bcvRateInput, setBcvRateInput] = useState<string>(
    exchangeRate > 0 ? exchangeRate.toFixed(2) : '893.22'
  );
  const [usdCashInput, setUsdCashInput] = useState<string>('');
  const [usdZelleInput, setUsdZelleInput] = useState<string>('');
  const [bsCashInput, setBsCashInput] = useState<string>('');
  const [bsTransferInput, setBsTransferInput] = useState<string>('');
  const [bsPosInput, setBsPosInput] = useState<string>('');
  const [notesInput, setNotesInput] = useState<string>('');

  // Concept totals direct inputs (all in blank initially)
  const [conceptTotalsInput, setConceptTotalsInput] = useState<
    Record<PaymentConcept, { usd: string; bs: string }>
  >({
    MENSUALIDAD_INTERNET: { usd: '', bs: '' },
    ANTENA: { usd: '', bs: '' },
    ROUTER_WIFI: { usd: '', bs: '' },
    MINI_UPS: { usd: '', bs: '' },
    RELOJ_ACCESORIOS: { usd: '', bs: '' },
    ONU_WIFI: { usd: '', bs: '' },
    PRODUCTOS_VARIOS: { usd: '', bs: '' },
  });

  const [isSavedSuccess, setIsSavedSuccess] = useState<boolean>(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);

  // Sync BCV Rate
  const handleSyncBCVRate = async () => {
    const rate = await fetchLiveBCVRate();
    if (rate && rate > 0) {
      setBcvRateInput(rate.toFixed(2));
    }
  };

  // Keep rate updated for current day
  useEffect(() => {
    if (selectedDate === todayStr && exchangeRate > 0) {
      setBcvRateInput(exchangeRate.toFixed(2));
    }
  }, [exchangeRate, selectedDate, todayStr]);

  // Current record stored in context for the selected date
  const currentRecord = useMemo(() => {
    return getDailyCashRecord(selectedDate);
  }, [getDailyCashRecord, selectedDate, dailyCashRecords]);

  // Check if current date has any figures entered (cash or concepts)
  const hasExistingData = useMemo(() => {
    const hasCash =
      currentRecord.usdCash > 0 ||
      currentRecord.usdZelle > 0 ||
      currentRecord.bsCash > 0 ||
      currentRecord.bsTransfer > 0 ||
      currentRecord.bsPos > 0;

    const hasConcepts = Object.values(currentRecord.conceptTotals || {}).some(
      (c) => (c?.usd || 0) > 0 || (c?.bs || 0) > 0
    );

    return hasCash || hasConcepts;
  }, [currentRecord]);

  // When date changes, populate state (using blank for zeroes)
  useEffect(() => {
    const record = getDailyCashRecord(selectedDate);
    const effectiveRate =
      selectedDate === todayStr && exchangeRate > 0
        ? record.exchangeRate && record.exchangeRate !== 50.0
          ? record.exchangeRate
          : exchangeRate
        : record.exchangeRate || exchangeRate || 893.22;

    setBcvRateInput(effectiveRate.toFixed(2));
    setUsdCashInput(formatBlankValue(record.usdCash));
    setUsdZelleInput(formatBlankValue(record.usdZelle));
    setBsCashInput(formatBlankValue(record.bsCash));
    setBsTransferInput(formatBlankValue(record.bsTransfer));
    setBsPosInput(formatBlankValue(record.bsPos));
    setNotesInput(record.notes || '');

    // Populate concepts in blank if 0
    const conceptsMap: Record<PaymentConcept, { usd: string; bs: string }> = {
      MENSUALIDAD_INTERNET: {
        usd: formatBlankValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.usd),
        bs: formatBlankValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.bs),
      },
      ANTENA: {
        usd: formatBlankValue(record.conceptTotals?.ANTENA?.usd),
        bs: formatBlankValue(record.conceptTotals?.ANTENA?.bs),
      },
      ROUTER_WIFI: {
        usd: formatBlankValue(record.conceptTotals?.ROUTER_WIFI?.usd),
        bs: formatBlankValue(record.conceptTotals?.ROUTER_WIFI?.bs),
      },
      MINI_UPS: {
        usd: formatBlankValue(record.conceptTotals?.MINI_UPS?.usd),
        bs: formatBlankValue(record.conceptTotals?.MINI_UPS?.bs),
      },
      RELOJ_ACCESORIOS: {
        usd: formatBlankValue(record.conceptTotals?.RELOJ_ACCESORIOS?.usd),
        bs: formatBlankValue(record.conceptTotals?.RELOJ_ACCESORIOS?.bs),
      },
      ONU_WIFI: {
        usd: formatBlankValue(record.conceptTotals?.ONU_WIFI?.usd),
        bs: formatBlankValue(record.conceptTotals?.ONU_WIFI?.bs),
      },
      PRODUCTOS_VARIOS: {
        usd: formatBlankValue(record.conceptTotals?.PRODUCTOS_VARIOS?.usd),
        bs: formatBlankValue(record.conceptTotals?.PRODUCTOS_VARIOS?.bs),
      },
    };
    setConceptTotalsInput(conceptsMap);
    setIsSavedSuccess(false);
    setIsFormOpen(false); // Return to clean window by default when switching date
  }, [selectedDate, dailyCashRecords]);

  // Parse numeric values safely (handles commas, whitespace, and empty strings)
  const parseInputValue = (val: string | number | undefined | null): number => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const clean = val.toString().trim().replace(/\s/g, '').replace(/,/g, '.');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
  };

  // Open the entry form with all inputs in blank if starting new, or current figures
  const handleOpenForm = (clearAllToBlank: boolean = false) => {
    if (clearAllToBlank) {
      setUsdCashInput('');
      setUsdZelleInput('');
      setBsCashInput('');
      setBsTransferInput('');
      setBsPosInput('');
      setNotesInput('');
      const emptyConcepts: Record<PaymentConcept, { usd: string; bs: string }> = {
        MENSUALIDAD_INTERNET: { usd: '', bs: '' },
        ANTENA: { usd: '', bs: '' },
        ROUTER_WIFI: { usd: '', bs: '' },
        MINI_UPS: { usd: '', bs: '' },
        RELOJ_ACCESORIOS: { usd: '', bs: '' },
        ONU_WIFI: { usd: '', bs: '' },
        PRODUCTOS_VARIOS: { usd: '', bs: '' },
      };
      setConceptTotalsInput(emptyConcepts);
    } else {
      // Cargar datos actuales del registro guardado para modificarlos
      const record = getDailyCashRecord(selectedDate);
      setUsdCashInput(formatBlankValue(record.usdCash));
      setUsdZelleInput(formatBlankValue(record.usdZelle));
      setBsCashInput(formatBlankValue(record.bsCash));
      setBsTransferInput(formatBlankValue(record.bsTransfer));
      setBsPosInput(formatBlankValue(record.bsPos));
      setNotesInput(record.notes || '');
      setConceptTotalsInput({
        MENSUALIDAD_INTERNET: {
          usd: formatBlankValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.usd),
          bs: formatBlankValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.bs),
        },
        ANTENA: {
          usd: formatBlankValue(record.conceptTotals?.ANTENA?.usd),
          bs: formatBlankValue(record.conceptTotals?.ANTENA?.bs),
        },
        ROUTER_WIFI: {
          usd: formatBlankValue(record.conceptTotals?.ROUTER_WIFI?.usd),
          bs: formatBlankValue(record.conceptTotals?.ROUTER_WIFI?.bs),
        },
        MINI_UPS: {
          usd: formatBlankValue(record.conceptTotals?.MINI_UPS?.usd),
          bs: formatBlankValue(record.conceptTotals?.MINI_UPS?.bs),
        },
        RELOJ_ACCESORIOS: {
          usd: formatBlankValue(record.conceptTotals?.RELOJ_ACCESORIOS?.usd),
          bs: formatBlankValue(record.conceptTotals?.RELOJ_ACCESORIOS?.bs),
        },
        ONU_WIFI: {
          usd: formatBlankValue(record.conceptTotals?.ONU_WIFI?.usd),
          bs: formatBlankValue(record.conceptTotals?.ONU_WIFI?.bs),
        },
        PRODUCTOS_VARIOS: {
          usd: formatBlankValue(record.conceptTotals?.PRODUCTOS_VARIOS?.usd),
          bs: formatBlankValue(record.conceptTotals?.PRODUCTOS_VARIOS?.bs),
        },
      });
    }
    setIsFormOpen(true);
  };

  // Parse numeric values (empty string or NaN is treated as 0)
  const bcvRate = useMemo(() => {
    const val = parseInputValue(bcvRateInput);
    return isNaN(val) || val <= 0 ? 1 : val;
  }, [bcvRateInput]);

  const numUsdCash = useMemo(() => {
    return parseInputValue(usdCashInput);
  }, [usdCashInput]);

  const numUsdZelle = useMemo(() => {
    return parseInputValue(usdZelleInput);
  }, [usdZelleInput]);

  const numBsCash = useMemo(() => {
    return parseInputValue(bsCashInput);
  }, [bsCashInput]);

  const numBsTransfer = useMemo(() => {
    return parseInputValue(bsTransferInput);
  }, [bsTransferInput]);

  const numBsPos = useMemo(() => {
    return parseInputValue(bsPosInput);
  }, [bsPosInput]);

  // Totales de Conceptos Calculados en Vivo (se actualizan instantáneamente)
  const liveConceptTotals = useMemo(() => {
    const map: Record<PaymentConcept, { usd: number; bs: number; equivUsd: number }> = {
      MENSUALIDAD_INTERNET: { usd: 0, bs: 0, equivUsd: 0 },
      ANTENA: { usd: 0, bs: 0, equivUsd: 0 },
      ROUTER_WIFI: { usd: 0, bs: 0, equivUsd: 0 },
      MINI_UPS: { usd: 0, bs: 0, equivUsd: 0 },
      RELOJ_ACCESORIOS: { usd: 0, bs: 0, equivUsd: 0 },
      ONU_WIFI: { usd: 0, bs: 0, equivUsd: 0 },
      PRODUCTOS_VARIOS: { usd: 0, bs: 0, equivUsd: 0 },
    };

    let totalUsdConcepts = 0;
    let totalBsConcepts = 0;

    (Object.keys(PAYMENT_CONCEPTS) as PaymentConcept[]).forEach((key) => {
      const inputVals = conceptTotalsInput[key];
      const savedVals = currentRecord.conceptTotals?.[key];

      const u = isFormOpen
        ? parseInputValue(inputVals?.usd)
        : ((savedVals?.usd ?? 0) > 0 ? (savedVals?.usd ?? 0) : parseInputValue(inputVals?.usd));

      const b = isFormOpen
        ? parseInputValue(inputVals?.bs)
        : ((savedVals?.bs ?? 0) > 0 ? (savedVals?.bs ?? 0) : parseInputValue(inputVals?.bs));

      const equiv = u + (bcvRate > 0 ? b / bcvRate : 0);
      map[key] = { usd: u, bs: b, equivUsd: equiv };
      totalUsdConcepts += u;
      totalBsConcepts += b;
    });

    return {
      map,
      totalUsdConcepts,
      totalBsConcepts,
      totalEquivUsd: totalUsdConcepts + (bcvRate > 0 ? totalBsConcepts / bcvRate : 0),
    };
  }, [conceptTotalsInput, currentRecord, isFormOpen, bcvRate]);

  // Sincronizar suma de conceptos a totales de caja
  const handleSyncConceptsToCashTotals = () => {
    if (liveConceptTotals.totalUsdConcepts > 0) {
      setUsdCashInput(liveConceptTotals.totalUsdConcepts.toFixed(2));
      setUsdZelleInput('');
    }
    if (liveConceptTotals.totalBsConcepts > 0) {
      setBsCashInput(liveConceptTotals.totalBsConcepts.toFixed(2));
      setBsTransferInput('');
      setBsPosInput('');
    }
  };

  // Asignar los totales de caja a Mensualidad Internet
  const handleAssignTotalsToInternet = () => {
    const totalUsdVal = (numUsdCash + numUsdZelle).toFixed(2);
    const totalBsVal = (numBsCash + numBsTransfer + numBsPos).toFixed(2);
    setConceptTotalsInput((prev) => ({
      ...prev,
      MENSUALIDAD_INTERNET: {
        usd: totalUsdVal !== '0.00' ? totalUsdVal : prev.MENSUALIDAD_INTERNET.usd,
        bs: totalBsVal !== '0.00' ? totalBsVal : prev.MENSUALIDAD_INTERNET.bs,
      },
    }));
  };

  // Limpiar todo el cuadre del día a cero (0.00)
  const handleResetDayToZero = () => {
    setUsdCashInput('');
    setUsdZelleInput('');
    setBsCashInput('');
    setBsTransferInput('');
    setBsPosInput('');
    setNotesInput('');

    const emptyConceptsInput: Record<PaymentConcept, { usd: string; bs: string }> = {
      MENSUALIDAD_INTERNET: { usd: '', bs: '' },
      ANTENA: { usd: '', bs: '' },
      ROUTER_WIFI: { usd: '', bs: '' },
      MINI_UPS: { usd: '', bs: '' },
      RELOJ_ACCESORIOS: { usd: '', bs: '' },
      ONU_WIFI: { usd: '', bs: '' },
      PRODUCTOS_VARIOS: { usd: '', bs: '' },
    };
    setConceptTotalsInput(emptyConceptsInput);

    const cleanRecord: DailyCashRecord = {
      id: `CUADRE-${selectedDate}`,
      date: selectedDate,
      exchangeRate: bcvRate,
      usdCash: 0,
      usdZelle: 0,
      bsCash: 0,
      bsTransfer: 0,
      bsPos: 0,
      conceptTotals: {
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0 },
        ANTENA: { usd: 0, bs: 0 },
        ROUTER_WIFI: { usd: 0, bs: 0 },
        MINI_UPS: { usd: 0, bs: 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0 },
        ONU_WIFI: { usd: 0, bs: 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0 },
      },
      entries: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    saveDailyCash(cleanRecord);
    setIsFormOpen(false);
  };

  // 1. DÓLARES: Total Dólares y Clientes en Dólares (÷ 20$)
  const totalUsd = useMemo(() => {
    return Number((numUsdCash + numUsdZelle).toFixed(2));
  }, [numUsdCash, numUsdZelle]);

  const clientsUsd = useMemo(() => {
    return totalUsd / 20;
  }, [totalUsd]);

  // 2. BOLÍVARES: Dividir al BCV del día y después dividir en 25$
  const totalBs = useMemo(() => {
    return Number((numBsCash + numBsTransfer + numBsPos).toFixed(2));
  }, [numBsCash, numBsTransfer, numBsPos]);

  const totalBsDividedBcv = useMemo(() => {
    return bcvRate > 0 ? totalBs / bcvRate : 0;
  }, [totalBs, bcvRate]);

  const clientsBs = useMemo(() => {
    return totalBsDividedBcv / 25;
  }, [totalBsDividedBcv]);

  // 3. RESULTADO GENERAL: Suma de los dos = Total de clientes pagados el día
  const totalClientsPaid = useMemo(() => {
    return clientsUsd + clientsBs;
  }, [clientsUsd, clientsBs]);

  const grandTotalUsdEquiv = useMemo(() => {
    return totalUsd + totalBsDividedBcv;
  }, [totalUsd, totalBsDividedBcv]);

  // GUARDAR Y VOLVER A LA VENTANA:
  // "cuando guarde el cuadre de caja debe quitar el recuadro de guardar y volver a la ventana"
  const handleSaveAndReturnToWindow = () => {
    if (bcvRate > 0) {
      setExchangeRate(bcvRate);
    }

    const finalConcepts: Record<PaymentConcept, { usd: number; bs: number }> = {
      MENSUALIDAD_INTERNET: {
        usd: parseInputValue(conceptTotalsInput.MENSUALIDAD_INTERNET?.usd),
        bs: parseInputValue(conceptTotalsInput.MENSUALIDAD_INTERNET?.bs),
      },
      ANTENA: {
        usd: parseInputValue(conceptTotalsInput.ANTENA?.usd),
        bs: parseInputValue(conceptTotalsInput.ANTENA?.bs),
      },
      ROUTER_WIFI: {
        usd: parseInputValue(conceptTotalsInput.ROUTER_WIFI?.usd),
        bs: parseInputValue(conceptTotalsInput.ROUTER_WIFI?.bs),
      },
      MINI_UPS: {
        usd: parseInputValue(conceptTotalsInput.MINI_UPS?.usd),
        bs: parseInputValue(conceptTotalsInput.MINI_UPS?.bs),
      },
      RELOJ_ACCESORIOS: {
        usd: parseInputValue(conceptTotalsInput.RELOJ_ACCESORIOS?.usd),
        bs: parseInputValue(conceptTotalsInput.RELOJ_ACCESORIOS?.bs),
      },
      ONU_WIFI: {
        usd: parseInputValue(conceptTotalsInput.ONU_WIFI?.usd),
        bs: parseInputValue(conceptTotalsInput.ONU_WIFI?.bs),
      },
      PRODUCTOS_VARIOS: {
        usd: parseInputValue(conceptTotalsInput.PRODUCTOS_VARIOS?.usd),
        bs: parseInputValue(conceptTotalsInput.PRODUCTOS_VARIOS?.bs),
      },
    };

    const updatedRecord: DailyCashRecord = {
      id: `CUADRE-${selectedDate}`,
      date: selectedDate,
      exchangeRate: bcvRate,
      usdCash: numUsdCash,
      usdZelle: numUsdZelle,
      bsCash: numBsCash,
      bsTransfer: numBsTransfer,
      bsPos: numBsPos,
      conceptTotals: finalConcepts,
      entries: currentRecord.entries || [],
      notes: notesInput.trim(),
      updatedAt: new Date().toISOString(),
    };

    saveDailyCash(updatedRecord);

    // Actualizar inmediatamente el estado en memoria para que no haya retraso
    const refreshedMap: Record<PaymentConcept, { usd: string; bs: string }> = {
      MENSUALIDAD_INTERNET: {
        usd: formatBlankValue(finalConcepts.MENSUALIDAD_INTERNET.usd),
        bs: formatBlankValue(finalConcepts.MENSUALIDAD_INTERNET.bs),
      },
      ANTENA: {
        usd: formatBlankValue(finalConcepts.ANTENA.usd),
        bs: formatBlankValue(finalConcepts.ANTENA.bs),
      },
      ROUTER_WIFI: {
        usd: formatBlankValue(finalConcepts.ROUTER_WIFI.usd),
        bs: formatBlankValue(finalConcepts.ROUTER_WIFI.bs),
      },
      MINI_UPS: {
        usd: formatBlankValue(finalConcepts.MINI_UPS.usd),
        bs: formatBlankValue(finalConcepts.MINI_UPS.bs),
      },
      RELOJ_ACCESORIOS: {
        usd: formatBlankValue(finalConcepts.RELOJ_ACCESORIOS.usd),
        bs: formatBlankValue(finalConcepts.RELOJ_ACCESORIOS.bs),
      },
      ONU_WIFI: {
        usd: formatBlankValue(finalConcepts.ONU_WIFI.usd),
        bs: formatBlankValue(finalConcepts.ONU_WIFI.bs),
      },
      PRODUCTOS_VARIOS: {
        usd: formatBlankValue(finalConcepts.PRODUCTOS_VARIOS.usd),
        bs: formatBlankValue(finalConcepts.PRODUCTOS_VARIOS.bs),
      },
    };
    setConceptTotalsInput(refreshedMap);

    // QUITAR EL RECUADRO DE GUARDAR Y VOLVER A LA VENTANA:
    setIsFormOpen(false);
    setIsSavedSuccess(true);
    setTimeout(() => {
      setIsSavedSuccess(false);
    }, 4000);
  };

  // Export CSV
  const handleExportCSV = () => {
    const csvRows = [
      ['CUADRE DE CAJA DIARIO - SISTEMA REDSURCA'],
      ['Fecha del Cuadre', selectedDate],
      ['Tasa Oficial BCV del Día (Bs/$)', bcvRate.toString()],
      [],
      ['1. INGRESOS EN DOLARES ($)'],
      ['Dólares Efectivo ($)', numUsdCash.toFixed(2)],
      ['Dólares por Zelle ($)', numUsdZelle.toFixed(2)],
      ['TOTAL DOLARES', totalUsd.toFixed(2)],
      ['Formula Divisor Clientes en USD', 'Total Dolares / 20$'],
      ['CLIENTES EN DOLARES', clientsUsd.toFixed(2)],
      [],
      ['2. INGRESOS EN BOLIVARES (Bs.)'],
      ['Bolívares Efectivo (Bs.)', numBsCash.toFixed(2)],
      ['Bolívares Transferencia / Pago Móvil (Bs.)', numBsTransfer.toFixed(2)],
      ['Bolívares Punto de Venta (Bs.)', numBsPos.toFixed(2)],
      ['TOTAL BOLIVARES', totalBs.toFixed(2)],
      ['Paso 1: Dividido a Tasa BCV (Bs / BCV)', totalBsDividedBcv.toFixed(2)],
      ['Paso 2: Dividido en 25$', 'Total en Dolares / 25$'],
      ['CLIENTES EN BOLIVARES', clientsBs.toFixed(2)],
      [],
      ['3. RESULTADO GENERAL CONSOLIDADO'],
      ['TOTAL CLIENTES PAGADOS EL DIA', totalClientsPaid.toFixed(2)],
      ['TOTAL VALORIZADO EN CAJA (USD)', grandTotalUsdEquiv.toFixed(2)],
      [],
      ['4. COBROS POR PRODUCTOS / CONCEPTOS'],
      ['Concepto', 'Total USD ($)', 'Total Bolivares (Bs.)'],
      ...Object.entries(liveConceptTotals.map).map(([k, val]) => [
        PAYMENT_CONCEPTS[k as PaymentConcept]?.label || k,
        val.usd.toFixed(2),
        val.bs.toFixed(2),
      ]),
      [],
      ['Observaciones', `"${notesInput}"`],
    ];

    const csvContent = csvRows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cuadre_caja_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3 font-sans text-slate-900">
      {/* 1. BARRA SUPERIOR DE CONTROL (ESTILO SCREENSHOT 1/3/4) */}
      <div className="bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Receipt className="w-5 h-5 text-[#0b3c75]" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900">
                Arqueo & Cuadre de Caja Diario
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#fefce8] text-[#0b3c75] border border-[#94a3b8]">
                Divisas & Bolívares
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Fórmula ISP: Total Dólares ÷ $20 + (Total Bolívares ÷ Tasa BCV) ÷ $25 = Clientes Pagados.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 bg-white border border-[#94a3b8] px-2.5 py-1">
            <Calendar className="w-3.5 h-3.5 text-[#0b3c75]" />
            <span className="text-[11px] text-slate-600 font-semibold">Fecha:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-[#fefce8] border border-[#cbd5e1] px-1.5 py-0.5 text-slate-900 text-xs font-mono font-bold cursor-pointer"
            />
          </div>

          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="tpv-btn-bevel px-2.5 py-1 text-xs font-bold text-[#0b3c75] cursor-pointer"
            >
              Ir a Hoy
            </button>
          )}

          {/* TASA OFICIAL BCV DEL DÍA EN CURSO */}
          <div className="flex items-center gap-1.5 bg-white border border-[#94a3b8] px-2.5 py-1">
            <TrendingUp className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
            <span className="text-[10px] text-[#15803d] font-bold uppercase">Tasa BCV:</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={bcvRateInput}
              onChange={(e) => setBcvRateInput(e.target.value)}
              placeholder="893.22"
              className="w-20 bg-[#fefce8] border border-[#94a3b8] px-1.5 py-0.5 text-xs font-mono font-bold text-slate-900 text-right"
              title="Tasa oficial del Banco Central de Venezuela vigente para hoy"
            />
            <span className="text-[11px] font-mono text-[#15803d] font-bold">Bs/$</span>
            <button
              type="button"
              onClick={handleSyncBCVRate}
              disabled={isFetchingBCV}
              className="tpv-btn-bevel p-1 text-[#15803d] cursor-pointer disabled:opacity-50"
              title="Sincronizar en vivo con la tasa oficial publicada por el BCV hoy"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingBCV ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsPrintModalOpen(true)}
            className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#0b3c75]" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#15803d]" />
            <span>Exportar</span>
          </button>
        </div>
      </div>

      {/* CONFIRMACIÓN DE GUARDADO EXITOSO */}
      {isSavedSuccess && (
        <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between text-xs text-[#166534]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              <strong>¡Cuadre guardado exitosamente!</strong> Se actualizaron los totales del día {selectedDate}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsSavedSuccess(false)}
            className="font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODO 1: RECUADRO DE ENTRADA Y GUARDAR (SI isFormOpen === true) */}
      {/* ======================================================== */}
      {isFormOpen ? (
        <div className="bg-[#ece9d8] border-2 border-[#0b3c75] p-3.5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-[#c8c3b4]">
            <div className="flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-[#0b3c75]" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ingreso de Cifras de Caja del Día ({selectedDate})
                </h2>
                <p className="text-[11px] text-slate-600">
                  Coloque las cifras directamente en las casillas amarillas. Al guardar, volverá a la ventana de resumen.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleOpenForm(true)}
                className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 font-semibold text-slate-800 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5 text-[#0b3c75]" />
                <span>Poner Todo en Blanco</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 font-semibold text-[#b91c1c] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {/* 1. DÓLARES */}
            <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
              <span className="tpv-groupbox-title">Ingresos en Dólares ($) — Divisor ÷ $20</span>
              <div className="space-y-2 text-xs">
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-800 mb-0.5">
                    <span className="flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-[#15803d]" />
                      Dólares Efectivo ($):
                    </span>
                    <span className="text-[10px] text-slate-500">Billetes en caja</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={usdCashInput}
                    onChange={(e) => setUsdCashInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-800 mb-0.5">
                    <span className="flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5 text-[#0b3c75]" />
                      Dólares por Zelle ($):
                    </span>
                    <span className="text-[10px] text-slate-500">Transferencias</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={usdZelleInput}
                    onChange={(e) => setUsdZelleInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div className="p-2 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#166534] font-bold uppercase block">Total Dólares:</span>
                    <span className="text-[11px] font-mono text-slate-700">${totalUsd.toFixed(2)} ÷ $20 =</span>
                  </div>
                  <div className="text-right font-mono text-base font-black text-[#15803d]">
                    {clientsUsd.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-700">clientes</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. BOLÍVARES */}
            <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
              <span className="tpv-groupbox-title">Ingresos en Bolívares (Bs.) — ÷ BCV ({bcvRate.toFixed(2)}) ÷ $25</span>
              <div className="space-y-2 text-xs">
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-800 mb-0.5">
                    <span className="flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-[#0b3c75]" />
                      Bolívares en Efectivo:
                    </span>
                    <span className="text-[10px] text-slate-500">Billetes en Bs.</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={bsCashInput}
                    onChange={(e) => setBsCashInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-800 mb-0.5">
                    <span className="flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5 text-[#0b3c75]" />
                      Transferencia / Pago Móvil:
                    </span>
                    <span className="text-[10px] text-slate-500">Bancos</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={bsTransferInput}
                    onChange={(e) => setBsTransferInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-slate-800 mb-0.5">
                    <span className="flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[#1d4ed8]" />
                      Punto de Venta (Tarjeta POS):
                    </span>
                    <span className="text-[10px] text-slate-500">Cierre lote</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={bsPosInput}
                    onChange={(e) => setBsPosInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div className="p-2 bg-[#dbeafe] border border-[#60a5fa] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#0b3c75] font-bold uppercase block">Total Bolívares:</span>
                    <span className="text-[10px] font-mono text-slate-700">
                      Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 0 })} ÷ BCV = ${totalBsDividedBcv.toFixed(2)} USD
                    </span>
                  </div>
                  <div className="text-right font-mono text-base font-black text-[#0b3c75]">
                    {clientsBs.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-700">clientes</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desglose de Conceptos */}
          <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
            <span className="tpv-groupbox-title">Desglose por Producto / Concepto (Cifras en Blanco)</span>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-slate-600">
                Coloque las cifras de cada rubro. Se actualizan en tiempo real:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold text-[#166534] bg-[#dcfce7] px-2 py-0.5 border border-[#86efac]">
                  Suma $: ${liveConceptTotals.totalUsdConcepts.toFixed(2)}
                </span>
                <span className="text-[10px] font-mono font-bold text-[#0b3c75] bg-[#dbeafe] px-2 py-0.5 border border-[#60a5fa]">
                  Suma Bs.: Bs. {liveConceptTotals.totalBsConcepts.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
                <button
                  type="button"
                  onClick={handleSyncConceptsToCashTotals}
                  className="tpv-btn-primary px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                >
                  ⚡ Aplicar a Caja
                </button>
                <button
                  type="button"
                  onClick={handleAssignTotalsToInternet}
                  className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                >
                  ⚡ Asignar a Internet
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
              {Object.entries(PAYMENT_CONCEPTS).map(([key, info]) => {
                const conceptKey = key as PaymentConcept;
                const currentVals = conceptTotalsInput[conceptKey] || { usd: '', bs: '' };
                const equivConceptUsd =
                  parseInputValue(currentVals.usd) +
                  (bcvRate > 0 ? parseInputValue(currentVals.bs) / bcvRate : 0);

                return (
                  <div key={key} className="p-2 bg-white border border-[#94a3b8] space-y-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-800 block truncate" title={info.label}>
                        {info.label}
                      </span>
                      <div className="mt-1">
                        <span className="text-[9px] text-slate-500 font-mono block">$ USD:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={currentVals.usd}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConceptTotalsInput((prev) => ({
                              ...prev,
                              [conceptKey]: { ...(prev[conceptKey] || { usd: '', bs: '' }), usd: val },
                            }));
                          }}
                          placeholder="0.00"
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-1.5 py-0.5 text-xs font-mono font-bold text-[#15803d] text-right"
                        />
                      </div>
                      <div className="mt-1">
                        <span className="text-[9px] text-slate-500 font-mono block">Bs.:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={currentVals.bs}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConceptTotalsInput((prev) => ({
                              ...prev,
                              [conceptKey]: { ...(prev[conceptKey] || { usd: '', bs: '' }), bs: val },
                            }));
                          }}
                          placeholder="0.00"
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-1.5 py-0.5 text-xs font-mono font-bold text-[#0b3c75] text-right"
                        />
                      </div>
                    </div>
                    <div className="pt-1 border-t border-[#e5e7eb] text-[9px] font-mono text-slate-600 text-right">
                      ≈ ${equivConceptUsd.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-0.5">
              Observaciones del Cuadre (Opcional):
            </label>
            <input
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Ej. Billetes verificados. Lote de punto de venta sin descuadre."
              className="w-full bg-white border border-[#94a3b8] px-2.5 py-1 text-xs text-slate-900"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#f1f0ea] p-3 border border-[#94a3b8]">
            <div>
              <div className="text-[11px] text-slate-600 font-semibold">Total Calculado en Vivo:</div>
              <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="text-[#0b3c75] font-mono font-black text-base">
                  {totalClientsPaid.toFixed(1)} Clientes Totales
                </span>
                <span className="text-xs text-slate-600 font-normal">
                  ({clientsUsd.toFixed(1)} en $ + {clientsBs.toFixed(1)} en Bs.)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto text-xs">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="tpv-btn-bevel px-3.5 py-1.5 font-semibold cursor-pointer"
              >
                Volver a la Ventana
              </button>
              <button
                type="button"
                onClick={handleSaveAndReturnToWindow}
                className="tpv-btn-primary flex items-center justify-center gap-1.5 px-5 py-1.5 font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar Cuadre de Caja</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================== */
        /* MODO 2: VENTANA LIMPIA DEL CUADRE DE CAJA (RESUMEN)       */
        /* ======================================================== */
        <div className="space-y-3">
          {/* BARRA PRINCIPAL DE ACCIÓN */}
          <div className="p-3 bg-white border border-[#b6b2a3] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Calculator className="w-5 h-5 text-[#0b3c75]" />
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  {hasExistingData
                    ? `Cuadre Registrado para el Día ${selectedDate}`
                    : `Sin Cifras Registradas para el Día ${selectedDate}`}
                </h3>
                <p className="text-[11px] text-slate-600">
                  {hasExistingData
                    ? 'Puede modificar las cifras o cargar un nuevo conteo con las entradas en blanco.'
                    : 'Haga clic en el botón para colocar las cifras del arqueo directamente.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleOpenForm(true)}
                className="tpv-btn-primary flex items-center gap-1.5 px-3 py-1.5 font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar Cuadre de Caja Diario</span>
              </button>

              {hasExistingData && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenForm(false)}
                    className="tpv-btn-bevel flex items-center gap-1 px-3 py-1.5 font-semibold text-slate-800 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#0b3c75]" />
                    <span>Modificar Cifras</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetDayToZero}
                    className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1.5 font-semibold text-[#b91c1c] cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Poner en 0.00</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* TABLERO DE 3 PANELES (DÓLARES | BOLÍVARES | TOTAL NAVY CONSOLIDADO) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* 1. DÓLARES */}
            <div className="lg:col-span-4 bg-white border border-[#b6b2a3] p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-[#cbd5e1]">
                  <h2 className="text-xs font-bold text-slate-900 uppercase">Ingresos en Dólares ($)</h2>
                  <span className="text-[10px] font-mono text-[#166534] font-bold px-2 py-0.5 bg-[#dcfce7] border border-[#86efac]">
                    USD
                  </span>
                </div>

                <div className="space-y-2 mt-2.5 text-xs">
                  <div className="flex items-center justify-between p-2 tpv-row-yellow border border-[#cbd5e1]">
                    <span className="text-slate-700 font-medium">Dólares Efectivo ($):</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      ${numUsdCash.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 tpv-row-yellow border border-[#cbd5e1]">
                    <span className="text-slate-700 font-medium">Dólares por Zelle ($):</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      ${numUsdZelle.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="p-2 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-[#166534]">Total General Dólares:</span>
                    <span className="font-mono font-black text-[#15803d] tabular-nums text-base">
                      ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 bg-[#f1f0ea] border border-[#b6b2a3] space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#166534] uppercase">
                  <span>Fórmula Clientes en Dólares:</span>
                  <span className="font-mono bg-[#dcfce7] px-1.5 border border-[#86efac]">÷ $20</span>
                </div>
                <div className="text-[10px] text-slate-600 font-mono">${totalUsd.toFixed(2)} USD ÷ $20 =</div>
                <div className="flex items-baseline justify-between pt-1 border-t border-[#cbd5e1]">
                  <span className="text-xs font-semibold text-slate-800">Clientes en Dólares:</span>
                  <div className="text-xl font-black font-mono text-[#15803d]">
                    {clientsUsd.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-600">clientes</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. BOLÍVARES */}
            <div className="lg:col-span-4 bg-white border border-[#b6b2a3] p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-[#cbd5e1]">
                  <h2 className="text-xs font-bold text-slate-900 uppercase">Ingresos en Bolívares (Bs.)</h2>
                  <span className="text-[10px] font-mono text-[#0b3c75] font-bold px-2 py-0.5 bg-[#dbeafe] border border-[#60a5fa]">
                    BS
                  </span>
                </div>

                <div className="space-y-2 mt-2.5 text-xs">
                  <div className="flex items-center justify-between p-2 tpv-row-yellow border border-[#cbd5e1]">
                    <span className="text-slate-700 font-medium">Bolívares Efectivo:</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      Bs. {numBsCash.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 tpv-row-yellow border border-[#cbd5e1]">
                    <span className="text-slate-700 font-medium">Transferencia / Pago Móvil:</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      Bs. {numBsTransfer.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 tpv-row-yellow border border-[#cbd5e1]">
                    <span className="text-slate-700 font-medium">Punto de Venta (POS):</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      Bs. {numBsPos.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="p-2 bg-[#dbeafe] border border-[#60a5fa] flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-[#0b3c75]">Total General Bolívares:</span>
                    <span className="font-mono font-black text-[#0b3c75] tabular-nums text-base">
                      Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 bg-[#f1f0ea] border border-[#b6b2a3] space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#0b3c75] uppercase">
                  <span>Cálculo Clientes en Bolívares:</span>
                  <span className="font-mono bg-[#dbeafe] px-1.5 border border-[#60a5fa]">÷ BCV ÷ $25</span>
                </div>
                <div className="text-[10px] font-mono text-slate-700 bg-white p-1.5 border border-[#cbd5e1] flex justify-between">
                  <span>Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 0 })} ÷ {bcvRate.toFixed(2)} =</span>
                  <strong>${totalBsDividedBcv.toFixed(2)} USD</strong>
                </div>
                <div className="flex items-baseline justify-between pt-1 border-t border-[#cbd5e1]">
                  <span className="text-xs font-semibold text-slate-800">Clientes en Bolívares:</span>
                  <div className="text-xl font-black font-mono text-[#0b3c75]">
                    {clientsBs.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-600">clientes</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. TOTAL CONSOLIDADO (ESTILO CAJA AZUL MARINO SCREENSHOT 1) */}
            <div className="lg:col-span-4 bg-white border-2 border-[#0b3c75] p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-[#cbd5e1]">
                  <h2 className="text-xs font-bold text-slate-900 uppercase">Resultado Consolidado</h2>
                  <span className="text-[10px] font-mono text-[#0b3c75] bg-[#f1f0ea] px-2 py-0.5 border border-[#94a3b8] font-bold">
                    {selectedDate}
                  </span>
                </div>

                {/* NAVY TOTAL BOX WITH GOLD TEXT */}
                <div className="tpv-total-navy mt-3 py-4 px-3 text-center space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                    TOTAL CLIENTES PAGADOS EL DÍA
                  </div>
                  <div className="text-4xl font-black font-mono text-[#facc15] tabular-nums">
                    {totalClientsPaid.toFixed(1)}
                  </div>
                  <div className="text-xs font-mono text-white">
                    {clientsUsd.toFixed(1)} en $ + {clientsBs.toFixed(1)} en Bs.
                  </div>
                </div>

                <div className="mt-3 p-2.5 bg-[#f1f0ea] border border-[#cbd5e1] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span>Total en Dólares ($):</span>
                    <strong className="font-mono text-[#15803d]">${totalUsd.toFixed(2)} USD</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Total en Bolívares (Bs.):</span>
                    <strong className="font-mono text-[#0b3c75]">
                      Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Equivalente Bs. al BCV:</span>
                    <strong className="font-mono text-slate-900">${totalBsDividedBcv.toFixed(2)} USD</strong>
                  </div>
                  <div className="pt-1.5 border-t border-[#94a3b8] flex items-center justify-between">
                    <span className="font-bold">Valor Total en Caja ($):</span>
                    <strong className="font-mono text-base text-[#15803d]">
                      ${grandTotalUsdEquiv.toFixed(2)} USD
                    </strong>
                  </div>
                </div>
              </div>

              {notesInput && (
                <div className="p-2 bg-[#fefce8] border border-[#cbd5e1] text-xs text-slate-800">
                  <strong>Nota:</strong> {notesInput}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. HISTORIAL DE CUADRES DIARIOS (LISTA CLARA EN FILAS) */}
      <div className="bg-white border border-[#94a3b8] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-[#0b3c75] uppercase flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>Historial de Cuadres Guardados</span>
            </h3>
            <p className="text-[11px] text-slate-600">
              Haz clic en "Ver en Ventana" para cargar cualquier día anterior.
            </p>
          </div>
        </div>

        <div className="border border-[#94a3b8] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                  <th className="py-2 px-3 border-r border-[#cbd5e1] font-mono">Fecha</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">Tasa BCV</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">Total USD ($)</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">Clientes USD (÷20)</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">Total Bs.</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">Clientes Bs.</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono font-bold text-[#0b3c75]">
                    Total Clientes Pagados
                  </th>
                  <th className="py-2 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {dailyCashRecords.map((rec) => {
                  const recUsd = rec.usdCash + rec.usdZelle;
                  const recBs = rec.bsCash + rec.bsTransfer + rec.bsPos;
                  const recRate = rec.exchangeRate || 893.22;
                  const recClientsUsd = recUsd / 20;
                  const recBsInUsd = recRate > 0 ? recBs / recRate : 0;
                  const recClientsBs = recBsInUsd / 25;
                  const recTotalClients = recClientsUsd + recClientsBs;
                  const isCurrent = rec.date === selectedDate;

                  return (
                    <tr
                      key={rec.id}
                      className={isCurrent ? 'bg-[#fef9c3] font-semibold' : 'tpv-row-yellow'}
                    >
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-slate-900">
                        {rec.date}
                        {isCurrent && (
                          <span className="ml-2 px-1.5 py-0.5 text-[9px] bg-[#dbeafe] text-[#0b3c75] border border-[#60a5fa] font-bold">
                            En Pantalla
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-slate-700">
                        {recRate.toFixed(2)} Bs/$
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-[#15803d] font-bold">
                        ${recUsd.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-slate-700">
                        {recClientsUsd.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-[#0b3c75] font-bold">
                        Bs. {recBs.toLocaleString('es-VE', { minimumFractionDigits: 0 })}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-slate-700">
                        {recClientsBs.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-sm font-black text-[#0b3c75]">
                        {recTotalClients.toFixed(1)}
                      </td>
                      <td className="py-1.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(rec.date);
                            setIsFormOpen(false);
                          }}
                          className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                        >
                          Ver en Ventana
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL: ACTA DE CUADRE DIARIO IMPRIMIBLE */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="bg-white border-2 border-[#0b3c75] w-full max-w-2xl my-8 text-slate-900 shadow-2xl overflow-hidden print:m-0 print:border-none print:shadow-none print:w-full">
            <div className="tpv-titlebar flex items-center justify-between px-3 py-2 text-xs font-bold print:hidden">
              <span>Acta de Cuadre Diario — {selectedDate}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="tpv-btn-bevel px-3 py-0.5 text-slate-900 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 p-3 bg-[#f8f7f2] border border-[#94a3b8]">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-bold">Fecha del Cuadre:</div>
                  <div className="font-mono font-bold text-slate-900 text-sm">{selectedDate}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-bold">Tasa Oficial BCV del Día:</div>
                  <div className="font-mono font-bold text-[#15803d] text-sm">{bcvRate.toFixed(2)} Bs./USD</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-bold text-[#15803d] uppercase text-[11px]">1. Ingresos en Dólares ($ USD)</h4>
                <div className="border border-[#94a3b8] divide-y divide-[#cbd5e1]">
                  <div className="flex justify-between p-2">
                    <span>Dólares Efectivo ($):</span>
                    <span className="font-mono font-bold">${numUsdCash.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2">
                    <span>Dólares por Zelle ($):</span>
                    <span className="font-mono font-bold">${numUsdZelle.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2 bg-[#dcfce7] font-bold text-[#166534]">
                    <span>TOTAL DÓLARES:</span>
                    <span className="font-mono">${totalUsd.toFixed(2)} USD</span>
                  </div>
                  <div className="flex justify-between p-2 font-semibold">
                    <span>Clientes en Dólares (Total $ ÷ $20):</span>
                    <span className="font-mono font-bold">{clientsUsd.toFixed(1)} clientes</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-bold text-[#0b3c75] uppercase text-[11px]">2. Ingresos en Bolívares (Bs.)</h4>
                <div className="border border-[#94a3b8] divide-y divide-[#cbd5e1]">
                  <div className="flex justify-between p-2">
                    <span>Bolívares Efectivo:</span>
                    <span className="font-mono font-bold">Bs. {numBsCash.toLocaleString('es-VE', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between p-2">
                    <span>Transferencia / Pago Móvil:</span>
                    <span className="font-mono font-bold">Bs. {numBsTransfer.toLocaleString('es-VE', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between p-2">
                    <span>Punto de Venta:</span>
                    <span className="font-mono font-bold">Bs. {numBsPos.toLocaleString('es-VE', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between p-2 bg-[#dbeafe] font-bold text-[#0b3c75]">
                    <span>TOTAL BOLÍVARES:</span>
                    <span className="font-mono">Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between p-2 font-semibold">
                    <span>Dividido a Tasa BCV ({bcvRate.toFixed(2)} Bs/$):</span>
                    <span className="font-mono font-bold">${totalBsDividedBcv.toFixed(2)} USD</span>
                  </div>
                  <div className="flex justify-between p-2 font-bold">
                    <span>Clientes en Bolívares ($ equiv. ÷ 25$):</span>
                    <span className="font-mono font-bold">{clientsBs.toFixed(1)} clientes</span>
                  </div>
                </div>
              </div>

              <div className="tpv-total-navy p-4 flex items-center justify-between print:bg-gray-100 print:text-black print:border-2 print:border-black">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200 print:text-black">
                    TOTAL CLIENTES PAGADOS EL DÍA
                  </div>
                  <div className="text-[10px] font-mono text-white print:text-gray-700">
                    {clientsUsd.toFixed(1)} ($) + {clientsBs.toFixed(1)} (Bs.)
                  </div>
                </div>
                <div className="text-3xl font-black font-mono text-[#facc15] print:text-black tabular-nums">
                  {totalClientsPaid.toFixed(1)}
                </div>
              </div>

              {notesInput && (
                <div className="p-2.5 bg-[#fefce8] border border-[#cbd5e1]">
                  <span className="font-bold">Observaciones: </span>
                  <span>{notesInput}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-8 mt-4 border-t border-[#94a3b8]">
                <div className="text-center">
                  <div className="border-b border-slate-700 w-44 mx-auto mb-1"></div>
                  <span className="text-[10px] text-slate-600 uppercase font-semibold">Firma Cajero / Operador</span>
                </div>
                <div className="text-center">
                  <div className="border-b border-slate-700 w-44 mx-auto mb-1"></div>
                  <span className="text-[10px] text-slate-600 uppercase font-semibold">Firma Supervisor / Logística</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
