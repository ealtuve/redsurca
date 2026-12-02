import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Boxes,
  Calculator,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eraser,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Send,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  DailyCashRecord,
  PAYMENT_CONCEPTS,
  PaymentConcept,
} from '../types/inventory';

type ConceptInputMap = Record<PaymentConcept, { usd: string; bs: string; qty: string }>;

// Fecha local YYYY-MM-DD (evita desfase UTC en horario Venezuela)
const getLocalDateStr = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
};

// Formatea valores numéricos mostrando siempre 0.00 cuando está en cero
const formatZeroValue = (num: number | undefined): string => {
  if (num === undefined || num === null || isNaN(num) || num === 0) return '0.00';
  return num.toString();
};

// Permite solo dígitos y un separador decimal (. o ,) sin sufrir alteraciones por scroll del ratón
const sanitizeDecimalInput = (raw: string): string => {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (cleaned === '') return '';
  let result = '';
  let hasDecimal = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '.' || ch === ',') {
      if (!hasDecimal) {
        hasDecimal = true;
        result += ch;
      }
    } else {
      result += ch;
    }
  }
  return result;
};

// Si el campo está en "0.00" o "0" y el usuario escribe un dígito, reemplaza el cero automáticamente
const applyZeroAwareDecimalInput = (prevVal: string, rawNext: string): string => {
  const sanitized = sanitizeDecimalInput(rawNext);
  if ((prevVal === '0.00' || prevVal === '0') && sanitized.length > prevVal.length) {
    if (sanitized.startsWith(prevVal)) {
      const added = sanitized.slice(prevVal.length);
      if (/^\d+$/.test(added)) return added;
    }
    if (sanitized.endsWith(prevVal)) {
      const added = sanitized.slice(0, sanitized.length - prevVal.length);
      if (/^\d+$/.test(added)) return added;
    }
  }
  return sanitized;
};

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

const createZeroConceptInputs = (): ConceptInputMap => ({
  MENSUALIDAD_INTERNET: { usd: '0.00', bs: '0.00', qty: '0' },
  ANTENA: { usd: '0.00', bs: '0.00', qty: '0' },
  ROUTER_WIFI: { usd: '0.00', bs: '0.00', qty: '0' },
  MINI_UPS: { usd: '0.00', bs: '0.00', qty: '0' },
  RELOJ_ACCESORIOS: { usd: '0.00', bs: '0.00', qty: '0' },
  ONU_WIFI: { usd: '0.00', bs: '0.00', qty: '0' },
  PRODUCTOS_VARIOS: { usd: '0.00', bs: '0.00', qty: '0' },
});

const buildConceptInputsFromRecord = (record: DailyCashRecord): ConceptInputMap => ({
  MENSUALIDAD_INTERNET: {
    usd: formatZeroValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.usd),
    bs: formatZeroValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.bs),
    qty: formatZeroValue(record.conceptTotals?.MENSUALIDAD_INTERNET?.qty),
  },
  ANTENA: {
    usd: formatZeroValue(record.conceptTotals?.ANTENA?.usd),
    bs: formatZeroValue(record.conceptTotals?.ANTENA?.bs),
    qty: formatZeroValue(record.conceptTotals?.ANTENA?.qty),
  },
  ROUTER_WIFI: {
    usd: formatZeroValue(record.conceptTotals?.ROUTER_WIFI?.usd),
    bs: formatZeroValue(record.conceptTotals?.ROUTER_WIFI?.bs),
    qty: formatZeroValue(record.conceptTotals?.ROUTER_WIFI?.qty),
  },
  MINI_UPS: {
    usd: formatZeroValue(record.conceptTotals?.MINI_UPS?.usd),
    bs: formatZeroValue(record.conceptTotals?.MINI_UPS?.bs),
    qty: formatZeroValue(record.conceptTotals?.MINI_UPS?.qty),
  },
  RELOJ_ACCESORIOS: {
    usd: formatZeroValue(record.conceptTotals?.RELOJ_ACCESORIOS?.usd),
    bs: formatZeroValue(record.conceptTotals?.RELOJ_ACCESORIOS?.bs),
    qty: formatZeroValue(record.conceptTotals?.RELOJ_ACCESORIOS?.qty),
  },
  ONU_WIFI: {
    usd: formatZeroValue(record.conceptTotals?.ONU_WIFI?.usd),
    bs: formatZeroValue(record.conceptTotals?.ONU_WIFI?.bs),
    qty: formatZeroValue(record.conceptTotals?.ONU_WIFI?.qty),
  },
  PRODUCTOS_VARIOS: {
    usd: formatZeroValue(record.conceptTotals?.PRODUCTOS_VARIOS?.usd),
    bs: formatZeroValue(record.conceptTotals?.PRODUCTOS_VARIOS?.bs),
    qty: formatZeroValue(record.conceptTotals?.PRODUCTOS_VARIOS?.qty),
  },
});

export const CashRegisterView: React.FC = () => {
  const {
    dailyCashRecords,
    exchangeRate,
    setExchangeRate,
    isFetchingBCV,
    fetchLiveBCVRate,
    saveDailyCash,
    getDailyCashRecord,
  } = useInventory();

  // Current selected date (local time)
  const todayStr = useMemo(() => getLocalDateStr(), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [historySummaryDate, setHistorySummaryDate] = useState<string>(todayStr);

  // Mode: 'window' (clean overview window) vs 'edit' (form for typing figures)
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);

  // Form editable states (ALL START AT 0.00 when opening a new day)
  const [bcvRateInput, setBcvRateInput] = useState<string>(
    exchangeRate > 0 ? exchangeRate.toFixed(2) : '893.22'
  );
  const [usdCashInput, setUsdCashInput] = useState<string>('0.00');
  const [usdZelleInput, setUsdZelleInput] = useState<string>('0.00');
  const [bsCashInput, setBsCashInput] = useState<string>('0.00');
  const [bsTransferInput, setBsTransferInput] = useState<string>('0.00');
  const [bsPosInput, setBsPosInput] = useState<string>('0.00');
  const [notesInput, setNotesInput] = useState<string>('');

  // Concept totals & emitted quantities inputs (ALL START AT 0.00)
  const [conceptTotalsInput, setConceptTotalsInput] = useState<ConceptInputMap>(
    createZeroConceptInputs
  );

  const [isSavingCash, setIsSavingCash] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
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
    if (selectedDate === todayStr && exchangeRate > 0 && !isFormOpen) {
      setBcvRateInput(exchangeRate.toFixed(2));
    }
  }, [exchangeRate, selectedDate, todayStr, isFormOpen]);

  // Current record stored in context for the selected date
  const currentRecord = useMemo(() => {
    return getDailyCashRecord(selectedDate);
  }, [getDailyCashRecord, selectedDate, dailyCashRecords]);

  // Check if current date has any figures entered (cash, concepts or emitted quantities)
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

  // Reset banners and sync summary date when switching date
  useEffect(() => {
    setIsSavedSuccess(false);
    setSaveError(null);
    setHistorySummaryDate(selectedDate);
  }, [selectedDate]);

  // Hydrate display inputs from saved record when not actively editing (new day => all strictly 0.00)
  useEffect(() => {
    if (isFormOpen) return;
    const savedForDate = dailyCashRecords.find((r) => r.date === selectedDate);
    if (!savedForDate) {
      setBcvRateInput((exchangeRate > 0 ? exchangeRate : 893.22).toFixed(2));
      setUsdCashInput('0.00');
      setUsdZelleInput('0.00');
      setBsCashInput('0.00');
      setBsTransferInput('0.00');
      setBsPosInput('0.00');
      setNotesInput('');
      setConceptTotalsInput(createZeroConceptInputs());
      return;
    }

    const effectiveRate =
      selectedDate === todayStr && exchangeRate > 0
        ? savedForDate.exchangeRate && savedForDate.exchangeRate !== 50.0
          ? savedForDate.exchangeRate
          : exchangeRate
        : savedForDate.exchangeRate || exchangeRate || 893.22;

    setBcvRateInput(effectiveRate.toFixed(2));
    setUsdCashInput(formatZeroValue(savedForDate.usdCash));
    setUsdZelleInput(formatZeroValue(savedForDate.usdZelle));
    setBsCashInput(formatZeroValue(savedForDate.bsCash));
    setBsTransferInput(formatZeroValue(savedForDate.bsTransfer));
    setBsPosInput(formatZeroValue(savedForDate.bsPos));
    setNotesInput(savedForDate.notes || '');
    setConceptTotalsInput(buildConceptInputsFromRecord(savedForDate));
  }, [selectedDate, dailyCashRecords, isFormOpen, todayStr, exchangeRate]);

  // Parse numeric values safely (handles commas, whitespace, and empty strings)
  const parseInputValue = (val: string | number | undefined | null): number => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const clean = val.toString().trim().replace(/\s/g, '').replace(/,/g, '.');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
  };

  // Open the entry form: when starting a new day or clearing, EVERY field starts at 0.00
  const handleOpenForm = (resetAllToZero: boolean = false) => {
    setSaveError(null);
    const savedForDate = dailyCashRecords.find((r) => r.date === selectedDate);
    if (resetAllToZero || !savedForDate) {
      setUsdCashInput('0.00');
      setUsdZelleInput('0.00');
      setBsCashInput('0.00');
      setBsTransferInput('0.00');
      setBsPosInput('0.00');
      setNotesInput('');
      setConceptTotalsInput(createZeroConceptInputs());
    } else {
      setUsdCashInput(formatZeroValue(savedForDate.usdCash));
      setUsdZelleInput(formatZeroValue(savedForDate.usdZelle));
      setBsCashInput(formatZeroValue(savedForDate.bsCash));
      setBsTransferInput(formatZeroValue(savedForDate.bsTransfer));
      setBsPosInput(formatZeroValue(savedForDate.bsPos));
      setNotesInput(savedForDate.notes || '');
      setConceptTotalsInput(buildConceptInputsFromRecord(savedForDate));
    }
    setIsFormOpen(true);
  };

  // Aperturar un día nuevo (o reiniciar el día seleccionado completamente en cero)
  const handleChangeSelectedDate = (newDate: string) => {
    setSelectedDate(newDate);
    setHistorySummaryDate(newDate);
    setSaveError(null);
    setIsSavedSuccess(false);
    const savedForNewDate = dailyCashRecords.find((r) => r.date === newDate);
    if (!savedForNewDate) {
      setBcvRateInput((exchangeRate > 0 ? exchangeRate : 893.22).toFixed(2));
      setUsdCashInput('0.00');
      setUsdZelleInput('0.00');
      setBsCashInput('0.00');
      setBsTransferInput('0.00');
      setBsPosInput('0.00');
      setNotesInput('');
      setConceptTotalsInput(createZeroConceptInputs());
    }
    setIsFormOpen(false);
  };

  // Select a saved day from the summary table and open it for modification
  const handleSelectRecordToModify = (rec: DailyCashRecord) => {
    setSaveError(null);
    setIsSavedSuccess(false);
    setSelectedDate(rec.date);
    setHistorySummaryDate(rec.date);
    setBcvRateInput((rec.exchangeRate || exchangeRate || 893.22).toFixed(2));
    setUsdCashInput(formatZeroValue(rec.usdCash));
    setUsdZelleInput(formatZeroValue(rec.usdZelle));
    setBsCashInput(formatZeroValue(rec.bsCash));
    setBsTransferInput(formatZeroValue(rec.bsTransfer));
    setBsPosInput(formatZeroValue(rec.bsPos));
    setNotesInput(rec.notes || '');
    setConceptTotalsInput(buildConceptInputsFromRecord(rec));
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  // Totales de Conceptos Calculados en Vivo (USD y Bs.)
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
        : (savedVals?.usd ?? 0);

      const b = isFormOpen
        ? parseInputValue(inputVals?.bs)
        : (savedVals?.bs ?? 0);

      const equiv = u + (bcvRate > 0 ? b / bcvRate : 0);
      map[key] = { usd: u, bs: b, equivUsd: equiv };
      totalUsdConcepts += u;
      totalBsConcepts += b;
    });

    return {
      map,
      totalUsdConcepts: round2(totalUsdConcepts),
      totalBsConcepts: round2(totalBsConcepts),
      totalEquivUsd: round2(totalUsdConcepts + (bcvRate > 0 ? totalBsConcepts / bcvRate : 0)),
    };
  }, [conceptTotalsInput, currentRecord, isFormOpen, bcvRate]);

  // Historial ordenado del más reciente al más antiguo + resumen POR DÍA por producto
  const sortedDailyCashRecords = useMemo(() => {
    return [...dailyCashRecords].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [dailyCashRecords]);

  // Solo muestra el registro exacto del día seleccionado (si es un día nuevo, queda todo en 0.00 sin heredar el día anterior)
  const activeSummaryRecord = useMemo(() => {
    return sortedDailyCashRecords.find((r) => r.date === historySummaryDate) || null;
  }, [sortedDailyCashRecords, historySummaryDate]);

  const dailyProductSummary = useMemo(() => {
    const totalsByProduct: Record<PaymentConcept, { qty: number; usd: number; bs: number }> = {
      MENSUALIDAD_INTERNET: { qty: 0, usd: 0, bs: 0 },
      ANTENA: { qty: 0, usd: 0, bs: 0 },
      ROUTER_WIFI: { qty: 0, usd: 0, bs: 0 },
      MINI_UPS: { qty: 0, usd: 0, bs: 0 },
      RELOJ_ACCESORIOS: { qty: 0, usd: 0, bs: 0 },
      ONU_WIFI: { qty: 0, usd: 0, bs: 0 },
      PRODUCTOS_VARIOS: { qty: 0, usd: 0, bs: 0 },
    };

    let totalUsd = 0;
    let totalBs = 0;

    if (activeSummaryRecord) {
      (Object.keys(PAYMENT_CONCEPTS) as PaymentConcept[]).forEach((key) => {
        const item = activeSummaryRecord.conceptTotals?.[key];
        const u = item?.usd || 0;
        const b = item?.bs || 0;
        const q = item?.qty || 0;
        totalsByProduct[key] = { qty: q, usd: u, bs: b };
        totalUsd += u;
        totalBs += b;
      });
    }

    return {
      date: historySummaryDate,
      totalsByProduct,
      totalUsd: round2(totalUsd),
      totalBs: round2(totalBs),
    };
  }, [activeSummaryRecord, historySummaryDate]);

  // Limpiar todo el cuadre del día a cero (0.00)
  const handleResetDayToZero = async () => {
    setUsdCashInput('0.00');
    setUsdZelleInput('0.00');
    setBsCashInput('0.00');
    setBsTransferInput('0.00');
    setBsPosInput('0.00');
    setNotesInput('');
    setConceptTotalsInput(createZeroConceptInputs());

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
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0, qty: 0 },
        ANTENA: { usd: 0, bs: 0, qty: 0 },
        ROUTER_WIFI: { usd: 0, bs: 0, qty: 0 },
        MINI_UPS: { usd: 0, bs: 0, qty: 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0, qty: 0 },
        ONU_WIFI: { usd: 0, bs: 0, qty: 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0, qty: 0 },
      },
      entries: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveDailyCash(cleanRecord);
    } catch {
      // handled in sync
    }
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

  // GUARDAR Y VOLVER A LA VENTANA (guarda totales de caja, tasa BCV, observaciones y desglose por producto)
  const handleSaveAndReturnToWindow = async () => {
    if (isSavingCash) return;
    setSaveError(null);

    if (bcvRate > 0) {
      setExchangeRate(bcvRate);
    }

    const finalConcepts: Record<PaymentConcept, { usd: number; bs: number; qty?: number }> = {
      MENSUALIDAD_INTERNET: {
        usd: parseInputValue(conceptTotalsInput.MENSUALIDAD_INTERNET?.usd),
        bs: parseInputValue(conceptTotalsInput.MENSUALIDAD_INTERNET?.bs),
        qty: 0,
      },
      ANTENA: {
        usd: parseInputValue(conceptTotalsInput.ANTENA?.usd),
        bs: parseInputValue(conceptTotalsInput.ANTENA?.bs),
        qty: 0,
      },
      ROUTER_WIFI: {
        usd: parseInputValue(conceptTotalsInput.ROUTER_WIFI?.usd),
        bs: parseInputValue(conceptTotalsInput.ROUTER_WIFI?.bs),
        qty: 0,
      },
      MINI_UPS: {
        usd: parseInputValue(conceptTotalsInput.MINI_UPS?.usd),
        bs: parseInputValue(conceptTotalsInput.MINI_UPS?.bs),
        qty: 0,
      },
      RELOJ_ACCESORIOS: {
        usd: parseInputValue(conceptTotalsInput.RELOJ_ACCESORIOS?.usd),
        bs: parseInputValue(conceptTotalsInput.RELOJ_ACCESORIOS?.bs),
        qty: 0,
      },
      ONU_WIFI: {
        usd: parseInputValue(conceptTotalsInput.ONU_WIFI?.usd),
        bs: parseInputValue(conceptTotalsInput.ONU_WIFI?.bs),
        qty: 0,
      },
      PRODUCTOS_VARIOS: {
        usd: parseInputValue(conceptTotalsInput.PRODUCTOS_VARIOS?.usd),
        bs: parseInputValue(conceptTotalsInput.PRODUCTOS_VARIOS?.bs),
        qty: 0,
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

    setIsSavingCash(true);
    try {
      await saveDailyCash(updatedRecord);
      setConceptTotalsInput(buildConceptInputsFromRecord(updatedRecord));
      setHistorySummaryDate(selectedDate);
      setIsFormOpen(false);
      setIsSavedSuccess(true);
      setTimeout(() => {
        setIsSavedSuccess(false);
      }, 4500);
    } catch (error) {
      console.error('Error al guardar cuadre de caja en Firestore:', error);
      setSaveError(
        'No se pudo sincronizar el cuadre en la nube. Verifica tu conexión e intenta guardar nuevamente.'
      );
    } finally {
      setIsSavingCash(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const csvRows = [
      ['CUADRE DE CAJA DIARIO - RED SURAMERICA, C.A. (REDSURCA)'],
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
      ['Producto / Concepto', 'Total USD ($)', 'Total Bolivares (Bs.)'],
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
              onChange={(e) => handleChangeSelectedDate(e.target.value)}
              className="bg-[#fefce8] border border-[#cbd5e1] px-1.5 py-0.5 text-slate-900 text-xs font-mono font-bold cursor-pointer"
            />
          </div>

          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => handleChangeSelectedDate(todayStr)}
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
              type="text"
              inputMode="decimal"
              value={bcvRateInput}
              onChange={(e) => setBcvRateInput(sanitizeDecimalInput(e.target.value))}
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
              <strong>¡Cuadre guardado exitosamente!</strong> Se actualizaron los totales y el resumen por producto del día {selectedDate}.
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

      {/* AVISO DE ERROR DE GUARDADO */}
      {saveError && (
        <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] flex items-center justify-between text-xs text-[#991b1b]">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveError(null)}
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
                <span>Poner Todo en 0.00</span>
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
                    type="text"
                    inputMode="decimal"
                    value={usdCashInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => {
                      if (!usdCashInput.trim()) setUsdCashInput('0.00');
                    }}
                    onChange={(e) =>
                      setUsdCashInput(applyZeroAwareDecimalInput(usdCashInput, e.target.value))
                    }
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
                    type="text"
                    inputMode="decimal"
                    value={usdZelleInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => {
                      if (!usdZelleInput.trim()) setUsdZelleInput('0.00');
                    }}
                    onChange={(e) =>
                      setUsdZelleInput(applyZeroAwareDecimalInput(usdZelleInput, e.target.value))
                    }
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-[#166534] font-bold uppercase block">Total Dólares:</span>
                    <span className="text-base font-mono font-black text-[#15803d]">
                      ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono text-slate-600 block">${totalUsd.toFixed(2)} ÷ $20 =</span>
                    <div className="font-mono text-sm font-black text-[#15803d]">
                      {clientsUsd.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-700">clientes</span>
                    </div>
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
                    type="text"
                    inputMode="decimal"
                    value={bsCashInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => {
                      if (!bsCashInput.trim()) setBsCashInput('0.00');
                    }}
                    onChange={(e) =>
                      setBsCashInput(applyZeroAwareDecimalInput(bsCashInput, e.target.value))
                    }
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
                    type="text"
                    inputMode="decimal"
                    value={bsTransferInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => {
                      if (!bsTransferInput.trim()) setBsTransferInput('0.00');
                    }}
                    onChange={(e) =>
                      setBsTransferInput(
                        applyZeroAwareDecimalInput(bsTransferInput, e.target.value)
                      )
                    }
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
                    type="text"
                    inputMode="decimal"
                    value={bsPosInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => {
                      if (!bsPosInput.trim()) setBsPosInput('0.00');
                    }}
                    onChange={(e) =>
                      setBsPosInput(applyZeroAwareDecimalInput(bsPosInput, e.target.value))
                    }
                    placeholder="0.00"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                  />
                </div>

                <div className="p-2.5 bg-[#dbeafe] border border-[#60a5fa] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-[#0b3c75] font-bold uppercase block">Total Bolívares:</span>
                    <span className="text-base font-mono font-black text-[#0b3c75]">
                      Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono text-slate-600 block">
                      ÷ BCV = ${totalBsDividedBcv.toFixed(2)} USD
                    </span>
                    <div className="font-mono text-sm font-black text-[#0b3c75]">
                      {clientsBs.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-700">clientes</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desglose de Productos / Conceptos (solo Dólares y Bolívares) */}
          <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
            <span className="tpv-groupbox-title">Desglose por Producto / Concepto (Dólares y Bolívares)</span>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-slate-600">
                Ingresa los montos en <strong>$ USD</strong> y <strong>Bs.</strong> de cada rubro para guardarlos en el resumen del día:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold text-[#166534] bg-[#dcfce7] px-2 py-0.5 border border-[#86efac]">
                  Suma $: ${liveConceptTotals.totalUsdConcepts.toFixed(2)}
                </span>
                <span className="text-[10px] font-mono font-bold text-[#0b3c75] bg-[#dbeafe] px-2 py-0.5 border border-[#60a5fa]">
                  Suma Bs.: Bs. {liveConceptTotals.totalBsConcepts.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
              {Object.entries(PAYMENT_CONCEPTS).map(([key, info]) => {
                const conceptKey = key as PaymentConcept;
                const currentVals = conceptTotalsInput[conceptKey] || { usd: '0.00', bs: '0.00', qty: '0' };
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
                          type="text"
                          inputMode="decimal"
                          value={currentVals.usd}
                          onFocus={(e) => e.currentTarget.select()}
                          onBlur={() => {
                            if (!currentVals.usd.trim()) {
                              setConceptTotalsInput((prev) => ({
                                ...prev,
                                [conceptKey]: {
                                  ...(prev[conceptKey] || { usd: '0.00', bs: '0.00', qty: '0' }),
                                  usd: '0.00',
                                },
                              }));
                            }
                          }}
                          onChange={(e) => {
                            const val = applyZeroAwareDecimalInput(currentVals.usd, e.target.value);
                            setConceptTotalsInput((prev) => ({
                              ...prev,
                              [conceptKey]: {
                                ...(prev[conceptKey] || { usd: '0.00', bs: '0.00', qty: '0' }),
                                usd: val,
                              },
                            }));
                          }}
                          placeholder="0.00"
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-1.5 py-0.5 text-xs font-mono font-bold text-[#15803d] text-right"
                        />
                      </div>
                      <div className="mt-1">
                        <span className="text-[9px] text-slate-500 font-mono block">Bs.:</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={currentVals.bs}
                          onFocus={(e) => e.currentTarget.select()}
                          onBlur={() => {
                            if (!currentVals.bs.trim()) {
                              setConceptTotalsInput((prev) => ({
                                ...prev,
                                [conceptKey]: {
                                  ...(prev[conceptKey] || { usd: '0.00', bs: '0.00', qty: '0' }),
                                  bs: '0.00',
                                },
                              }));
                            }
                          }}
                          onChange={(e) => {
                            const val = applyZeroAwareDecimalInput(currentVals.bs, e.target.value);
                            setConceptTotalsInput((prev) => ({
                              ...prev,
                              [conceptKey]: {
                                ...(prev[conceptKey] || { usd: '0.00', bs: '0.00', qty: '0' }),
                                bs: val,
                              },
                            }));
                          }}
                          placeholder="0.00"
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-1.5 py-0.5 text-xs font-mono font-bold text-[#0b3c75] text-right"
                        />
                      </div>
                    </div>
                    <div className="pt-1 border-t border-[#e5e7eb] text-[9px] font-mono text-slate-600 flex items-center justify-end">
                      <span>≈ ${equivConceptUsd.toFixed(2)}</span>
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
            <div className="space-y-1">
              <div className="text-[11px] text-slate-600 font-semibold">Total Calculado en Vivo:</div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-black text-[#15803d] bg-[#dcfce7] border border-[#86efac] px-2.5 py-0.5">
                  Total Dólares: ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                </span>
                <span className="text-xs font-mono font-black text-[#0b3c75] bg-[#dbeafe] border border-[#60a5fa] px-2.5 py-0.5">
                  Total Bolívares: Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-[#0b3c75] font-mono font-black text-sm">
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
                disabled={isSavingCash}
                onClick={handleSaveAndReturnToWindow}
                className="tpv-btn-primary flex items-center justify-center gap-1.5 px-5 py-1.5 font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingCash ? 'Guardando Cuadre...' : 'Guardar Cuadre de Caja'}</span>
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
                <span>
                  {hasExistingData
                    ? 'Aperturar Nuevo Conteo (En 0.00)'
                    : 'Aperturar Día Nuevo (En 0.00)'}
                </span>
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

      {/* TABLA SENCILLA POR DÍA: RESUMEN POR PRODUCTO EN DÓLARES Y BOLÍVARES */}
      <div className="bg-white border border-[#94a3b8] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 max-w-2xl">
          <h4 className="text-xs font-bold text-[#0b3c75] uppercase flex items-center gap-1.5">
            <Boxes className="w-4 h-4" />
            <span>
              Resumen por Producto del Día — {dailyProductSummary.date} (Dólares y Bolívares)
            </span>
          </h4>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-slate-600">Día:</span>
            <select
              value={dailyProductSummary.date}
              onChange={(e) => setHistorySummaryDate(e.target.value)}
              className="bg-[#fefce8] border border-[#94a3b8] px-2 py-0.5 text-xs font-mono font-bold text-slate-900 cursor-pointer"
            >
              {!sortedDailyCashRecords.some((rec) => rec.date === selectedDate) && (
                <option value={selectedDate}>{selectedDate} (Día nuevo — 0.00)</option>
              )}
              {sortedDailyCashRecords.map((rec) => (
                <option key={rec.id} value={rec.date}>
                  {rec.date}
                </option>
              ))}
            </select>
          </div>
        </div>
          <div className="border border-[#94a3b8] overflow-hidden max-w-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Producto / Concepto</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">
                    Total Dólares ($)
                  </th>
                  <th className="py-2 px-3 text-right font-mono">
                    Total Bolívares (Bs.)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {(Object.keys(PAYMENT_CONCEPTS) as PaymentConcept[]).map((key) => {
                  const info = PAYMENT_CONCEPTS[key];
                  const agg = dailyProductSummary.totalsByProduct[key];
                  return (
                    <tr key={key} className="tpv-row-yellow">
                      <td className="py-1.5 px-3 border-r border-[#e5e7eb] font-semibold text-slate-900">
                        {info.label}
                      </td>
                      <td className="py-1.5 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#15803d]">
                        ${agg.usd.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#0b3c75]">
                        Bs. {agg.bs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#f1f0ea] border-t-2 border-[#94a3b8] font-mono font-bold text-xs">
                <tr>
                  <td className="py-2 px-3 border-r border-[#cbd5e1] text-slate-900">
                    TOTAL DEL DÍA ({dailyProductSummary.date})
                  </td>
                  <td className="py-2 px-3 border-r border-[#cbd5e1] text-right text-[#15803d]">
                    ${dailyProductSummary.totalUsd.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right text-[#0b3c75]">
                    Bs. {dailyProductSummary.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

      {/* TABLA RESUMIDA POR DÍA DE CADA CUADRE (SOLO FECHA, MONTO EN DÓLARES Y BOLÍVARES — CLIC PARA MODIFICAR) */}
      {sortedDailyCashRecords.length > 0 && (
        <div className="bg-white border border-[#94a3b8] p-3.5 space-y-2">
          <div className="max-w-2xl">
            <h4 className="text-xs font-bold text-[#0b3c75] uppercase flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>Resumen de Cuadres por Día</span>
            </h4>
            <p className="text-[11px] text-slate-600">
              Selecciona una fila para abrir y modificar el cuadre de ese día.
            </p>
          </div>
          <div className="border border-[#94a3b8] overflow-hidden max-w-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                  <th className="py-2 px-3 border-r border-[#cbd5e1] font-mono">Fecha</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right font-mono">
                    Monto en Dólares ($)
                  </th>
                  <th className="py-2 px-3 text-right font-mono">
                    Monto en Bolívares (Bs.)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {sortedDailyCashRecords.map((rec) => {
                  let productsUsd = 0;
                  let productsBs = 0;
                  (Object.keys(PAYMENT_CONCEPTS) as PaymentConcept[]).forEach((key) => {
                    const item = rec.conceptTotals?.[key];
                    productsUsd += item?.usd || 0;
                    productsBs += item?.bs || 0;
                  });
                  const recUsd = round2(productsUsd);
                  const recBs = round2(productsBs);
                  const isCurrent = rec.date === selectedDate;
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => handleSelectRecordToModify(rec)}
                      title="Haz clic para modificar este cuadre"
                      className={`cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-[#fef9c3] hover:bg-[#fef08a] font-semibold'
                          : 'tpv-row-yellow hover:bg-[#fef3c7]'
                      }`}
                    >
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-slate-900">
                        {rec.date}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#15803d]">
                        ${recUsd.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-[#0b3c75]">
                        Bs. {recBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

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

              {(liveConceptTotals.totalUsdConcepts > 0 ||
                liveConceptTotals.totalBsConcepts > 0) && (
                <div className="space-y-1.5">
                  <h4 className="font-bold text-slate-800 uppercase text-[11px]">
                    3. Desglose por Producto / Concepto
                  </h4>
                  <table className="w-full text-left border-collapse border border-[#94a3b8]">
                    <thead className="bg-[#f1f0ea] border-b border-[#94a3b8]">
                      <tr>
                        <th className="p-1.5 border-r border-[#cbd5e1]">Producto / Concepto</th>
                        <th className="p-1.5 border-r border-[#cbd5e1] text-right font-mono">USD ($)</th>
                        <th className="p-1.5 text-right font-mono">Bolívares (Bs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#cbd5e1]">
                      {(Object.keys(PAYMENT_CONCEPTS) as PaymentConcept[])
                        .filter((k) => {
                          const c = liveConceptTotals.map[k];
                          return c.usd > 0 || c.bs > 0;
                        })
                        .map((k) => {
                          const c = liveConceptTotals.map[k];
                          return (
                            <tr key={k}>
                              <td className="p-1.5 border-r border-[#cbd5e1] font-semibold">
                                {PAYMENT_CONCEPTS[k].label}
                              </td>
                              <td className="p-1.5 border-r border-[#cbd5e1] text-right font-mono">
                                ${c.usd.toFixed(2)}
                              </td>
                              <td className="p-1.5 text-right font-mono">
                                Bs. {c.bs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}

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
