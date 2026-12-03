import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  Edit3,
  Eye,
  FastForward,
  FileText,
  Handshake,
  Layers,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  computeDefaultCutoffDate,
  DEFAULT_INTERNET_PLAN,
  useInventory,
} from '../context/InventoryContext';
import {
  CustomerContract,
  CustomerRecord,
  InternetPayment,
  InternetPlan,
  InternetServiceStatus,
  InternetSplitPayment,
} from '../types/inventory';
import { AgreementControlModal } from './AgreementControlModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

type SubTab =
  | 'pago'
  | 'reporte_fechas'
  | 'adelantos'
  | 'estado_cliente'
  | 'gestion_pagos'
  | 'planes'
  | 'pagados'
  | 'cortados'
  | 'por_cobrar';
type DateReportPreset = 'hoy' | 'mes_actual' | 'personalizado';
type DateReportDetailTab = 'pagados' | 'por_pagar' | 'adelantados';
type PaymentMgmtCategory = 'all' | 'pagados' | 'adelantados' | 'pendientes';
type ClientListFilter = null | 'all' | 'pending_cut' | 'abono' | 'active';

const DIVISA_FULL_USD = 20.0;
const BS_FULL_USD = 25.0; // Tarifa completa en Bs. con 16% IVA incluido ($21.55 base + $3.45 IVA = $25.00 exacto)
const BS_BASE_USD = 21.55;
const BS_TAX_RATE = 0.16;

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTH_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const formatMonthLabel = (ym: string, short = false): string => {
  const parts = (ym || '').split('-');
  if (parts.length !== 2) return ym || '—';
  const yr = parts[0];
  const mo = parseInt(parts[1], 10);
  if (!Number.isFinite(mo) || mo < 1 || mo > 12) return ym;
  return `${short ? MONTH_SHORT_ES[mo - 1] : MONTH_NAMES_ES[mo - 1]} ${yr}`;
};

const formatDateShortEs = (ymd: string): string => {
  const clean = (ymd || '').slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean || '—';
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const getPaymentDateYmd = (p: InternetPayment): string => {
  const raw = (p.date || p.createdAt || '').trim();
  if (!raw) return '';
  if (raw.includes('T')) {
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    }
  }
  return raw.slice(0, 10);
};

const getNextMonthsList = (baseYm: string, count: number = 12): string[] => {
  const [yStr, mStr] = (baseYm || '').split('-');
  let y = parseInt(yStr, 10) || new Date().getFullYear();
  let m = parseInt(mStr, 10) || new Date().getMonth() + 1;
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    result.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return result;
};

// Estilo limpio y neutro para campos editables (se adapta automáticamente a Vista Moderna y Clásica)
const EDITABLE_INPUT_CLASS =
  'bg-white border border-[#94a3b8] text-slate-900 placeholder:text-slate-400 focus:border-[#0b3c75] outline-none disabled:bg-[#f1f0ea] disabled:border disabled:border-[#cbd5e1] disabled:text-slate-500';

const round2 = (n: number): number => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

const sanitizeDecimalInput = (raw: string): string => {
  const normalized = raw.replace(',', '.');
  let cleaned = normalized.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned =
      cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return cleaned;
};

const parseAmount = (val: string): number => {
  const n = parseFloat(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const getCustomerContractsList = (cust: CustomerRecord): CustomerContract[] => {
  if (cust.contracts && cust.contracts.length > 0) return cust.contracts;
  if (cust.contractNumber || cust.ip || cust.mac) {
    return [
      {
        id: 'CTR-1',
        contractNumber: cust.contractNumber || '',
        ip: cust.ip || '',
        mac: cust.mac || '',
        address: cust.address || '',
      },
    ];
  }
  return [];
};

const normalizeIdDocKey = (doc: string): string =>
  (doc || '').replace(/[\s.-]/g, '').toUpperCase();

const normalizeAddressKey = (addr: string): string =>
  (addr || '').trim().toLowerCase().replace(/\s+/g, ' ');

const findCustomerByIdDoc = (
  list: CustomerRecord[],
  rawInput: string
): CustomerRecord | undefined => {
  const key = normalizeIdDocKey(rawInput);
  if (key.length < 4) return undefined;
  return list.find((c) => {
    const cKey = normalizeIdDocKey(c.idDoc || '');
    if (!cKey) return false;
    if (cKey === key) return true;
    if (/^\d{6,}$/.test(key) && cKey.replace(/^[VEJGP]/, '') === key) return true;
    if (/^\d{6,}$/.test(cKey) && key.replace(/^[VEJGP]/, '') === cKey) return true;
    return false;
  });
};

export const PagosInternetView: React.FC = () => {
  const {
    customers,
    sales,
    saveCustomer,
    getCustomerMovementsSummary,
    deleteCustomer,
    internetPlans,
    saveInternetPlan,
    deleteInternetPlan,
    internetPayments,
    registerInternetPayment,
    settleInternetCreditPayment,
    deleteInternetPayment,
    deleteInternetPaymentsBatch,
    evaluateCustomerServiceStatus,
    runMidnightCutoffCheck,
    exchangeRate,
    fetchLiveBCVRate,
    isFetchingBCV,
    currentUser,
    activeTab,
    globalSearchQuery,
    globalSearchIntent,
  } = useInventory();

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }, []);
  const currentMonthStr = useMemo(() => todayStr.slice(0, 7), [todayStr]);
  const currentMonthStartStr = useMemo(() => `${currentMonthStr}-01`, [currentMonthStr]);
  const currentMonthEndStr = useMemo(() => {
    const [yStr, mStr] = currentMonthStr.split('-');
    const y = parseInt(yStr, 10) || new Date().getFullYear();
    const m = parseInt(mStr, 10) || new Date().getMonth() + 1;
    const lastDay = new Date(y, m, 0).getDate();
    return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }, [currentMonthStr]);
  const upcomingMonths = useMemo(() => getNextMonthsList(currentMonthStr, 12), [currentMonthStr]);

  const [subTab, setSubTab] = useState<SubTab>('pago');
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Available plans (used in Planes tab and quick client record defaults)
  const availablePlans = useMemo<InternetPlan[]>(() => {
    if (internetPlans.length > 0) return internetPlans;
    return [DEFAULT_INTERNET_PLAN];
  }, [internetPlans]);

  const defaultPlan = useMemo<InternetPlan>(() => {
    return (
      availablePlans.find((p) => p.isDefault) ||
      availablePlans[0] ||
      DEFAULT_INTERNET_PLAN
    );
  }, [availablePlans]);

  // --- SUBTAB 1: REGISTRAR PAGO / ABONO / ADELANTO ---
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [clientSearch, setClientSearch] = useState<string>('');
  const [clientListFilter, setClientListFilter] = useState<ClientListFilter>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedContractNumber, setSelectedContractNumber] = useState<string>('');
  const [billingMonth, setBillingMonth] = useState<string>(currentMonthStr);
  const [isAdvanceMode, setIsAdvanceMode] = useState<boolean>(false);
  const [advanceMonthsSelected, setAdvanceMonthsSelected] = useState<string[]>([]);
  const [customRateInput, setCustomRateInput] = useState<string>(exchangeRate.toFixed(2));
  const [useLiveRate, setUseLiveRate] = useState<boolean>(true);
  const [settlingCredit, setSettlingCredit] = useState<InternetPayment | null>(null);
  const [blockedActiveNotice, setBlockedActiveNotice] = useState<{
    customer: CustomerRecord;
    receipt?: InternetPayment;
  } | null>(null);

  // --- SUBTAB ADELANTOS, ESTADO DEL CLIENTE Y GESTIÓN / ELIMINACIÓN DE PAGOS ---
  const [advanceListSearch, setAdvanceListSearch] = useState<string>('');
  const [advanceListMonthFilter, setAdvanceListMonthFilter] = useState<string>('ALL');
  const [statusQuery, setStatusQuery] = useState<string>('');
  const [inspectedCustomerId, setInspectedCustomerId] = useState<string>('');
  const [mgmtCategory, setMgmtCategory] = useState<PaymentMgmtCategory>('all');
  const [mgmtSearch, setMgmtSearch] = useState<string>('');
  const [mgmtMonthFilter, setMgmtMonthFilter] = useState<string>('ALL');
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([]);
  const [isDeletingPayments, setIsDeletingPayments] = useState<boolean>(false);
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<{
    title: string;
    description: string;
    paymentIds: string[];
    resetLegacyPaidCustomers?: boolean;
    customerIdsToReset?: string[];
  } | null>(null);

  // 6 fractional payment methods inputs
  const [usdCashStr, setUsdCashStr] = useState<string>('');
  const [usdZelleStr, setUsdZelleStr] = useState<string>('');
  const [zelleRef, setZelleRef] = useState<string>('');
  const [usdUsdtStr, setUsdUsdtStr] = useState<string>('');
  const [usdtRef, setUsdtRef] = useState<string>('');
  const [bsCashStr, setBsCashStr] = useState<string>('');
  const [bsTransferStr, setBsTransferStr] = useState<string>('');
  const [transferRef, setTransferRef] = useState<string>('');
  const [bsPosStr, setBsPosStr] = useState<string>('');
  const [posRef, setPosRef] = useState<string>('');

  // Credit / Abono mode
  const [forceCreditMode, setForceCreditMode] = useState<boolean>(false);
  const [creditDueDate, setCreditDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState<boolean>(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [receiptModalPayment, setReceiptModalPayment] = useState<InternetPayment | null>(null);

  // Quick Client Registration Modal (when search finds no registered customer)
  const [isQuickRegisterOpen, setIsQuickRegisterOpen] = useState<boolean>(false);
  const [qrExistingCustomer, setQrExistingCustomer] = useState<CustomerRecord | null>(null);
  const [qrDismissedMatchId, setQrDismissedMatchId] = useState<string | null>(null);
  const [qrIdDoc, setQrIdDoc] = useState<string>('');
  const [qrName, setQrName] = useState<string>('');
  const [qrPhone, setQrPhone] = useState<string>('');
  const [qrEmail, setQrEmail] = useState<string>('');
  const [qrAddress, setQrAddress] = useState<string>('');
  const [qrContractNumber, setQrContractNumber] = useState<string>('');
  const [qrIp, setQrIp] = useState<string>('');
  const [qrMac, setQrMac] = useState<string>('');
  const [qrRegDate, setQrRegDate] = useState<string>(todayStr);
  const [qrCutoffDay, setQrCutoffDay] = useState<string>('10');
  const [qrPlanId, setQrPlanId] = useState<string>(defaultPlan.id);
  const [qrIsAgreement, setQrIsAgreement] = useState<boolean>(false);
  const [qrAgreementMonthlyUSD, setQrAgreementMonthlyUSD] = useState<string>('20.00');
  const [qrAgreementNotes, setQrAgreementNotes] = useState<string>('');
  const [isSavingQuickClient, setIsSavingQuickClient] = useState<boolean>(false);
  const [quickClientError, setQuickClientError] = useState<string | null>(null);

  const qrMatchedExistingCustomer = useMemo(() => {
    if (!isQuickRegisterOpen || qrExistingCustomer) return undefined;
    return findCustomerByIdDoc(customers, qrIdDoc);
  }, [isQuickRegisterOpen, qrExistingCustomer, customers, qrIdDoc]);

  // Edit Customer Modal (Modificar Datos del Cliente desde Pagos de Internet)
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [editIdDoc, setEditIdDoc] = useState<string>('');
  const [editName, setEditName] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editAddress, setEditAddress] = useState<string>('');
  const [editRegDate, setEditRegDate] = useState<string>(todayStr);
  const [editCutoffDay, setEditCutoffDay] = useState<string>('10');
  const [editPlanId, setEditPlanId] = useState<string>(defaultPlan.id);
  const [editIsAgreement, setEditIsAgreement] = useState<boolean>(false);
  const [editAgreementMonthlyUSD, setEditAgreementMonthlyUSD] = useState<string>('20.00');
  const [editAgreementNotes, setEditAgreementNotes] = useState<string>('');
  const [editContracts, setEditContracts] = useState<CustomerContract[]>([]);
  const [isSavingEditClient, setIsSavingEditClient] = useState<boolean>(false);
  const [editClientError, setEditClientError] = useState<string | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<CustomerRecord | null>(null);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState<boolean>(false);
  const [agreementModalCustomer, setAgreementModalCustomer] = useState<CustomerRecord | null>(null);

  // --- SUBTAB 2: PLANES DE INTERNET ---
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planNameInput, setPlanNameInput] = useState<string>('');
  const [planSpeedInput, setPlanSpeedInput] = useState<string>('');
  const [planPriceInput, setPlanPriceInput] = useState<string>('21.55');
  const [planTaxInput, setPlanTaxInput] = useState<string>('16');
  const [planDescInput, setPlanDescInput] = useState<string>('');
  const [planIsDefault, setPlanIsDefault] = useState<boolean>(false);
  const [isSavingPlan, setIsSavingPlan] = useState<boolean>(false);
  const [planToDelete, setPlanToDelete] = useState<InternetPlan | null>(null);

  // --- SUBTAB 3/4/5: REPORTS FILTERS & DELETE MODAL ---
  const [reportMonth, setReportMonth] = useState<string>(currentMonthStr);
  const [reportSearch, setReportSearch] = useState<string>('');
  const [paymentToDelete, setPaymentToDelete] = useState<InternetPayment | null>(null);
  const [isRunningCutoff, setIsRunningCutoff] = useState<boolean>(false);

  // --- REPORTE POR FECHAS (HOY / MES EN CURSO / RANGO DESDE-HASTA) ---
  const [dateReportPreset, setDateReportPreset] = useState<DateReportPreset>('mes_actual');
  const [dateReportFrom, setDateReportFrom] = useState<string>(currentMonthStartStr);
  const [dateReportTo, setDateReportTo] = useState<string>(currentMonthEndStr);
  const [dateReportTab, setDateReportTab] = useState<DateReportDetailTab>('pagados');
  const [dateReportSearch, setDateReportSearch] = useState<string>('');

  const effectiveRate = useMemo(() => {
    if (useLiveRate) return exchangeRate > 0 ? round2(exchangeRate) : 1;
    const parsed = parseAmount(customRateInput);
    return parsed > 0 ? parsed : exchangeRate > 0 ? round2(exchangeRate) : 1;
  }, [useLiveRate, exchangeRate, customRateInput]);

  const effectiveRateLabel = useMemo(() => {
    if (useLiveRate) return effectiveRate.toFixed(2);
    const trimmed = customRateInput.trim();
    return trimmed && parseAmount(trimmed) > 0 ? trimmed : effectiveRate.toFixed(2);
  }, [useLiveRate, customRateInput, effectiveRate]);

  const getOpenCreditsForCustomer = (cust: CustomerRecord): InternetPayment[] => {
    const normCustDoc = (cust.idDoc || '').trim().toUpperCase();
    return internetPayments.filter((p) => {
      if (p.status !== 'ABONO_CREDITO' || p.remainingUSD <= 0.01) return false;
      if (p.customerId === cust.id) return true;
      const normPayDoc = (p.customerIdDoc || '').trim().toUpperCase();
      return Boolean(normCustDoc && normPayDoc && normCustDoc === normPayDoc);
    });
  };

  const getLatestPaidReceiptForCustomer = (cust: CustomerRecord): InternetPayment | undefined => {
    const normCustDoc = (cust.idDoc || '').trim().toUpperCase();
    return internetPayments.find((p) => {
      if (p.status !== 'PAGADO') return false;
      if (p.customerId === cust.id) return true;
      const normPayDoc = (p.customerIdDoc || '').trim().toUpperCase();
      return Boolean(normCustDoc && normPayDoc && normCustDoc === normPayDoc);
    });
  };

  const getPaidReceiptForContractMonth = (
    cust: CustomerRecord,
    contractNum: string,
    month: string
  ): InternetPayment | undefined => {
    const normCustDoc = (cust.idDoc || '').trim().toUpperCase();
    const normCtr = (contractNum || '').trim().toUpperCase();
    return internetPayments.find((p) => {
      if (p.status !== 'PAGADO' || p.billingMonth !== month) return false;
      const matchesCust =
        p.customerId === cust.id ||
        Boolean(normCustDoc && (p.customerIdDoc || '').trim().toUpperCase() === normCustDoc);
      if (!matchesCust) return false;
      if (!normCtr) return true;
      return (p.contractNumber || '').trim().toUpperCase() === normCtr;
    });
  };

  const getCustomerContractSummary = (cust: CustomerRecord, month: string = billingMonth) => {
    const contracts = getCustomerContractsList(cust);
    if (contracts.length <= 1) {
      const st = evaluateCustomerServiceStatus(cust);
      const singleCtr = contracts[0]?.contractNumber || cust.contractNumber || '';
      const hasReceipt = Boolean(getPaidReceiptForContractMonth(cust, singleCtr, month));
      const isPaid = hasReceipt || (month === currentMonthStr && st === 'ACTIVO');
      return {
        contracts,
        paidContracts: isPaid ? contracts : [],
        pendingContracts: isPaid ? [] : contracts,
        hasAnyPaid: isPaid,
        hasPendingContracts: !isPaid,
        allContractsPaid: isPaid,
        isPartiallyActive: false,
      };
    }

    const paidContracts = contracts.filter((ct) =>
      Boolean(getPaidReceiptForContractMonth(cust, ct.contractNumber, month))
    );
    const pendingContracts = contracts.filter(
      (ct) => !getPaidReceiptForContractMonth(cust, ct.contractNumber, month)
    );
    const hasAnyPaid = paidContracts.length > 0;
    const hasPendingContracts = pendingContracts.length > 0;

    return {
      contracts,
      paidContracts,
      pendingContracts,
      hasAnyPaid,
      hasPendingContracts,
      allContractsPaid: contracts.length > 0 && !hasPendingContracts,
      isPartiallyActive: hasAnyPaid && hasPendingContracts,
    };
  };

  // Conteos en vivo para los 4 filtros rápidos de búsqueda
  const clientFilterCounts = useMemo(() => {
    let pendingCut = 0;
    let abono = 0;
    let active = 0;
    for (const c of customers) {
      const hasOpenCredits = getOpenCreditsForCustomer(c).length > 0;
      const st = evaluateCustomerServiceStatus(c);
      const summary = getCustomerContractSummary(c, currentMonthStr);
      if (hasOpenCredits) abono++;
      if (st === 'PENDIENTE' || st === 'CORTADO' || summary.isPartiallyActive) pendingCut++;
      if ((st === 'ACTIVO' || summary.hasAnyPaid) && !hasOpenCredits) active++;
    }
    return {
      all: customers.length,
      pendingCut,
      abono,
      active,
    };
  }, [customers, internetPayments, evaluateCustomerServiceStatus, currentMonthStr]);

  // La lista SOLO se muestra cuando el usuario escribe una consulta o pulsa uno de los 4 filtros
  const shouldShowCustomerList = clientSearch.trim().length > 0 || clientListFilter !== null;

  // Client matching by Nombre, Cédula, Contrato o Teléfono
  const matchingCustomers = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q && clientListFilter === null) return [];

    const matchesQuery = (c: CustomerRecord) => {
      if (!q) return true;
      const contractsTxt = getCustomerContractsList(c)
        .map((ct) => `${ct.contractNumber} ${ct.ip} ${ct.mac} ${ct.address || ''}`)
        .join(' ')
        .toLowerCase();
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.idDoc || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.contractNumber || '').toLowerCase().includes(q) ||
        contractsTxt.includes(q)
      );
    };

    const matchesFilter = (c: CustomerRecord) => {
      if (clientListFilter === null || clientListFilter === 'all') return true;
      const openCredits = getOpenCreditsForCustomer(c);
      const status = evaluateCustomerServiceStatus(c);
      const summary = getCustomerContractSummary(c, currentMonthStr);
      if (clientListFilter === 'abono') return openCredits.length > 0;
      if (clientListFilter === 'pending_cut') {
        return status === 'PENDIENTE' || status === 'CORTADO' || summary.isPartiallyActive;
      }
      if (clientListFilter === 'active') {
        return (status === 'ACTIVO' || summary.hasAnyPaid) && openCredits.length === 0;
      }
      return true;
    };

    const priorityScore = (c: CustomerRecord) => {
      if (getOpenCreditsForCustomer(c).length > 0) return 0;
      const st = evaluateCustomerServiceStatus(c);
      const summary = getCustomerContractSummary(c, currentMonthStr);
      if (st === 'CORTADO') return 1;
      if (st === 'PENDIENTE' || summary.isPartiallyActive) return 2;
      return 3;
    };

    const filtered = customers
      .filter((c) => matchesQuery(c) && matchesFilter(c))
      .sort((a, b) => priorityScore(a) - priorityScore(b));

    return q ? filtered : filtered.slice(0, 100);
  }, [
    customers,
    clientSearch,
    clientListFilter,
    internetPayments,
    evaluateCustomerServiceStatus,
    currentMonthStr,
  ]);

  // Sincronizar búsqueda global desde la barra superior del shell
  useEffect(() => {
    if (activeTab !== 'pagos_internet') return;
    if (globalSearchIntent?.customerId) {
      const target = customers.find((c) => c.id === globalSearchIntent.customerId);
      if (target) {
        setSubTab('pago');
        setClientSearch(target.name || target.idDoc || '');
        setSelectedCustomerId(target.id);
        const targetContracts = getCustomerContractsList(target);
        setSelectedContractNumber(
          targetContracts[0]?.contractNumber || target.contractNumber || ''
        );
        return;
      }
    }
    if (globalSearchQuery.trim()) {
      setSubTab('pago');
      setClientSearch(globalSearchQuery);
    }
  }, [activeTab, globalSearchQuery, globalSearchIntent]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const selectedCustomerCredits = useMemo(() => {
    if (!selectedCustomer) return [];
    return getOpenCreditsForCustomer(selectedCustomer);
  }, [selectedCustomer, internetPayments]);

  // Cálculo de doble tarifa:
  // - Modo Adelanto (meses futuros): SOLO Divisas ($20.00 × cantidad de meses seleccionados, sin IVA, sin Bs.).
  // - Divisas ($ Efectivo, $ Zelle, $ USDT): $20.00 cancela la deuda completa del mes (sin IVA).
  // - Bolívares (Efectivo Bs., Transferencia, Punto de Venta): $25.00 al BCV ($21.55 base + 16% IVA).
  const billingAmounts = useMemo(() => {
    const fullBsTotalUSD = BS_FULL_USD; // $25.00 exacto (Base $21.55 + 16% IVA $3.45)
    const fullBsTaxUSD = round2(fullBsTotalUSD - BS_BASE_USD); // $3.45
    const fullBsTotalBs = round2(fullBsTotalUSD * effectiveRate);
    const fullBsBaseBs = round2(fullBsTotalBs / (1 + BS_TAX_RATE));
    const fullBsTaxBs = round2(fullBsTotalBs - fullBsBaseBs);

    if (isAdvanceMode) {
      const advCount = advanceMonthsSelected.length;
      const advDueUSD = round2(DIVISA_FULL_USD * advCount);
      return {
        debtFraction: 1,
        fullDivisaUSD: advDueUSD,
        dueDivisaUSD: advDueUSD,
        fullBsBaseUSD: BS_BASE_USD,
        fullBsTaxRate: BS_TAX_RATE,
        fullBsTaxUSD,
        fullBsTotalUSD,
        fullBsBaseBs,
        fullBsTaxBs,
        fullBsTotalBs,
        dueBsBaseBs: 0,
        dueBsTaxBs: 0,
        dueBsTotal: 0,
        dueBsTotalUSD: 0,
      };
    }

    if (settlingCredit) {
      const debtFraction =
        settlingCredit.totalDueUSD > 0
          ? Math.min(1, Math.max(0, settlingCredit.remainingUSD / settlingCredit.totalDueUSD))
          : 1;
      const dueDivisaUSD = round2(DIVISA_FULL_USD * debtFraction);
      const dueBsTotalUSD = round2(fullBsTotalUSD * debtFraction);
      const dueBsTotal = round2(dueBsTotalUSD * effectiveRate);
      const dueBsBaseBs = round2(dueBsTotal / (1 + BS_TAX_RATE));
      const dueBsTaxBs = round2(dueBsTotal - dueBsBaseBs);

      return {
        debtFraction,
        fullDivisaUSD: DIVISA_FULL_USD,
        dueDivisaUSD,
        fullBsBaseUSD: BS_BASE_USD,
        fullBsTaxRate: BS_TAX_RATE,
        fullBsTaxUSD,
        fullBsTotalUSD,
        fullBsBaseBs,
        fullBsTaxBs,
        fullBsTotalBs,
        dueBsBaseBs,
        dueBsTaxBs,
        dueBsTotal,
        dueBsTotalUSD,
      };
    }

    return {
      debtFraction: 1,
      fullDivisaUSD: DIVISA_FULL_USD,
      dueDivisaUSD: DIVISA_FULL_USD,
      fullBsBaseUSD: BS_BASE_USD,
      fullBsTaxRate: BS_TAX_RATE,
      fullBsTaxUSD,
      fullBsTotalUSD,
      fullBsBaseBs,
      fullBsTaxBs,
      fullBsTotalBs,
      dueBsBaseBs: fullBsBaseBs,
      dueBsTaxBs: fullBsTaxBs,
      dueBsTotal: fullBsTotalBs,
      dueBsTotalUSD: fullBsTotalUSD,
    };
  }, [settlingCredit, effectiveRate, isAdvanceMode, advanceMonthsSelected.length]);

  // Cálculo de pago fraccionado en 6 métodos aplicando tarifa $20 (Divisas) vs $21.60 + 16% IVA (Bolívares)
  // En Modo Adelanto: solo Divisas ($20.00 por mes adelantado)
  const splitCalc = useMemo(() => {
    const usdCash = round2(parseAmount(usdCashStr));
    const usdZelle = round2(parseAmount(usdZelleStr));
    const usdUsdt = round2(parseAmount(usdUsdtStr));
    const bsCash = isAdvanceMode ? 0 : round2(parseAmount(bsCashStr));
    const bsTransfer = isAdvanceMode ? 0 : round2(parseAmount(bsTransferStr));
    const bsPos = isAdvanceMode ? 0 : round2(parseAmount(bsPosStr));

    const sumUSDOnly = round2(usdCash + usdZelle + usdUsdt);
    const sumBsOnly = round2(bsCash + bsTransfer + bsPos);
    const bsInUSD = effectiveRate > 0 ? round2(sumBsOnly / effectiveRate) : 0;

    if (isAdvanceMode) {
      const targetUSD = billingAmounts.dueDivisaUSD;
      const diffUSD = round2(targetUSD - sumUSDOnly);
      const isCoveredInFull = targetUSD > 0 && diffUSD <= 0.02;
      const remainingDivisaUSD = isCoveredInFull ? 0 : Math.max(0, diffUSD);
      const changeUSD = isCoveredInFull ? round2(Math.max(0, sumUSDOnly - targetUSD)) : 0;
      const changeBs = round2(changeUSD * effectiveRate);
      return {
        usdCash,
        usdZelle,
        usdUsdt,
        bsCash: 0,
        bsTransfer: 0,
        bsPos: 0,
        sumUSDOnly,
        sumBsOnly: 0,
        isPureDivisa: sumUSDOnly > 0,
        isPureBs: false,
        isMixed: false,
        isCoveredInFull,
        totalPaidUSD: sumUSDOnly,
        totalPaidBs: round2(sumUSDOnly * effectiveRate),
        remainingDivisaUSD,
        remainingBs: 0,
        remainingBsUSD: 0,
        changeUSD,
        changeBs,
        isPartialOrCredit: false,
      };
    }

    const isPureDivisa = sumUSDOnly > 0 && sumBsOnly === 0;
    const isPureBs = sumBsOnly > 0 && sumUSDOnly === 0;
    const isMixed = sumUSDOnly > 0 && sumBsOnly > 0;

    // Equivalente exacto en USD de la tarifa completa en Bs. ($25.00 = $21.55 + 16% IVA)
    const exactFullBsUSD = billingAmounts.dueBsTotalUSD;
    const usdFraction =
      billingAmounts.dueDivisaUSD > 0 ? sumUSDOnly / billingAmounts.dueDivisaUSD : 0;

    let isCoveredInFull = false;
    let remainingDivisaUSD = 0;
    let remainingBs = 0;
    let remainingBsUSD = 0;
    let changeUSD = 0;
    let changeBs = 0;

    if (sumUSDOnly === 0 && sumBsOnly === 0) {
      // Sin montos ingresados todavía: mostrar el total completo
      isCoveredInFull = false;
      remainingDivisaUSD = billingAmounts.dueDivisaUSD;
      remainingBs = billingAmounts.dueBsTotal;
      remainingBsUSD = round2(exactFullBsUSD);
    } else if (isPureDivisa) {
      // Pago en divisas ($20 cancela el mes)
      const diffUSD = round2(billingAmounts.dueDivisaUSD - sumUSDOnly);
      if (diffUSD <= 0.02) {
        isCoveredInFull = true;
        changeUSD = round2(Math.max(0, sumUSDOnly - billingAmounts.dueDivisaUSD));
        changeBs = round2(changeUSD * effectiveRate);
      } else {
        const remFrac = Math.max(0, 1 - usdFraction);
        remainingDivisaUSD = diffUSD;
        // Ej: si paga $10 de $20 (queda 50%), 50% de $25.00 = $12.50 exacto × BCV
        remainingBsUSD = round2(exactFullBsUSD * remFrac);
        remainingBs = round2(remainingBsUSD * effectiveRate);
      }
    } else if (isPureBs) {
      // Pago en bolívares ($25.00 al BCV = $21.55 + 16% IVA)
      const diffBs = round2(billingAmounts.dueBsTotal - sumBsOnly);
      if (diffBs <= 0.05) {
        isCoveredInFull = true;
        changeBs = round2(Math.max(0, sumBsOnly - billingAmounts.dueBsTotal));
        changeUSD = effectiveRate > 0 ? round2(changeBs / effectiveRate) : 0;
      } else {
        remainingBs = diffBs;
        remainingBsUSD = effectiveRate > 0 ? round2(remainingBs / effectiveRate) : 0;
        const remFrac =
          billingAmounts.dueBsTotal > 0 ? remainingBs / billingAmounts.dueBsTotal : 0;
        remainingDivisaUSD = round2(billingAmounts.dueDivisaUSD * remFrac);
      }
    } else {
      // Pago mixto (Divisas + Bolívares)
      const remFracAfterUsd = Math.max(0, 1 - usdFraction);
      const targetBsUSD = round2(exactFullBsUSD * remFracAfterUsd);
      const targetBs = round2(targetBsUSD * effectiveRate);
      const diffBs = round2(targetBs - sumBsOnly);

      if (usdFraction >= 1 || diffBs <= 0.05) {
        isCoveredInFull = true;
        const excessUsd =
          usdFraction > 1 ? round2(sumUSDOnly - billingAmounts.dueDivisaUSD) : 0;
        const excessBsFromBs = round2(Math.max(0, sumBsOnly - targetBs));
        changeBs = round2(excessBsFromBs + excessUsd * effectiveRate);
        changeUSD = effectiveRate > 0 ? round2(changeBs / effectiveRate) : excessUsd;
      } else {
        remainingBs = diffBs;
        remainingBsUSD = effectiveRate > 0 ? round2(remainingBs / effectiveRate) : 0;
        const remFrac =
          billingAmounts.dueBsTotal > 0 ? remainingBs / billingAmounts.dueBsTotal : 0;
        remainingDivisaUSD = round2(billingAmounts.dueDivisaUSD * remFrac);
      }
    }

    const totalPaidUSD = isPureDivisa
      ? sumUSDOnly
      : isPureBs
      ? bsInUSD
      : round2(sumUSDOnly + bsInUSD);
    const totalPaidBs = isPureBs
      ? sumBsOnly
      : isPureDivisa
      ? round2(sumUSDOnly * effectiveRate)
      : round2(sumUSDOnly * effectiveRate + sumBsOnly);

    const isPartialOrCredit = forceCreditMode || !isCoveredInFull;

    return {
      usdCash,
      usdZelle,
      usdUsdt,
      bsCash,
      bsTransfer,
      bsPos,
      sumUSDOnly,
      sumBsOnly,
      isPureDivisa,
      isPureBs,
      isMixed,
      isCoveredInFull,
      totalPaidUSD,
      totalPaidBs,
      remainingDivisaUSD,
      remainingBs,
      remainingBsUSD,
      changeUSD,
      changeBs,
      isPartialOrCredit,
    };
  }, [
    usdCashStr,
    usdZelleStr,
    usdUsdtStr,
    bsCashStr,
    bsTransferStr,
    bsPosStr,
    effectiveRate,
    billingAmounts.dueDivisaUSD,
    billingAmounts.dueBsTotal,
    billingAmounts.dueBsTotalUSD,
    forceCreditMode,
    isAdvanceMode,
  ]);

  const fillMethodRemaining = (
    method: 'usdCash' | 'usdZelle' | 'usdUsdt' | 'bsCash' | 'bsTransfer' | 'bsPos'
  ) => {
    if (isAdvanceMode && (method === 'bsCash' || method === 'bsTransfer' || method === 'bsPos')) {
      return;
    }
    const otherUsdTotal =
      (method === 'usdCash' ? 0 : splitCalc.usdCash) +
      (method === 'usdZelle' ? 0 : splitCalc.usdZelle) +
      (method === 'usdUsdt' ? 0 : splitCalc.usdUsdt);
    const otherBsTotal =
      (method === 'bsCash' ? 0 : splitCalc.bsCash) +
      (method === 'bsTransfer' ? 0 : splitCalc.bsTransfer) +
      (method === 'bsPos' ? 0 : splitCalc.bsPos);

    const exactFullBsUSD = billingAmounts.dueBsTotalUSD;
    const otherBsFraction =
      !isAdvanceMode && billingAmounts.dueBsTotal > 0 ? otherBsTotal / billingAmounts.dueBsTotal : 0;
    const otherUsdFraction =
      billingAmounts.dueDivisaUSD > 0 ? otherUsdTotal / billingAmounts.dueDivisaUSD : 0;

    const neededUSD = round2(
      Math.max(0, billingAmounts.dueDivisaUSD * Math.max(0, 1 - otherBsFraction) - otherUsdTotal)
    );
    const targetBsAfterUsd =
      otherUsdTotal > 0
        ? round2(round2(exactFullBsUSD * Math.max(0, 1 - otherUsdFraction)) * effectiveRate)
        : billingAmounts.dueBsTotal;
    const neededBs = round2(Math.max(0, targetBsAfterUsd - otherBsTotal));

    setForceCreditMode(false);
    switch (method) {
      case 'usdCash':
        setUsdCashStr(neededUSD > 0 ? neededUSD.toFixed(2) : '');
        break;
      case 'usdZelle':
        setUsdZelleStr(neededUSD > 0 ? neededUSD.toFixed(2) : '');
        break;
      case 'usdUsdt':
        setUsdUsdtStr(neededUSD > 0 ? neededUSD.toFixed(2) : '');
        break;
      case 'bsCash':
        setBsCashStr(neededBs > 0 ? neededBs.toFixed(2) : '');
        break;
      case 'bsTransfer':
        setBsTransferStr(neededBs > 0 ? neededBs.toFixed(2) : '');
        break;
      case 'bsPos':
        setBsPosStr(neededBs > 0 ? neededBs.toFixed(2) : '');
        break;
    }
  };

  const resetPaymentInputs = () => {
    setUsdCashStr('');
    setUsdZelleStr('');
    setZelleRef('');
    setUsdUsdtStr('');
    setUsdtRef('');
    setBsCashStr('');
    setBsTransferStr('');
    setTransferRef('');
    setBsPosStr('');
    setPosRef('');
    setForceCreditMode(false);
    setPaymentNotes('');
    setSettlingCredit(null);
  };

  const enterAdvanceModeForCustomer = (cust: CustomerRecord, contractNum?: string) => {
    const contracts = getCustomerContractsList(cust);
    const targetCtr = contractNum || contracts[0]?.contractNumber || cust.contractNumber || '';
    const firstUnpaidFuture = upcomingMonths.find(
      (m) => !getPaidReceiptForContractMonth(cust, targetCtr, m)
    );
    resetPaymentInputs();
    setBlockedActiveNotice(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setSelectedCustomerId(cust.id);
    setSelectedContractNumber(targetCtr);
    setIsAdvanceMode(true);
    setAdvanceMonthsSelected(firstUnpaidFuture ? [firstUnpaidFuture] : []);
    setClientSearch('');
    setClientListFilter(null);
    setSubTab('pago');
  };

  const toggleAdvanceMonth = (ym: string) => {
    setAdvanceMonthsSelected((prev) => {
      if (prev.includes(ym)) {
        return prev.filter((m) => m !== ym);
      }
      return [...prev, ym].sort();
    });
    setFeedbackError(null);
  };

  const selectNextUnpaidAdvanceMonths = (cust: CustomerRecord, contractNum: string, count: number) => {
    const unpaid = upcomingMonths.filter(
      (m) => !getPaidReceiptForContractMonth(cust, contractNum, m)
    );
    setAdvanceMonthsSelected(unpaid.slice(0, count).sort());
    setFeedbackError(null);
  };

  const openCustomerStatusView = (cust: CustomerRecord) => {
    setInspectedCustomerId(cust.id);
    setStatusQuery('');
    setSubTab('estado_cliente');
  };

  const handleChangeSelectedContract = (contractNum: string, custOverride?: CustomerRecord) => {
    const targetCust = custOverride || selectedCustomer;
    setSelectedContractNumber(contractNum);
    setFeedbackError(null);
    if (isAdvanceMode && targetCust) {
      const firstUnpaidFuture = upcomingMonths.find(
        (m) => !getPaidReceiptForContractMonth(targetCust, contractNum, m)
      );
      setAdvanceMonthsSelected(firstUnpaidFuture ? [firstUnpaidFuture] : []);
      setSettlingCredit(null);
      return;
    }
    if (!targetCust) {
      setSettlingCredit(null);
      return;
    }
    const openCredits = getOpenCreditsForCustomer(targetCust);
    const normCtr = (contractNum || '').trim().toUpperCase();
    const matchingCredit = openCredits.find(
      (cr) => (cr.contractNumber || '').trim().toUpperCase() === normCtr
    );
    if (matchingCredit) {
      setSettlingCredit(matchingCredit);
      setBillingMonth(matchingCredit.billingMonth || currentMonthStr);
      if (matchingCredit.creditDueDate) {
        setCreditDueDate(matchingCredit.creditDueDate);
      }
    } else {
      setSettlingCredit(null);
    }
  };

  const handleSelectCustomer = (cust: CustomerRecord) => {
    setClientSearch('');
    setClientListFilter(null);
    setIsPaymentModalOpen(false);
    setIsAdvanceMode(false);
    setAdvanceMonthsSelected([]);
    const openCredits = getOpenCreditsForCustomer(cust);
    const serviceStatus = evaluateCustomerServiceStatus(cust);
    const contracts = getCustomerContractsList(cust);
    const summary = getCustomerContractSummary(cust, billingMonth);

    // Clientes ACTIVOS sin abonos pendientes y con TODOS sus contratos pagados:
    // Se muestran sus datos limpios y solo se ofrece el botón para hacer un adelanto si lo desea
    if (serviceStatus === 'ACTIVO' && openCredits.length === 0 && !summary.hasPendingContracts) {
      const targetCtr = contracts[0]?.contractNumber || cust.contractNumber || '';
      resetPaymentInputs();
      setBlockedActiveNotice(null);
      setFeedbackError(null);
      setFeedbackSuccess(null);
      setSelectedCustomerId(cust.id);
      setSelectedContractNumber(targetCtr);
      setIsAdvanceMode(false);
      setAdvanceMonthsSelected([]);
      return;
    }

    setBlockedActiveNotice(null);
    setSelectedCustomerId(cust.id);
    setFeedbackError(null);

    // Por defecto siempre mostrar el PRIMER contrato registrado del cliente
    const firstContractNum = contracts[0]?.contractNumber || cust.contractNumber || '';
    const creditForFirstContract = openCredits.find(
      (cr) =>
        (cr.contractNumber || '').trim().toUpperCase() === firstContractNum.trim().toUpperCase()
    );
    const creditToActivate =
      creditForFirstContract || (contracts.length <= 1 ? openCredits[0] : undefined);

    if (creditToActivate) {
      const frac =
        creditToActivate.totalDueUSD > 0
          ? Math.min(1, Math.max(0, creditToActivate.remainingUSD / creditToActivate.totalDueUSD))
          : 1;
      const remDivisa = round2(DIVISA_FULL_USD * frac);
      const remBsUSD = round2(BS_FULL_USD * frac);
      const remBs = round2(remBsUSD * effectiveRate);
      setSettlingCredit(creditToActivate);
      setBillingMonth(creditToActivate.billingMonth || currentMonthStr);
      setSelectedContractNumber(creditToActivate.contractNumber || firstContractNum);
      if (creditToActivate.creditDueDate) {
        setCreditDueDate(creditToActivate.creditDueDate);
      }
      setFeedbackSuccess(
        `Cliente "${cust.name}" tiene un abono pendiente (${creditToActivate.receiptNumber}). Saldo restante: $${remDivisa.toFixed(
          2
        )} en Divisas o Bs. ${remBs.toLocaleString('es-VE', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} en Bolívares.`
      );
    } else {
      setSettlingCredit(null);
      const defaultContractNum =
        summary.pendingContracts[0]?.contractNumber || firstContractNum;
      setSelectedContractNumber(defaultContractNum);
      if (summary.isPartiallyActive) {
        setFeedbackSuccess(
          `Cliente "${cust.name}" tiene ${contracts.length} contratos (${summary.paidContracts.length} pagado, ${summary.pendingContracts.length} pendiente). Contrato pendiente ${defaultContractNum} preseleccionado; puede cambiarlo si lo desea.`
        );
      } else {
        setFeedbackSuccess(null);
      }
    }
  };

  const handleOpenQuickRegister = () => {
    setQuickClientError(null);
    setQrExistingCustomer(null);
    setQrDismissedMatchId(null);
    const q = clientSearch.trim();
    // Pre-fill best guess based on query format
    if (/^[VEJGP]-?\d/i.test(q)) {
      setQrIdDoc(q.toUpperCase());
      setQrName('');
      setQrPhone('');
      setQrContractNumber('');
    } else if (/^\d{4,}/.test(q)) {
      setQrPhone(q);
      setQrIdDoc('');
      setQrName('');
      setQrContractNumber('');
    } else if (/^ctr/i.test(q)) {
      setQrContractNumber(q.toUpperCase());
      setQrIdDoc('');
      setQrName('');
      setQrPhone('');
    } else {
      setQrName(q.toUpperCase());
      setQrIdDoc('');
      setQrPhone('');
      setQrContractNumber('');
    }
    setQrEmail('');
    setQrAddress('');
    setQrIp('');
    setQrMac('');
    setQrRegDate(todayStr);
    setQrCutoffDay('10');
    setQrPlanId(defaultPlan.id);
    setQrIsAgreement(false);
    setQrAgreementMonthlyUSD('20.00');
    setQrAgreementNotes('');
    setIsQuickRegisterOpen(true);
  };

  const handleAcceptQrAddContract = (cust: CustomerRecord) => {
    setQuickClientError(null);
    setQrExistingCustomer(cust);
    setQrDismissedMatchId(null);
    // Traer TODOS los datos del cliente EXCEPTO la dirección (debe ser diferente para el nuevo contrato)
    setQrIdDoc(cust.idDoc || '');
    setQrName((cust.name || '').toUpperCase());
    setQrPhone(cust.phone || '');
    setQrEmail(cust.email || '');
    setQrAddress(''); // En blanco obligatoriamente
    setQrContractNumber('');
    setQrIp('');
    setQrMac('');
    setQrRegDate(
      cust.registrationDate || (cust.createdAt ? cust.createdAt.slice(0, 10) : todayStr)
    );
    setQrCutoffDay(String(cust.cutoffDay || 10));
    setQrPlanId(cust.internetPlanId || defaultPlan.id);
    setQrIsAgreement(Boolean(cust.isAgreement));
    setQrAgreementMonthlyUSD(
      cust.agreementMonthlyUSD !== undefined ? String(cust.agreementMonthlyUSD) : '20.00'
    );
    setQrAgreementNotes(cust.agreementNotes || '');
  };

  const handleSaveQuickClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingQuickClient) return;
    setQuickClientError(null);

    const cleanIdDoc = qrIdDoc.trim().toUpperCase();
    const cleanName = qrName.trim().toUpperCase();
    const cleanContract = qrContractNumber.trim();
    const cleanAddress = qrAddress.trim();
    if (cleanIdDoc.length < 3) {
      setQuickClientError('Debe ingresar la Cédula o RIF del cliente.');
      return;
    }
    if (cleanName.length < 2) {
      setQuickClientError('Debe ingresar el Nombre Completo o Razón Social.');
      return;
    }
    if (!cleanContract) {
      setQuickClientError('Debe ingresar el Número de Contrato del cliente.');
      return;
    }

    const cutoffNum = Math.min(28, Math.max(1, parseInt(qrCutoffDay, 10) || 10));
    const chosenPlan = availablePlans.find((p) => p.id === qrPlanId) || defaultPlan;

    // MODO: CREAR OTRO CONTRATO PARA UN CLIENTE YA EXISTENTE
    if (qrExistingCustomer) {
      const existingContracts = getCustomerContractsList(qrExistingCustomer);
      const dupContract = existingContracts.find(
        (ct) => ct.contractNumber.trim().toUpperCase() === cleanContract.toUpperCase()
      );
      if (dupContract) {
        setQuickClientError(
          `El número de contrato "${cleanContract}" ya está registrado para este cliente. Ingrese un número diferente.`
        );
        return;
      }

      if (cleanAddress.length < 3) {
        setQuickClientError(
          'Debe ingresar la Dirección del nuevo contrato (debe ser diferente a la dirección ya registrada).'
        );
        return;
      }

      const existingAddresses = [
        qrExistingCustomer.address || '',
        ...existingContracts.map((ct) => ct.address || ''),
      ]
        .map(normalizeAddressKey)
        .filter(Boolean);

      if (existingAddresses.includes(normalizeAddressKey(cleanAddress))) {
        setQuickClientError(
          'La dirección del nuevo contrato debe ser diferente a la dirección ya registrada en los contratos existentes del cliente.'
        );
        return;
      }

      const newContractEntry: CustomerContract = {
        id: `CTR-${existingContracts.length + 1}-${Date.now().toString(36)}`,
        contractNumber: cleanContract,
        ip: qrIp.trim(),
        mac: qrMac.trim().toUpperCase(),
        address: cleanAddress,
      };
      const updatedContracts = [...existingContracts, newContractEntry];
      const primaryRef = updatedContracts[0];

      setIsSavingQuickClient(true);
      try {
        const saved = await saveCustomer(
          {
            idDoc: qrExistingCustomer.idDoc,
            name: cleanName,
            phone: qrPhone.trim(),
            email: qrEmail.trim(),
            address: qrExistingCustomer.address || primaryRef?.address || cleanAddress,
            contractNumber: primaryRef?.contractNumber || cleanContract,
            ip: primaryRef?.ip || '',
            mac: primaryRef?.mac || '',
            hasMoreContracts: updatedContracts.length > 1,
            contracts: updatedContracts,
            registrationDate: qrRegDate || todayStr,
            cutoffDay: cutoffNum,
            cutoffDate: computeDefaultCutoffDate(qrRegDate || todayStr, cutoffNum),
            internetPlanId: chosenPlan.id,
            internetPlanName: chosenPlan.name,
            isAgreement: qrIsAgreement,
            ...(qrIsAgreement
              ? {
                  agreementMonthlyUSD: round2(Math.max(0, parseAmount(qrAgreementMonthlyUSD))),
                  agreementNotes: qrAgreementNotes.trim().slice(0, 300),
                }
              : {}),
            internetServiceStatus: evaluateCustomerServiceStatus({
              ...qrExistingCustomer,
              registrationDate: qrRegDate || todayStr,
              cutoffDay: cutoffNum,
            }),
            ...(qrExistingCustomer.lastPaidMonth
              ? { lastPaidMonth: qrExistingCustomer.lastPaidMonth }
              : {}),
          },
          qrExistingCustomer.id
        );

        setIsQuickRegisterOpen(false);
        setQrExistingCustomer(null);
        setClientSearch(saved.name);
        handleSelectCustomer(saved);
        setSelectedContractNumber(cleanContract);
        setFeedbackSuccess(
          `Nuevo contrato "${cleanContract}" creado para "${saved.name}" (${saved.idDoc}). Seleccionado y listo para cobrar.`
        );
      } catch (err: any) {
        setQuickClientError(`Error al agregar contrato: ${err?.message || String(err)}`);
      } finally {
        setIsSavingQuickClient(false);
      }
      return;
    }

    // MODO NORMAL: CLIENTE NUEVO
    const dup = findCustomerByIdDoc(customers, cleanIdDoc);
    if (dup) {
      setQrDismissedMatchId(null);
      setQuickClientError(
        `Este cliente ya existe: "${dup.name}" (${dup.idDoc}). Haga clic en "Sí, crear otro contrato" arriba para agregarle otro contrato.`
      );
      return;
    }

    setIsSavingQuickClient(true);
    try {
      const saved = await saveCustomer({
        idDoc: cleanIdDoc,
        name: cleanName,
        phone: qrPhone.trim(),
        email: qrEmail.trim(),
        address: cleanAddress,
        contractNumber: cleanContract,
        ip: qrIp.trim(),
        mac: qrMac.trim().toUpperCase(),
        hasMoreContracts: false,
        contracts: [
          {
            id: `CTR-1-${Date.now().toString(36)}`,
            contractNumber: cleanContract,
            ip: qrIp.trim(),
            mac: qrMac.trim().toUpperCase(),
            address: cleanAddress,
          },
        ],
        registrationDate: qrRegDate || todayStr,
        cutoffDay: cutoffNum,
        cutoffDate: computeDefaultCutoffDate(qrRegDate || todayStr, cutoffNum),
        internetPlanId: chosenPlan.id,
        internetPlanName: chosenPlan.name,
        isAgreement: qrIsAgreement,
        ...(qrIsAgreement
          ? {
              agreementMonthlyUSD: round2(Math.max(0, parseAmount(qrAgreementMonthlyUSD))),
              agreementNotes: qrAgreementNotes.trim().slice(0, 300),
            }
          : {}),
        internetServiceStatus: 'PENDIENTE',
      });

      setIsQuickRegisterOpen(false);
      setClientSearch(saved.name);
      handleSelectCustomer(saved);
      setFeedbackSuccess(
        saved.isAgreement
          ? `Cliente por Convenio "${saved.name}" registrado (sin factura de cobro). Puede gestionar sus meses de rebaja contra gastos desde Control de Convenio.`
          : `Cliente "${saved.name}" registrado con corte día ${cutoffNum} a medianoche. Ya puede registrar su pago.`
      );
    } catch (err: any) {
      setQuickClientError(`Error al registrar cliente: ${err?.message || String(err)}`);
    } finally {
      setIsSavingQuickClient(false);
    }
  };

  const openEditCustomerModal = (cust: CustomerRecord) => {
    setEditClientError(null);
    setEditingCustomer(cust);
    setEditIdDoc(cust.idDoc || '');
    setEditName((cust.name || '').toUpperCase());
    setEditPhone(cust.phone || '');
    setEditEmail(cust.email || '');
    setEditAddress(cust.address || '');
    setEditRegDate(
      cust.registrationDate || (cust.createdAt ? cust.createdAt.slice(0, 10) : todayStr)
    );
    setEditCutoffDay(String(cust.cutoffDay || 10));
    setEditPlanId(cust.internetPlanId || defaultPlan.id);
    setEditIsAgreement(Boolean(cust.isAgreement));
    setEditAgreementMonthlyUSD(
      cust.agreementMonthlyUSD !== undefined ? String(cust.agreementMonthlyUSD) : '20.00'
    );
    setEditAgreementNotes(cust.agreementNotes || '');

    const existingContracts = getCustomerContractsList(cust);
    if (existingContracts.length > 0) {
      setEditContracts(
        existingContracts.map((ct, idx) => ({
          id: ct.id || `CTR-${idx + 1}`,
          contractNumber: ct.contractNumber || '',
          ip: ct.ip || '',
          mac: ct.mac || '',
          address: ct.address || (idx === 0 ? cust.address || '' : ''),
        }))
      );
    } else {
      setEditContracts([
        {
          id: `CTR-1-${Date.now().toString(36)}`,
          contractNumber: cust.contractNumber || '',
          ip: cust.ip || '',
          mac: cust.mac || '',
          address: cust.address || '',
        },
      ]);
    }
  };

  const handleSaveEditedCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || isSavingEditClient) return;
    setEditClientError(null);

    const cleanIdDoc = editIdDoc.trim().toUpperCase();
    const cleanName = editName.trim().toUpperCase();
    const cleanPhone = editPhone.trim();
    const cleanEmail = editEmail.trim();
    const cleanAddress = editAddress.trim();

    if (cleanIdDoc.length < 3) {
      setEditClientError('Debe ingresar la Cédula o RIF del cliente (mínimo 3 caracteres).');
      return;
    }
    if (cleanName.length < 2) {
      setEditClientError('Debe ingresar el Nombre Completo o Razón Social.');
      return;
    }

    const otherCustomers = customers.filter((c) => c.id !== editingCustomer.id);
    const dup = findCustomerByIdDoc(otherCustomers, cleanIdDoc);
    if (dup) {
      setEditClientError(
        `Ya existe otro cliente registrado con la Cédula / RIF "${dup.idDoc}" (${dup.name}).`
      );
      return;
    }

    const cleanedContracts: CustomerContract[] = editContracts.map((ct, idx) => ({
      id: ct.id || `CTR-${idx + 1}-${Date.now().toString(36)}`,
      contractNumber: (ct.contractNumber || '').trim(),
      ip: (ct.ip || '').trim(),
      mac: (ct.mac || '').trim().toUpperCase(),
      address: (ct.address || '').trim() || (idx === 0 ? cleanAddress : ''),
    }));

    if (cleanedContracts.length === 0) {
      setEditClientError('El cliente debe tener al menos un contrato registrado.');
      return;
    }

    const missingCtrIdx = cleanedContracts.findIndex((ct) => !ct.contractNumber);
    if (missingCtrIdx !== -1) {
      setEditClientError(
        `Debe ingresar el Número de Contrato para el Contrato #${missingCtrIdx + 1}.`
      );
      return;
    }

    const seenContracts = new Set<string>();
    for (const ct of cleanedContracts) {
      const key = ct.contractNumber.toUpperCase();
      if (seenContracts.has(key)) {
        setEditClientError(
          `El número de contrato "${ct.contractNumber}" está repetido. Cada contrato debe tener un número distinto.`
        );
        return;
      }
      seenContracts.add(key);
    }

    const cutoffNum = Math.min(28, Math.max(1, parseInt(editCutoffDay, 10) || 10));
    const finalRegDate = editRegDate || todayStr;
    const chosenPlan = availablePlans.find((p) => p.id === editPlanId) || defaultPlan;
    const primaryRef = cleanedContracts[0];
    const finalMainAddress = cleanAddress || primaryRef.address || '';

    const prevContracts = getCustomerContractsList(editingCustomer);
    const prevSelectedIdx = prevContracts.findIndex(
      (ct) =>
        ct.contractNumber.trim().toUpperCase() ===
        (selectedContractNumber || '').trim().toUpperCase()
    );

    setIsSavingEditClient(true);
    try {
      const saved = await saveCustomer(
        {
          idDoc: cleanIdDoc,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          address: finalMainAddress,
          contractNumber: primaryRef.contractNumber,
          ip: primaryRef.ip,
          mac: primaryRef.mac,
          hasMoreContracts: cleanedContracts.length > 1,
          contracts: cleanedContracts,
          registrationDate: finalRegDate,
          cutoffDay: cutoffNum,
          cutoffDate: computeDefaultCutoffDate(finalRegDate, cutoffNum),
          internetPlanId: chosenPlan.id,
          internetPlanName: chosenPlan.name,
          isAgreement: editIsAgreement,
          ...(editIsAgreement
            ? {
                agreementMonthlyUSD: round2(Math.max(0, parseAmount(editAgreementMonthlyUSD))),
                agreementNotes: editAgreementNotes.trim().slice(0, 300),
              }
            : {}),
          internetServiceStatus: evaluateCustomerServiceStatus({
            ...editingCustomer,
            registrationDate: finalRegDate,
            cutoffDay: cutoffNum,
          }),
          ...(editingCustomer.lastPaidMonth
            ? { lastPaidMonth: editingCustomer.lastPaidMonth }
            : {}),
        },
        editingCustomer.id
      );

      if (selectedCustomerId === saved.id) {
        const nextContractNum =
          (prevSelectedIdx >= 0 && cleanedContracts[prevSelectedIdx]?.contractNumber) ||
          cleanedContracts[0]?.contractNumber ||
          '';
        setSelectedContractNumber(nextContractNum);
      }
      if (blockedActiveNotice?.customer.id === saved.id) {
        setBlockedActiveNotice({ ...blockedActiveNotice, customer: saved });
      }

      setEditingCustomer(null);
      setFeedbackSuccess(
        `Datos del cliente "${saved.name}" (${saved.idDoc}) actualizados correctamente.`
      );
    } catch (err: any) {
      setEditClientError(`Error al actualizar datos del cliente: ${err?.message || String(err)}`);
    } finally {
      setIsSavingEditClient(false);
    }
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!customerToDelete || isDeletingCustomer) return;
    const movSummary = getCustomerMovementsSummary(customerToDelete);
    if (!movSummary.canDelete) {
      setFeedbackError(movSummary.reason);
      setCustomerToDelete(null);
      return;
    }
    setIsDeletingCustomer(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const deletedId = customerToDelete.id;
      const deletedName = customerToDelete.name;
      const deletedDoc = customerToDelete.idDoc;
      await deleteCustomer(deletedId);
      if (selectedCustomerId === deletedId) {
        setSelectedCustomerId('');
        setSelectedContractNumber('');
        setClientSearch('');
        setIsAdvanceMode(false);
        setSettlingCredit(null);
      }
      if (inspectedCustomerId === deletedId) {
        setInspectedCustomerId('');
      }
      if (blockedActiveNotice?.customer.id === deletedId) {
        setBlockedActiveNotice(null);
      }
      if (editingCustomer?.id === deletedId) {
        setEditingCustomer(null);
      }
      setCustomerToDelete(null);
      setFeedbackSuccess(
        `Cliente "${deletedName}" (${deletedDoc}) eliminado permanentemente (no tenía movimientos registrados).`
      );
    } catch (err: any) {
      setFeedbackError(err?.message || `No se pudo eliminar el cliente: ${String(err)}`);
      setCustomerToDelete(null);
    } finally {
      setIsDeletingCustomer(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingPayment) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (!selectedCustomer) {
      setFeedbackError(
        blockedActiveNotice
          ? `El cliente "${blockedActiveNotice.customer.name}" ya canceló (ACTIVO). Por favor seleccione otro cliente.`
          : 'Seleccione o registre primero al cliente antes de registrar el pago.'
      );
      return;
    }

    const selContracts = getCustomerContractsList(selectedCustomer);
    const chosenContract =
      selectedContractNumber ||
      selContracts[0]?.contractNumber ||
      selectedCustomer.contractNumber ||
      '';

    // =========================================================================
    // MODO PAGO POR ADELANTADO (MES O MESES FUTUROS — SOLO EN DÓLARES $20/MES)
    // =========================================================================
    if (isAdvanceMode) {
      const sortedMonths = [...advanceMonthsSelected].sort();
      if (sortedMonths.length === 0) {
        setFeedbackError('Seleccione al menos un mes futuro para registrar el pago por adelantado.');
        return;
      }

      const rawBsAttempt =
        parseAmount(bsCashStr) + parseAmount(bsTransferStr) + parseAmount(bsPosStr);
      if (rawBsAttempt > 0) {
        setFeedbackError(
          'Los pagos por adelantado solo se permiten en Dólares ($ Efectivo, $ Zelle o $ USDT). Retire cualquier monto en Bolívares.'
        );
        return;
      }

      const alreadyPaidMonths = sortedMonths.filter((m) =>
        Boolean(getPaidReceiptForContractMonth(selectedCustomer, chosenContract, m))
      );
      if (alreadyPaidMonths.length > 0) {
        setFeedbackError(
          `El contrato ${chosenContract} ya tiene pagado(s) el/los mes(es): ${alreadyPaidMonths
            .map((m) => formatMonthLabel(m))
            .join(', ')}. Desmarque los meses ya pagados.`
        );
        return;
      }

      const expectedTotalUSD = round2(DIVISA_FULL_USD * sortedMonths.length);
      if (splitCalc.sumUSDOnly < expectedTotalUSD - 0.01) {
        setFeedbackError(
          `El adelanto de ${sortedMonths.length} mes(es) requiere el pago completo de $${expectedTotalUSD.toFixed(
            2
          )} en Dólares ($20.00 por mes en Efectivo $, Zelle o USDT).`
        );
        return;
      }

      setIsSubmittingPayment(true);
      try {
        const advGroupId = `ADV-${Date.now().toString(36).toUpperCase()}`;
        let remCash = splitCalc.usdCash;
        let remZelle = splitCalc.usdZelle;
        let remUsdt = splitCalc.usdUsdt;
        const createdReceipts: InternetPayment[] = [];
        const baseNotes = paymentNotes.trim();
        const monthsHumanList = sortedMonths.map((m) => formatMonthLabel(m, true)).join(', ');

        for (const advMonth of sortedMonths) {
          let monthNeeded = DIVISA_FULL_USD;
          const mCash = round2(Math.min(remCash, monthNeeded));
          remCash = round2(Math.max(0, remCash - mCash));
          monthNeeded = round2(Math.max(0, monthNeeded - mCash));

          const mZelle = round2(Math.min(remZelle, monthNeeded));
          remZelle = round2(Math.max(0, remZelle - mZelle));
          monthNeeded = round2(Math.max(0, monthNeeded - mZelle));

          const mUsdt = round2(Math.min(remUsdt, monthNeeded));
          remUsdt = round2(Math.max(0, remUsdt - mUsdt));

          const monthPayBs = round2(DIVISA_FULL_USD * effectiveRate);
          const created = await registerInternetPayment({
            date: new Date().toISOString(),
            billingMonth: advMonth,
            customerId: selectedCustomer.id,
            customerIdDoc: selectedCustomer.idDoc,
            customerName: selectedCustomer.name,
            customerPhone: selectedCustomer.phone || '',
            contractNumber: chosenContract || 'SIN-CONTRATO',
            planId: defaultPlan.id,
            planName:
              sortedMonths.length > 1
                ? `Adelanto Divisas (${sortedMonths.length} meses · $20/mes)`
                : 'Adelanto Divisas ($20.00)',
            baseAmountUSD: DIVISA_FULL_USD,
            taxRate: 0,
            taxUSD: 0,
            totalDueUSD: DIVISA_FULL_USD,
            bcvRate: effectiveRate,
            totalDueBs: monthPayBs,
            splitPayment: {
              usdCash: mCash,
              usdZelle: mZelle,
              ...(mZelle > 0 && zelleRef.trim() ? { zelleReference: zelleRef.trim() } : {}),
              usdUsdt: mUsdt,
              ...(mUsdt > 0 && usdtRef.trim() ? { usdtReference: usdtRef.trim() } : {}),
              bsCash: 0,
              bsTransfer: 0,
              bsPos: 0,
              totalPaidUSD: DIVISA_FULL_USD,
              totalPaidBs: monthPayBs,
            },
            paidUSD: DIVISA_FULL_USD,
            paidBs: monthPayBs,
            remainingUSD: 0,
            remainingBs: 0,
            status: 'PAGADO',
            isCredit: false,
            isAdvancePayment: true,
            advanceMonths: sortedMonths,
            advanceGroupId: advGroupId,
            notes: baseNotes
              ? `Adelanto (${monthsHumanList}) · ${baseNotes}`
              : `Pago por adelantado en Dólares (${monthsHumanList})`,
            operatorName: currentUser?.name || 'Cajero',
            operatorUsername: currentUser?.username || 'caja',
          });
          createdReceipts.push(created);
        }

        const firstRec = createdReceipts[0];
        const combinedReceiptForTicket: InternetPayment =
          createdReceipts.length === 1
            ? firstRec
            : {
                ...firstRec,
                receiptNumber: `${firstRec.receiptNumber} (${createdReceipts.length} meses)`,
                billingMonth: sortedMonths.join(', '),
                baseAmountUSD: expectedTotalUSD,
                totalDueUSD: expectedTotalUSD,
                totalDueBs: round2(expectedTotalUSD * effectiveRate),
                paidUSD: expectedTotalUSD,
                paidBs: round2(expectedTotalUSD * effectiveRate),
                splitPayment: {
                  usdCash: round2(Math.min(splitCalc.usdCash, expectedTotalUSD)),
                  usdZelle: round2(
                    Math.min(
                      splitCalc.usdZelle,
                      Math.max(0, expectedTotalUSD - splitCalc.usdCash)
                    )
                  ),
                  ...(zelleRef.trim() ? { zelleReference: zelleRef.trim() } : {}),
                  usdUsdt: round2(
                    Math.min(
                      splitCalc.usdUsdt,
                      Math.max(0, expectedTotalUSD - splitCalc.usdCash - splitCalc.usdZelle)
                    )
                  ),
                  ...(usdtRef.trim() ? { usdtReference: usdtRef.trim() } : {}),
                  bsCash: 0,
                  bsTransfer: 0,
                  bsPos: 0,
                  totalPaidUSD: expectedTotalUSD,
                  totalPaidBs: round2(expectedTotalUSD * effectiveRate),
                },
                advanceMonths: sortedMonths,
              };

        setReceiptModalPayment(combinedReceiptForTicket);
        setFeedbackSuccess(
          `Adelanto registrado para ${selectedCustomer.name} (Contrato ${chosenContract}): ${sortedMonths
            .map((m) => formatMonthLabel(m))
            .join(', ')} — Total $${expectedTotalUSD.toFixed(2)} en Divisas.`
        );
        resetPaymentInputs();
        setIsPaymentModalOpen(false);
        setIsAdvanceMode(false);
        setAdvanceMonthsSelected([]);
      } catch (err: any) {
        setFeedbackError(`No se pudo registrar el adelanto: ${err?.message || String(err)}`);
      } finally {
        setIsSubmittingPayment(false);
      }
      return;
    }

    const contractAlreadyPaid =
      !settlingCredit &&
      Boolean(getPaidReceiptForContractMonth(selectedCustomer, chosenContract, billingMonth));

    if (contractAlreadyPaid) {
      setFeedbackError(
        `El contrato ${chosenContract} del cliente "${selectedCustomer.name}" ya está PAGADO para el mes ${billingMonth}. Seleccione otro contrato pendiente u otro cliente.`
      );
      return;
    }

    if (
      selContracts.length <= 1 &&
      evaluateCustomerServiceStatus(selectedCustomer) === 'ACTIVO' &&
      selectedCustomerCredits.length === 0 &&
      !settlingCredit
    ) {
      setFeedbackError(
        `El cliente "${selectedCustomer.name}" ya canceló su servicio (ACTIVO). No puede pagar otra vez. Seleccione otro cliente.`
      );
      return;
    }

    const hasAnyPayment = splitCalc.sumUSDOnly > 0 || splitCalc.sumBsOnly > 0;
    if (!hasAnyPayment && !forceCreditMode) {
      setFeedbackError(
        'Ingrese al menos un monto de pago (en $ Efectivo, Zelle, USDT, Bs. Efectivo, Transferencia o Punto de Venta) o active el modo Crédito.'
      );
      return;
    }

    const isCreditSale = splitCalc.isPartialOrCredit;
    if (isCreditSale && !creditDueDate) {
      setFeedbackError('Como es un abono o crédito, debe establecer la fecha en que el cliente pagará el resto.');
      return;
    }

    const splitPayload: InternetSplitPayment = {
      usdCash: splitCalc.usdCash,
      usdZelle: splitCalc.usdZelle,
      ...(zelleRef.trim() ? { zelleReference: zelleRef.trim() } : {}),
      usdUsdt: splitCalc.usdUsdt,
      ...(usdtRef.trim() ? { usdtReference: usdtRef.trim() } : {}),
      bsCash: splitCalc.bsCash,
      bsTransfer: splitCalc.bsTransfer,
      ...(transferRef.trim() ? { transferReference: transferRef.trim() } : {}),
      bsPos: splitCalc.bsPos,
      ...(posRef.trim() ? { posReference: posRef.trim() } : {}),
      totalPaidUSD: splitCalc.totalPaidUSD,
      totalPaidBs: splitCalc.totalPaidBs,
    };

    setIsSubmittingPayment(true);
    try {
      let resultPayment: InternetPayment;
      if (settlingCredit) {
        const creditFlag = forceCreditMode || !splitCalc.isCoveredInFull;
        const settledPaidUSD = splitCalc.isPureDivisa
          ? Math.min(billingAmounts.dueDivisaUSD, splitCalc.sumUSDOnly)
          : splitCalc.isPureBs
          ? effectiveRate > 0
            ? round2(Math.min(billingAmounts.dueBsTotal, splitCalc.sumBsOnly) / effectiveRate)
            : 0
          : round2(Math.max(0, splitCalc.totalPaidUSD - splitCalc.changeUSD));
        const settledPaidBs = splitCalc.isPureBs
          ? Math.min(billingAmounts.dueBsTotal, splitCalc.sumBsOnly)
          : splitCalc.isPureDivisa
          ? round2(settledPaidUSD * effectiveRate)
          : round2(Math.max(0, splitCalc.totalPaidBs - splitCalc.changeBs));

        resultPayment = await settleInternetCreditPayment({
          creditPayment: settlingCredit,
          splitPayment: {
            ...splitPayload,
            totalPaidUSD: settledPaidUSD,
            totalPaidBs: settledPaidBs,
          },
          bcvRate: effectiveRate,
          newCreditDueDate: creditFlag ? creditDueDate : undefined,
          notes: paymentNotes.trim() || undefined,
          isSettledInFull: !creditFlag,
          overrideRemainingUSD: creditFlag ? splitCalc.remainingDivisaUSD : 0,
          overrideRemainingBs: creditFlag ? splitCalc.remainingBs : 0,
        });
      } else {
        const creditFlag = forceCreditMode || !splitCalc.isCoveredInFull;
        let baseAmountUSD: number;
        let taxRate: number;
        let taxUSD: number;
        let totalDueUSD: number;
        let totalDueBs: number;
        let appliedPaidUSD: number;
        let appliedPaidBs: number;
        let remUSD: number;
        let remBs: number;
        let tariffLabel: string;

        if (splitCalc.isPureDivisa) {
          // Tarifa Divisas ($ Efectivo, Zelle, USDT): $20.00 sin IVA cancela el mes completo
          baseAmountUSD = DIVISA_FULL_USD;
          taxRate = 0;
          taxUSD = 0;
          totalDueUSD = DIVISA_FULL_USD;
          totalDueBs = round2(DIVISA_FULL_USD * effectiveRate);
          appliedPaidUSD = creditFlag ? Math.min(DIVISA_FULL_USD, splitCalc.sumUSDOnly) : DIVISA_FULL_USD;
          appliedPaidBs = round2(appliedPaidUSD * effectiveRate);
          remUSD = creditFlag ? splitCalc.remainingDivisaUSD : 0;
          remBs = creditFlag ? splitCalc.remainingBs : 0;
          tariffLabel = 'Divisas ($20.00)';
        } else if (splitCalc.isPureBs || !hasAnyPayment) {
          // Tarifa Bolívares: $25.00 al BCV ($21.55 + 16% IVA)
          baseAmountUSD = BS_BASE_USD;
          taxRate = BS_TAX_RATE;
          taxUSD = billingAmounts.fullBsTaxUSD;
          totalDueUSD = billingAmounts.fullBsTotalUSD;
          totalDueBs = billingAmounts.fullBsTotalBs;
          appliedPaidBs = creditFlag
            ? Math.min(billingAmounts.fullBsTotalBs, splitCalc.sumBsOnly)
            : billingAmounts.fullBsTotalBs;
          appliedPaidUSD = effectiveRate > 0 ? round2(appliedPaidBs / effectiveRate) : 0;
          remBs = creditFlag ? splitCalc.remainingBs : 0;
          remUSD = creditFlag ? (effectiveRate > 0 ? round2(remBs / effectiveRate) : 0) : 0;
          tariffLabel = 'Bolívares ($25.00 BCV · IVA inc.)';
        } else {
          // Pago Mixto ($ Divisas + Bolívares)
          baseAmountUSD = BS_BASE_USD;
          taxRate = BS_TAX_RATE;
          taxUSD = billingAmounts.fullBsTaxUSD;
          totalDueUSD = billingAmounts.fullBsTotalUSD;
          totalDueBs = billingAmounts.fullBsTotalBs;
          appliedPaidUSD = round2(Math.max(0, splitCalc.totalPaidUSD - splitCalc.changeUSD));
          appliedPaidBs = round2(Math.max(0, splitCalc.totalPaidBs - splitCalc.changeBs));
          remUSD = creditFlag ? splitCalc.remainingDivisaUSD : 0;
          remBs = creditFlag ? splitCalc.remainingBs : 0;
          tariffLabel = 'Pago Mixto ($ / Bs.)';
        }

        resultPayment = await registerInternetPayment({
          date: new Date().toISOString(),
          billingMonth,
          customerId: selectedCustomer.id,
          customerIdDoc: selectedCustomer.idDoc,
          customerName: selectedCustomer.name,
          customerPhone: selectedCustomer.phone || '',
          contractNumber:
            selectedContractNumber ||
            selectedCustomer.contractNumber ||
            'SIN-CONTRATO',
          planId: defaultPlan.id,
          planName: tariffLabel,
          baseAmountUSD,
          taxRate,
          taxUSD,
          totalDueUSD,
          bcvRate: effectiveRate,
          totalDueBs,
          splitPayment: {
            ...splitPayload,
            totalPaidUSD: appliedPaidUSD,
            totalPaidBs: appliedPaidBs,
          },
          paidUSD: appliedPaidUSD,
          paidBs: appliedPaidBs,
          remainingUSD: remUSD,
          remainingBs: remBs,
          status: creditFlag ? 'ABONO_CREDITO' : 'PAGADO',
          isCredit: creditFlag,
          ...(creditFlag ? { creditDueDate } : {}),
          ...(paymentNotes.trim() ? { notes: paymentNotes.trim() } : {}),
          operatorName: currentUser?.name || 'Cajero',
          operatorUsername: currentUser?.username || 'caja',
        });
      }

      const remainingUnpaidContracts =
        resultPayment.status === 'PAGADO' && selContracts.length > 1
          ? selContracts.filter((ct) => {
              const normCt = (ct.contractNumber || '').trim().toUpperCase();
              const normPaidNow = (resultPayment.contractNumber || '').trim().toUpperCase();
              if (normCt === normPaidNow) return false;
              return !getPaidReceiptForContractMonth(
                selectedCustomer,
                ct.contractNumber,
                resultPayment.billingMonth
              );
            })
          : [];

      setReceiptModalPayment(resultPayment);
      setFeedbackSuccess(
        resultPayment.status === 'PAGADO'
          ? remainingUnpaidContracts.length > 0
            ? `Pago del contrato ${resultPayment.contractNumber} completado (${resultPayment.receiptNumber}) — $${resultPayment.paidUSD.toFixed(2)} / Bs. ${resultPayment.paidBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}. El cliente queda ACTIVO, pero aún tiene ${remainingUnpaidContracts.length} contrato(s) pendiente(s): ${remainingUnpaidContracts.map((c) => c.contractNumber).join(', ')}.`
            : `Pago completado (${resultPayment.receiptNumber}) para ${resultPayment.customerName} — $${resultPayment.paidUSD.toFixed(2)} / Bs. ${resultPayment.paidBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}. Deuda del mes ${resultPayment.billingMonth} cancelada (ACTIVO).`
          : `Abono / Crédito registrado (${resultPayment.receiptNumber}). Saldo pendiente: $${resultPayment.remainingUSD.toFixed(2)} / Bs. ${resultPayment.remainingBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })} — Compromiso: ${resultPayment.creditDueDate}.`
      );
      resetPaymentInputs();
      setIsPaymentModalOpen(false);
      if (resultPayment.status === 'PAGADO') {
        if (remainingUnpaidContracts.length > 0) {
          // Mantener al cliente seleccionado con el siguiente contrato pendiente listo
          setSelectedContractNumber(
            remainingUnpaidContracts[0]?.contractNumber || selContracts[0]?.contractNumber || ''
          );
          setBlockedActiveNotice(null);
        } else {
          setSelectedCustomerId('');
          setSelectedContractNumber('');
          setBlockedActiveNotice(null);
        }
      } else {
        setSettlingCredit(resultPayment);
      }
    } catch (err: any) {
      setFeedbackError(`No se pudo registrar el pago: ${err?.message || String(err)}`);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  // --- PLANES DE INTERNET CRUD ---
  const handleEditPlan = (plan: InternetPlan) => {
    setEditingPlanId(plan.id);
    setPlanNameInput(plan.name);
    setPlanSpeedInput(plan.speedMbps || '');
    setPlanPriceInput(String(plan.priceUSD));
    setPlanTaxInput(String(round2((plan.taxRate ?? 0.16) * 100)));
    setPlanDescInput(plan.description || '');
    setPlanIsDefault(Boolean(plan.isDefault));
  };

  const resetPlanForm = () => {
    setEditingPlanId(null);
    setPlanNameInput('');
    setPlanSpeedInput('');
    setPlanPriceInput('21.55');
    setPlanTaxInput('16');
    setPlanDescInput('');
    setPlanIsDefault(false);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPlan) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);

    const cleanName = planNameInput.trim();
    const basePrice = round2(parseAmount(planPriceInput));
    const taxPct = parseAmount(planTaxInput);
    const taxRate = taxPct / 100;

    if (cleanName.length < 2) {
      setFeedbackError('Ingrese el nombre del plan de internet.');
      return;
    }
    if (basePrice <= 0) {
      setFeedbackError('El precio base en USD debe ser mayor a cero.');
      return;
    }

    setIsSavingPlan(true);
    try {
      const saved = await saveInternetPlan(
        {
          name: cleanName,
          speedMbps: planSpeedInput.trim(),
          priceUSD: basePrice,
          taxRate,
          description: planDescInput.trim(),
          isDefault: planIsDefault,
        },
        editingPlanId || undefined
      );
      setFeedbackSuccess(`Plan "${saved.name}" ($${saved.priceUSD.toFixed(2)} + ${(saved.taxRate * 100).toFixed(0)}% IVA) guardado correctamente.`);
      resetPlanForm();
    } catch (err: any) {
      setFeedbackError(`No se pudo guardar el plan: ${err?.message || String(err)}`);
    } finally {
      setIsSavingPlan(false);
    }
  };

  // --- REPORTS COMPUTATIONS ---
  const subscribersClassified = useMemo(() => {
    const paidList: Array<{ customer: CustomerRecord; payment?: InternetPayment }> = [];
    const cutList: CustomerRecord[] = [];
    const pendingList: CustomerRecord[] = [];

    for (const c of customers) {
      const status = evaluateCustomerServiceStatus(c);
      const matchingPay = internetPayments.find(
        (p) =>
          p.billingMonth === reportMonth &&
          p.status === 'PAGADO' &&
          (p.customerId === c.id || p.customerIdDoc === c.idDoc)
      );

      if (status === 'ACTIVO' || matchingPay) {
        paidList.push({ customer: c, payment: matchingPay });
      } else if (status === 'CORTADO') {
        cutList.push(c);
      } else {
        pendingList.push(c);
      }
    }

    const q = reportSearch.trim().toLowerCase();
    const matchCust = (c: CustomerRecord) => {
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.idDoc || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.contractNumber || '').toLowerCase().includes(q)
      );
    };

    const paidPaymentsForMonth = internetPayments.filter((p) => {
      if (p.billingMonth !== reportMonth || p.status !== 'PAGADO') return false;
      if (!q) return true;
      return (
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.customerIdDoc || '').toLowerCase().includes(q) ||
        (p.contractNumber || '').toLowerCase().includes(q) ||
        (p.receiptNumber || '').toLowerCase().includes(q)
      );
    });

    const accountsReceivable = internetPayments.filter((p) => {
      if (p.status !== 'ABONO_CREDITO' || p.remainingUSD <= 0.01) return false;
      if (!q) return true;
      return (
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.customerIdDoc || '').toLowerCase().includes(q) ||
        (p.contractNumber || '').toLowerCase().includes(q) ||
        (p.receiptNumber || '').toLowerCase().includes(q)
      );
    });

    return {
      paidList: paidList.filter((item) => matchCust(item.customer)),
      paidPaymentsForMonth,
      cutList: cutList.filter(matchCust),
      pendingList: pendingList.filter(matchCust),
      accountsReceivable,
    };
  }, [customers, internetPayments, reportMonth, reportSearch, evaluateCustomerServiceStatus]);

  const paidMethodTotals = useMemo(() => {
    return subscribersClassified.paidPaymentsForMonth.reduce(
      (acc, p) => {
        const sp = p.splitPayment;
        acc.usdCash = round2(acc.usdCash + (sp?.usdCash || 0));
        acc.usdZelle = round2(acc.usdZelle + (sp?.usdZelle || 0));
        acc.usdUsdt = round2(acc.usdUsdt + (sp?.usdUsdt || 0));
        acc.bsCash = round2(acc.bsCash + (sp?.bsCash || 0));
        acc.bsTransfer = round2(acc.bsTransfer + (sp?.bsTransfer || 0));
        acc.bsPos = round2(acc.bsPos + (sp?.bsPos || 0));
        acc.totalUSD = round2(acc.totalUSD + (p.paidUSD || 0));
        acc.totalBs = round2(acc.totalBs + (p.paidBs || 0));
        return acc;
      },
      {
        usdCash: 0,
        usdZelle: 0,
        usdUsdt: 0,
        bsCash: 0,
        bsTransfer: 0,
        bsPos: 0,
        totalUSD: 0,
        totalBs: 0,
      }
    );
  }, [subscribersClassified.paidPaymentsForMonth]);

  const totalReceivableUSD = useMemo(
    () => round2(subscribersClassified.accountsReceivable.reduce((acc, p) => acc + p.remainingUSD, 0)),
    [subscribersClassified.accountsReceivable]
  );

  // --- REPORTE POR FECHAS (PAGADOS, POR PAGAR Y ADELANTADOS) ---
  const applyDateReportPreset = (preset: DateReportPreset) => {
    setDateReportPreset(preset);
    if (preset === 'hoy') {
      setDateReportFrom(todayStr);
      setDateReportTo(todayStr);
    } else if (preset === 'mes_actual') {
      setDateReportFrom(currentMonthStartStr);
      setDateReportTo(currentMonthEndStr);
    }
  };

  const dateRangeReport = useMemo(() => {
    let rangeFrom = (dateReportFrom || todayStr).slice(0, 10);
    let rangeTo = (dateReportTo || todayStr).slice(0, 10);
    if (rangeFrom > rangeTo) {
      const tmp = rangeFrom;
      rangeFrom = rangeTo;
      rangeTo = tmp;
    }
    const targetMonth = rangeTo.slice(0, 7) || currentMonthStr;

    const paymentsInRange = internetPayments
      .filter((p) => {
        const ymd = getPaymentDateYmd(p);
        return Boolean(ymd && ymd >= rangeFrom && ymd <= rangeTo);
      })
      .sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || ''));

    const paidPayments: InternetPayment[] = [];
    const advancePayments: InternetPayment[] = [];
    const creditPaymentsInRange: InternetPayment[] = [];

    const paidCustomerKeys = new Set<string>();
    const advanceCustomerKeys = new Set<string>();

    const methodTotals = {
      usdCash: 0,
      usdZelle: 0,
      usdUsdt: 0,
      bsCash: 0,
      bsTransfer: 0,
      bsPos: 0,
      totalUSD: 0,
      totalBs: 0,
    };

    let paidTotalUSD = 0;
    let paidTotalBs = 0;
    let advanceTotalUSD = 0;
    let advanceTotalBs = 0;

    for (const p of paymentsInRange) {
      const ymd = getPaymentDateYmd(p);
      const payMonth = ymd.slice(0, 7) || currentMonthStr;
      const custKey =
        p.customerId ||
        `DOC:${(p.customerIdDoc || '').trim().toUpperCase()}` ||
        `NAME:${(p.customerName || '').trim().toUpperCase()}`;

      const sp = p.splitPayment;
      methodTotals.usdCash = round2(methodTotals.usdCash + (sp?.usdCash || 0));
      methodTotals.usdZelle = round2(methodTotals.usdZelle + (sp?.usdZelle || 0));
      methodTotals.usdUsdt = round2(methodTotals.usdUsdt + (sp?.usdUsdt || 0));
      methodTotals.bsCash = round2(methodTotals.bsCash + (sp?.bsCash || 0));
      methodTotals.bsTransfer = round2(methodTotals.bsTransfer + (sp?.bsTransfer || 0));
      methodTotals.bsPos = round2(methodTotals.bsPos + (sp?.bsPos || 0));
      methodTotals.totalUSD = round2(methodTotals.totalUSD + (p.paidUSD || 0));
      methodTotals.totalBs = round2(methodTotals.totalBs + (p.paidBs || 0));

      if (p.status === 'PAGADO') {
        const isAdv =
          Boolean(p.isAdvancePayment) ||
          Boolean(p.billingMonth && p.billingMonth > payMonth);
        if (isAdv) {
          advancePayments.push(p);
          advanceCustomerKeys.add(custKey);
          advanceTotalUSD = round2(advanceTotalUSD + (p.paidUSD || 0));
          advanceTotalBs = round2(advanceTotalBs + (p.paidBs || 0));
        } else {
          paidPayments.push(p);
          paidCustomerKeys.add(custKey);
          paidTotalUSD = round2(paidTotalUSD + (p.paidUSD || 0));
          paidTotalBs = round2(paidTotalBs + (p.paidBs || 0));
        }
      } else if (p.status === 'ABONO_CREDITO') {
        creditPaymentsInRange.push(p);
      }
    }

    // Por Pagar: clientes registrados hasta rangeTo que no tienen pago PAGADO del mes objetivo (targetMonth)
    // o que tienen algún abono/saldo pendiente (ABONO_CREDITO)
    interface PendingCustomerReportRow {
      customer: CustomerRecord;
      statusKind: 'PENDIENTE' | 'CORTADO' | 'ABONO';
      pendingContracts: string[];
      totalContracts: number;
      openCredits: InternetPayment[];
      openCreditRemainingUSD: number;
      openCreditRemainingBs: number;
      planName: string;
    }

    const pendingRows: PendingCustomerReportRow[] = [];
    let pendingOnlyCount = 0;
    let cutOnlyCount = 0;
    let abonoCount = 0;

    for (const c of customers) {
      const regYmd = (c.registrationDate || c.createdAt || '').slice(0, 10);
      if (regYmd && regYmd > rangeTo) continue;

      const normDoc = (c.idDoc || '').trim().toUpperCase();
      const custPayments = internetPayments.filter(
        (p) =>
          p.customerId === c.id ||
          (normDoc && (p.customerIdDoc || '').trim().toUpperCase() === normDoc)
      );

      const openCredits = custPayments.filter(
        (p) => p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01
      );

      const contracts = getCustomerContractsList(c);
      let pendingContracts: string[] = [];

      if (contracts.length > 0) {
        for (const ct of contracts) {
          const normCtr = (ct.contractNumber || '').trim().toUpperCase();
          const hasPaidTarget = custPayments.some(
            (p) =>
              p.status === 'PAGADO' &&
              (p.billingMonth || '') === targetMonth &&
              (!normCtr ||
                !(p.contractNumber || '').trim() ||
                (p.contractNumber || '').trim().toUpperCase() === normCtr)
          );
          if (!hasPaidTarget) {
            pendingContracts.push(ct.contractNumber || 'Sin contrato');
          }
        }
      } else {
        const hasPaidTarget = custPayments.some(
          (p) => p.status === 'PAGADO' && (p.billingMonth || '') === targetMonth
        );
        if (!hasPaidTarget) {
          pendingContracts = ['Sin contrato'];
        }
      }

      if (pendingContracts.length === 0 && openCredits.length === 0) continue;

      const openCreditRemainingUSD = round2(
        openCredits.reduce((acc, cr) => acc + (cr.remainingUSD || 0), 0)
      );
      const openCreditRemainingBs = round2(
        openCredits.reduce((acc, cr) => acc + (cr.remainingBs || 0), 0)
      );

      let statusKind: 'PENDIENTE' | 'CORTADO' | 'ABONO' = 'PENDIENTE';
      if (openCredits.length > 0) {
        statusKind = 'ABONO';
        abonoCount += 1;
      } else {
        const svcStatus = evaluateCustomerServiceStatus(c);
        if (svcStatus === 'CORTADO' || targetMonth < currentMonthStr) {
          statusKind = 'CORTADO';
          cutOnlyCount += 1;
        } else {
          statusKind = 'PENDIENTE';
          pendingOnlyCount += 1;
        }
      }

      pendingRows.push({
        customer: c,
        statusKind,
        pendingContracts,
        totalContracts: Math.max(contracts.length, 1),
        openCredits,
        openCreditRemainingUSD,
        openCreditRemainingBs,
        planName: c.internetPlanName || defaultPlan.name,
      });
    }

    pendingRows.sort((a, b) => {
      const order = { ABONO: 0, CORTADO: 1, PENDIENTE: 2 };
      if (order[a.statusKind] !== order[b.statusKind]) {
        return order[a.statusKind] - order[b.statusKind];
      }
      return (a.customer.name || '').localeCompare(b.customer.name || '');
    });

    const q = dateReportSearch.trim().toLowerCase();
    const matchPayment = (p: InternetPayment) => {
      if (!q) return true;
      return (
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.customerIdDoc || '').toLowerCase().includes(q) ||
        (p.contractNumber || '').toLowerCase().includes(q) ||
        (p.receiptNumber || '').toLowerCase().includes(q) ||
        (p.customerPhone || '').toLowerCase().includes(q) ||
        formatMonthLabel(p.billingMonth, false).toLowerCase().includes(q)
      );
    };
    const matchPendingRow = (row: PendingCustomerReportRow) => {
      if (!q) return true;
      return (
        (row.customer.name || '').toLowerCase().includes(q) ||
        (row.customer.idDoc || '').toLowerCase().includes(q) ||
        (row.customer.phone || '').toLowerCase().includes(q) ||
        row.pendingContracts.some((ct) => ct.toLowerCase().includes(q)) ||
        row.statusKind.toLowerCase().includes(q)
      );
    };

    return {
      rangeFrom,
      rangeTo,
      targetMonth,
      paidPayments,
      filteredPaidPayments: paidPayments.filter(matchPayment),
      paidUniqueCustomersCount: paidCustomerKeys.size,
      paidTotalUSD,
      paidTotalBs,
      advancePayments,
      filteredAdvancePayments: advancePayments.filter(matchPayment),
      advanceUniqueCustomersCount: advanceCustomerKeys.size,
      advanceTotalUSD,
      advanceTotalBs,
      creditPaymentsInRange,
      pendingRows,
      filteredPendingRows: pendingRows.filter(matchPendingRow),
      pendingOnlyCount,
      cutOnlyCount,
      abonoCount,
      methodTotals,
      totalReceiptsInRange: paymentsInRange.length,
    };
  }, [
    dateReportFrom,
    dateReportTo,
    dateReportSearch,
    todayStr,
    currentMonthStr,
    internetPayments,
    customers,
    evaluateCustomerServiceStatus,
    defaultPlan.name,
  ]);

  const exportCsv = (filename: string, headers: string[], rows: string[][]) => {
    const esc = (v: string) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const content = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `${filename}_${todayStr}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleManualCutoffCheck = async () => {
    if (isRunningCutoff) return;
    setIsRunningCutoff(true);
    setFeedbackError(null);
    try {
      const res = await runMidnightCutoffCheck();
      setFeedbackSuccess(
        `Verificación de corte (Día 10 a las 00:00) completada: ${res.cutCount} cortados, ${res.activeCount} activos.`
      );
    } catch (err: any) {
      setFeedbackError(`Error al verificar corte: ${err?.message || String(err)}`);
    } finally {
      setIsRunningCutoff(false);
    }
  };

  // --- ADELANTOS POR CLIENTE (LISTA AGRUPADA) ---
  const advanceByCustomerCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of internetPayments) {
      if (p.status !== 'PAGADO') continue;
      if (!p.isAdvancePayment && !(p.billingMonth && p.billingMonth > currentMonthStr)) continue;
      if (p.customerId) {
        map.set(p.customerId, (map.get(p.customerId) || 0) + 1);
      }
      const normDoc = (p.customerIdDoc || '').trim().toUpperCase();
      if (normDoc) {
        map.set(`DOC:${normDoc}`, (map.get(`DOC:${normDoc}`) || 0) + 1);
      }
    }
    return map;
  }, [internetPayments, currentMonthStr]);

  const getCustomerAdvanceCount = (cust: CustomerRecord): number => {
    const byId = advanceByCustomerCount.get(cust.id) || 0;
    const byDoc = advanceByCustomerCount.get(`DOC:${(cust.idDoc || '').trim().toUpperCase()}`) || 0;
    return Math.max(byId, byDoc);
  };

  const advancePaymentsAll = useMemo(() => {
    return internetPayments
      .filter(
        (p) =>
          p.status === 'PAGADO' &&
          (Boolean(p.isAdvancePayment) || (p.billingMonth && p.billingMonth > currentMonthStr))
      )
      .sort((a, b) => (a.billingMonth || '').localeCompare(b.billingMonth || ''));
  }, [internetPayments, currentMonthStr]);

  const advanceAvailableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const p of advancePaymentsAll) {
      if (p.billingMonth) set.add(p.billingMonth);
    }
    return Array.from(set).sort();
  }, [advancePaymentsAll]);

  const advanceClientsGrouped = useMemo(() => {
    interface AdvanceGroupRow {
      key: string;
      customer?: CustomerRecord;
      customerId: string;
      customerName: string;
      customerIdDoc: string;
      customerPhone: string;
      contractNumber: string;
      address: string;
      items: Array<{ billingMonth: string; payment: InternetPayment }>;
      totalUSD: number;
      latestDate: string;
      latestPayment: InternetPayment;
      methods: string[];
    }

    const q = advanceListSearch.trim().toLowerCase();
    const filteredPayments = advancePaymentsAll.filter((p) => {
      if (advanceListMonthFilter !== 'ALL' && p.billingMonth !== advanceListMonthFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.customerIdDoc || '').toLowerCase().includes(q) ||
        (p.contractNumber || '').toLowerCase().includes(q) ||
        (p.customerPhone || '').toLowerCase().includes(q) ||
        (p.receiptNumber || '').toLowerCase().includes(q) ||
        formatMonthLabel(p.billingMonth, false).toLowerCase().includes(q)
      );
    });

    const groups = new Map<string, AdvanceGroupRow>();
    for (const p of filteredPayments) {
      const normDoc = (p.customerIdDoc || '').trim().toUpperCase();
      const normCtr = (p.contractNumber || '').trim().toUpperCase();
      const key = `${p.customerId || normDoc}::${normCtr}`;

      const cust = customers.find(
        (c) =>
          c.id === p.customerId ||
          (normDoc && (c.idDoc || '').trim().toUpperCase() === normDoc)
      );
      const ctrObj = cust
        ? getCustomerContractsList(cust).find(
            (ct) => (ct.contractNumber || '').trim().toUpperCase() === normCtr
          )
        : undefined;
      const address = ctrObj?.address?.trim() || cust?.address?.trim() || 'Sin dirección';

      const methodLabels: string[] = [];
      if ((p.splitPayment?.usdCash || 0) > 0) methodLabels.push('$ Efectivo');
      if ((p.splitPayment?.usdZelle || 0) > 0) methodLabels.push('$ Zelle');
      if ((p.splitPayment?.usdUsdt || 0) > 0) methodLabels.push('$ USDT');
      if (methodLabels.length === 0) methodLabels.push('Divisas ($)');

      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          key,
          customer: cust,
          customerId: cust?.id || p.customerId,
          customerName: cust?.name || p.customerName,
          customerIdDoc: cust?.idDoc || p.customerIdDoc,
          customerPhone: cust?.phone || p.customerPhone,
          contractNumber: p.contractNumber || ctrObj?.contractNumber || '—',
          address,
          items: [{ billingMonth: p.billingMonth, payment: p }],
          totalUSD: round2(p.paidUSD || DIVISA_FULL_USD),
          latestDate: p.date || p.createdAt,
          latestPayment: p,
          methods: Array.from(new Set(methodLabels)),
        });
      } else {
        existing.items.push({ billingMonth: p.billingMonth, payment: p });
        existing.totalUSD = round2(existing.totalUSD + (p.paidUSD || DIVISA_FULL_USD));
        if ((p.date || p.createdAt) > existing.latestDate) {
          existing.latestDate = p.date || p.createdAt;
          existing.latestPayment = p;
        }
        for (const m of methodLabels) {
          if (!existing.methods.includes(m)) existing.methods.push(m);
        }
      }
    }

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        items: [...g.items].sort((a, b) => a.billingMonth.localeCompare(b.billingMonth)),
      }))
      .sort((a, b) => (b.latestDate || '').localeCompare(a.latestDate || ''));
  }, [advancePaymentsAll, advanceListSearch, advanceListMonthFilter, customers]);

  const advanceSummaryStats = useMemo(() => {
    const totalMonths = advanceClientsGrouped.reduce((acc, g) => acc + g.items.length, 0);
    const totalUSD = round2(advanceClientsGrouped.reduce((acc, g) => acc + g.totalUSD, 0));
    const uniqueClients = new Set(
      advanceClientsGrouped.map((g) => g.customerId || g.customerIdDoc)
    ).size;
    return {
      totalContracts: advanceClientsGrouped.length,
      uniqueClients,
      totalMonths,
      totalUSD,
    };
  }, [advanceClientsGrouped]);

  // --- GESTIÓN Y ELIMINACIÓN DE PAGOS (PAGADOS, ADELANTADOS Y PENDIENTES) ---
  const paymentCategories = useMemo(() => {
    const isAdv = (p: InternetPayment) =>
      p.status === 'PAGADO' &&
      (Boolean(p.isAdvancePayment) || Boolean(p.billingMonth && p.billingMonth > currentMonthStr));
    const isPend = (p: InternetPayment) =>
      p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01;
    const isPaid = (p: InternetPayment) => p.status === 'PAGADO' && !isAdv(p);

    const sortedAll = [...internetPayments].sort((a, b) =>
      (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || '')
    );

    const paid = sortedAll.filter(isPaid);
    const advances = sortedAll.filter(isAdv);
    const pending = sortedAll.filter(isPend);

    const legacyActiveOnlyCustomers = customers.filter((c) => {
      const normDoc = (c.idDoc || '').trim().toUpperCase();
      const hasAnyPaidReceipt = sortedAll.some(
        (p) =>
          p.status === 'PAGADO' &&
          (p.customerId === c.id ||
            (normDoc && (p.customerIdDoc || '').trim().toUpperCase() === normDoc))
      );
      if (hasAnyPaidReceipt) return false;
      return Boolean(c.lastPaidMonth && c.lastPaidMonth >= currentMonthStr);
    });

    return {
      all: sortedAll,
      paid,
      advances,
      pending,
      legacyActiveOnlyCustomers,
    };
  }, [internetPayments, customers, currentMonthStr]);

  const mgmtAvailableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const p of paymentCategories.all) {
      if (p.billingMonth) set.add(p.billingMonth);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [paymentCategories.all]);

  const mgmtFilteredPayments = useMemo(() => {
    const base =
      mgmtCategory === 'pagados'
        ? paymentCategories.paid
        : mgmtCategory === 'adelantados'
        ? paymentCategories.advances
        : mgmtCategory === 'pendientes'
        ? paymentCategories.pending
        : paymentCategories.all;

    const q = mgmtSearch.trim().toLowerCase();
    return base.filter((p) => {
      if (mgmtMonthFilter !== 'ALL' && p.billingMonth !== mgmtMonthFilter) return false;
      if (!q) return true;
      return (
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.customerIdDoc || '').toLowerCase().includes(q) ||
        (p.contractNumber || '').toLowerCase().includes(q) ||
        (p.receiptNumber || '').toLowerCase().includes(q) ||
        (p.billingMonth || '').toLowerCase().includes(q) ||
        formatMonthLabel(p.billingMonth, false).toLowerCase().includes(q)
      );
    });
  }, [paymentCategories, mgmtCategory, mgmtMonthFilter, mgmtSearch]);

  useEffect(() => {
    const validIds = new Set(internetPayments.map((p) => p.id));
    setSelectedPaymentIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [internetPayments]);

  // --- CONSULTA DE ESTADO COMPLETO DEL CLIENTE ---
  const statusSearchCustomers = useMemo(() => {
    const q = statusQuery.trim().toLowerCase();
    const list = !q
      ? customers
      : customers.filter((c) => {
          const contracts = getCustomerContractsList(c);
          const ctrMatch = contracts.some(
            (ct) =>
              (ct.contractNumber || '').toLowerCase().includes(q) ||
              (ct.address || '').toLowerCase().includes(q) ||
              (ct.ip || '').toLowerCase().includes(q)
          );
          return (
            (c.name || '').toLowerCase().includes(q) ||
            (c.idDoc || '').toLowerCase().includes(q) ||
            (c.phone || '').toLowerCase().includes(q) ||
            (c.contractNumber || '').toLowerCase().includes(q) ||
            (c.address || '').toLowerCase().includes(q) ||
            ctrMatch
          );
        });
    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [customers, statusQuery]);

  const inspectedCustomer = useMemo(
    () => customers.find((c) => c.id === inspectedCustomerId) || null,
    [customers, inspectedCustomerId]
  );

  const inspectedCustomerReport = useMemo(() => {
    if (!inspectedCustomer) return null;

    const normCustDoc = (inspectedCustomer.idDoc || '').trim().toUpperCase();
    const overallStatus = evaluateCustomerServiceStatus(inspectedCustomer);
    const contracts = getCustomerContractsList(inspectedCustomer);
    const contractSummaryCurrent = getCustomerContractSummary(inspectedCustomer, currentMonthStr);

    const allInternetPayments = internetPayments
      .filter(
        (p) =>
          p.customerId === inspectedCustomer.id ||
          (normCustDoc && (p.customerIdDoc || '').trim().toUpperCase() === normCustDoc)
      )
      .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));

    const paidInternetReceipts = allInternetPayments.filter((p) => p.status === 'PAGADO');
    const openCredits = allInternetPayments.filter(
      (p) => p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01
    );

    const paidSalesInvoices = sales
      .filter((s) => {
        if (s.status !== 'PAGADA') return false;
        const sDoc = (s.customer?.idDoc || '').trim().toUpperCase();
        const sName = (s.customer?.name || '').trim().toUpperCase();
        const cName = (inspectedCustomer.name || '').trim().toUpperCase();
        return (normCustDoc && sDoc === normCustDoc) || (cName && sName === cName);
      })
      .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));

    const contractDetails = contracts.map((ct, idx) => {
      const normCtr = (ct.contractNumber || '').trim().toUpperCase();
      const ctPayments = allInternetPayments.filter((p) => {
        const pCtr = (p.contractNumber || '').trim().toUpperCase();
        if (contracts.length <= 1) return true;
        return pCtr === normCtr || (!pCtr && idx === 0);
      });
      const ctPaid = ctPayments.filter((p) => p.status === 'PAGADO');
      const ctOpenCredits = ctPayments.filter(
        (p) => p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01
      );
      const currentMonthReceipt = getPaidReceiptForContractMonth(
        inspectedCustomer,
        ct.contractNumber,
        currentMonthStr
      );
      const ctStatus: InternetServiceStatus = currentMonthReceipt
        ? 'ACTIVO'
        : overallStatus === 'CORTADO'
        ? 'CORTADO'
        : 'PENDIENTE';

      // Unique paid months sorted ascending
      const paidMonthMap = new Map<string, InternetPayment>();
      for (const p of ctPaid) {
        if (p.billingMonth && !paidMonthMap.has(p.billingMonth)) {
          paidMonthMap.set(p.billingMonth, p);
        }
      }
      const paidMonthsSorted = Array.from(paidMonthMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([ym, payment]) => ({
          billingMonth: ym,
          payment,
          isAdvance: Boolean(payment.isAdvancePayment) || ym > currentMonthStr,
        }));

      const advanceMonthsSorted = paidMonthsSorted.filter((m) => m.isAdvance);
      const totalPaidUSD = round2(ctPaid.reduce((acc, p) => acc + (p.paidUSD || 0), 0));

      return {
        index: idx + 1,
        contract: ct,
        address: ct.address?.trim() || inspectedCustomer.address?.trim() || 'Sin dirección registrada',
        status: ctStatus,
        currentMonthReceipt,
        paidMonths: paidMonthsSorted,
        advanceMonths: advanceMonthsSorted,
        openCredits: ctOpenCredits,
        totalPaidCount: ctPaid.length,
        totalPaidUSD,
      };
    });

    const distinctPaidMonthsSet = new Set(
      paidInternetReceipts.map((p) => p.billingMonth).filter(Boolean)
    );
    const totalAdvanceMonthsCount = paidInternetReceipts.filter(
      (p) => Boolean(p.isAdvancePayment) || (p.billingMonth && p.billingMonth > currentMonthStr)
    ).length;

    const totalOpenCreditUSD = round2(
      openCredits.reduce((acc, cr) => {
        const frac = cr.totalDueUSD > 0 ? Math.min(1, Math.max(0, cr.remainingUSD / cr.totalDueUSD)) : 1;
        return acc + round2(DIVISA_FULL_USD * frac);
      }, 0)
    );
    const totalOpenCreditBs = round2(
      openCredits.reduce((acc, cr) => {
        const frac = cr.totalDueUSD > 0 ? Math.min(1, Math.max(0, cr.remainingUSD / cr.totalDueUSD)) : 1;
        return acc + round2(billingAmounts.fullBsTotalBs * frac);
      }, 0)
    );

    const totalInternetPaidUSD = round2(
      paidInternetReceipts.reduce((acc, p) => acc + (p.paidUSD || 0), 0)
    );
    const totalSalesPaidUSD = round2(
      paidSalesInvoices.reduce((acc, s) => acc + (s.totalUSD || 0), 0)
    );

    return {
      customer: inspectedCustomer,
      overallStatus,
      contractSummaryCurrent,
      contractDetails,
      allInternetPayments,
      paidInternetReceipts,
      openCredits,
      paidSalesInvoices,
      totalCancelledInvoices: paidInternetReceipts.length + paidSalesInvoices.length,
      totalPaidContractMonths: paidInternetReceipts.length,
      distinctPaidMonthsCount: distinctPaidMonthsSet.size,
      totalAdvanceMonthsCount,
      totalOpenCreditUSD,
      totalOpenCreditBs,
      totalInternetPaidUSD,
      totalSalesPaidUSD,
      totalHistoricPaidUSD: round2(totalInternetPaidUSD + totalSalesPaidUSD),
    };
  }, [
    inspectedCustomer,
    internetPayments,
    sales,
    currentMonthStr,
    evaluateCustomerServiceStatus,
    billingAmounts.fullBsTotalBs,
  ]);

  return (
    <div className="space-y-2 font-sans text-slate-900">
      {/* BARRA COMPACTA DE NAVEGACIÓN DEL MÓDULO DE PAGOS DE INTERNET */}
      <div className="bg-[#ece9d8] border border-[#94a3b8] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('pago')}
            className={`px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'pago' ? 'tpv-btn-active' : 'tpv-btn-bevel text-slate-800'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Cobro de Internet</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('reporte_fechas')}
            className={`px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'reporte_fechas' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#0b3c75]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Reporte por Fechas</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('adelantos')}
            className={`px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'adelantos' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#0f766e]'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Lista de Adelantos</span>
            <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-900">
              {advancePaymentsAll.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!inspectedCustomerId && selectedCustomer) {
                setInspectedCustomerId(selectedCustomer.id);
              }
              setSubTab('estado_cliente');
            }}
            className={`px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'estado_cliente' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#0b3c75]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Estado de Cliente</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('gestion_pagos')}
            className={`px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'gestion_pagos' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#0b3c75]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Pagados / Pendientes</span>
            <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-900">
              {internetPayments.length}
            </span>
          </button>
        </div>

        <div className="text-[11px] font-mono tabular-nums text-slate-600 hidden sm:flex items-center gap-2.5">
          <span>
            Mes: <strong className="text-[#0b3c75]">{formatMonthLabel(currentMonthStr, false)}</strong>
          </span>
          <span>·</span>
          <span>
            BCV: <strong className="text-[#0b3c75]">{effectiveRateLabel}</strong>
          </span>
        </div>
      </div>
      {/* FEEDBACK MESSAGES */}
      {feedbackSuccess && (
        <div className="px-3 py-2 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between text-xs text-[#166534]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackSuccess}</span>
          </div>
          <button type="button" onClick={() => setFeedbackSuccess(null)} className="font-bold px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {feedbackError && (
        <div className="px-3 py-2 bg-[#fee2e2] border border-[#dc2626] flex items-center justify-between text-xs text-[#991b1b]">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{feedbackError}</span>
          </div>
          <button type="button" onClick={() => setFeedbackError(null)} className="font-bold px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ============================================================
          PANTALLA PRINCIPAL SENCILLA Y BIEN DISTRIBUIDA: PAGOS DE INTERNET
         ============================================================ */}
      {subTab === 'pago' && (
        <div className="max-w-5xl mx-auto space-y-3">
          {/* PASO 1: CONSULTAR CLIENTE */}
          <div className="bg-[#ece9d8] border border-[#94a3b8] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#0b3c75] shrink-0" />
                <h2 className="text-sm font-extrabold text-[#0b3c75]">
                  {selectedCustomer ? 'Consultar Otro Cliente' : 'Consultar Cliente'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {selectedCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId('');
                      setSelectedContractNumber('');
                      setIsAdvanceMode(false);
                      setAdvanceMonthsSelected([]);
                      resetPaymentInputs();
                      setClientSearch('');
                      setClientListFilter(null);
                      setTimeout(() => searchInputRef.current?.focus(), 20);
                    }}
                    className="tpv-btn-bevel px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    Limpiar Selección
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenQuickRegister}
                  className="tpv-btn-bevel px-3 py-1 text-xs font-bold text-[#0b3c75] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Nuevo Cliente</span>
                </button>
              </div>
            </div>

            {/* BARRA PRINCIPAL DE CONSULTA */}
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#0369a1] absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matchingCustomers.length > 0) {
                    e.preventDefault();
                    handleSelectCustomer(matchingCustomers[0]);
                  }
                }}
                placeholder="Escriba Nombre, Cédula / RIF, N° de Contrato o Teléfono..."
                className={`w-full pl-9 pr-8 py-2.5 text-sm font-semibold ${EDITABLE_INPUT_CLASS}`}
              />
              {clientSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setClientSearch('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 text-[#0369a1] hover:text-[#0c4a6e] font-bold cursor-pointer px-1"
                  title="Limpiar búsqueda"
                >
                  ✕
                </button>
              )}
            </div>

            {/* FILTROS RÁPIDOS EN UNA SOLA FILA COMPACTA (OCULTOS SI YA HAY CLIENTE SELECCIONADO Y NO ESTÁ BUSCANDO) */}
            {(!selectedCustomer || shouldShowCustomerList) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setClientListFilter((prev) => (prev === 'all' ? null : 'all'))
                  }
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    clientListFilter === 'all' ? 'tpv-btn-active' : 'tpv-btn-bevel'
                  }`}
                >
                  <span>Todos</span>
                  <span className="font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.2 rounded bg-slate-200 text-slate-900">
                    {clientFilterCounts.all}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setClientListFilter((prev) => (prev === 'pending_cut' ? null : 'pending_cut'))
                  }
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    clientListFilter === 'pending_cut' ? 'tpv-btn-active' : 'tpv-btn-bevel'
                  }`}
                >
                  <span>Pendientes / Cortados</span>
                  <span className="font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.2 rounded bg-[#fee2e2] text-[#991b1b] border border-[#fca5a5]">
                    {clientFilterCounts.pendingCut}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setClientListFilter((prev) => (prev === 'abono' ? null : 'abono'))
                  }
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    clientListFilter === 'abono' ? 'tpv-btn-active' : 'tpv-btn-bevel'
                  }`}
                >
                  <span>Con Abonos</span>
                  <span className="font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.2 rounded bg-[#fed7aa] text-[#9a3412] border border-[#fdba74]">
                    {clientFilterCounts.abono}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setClientListFilter((prev) => (prev === 'active' ? null : 'active'))
                  }
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    clientListFilter === 'active' ? 'tpv-btn-active' : 'tpv-btn-bevel'
                  }`}
                >
                  <span>Activos</span>
                  <span className="font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.2 rounded bg-[#bbf7d0] text-[#166534] border border-[#86efac]">
                    {clientFilterCounts.active}
                  </span>
                </button>
              </div>
            )}

            {/* SI NO EXISTE EL CLIENTE CONSULTADO: OPCIÓN DIRECTA DE REGISTRO */}
            {clientSearch.trim().length > 0 && matchingCustomers.length === 0 && (
              <div className="p-3 bg-[#fef9c3] border border-[#ca8a04] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-[#854d0e]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    No se encontró el cliente <strong>&ldquo;{clientSearch.trim()}&rdquo;</strong>. ¿Desea registrarlo ahora?
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenQuickRegister}
                  className="tpv-btn-primary px-3.5 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Registrar Cliente</span>
                </button>
              </div>
            )}

            {/* LISTA DE RESULTADOS: SOLO APARECE AL CONSULTAR O PULSAR UN FILTRO */}
            {shouldShowCustomerList && matchingCustomers.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 px-0.5">
                  <span>
                    {matchingCustomers.length} cliente{matchingCustomers.length === 1 ? '' : 's'} encontrado{matchingCustomers.length === 1 ? '' : 's'}
                    {clientListFilter === 'all' && ' · Todos'}
                    {clientListFilter === 'pending_cut' && ' · Pendientes / Cortados'}
                    {clientListFilter === 'abono' && ' · Con Abonos'}
                    {clientListFilter === 'active' && ' · Activos'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClientSearch('');
                      setClientListFilter(null);
                    }}
                    className="text-[#0b3c75] underline cursor-pointer"
                  >
                    Ocultar resultados
                  </button>
                </div>

                <div className="tpv-dropdown-panel overflow-y-auto max-h-72 shadow-sm">
                  {matchingCustomers.map((cust) => {
                    const status = evaluateCustomerServiceStatus(cust);
                    const isSel = selectedCustomer?.id === cust.id;
                    const contracts = getCustomerContractsList(cust);
                    const summary = getCustomerContractSummary(cust, billingMonth);
                    const openCredits = getOpenCreditsForCustomer(cust);
                    const hasDebt = openCredits.length > 0;
                    const totalOpenDebtUSD = round2(
                      openCredits.reduce((acc, cr) => acc + cr.remainingUSD, 0)
                    );
                    const isActiveBlocked =
                      status === 'ACTIVO' && !hasDebt && !summary.hasPendingContracts;

                    const statusLabel = hasDebt
                      ? `ABONO · DEBE $${totalOpenDebtUSD.toFixed(2)}`
                      : summary.isPartiallyActive
                      ? `${summary.pendingContracts.length}/${contracts.length} CONTRATO PENDIENTE`
                      : isActiveBlocked
                      ? 'ACTIVO · PAGADO'
                      : status;

                    const statusStyle = hasDebt
                      ? 'bg-[#fed7aa] text-[#9a3412] border-[#fdba74]'
                      : summary.isPartiallyActive
                      ? 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                      : isActiveBlocked
                      ? 'bg-[#bbf7d0] text-[#166534] border-[#86efac]'
                      : status === 'CORTADO'
                      ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                      : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]';

                    return (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => handleSelectCustomer(cust)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs cursor-pointer transition-colors flex flex-wrap items-center justify-between gap-2 ${
                          isSel ? 'tpv-dropdown-item-active' : 'tpv-dropdown-item'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm uppercase truncate">
                              {cust.name}
                            </span>
                            {contracts.length > 1 && (
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-900">
                                {contracts.length} contratos
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono opacity-80 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>CI/RIF: {cust.idDoc}</span>
                            <span>·</span>
                            <span>
                              Ctr: {contracts.map((ct) => ct.contractNumber).filter(Boolean).join(', ') || '—'}
                            </span>
                            {cust.phone && (
                              <>
                                <span>·</span>
                                <span>Tel: {cust.phone}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border whitespace-nowrap shrink-0 ${statusStyle}`}
                        >
                          {statusLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* AVISO CUANDO EL CLIENTE CONSULTADO YA CANCELÓ TODOS SUS CONTRATOS */}
          {blockedActiveNotice && !selectedCustomer && (
            <div className="bg-white border border-[#dc2626] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2e8f0] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" />
                    <h3 className="text-base font-extrabold text-[#0b3c75] uppercase">
                      {blockedActiveNotice.customer.name}
                    </h3>
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-[#bbf7d0] text-[#166534] border border-[#86efac]">
                      ACTIVO · MES PAGADO
                    </span>
                  </div>
                  <p className="font-mono text-xs text-slate-700">
                    Cédula / RIF: <strong>{blockedActiveNotice.customer.idDoc}</strong>
                    {blockedActiveNotice.customer.phone ? ` · Tel: ${blockedActiveNotice.customer.phone}` : ''}
                    {blockedActiveNotice.customer.address ? ` · Dir: ${blockedActiveNotice.customer.address}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBlockedActiveNotice(null);
                    setFeedbackError(null);
                    setClientSearch('');
                    setTimeout(() => searchInputRef.current?.focus(), 20);
                  }}
                  className="tpv-btn-primary px-3.5 py-1.5 font-bold cursor-pointer whitespace-nowrap"
                >
                  Consultar Otro Cliente
                </button>
              </div>

              {blockedActiveNotice.receipt && (
                <div className="px-3 py-2 bg-[#f8fafc] border border-[#cbd5e1] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums">
                    Último Recibo: <strong>{blockedActiveNotice.receipt.receiptNumber}</strong> · Mes{' '}
                    <strong>{blockedActiveNotice.receipt.billingMonth}</strong> ·{' '}
                    <strong className="text-[#15803d]">
                      Bs. {blockedActiveNotice.receipt.paidBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </strong>{' '}
                    (${blockedActiveNotice.receipt.paidUSD.toFixed(2)})
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptModalPayment(blockedActiveNotice.receipt!)}
                    className="tpv-btn-bevel px-2.5 py-1 font-bold text-[#0b3c75] cursor-pointer"
                  >
                    Imprimir Ticket 80mm
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => enterAdvanceModeForCustomer(blockedActiveNotice.customer)}
                  className="px-3.5 py-1.5 font-bold text-white bg-[#0f766e] hover:bg-[#115e59] border border-[#0d9488] flex items-center gap-1.5 cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Adelantar Meses ($20/mes)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditCustomerModal(blockedActiveNotice.customer)}
                  className="tpv-btn-bevel px-3.5 py-1.5 font-bold text-[#0b3c75] flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Modificar Datos</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCustomerStatusView(blockedActiveNotice.customer)}
                  className="tpv-btn-bevel px-3.5 py-1.5 font-bold text-[#0b3c75] flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Ver Estado Completo</span>
                </button>
              </div>
            </div>
          )}

          {/* PASO 2 Y 3: DATOS DEL CLIENTE + CONTRATOS + COBRO (SOLO VISIBLE AL SELECCIONAR CLIENTE) */}
          {selectedCustomer && (() => {
            const selStatus = evaluateCustomerServiceStatus(selectedCustomer);
            const activeBillingMonth = settlingCredit
              ? settlingCredit.billingMonth
              : billingMonth;
            const customerContracts = getCustomerContractsList(selectedCustomer);
            const selSummary = getCustomerContractSummary(selectedCustomer, activeBillingMonth);
            const selectedContractObj =
              customerContracts.find(
                (ct) =>
                  ct.contractNumber.trim().toUpperCase() ===
                  (selectedContractNumber || '').trim().toUpperCase()
              ) || customerContracts[0];
            const activeAddress =
              selectedContractObj?.address?.trim() ||
              selectedCustomer.address?.trim() ||
              'Sin dirección registrada';
            const effectiveContractNum =
              selectedContractObj?.contractNumber ||
              selectedContractNumber ||
              selectedCustomer.contractNumber ||
              '';
            const monthPaidReceipt = getPaidReceiptForContractMonth(
              selectedCustomer,
              effectiveContractNum,
              activeBillingMonth
            );
            const nextPendingContract = selSummary.pendingContracts[0];
            const isCurrentMonthAlreadyCovered =
              !isAdvanceMode &&
              !settlingCredit &&
              (Boolean(monthPaidReceipt) ||
                (selStatus === 'ACTIVO' && !selSummary.hasPendingContracts));

            return (
              <div className="space-y-3">
                {/* TARJETA DE INFORMACIÓN DEL CLIENTE, CONTRATOS Y BOTÓN COBRAR */}
                <div className="bg-white border border-[#94a3b8] p-4 sm:p-5 space-y-4 text-xs">
                  {/* IDENTIDAD Y ACCIONES */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2e8f0] pb-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <UserCheck className="w-4 h-4 text-[#0b3c75] shrink-0" />
                        <h3 className="text-lg font-extrabold text-[#0b3c75] uppercase leading-tight">
                          {selectedCustomer.name}
                        </h3>
                        {selSummary.isPartiallyActive ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold border bg-[#fef9c3] text-[#854d0e] border-[#fde047]">
                            {selSummary.paidContracts.length}/{customerContracts.length} PAGADO · {selSummary.pendingContracts.length} PENDIENTE
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold border ${
                              selStatus === 'ACTIVO'
                                ? 'bg-[#bbf7d0] text-[#166534] border-[#86efac]'
                                : selStatus === 'CORTADO'
                                ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                                : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                            }`}
                          >
                            {selStatus}
                          </span>
                        )}
                        {selectedCustomer.isAgreement && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#eef2ff] text-[#312e81] border border-[#6366f1]">
                            <Handshake className="w-3 h-3" />
                            <span>
                              CONVENIO · ${(selectedCustomer.agreementMonthlyUSD ?? 20).toFixed(2)}/mes (Sin factura)
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-slate-700">
                        <span>
                          Cédula / RIF: <strong className="text-slate-900">{selectedCustomer.idDoc}</strong>
                        </span>
                        {selectedCustomer.phone && (
                          <>
                            <span>·</span>
                            <span>
                              Tel: <strong className="text-slate-900">{selectedCustomer.phone}</strong>
                            </span>
                          </>
                        )}
                        {selectedCustomer.internetPlanName && (
                          <>
                            <span>·</span>
                            <span>Plan: {selectedCustomer.internetPlanName}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      {selectedCustomer.isAgreement && (
                        <button
                          type="button"
                          onClick={() => setAgreementModalCustomer(selectedCustomer)}
                          className="px-2.5 py-1 text-[11px] font-bold bg-[#4338ca] hover:bg-[#3730a3] text-white border border-[#312e81] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Controlar meses rebajados contra gastos (sin factura de cobro)"
                        >
                          <Handshake className="w-3.5 h-3.5" />
                          <span>Control Convenio</span>
                        </button>
                      )}
                      {!selectedCustomer.isAgreement && (isAdvanceMode || !isCurrentMonthAlreadyCovered) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isAdvanceMode) {
                              setIsAdvanceMode(false);
                              setAdvanceMonthsSelected([]);
                              resetPaymentInputs();
                              setFeedbackError(null);
                            } else {
                              enterAdvanceModeForCustomer(selectedCustomer, effectiveContractNum);
                            }
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer border whitespace-nowrap ${
                            isAdvanceMode
                              ? 'bg-[#0f766e] text-white border-[#0d9488]'
                              : 'bg-[#f0fdfa] text-[#0f766e] border-[#5eead4] hover:bg-[#ccfbf1]'
                          }`}
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>{isAdvanceMode ? 'Salir Adelanto' : 'Adelantar ($)'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditCustomerModal(selectedCustomer)}
                        className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Modificar nombre, cédula, teléfono, dirección o contratos de este cliente"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modificar Datos</span>
                      </button>
                      {getCustomerMovementsSummary(selectedCustomer).canDelete && (
                        <button
                          type="button"
                          onClick={() => setCustomerToDelete(selectedCustomer)}
                          className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Eliminar cliente (sin movimientos registrados)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openCustomerStatusView(selectedCustomer)}
                        className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver Estado</span>
                      </button>
                    </div>
                  </div>

                  {/* BANNER DEDICADO SI ES CLIENTE POR CONVENIO / CANJE */}
                  {selectedCustomer.isAgreement && (
                    <div className="p-3 bg-[#eef2ff] border-2 border-[#4338ca] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div className="space-y-0.5 text-[#312e81]">
                        <div className="font-extrabold flex items-center gap-1.5">
                          <Handshake className="w-4 h-4 text-[#4338ca] shrink-0" />
                          <span>
                            Cliente por Convenio / Canje — No genera factura de cobro ni suma a caja
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-700">
                          Valor mensual referencial:{' '}
                          <strong className="font-mono text-[#312e81]">
                            ${(selectedCustomer.agreementMonthlyUSD ?? 20).toFixed(2)} USD
                          </strong>
                          {selectedCustomer.agreementNotes ? (
                            <> · Concepto: <strong>{selectedCustomer.agreementNotes}</strong></>
                          ) : null}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAgreementModalCustomer(selectedCustomer)}
                        className="px-4 py-2 font-extrabold text-xs bg-[#4338ca] hover:bg-[#3730a3] text-white border border-[#312e81] flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Handshake className="w-4 h-4" />
                        <span>Registrar / Ver Meses de Convenio</span>
                      </button>
                    </div>
                  )}

                  {/* SELECTOR DE CONTRATOS — SOLO SI EL CLIENTE TIENE 2 O MÁS CONTRATOS */}
                  {customerContracts.length > 1 && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#0b3c75]">
                          Este cliente tiene {customerContracts.length} contratos — Seleccione cuál desea pagar:
                        </p>
                        <span className="font-mono text-[11px] text-slate-600">
                          Contrato activo: <strong>{effectiveContractNum}</strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {customerContracts.map((ct, idx) => {
                          const isChosen =
                            ct.contractNumber.trim().toUpperCase() ===
                            effectiveContractNum.trim().toUpperCase();
                          const ctPaidReceipt = getPaidReceiptForContractMonth(
                            selectedCustomer,
                            ct.contractNumber,
                            activeBillingMonth
                          );
                          const ctAddr =
                            ct.address?.trim() ||
                            selectedCustomer.address?.trim() ||
                            'Sin dirección registrada';
                          return (
                            <button
                              key={ct.id || `${ct.contractNumber}-${idx}`}
                              type="button"
                              onClick={() => handleChangeSelectedContract(ct.contractNumber)}
                              className={`text-left px-3.5 py-3 border-2 transition-colors cursor-pointer space-y-1 ${
                                isChosen
                                  ? 'bg-[#e8eef7] border-[#0b3c75] text-slate-900'
                                  : ctPaidReceipt
                                  ? 'bg-[#f0fdf4] border-[#86efac] text-slate-800 hover:bg-[#dcfce7]'
                                  : 'bg-[#f8fafc] border-[#cbd5e1] text-slate-800 hover:bg-[#f1f5f9]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-extrabold text-sm">
                                  Contrato #{idx + 1} · {ct.contractNumber || `CTR-${idx + 1}`}
                                </span>
                                {ctPaidReceipt ? (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#bbf7d0] text-[#166534] border border-[#86efac] shrink-0">
                                    PAGADO
                                  </span>
                                ) : isChosen ? (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#0b3c75] text-white shrink-0">
                                    SELECCIONADO
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#fef9c3] text-[#854d0e] border border-[#fde047] shrink-0">
                                    PENDIENTE
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-700 leading-snug">
                                <strong>Dirección:</strong> {ctAddr}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* DATOS DEL CONTRATO ACTIVO Y MES FACTURADO (3 COLUMNAS LIMPIAS) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    <div className="bg-[#f8fafc] border border-[#cbd5e1] px-3 py-2 space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Contrato a Pagar
                      </span>
                      {customerContracts.length > 0 ? (
                        <p className="font-mono text-sm font-extrabold text-[#0b3c75]">
                          {effectiveContractNum || 'SIN CONTRATO'}
                        </p>
                      ) : (
                        <input
                          type="text"
                          value={selectedContractNumber}
                          onChange={(e) => setSelectedContractNumber(e.target.value)}
                          disabled={Boolean(settlingCredit)}
                          placeholder="N° de Contrato"
                          className={`w-full px-2 py-1 text-xs font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                        />
                      )}
                    </div>

                    <div className="bg-[#f8fafc] border border-[#cbd5e1] px-3 py-2 space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Dirección del Contrato
                      </span>
                      <p className="text-xs font-semibold text-slate-800 leading-snug">
                        {activeAddress}
                      </p>
                    </div>

                    {!isAdvanceMode ? (
                      <div className="bg-[#f8fafc] border border-[#cbd5e1] px-3 py-2 space-y-1">
                        <label className="block text-[10px] font-bold uppercase text-slate-500">
                          Mes Facturado
                        </label>
                        <input
                          type="month"
                          value={activeBillingMonth}
                          onChange={(e) => setBillingMonth(e.target.value)}
                          disabled={Boolean(settlingCredit)}
                          className={`w-full px-2 py-1 text-xs font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                        />
                      </div>
                    ) : (
                      <div className="bg-[#f0fdfa] border border-[#0d9488] px-3 py-2 flex flex-col justify-center">
                        <span className="text-[10px] font-extrabold uppercase text-[#0f766e]">
                          Modo Adelanto (Solo Dólares)
                        </span>
                        <span className="text-xs font-bold font-mono tabular-nums text-slate-800">
                          {advanceMonthsSelected.length === 0
                            ? 'Seleccione meses abajo'
                            : `${advanceMonthsSelected.length} mes(es) × $20 = $${(
                                advanceMonthsSelected.length * DIVISA_FULL_USD
                              ).toFixed(2)}`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* SELECTOR DE MESES FUTUROS PARA ADELANTO (SOLO CUANDO isAdvanceMode ESTÁ ACTIVO) */}
                  {isAdvanceMode && (
                    <div className="p-3 bg-[#f0fdfa] border border-[#0d9488] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#0f766e] flex items-center gap-1.5">
                            <FastForward className="w-3.5 h-3.5" />
                            <span>
                              Meses a adelantar — Contrato {effectiveContractNum} ($20.00/mes · Solo Divisas)
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              selectNextUnpaidAdvanceMonths(selectedCustomer, effectiveContractNum, 1)
                            }
                            className="px-2 py-0.5 text-[11px] font-bold bg-white border border-[#0d9488] text-[#0f766e] hover:bg-[#ccfbf1] cursor-pointer"
                          >
                            +1 Mes
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              selectNextUnpaidAdvanceMonths(selectedCustomer, effectiveContractNum, 3)
                            }
                            className="px-2 py-0.5 text-[11px] font-bold bg-white border border-[#0d9488] text-[#0f766e] hover:bg-[#ccfbf1] cursor-pointer"
                          >
                            +3 Meses
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              selectNextUnpaidAdvanceMonths(selectedCustomer, effectiveContractNum, 6)
                            }
                            className="px-2 py-0.5 text-[11px] font-bold bg-white border border-[#0d9488] text-[#0f766e] hover:bg-[#ccfbf1] cursor-pointer"
                          >
                            +6 Meses
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdvanceMonthsSelected([])}
                            className="px-2 py-0.5 text-[11px] font-bold bg-white border border-slate-400 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Limpiar
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {upcomingMonths.map((ym) => {
                          const alreadyPaid = Boolean(
                            getPaidReceiptForContractMonth(
                              selectedCustomer,
                              effectiveContractNum,
                              ym
                            )
                          );
                          const isPicked = advanceMonthsSelected.includes(ym);
                          return (
                            <button
                              key={ym}
                              type="button"
                              disabled={alreadyPaid}
                              onClick={() => toggleAdvanceMonth(ym)}
                              className={`px-2 py-2 text-center border text-xs font-bold transition-colors ${
                                alreadyPaid
                                  ? 'bg-[#dcfce7] border-[#86efac] text-[#166534] cursor-not-allowed opacity-85'
                                  : isPicked
                                  ? 'bg-[#0f766e] border-[#0b3c75] text-white cursor-pointer'
                                  : 'bg-white border-[#94a3b8] text-slate-800 hover:bg-[#f8fafc] cursor-pointer'
                              }`}
                            >
                              <div className="leading-tight">{formatMonthLabel(ym, true)}</div>
                              <div className="text-[10px] font-mono mt-0.5">
                                {alreadyPaid ? '✓ PAGADO' : isPicked ? '✓ $20.00' : '$20.00'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* AVISO SI EL CONTRATO SELECCIONADO YA ESTÁ PAGADO PARA ESE MES */}
                  {!isAdvanceMode && monthPaidReceipt && (
                    <div className="p-3 bg-[#dcfce7] border border-[#86efac] text-[#166534] text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span>
                          ✓ Contrato {effectiveContractNum} — Mes {activeBillingMonth} YA PAGADO ({monthPaidReceipt.receiptNumber})
                        </span>
                        {nextPendingContract && (
                          <p className="text-[11px] text-[#854d0e] font-semibold mt-0.5">
                            Tiene otro contrato pendiente:{' '}
                            <strong className="font-mono">{nextPendingContract.contractNumber}</strong>
                            {nextPendingContract.address ? ` (${nextPendingContract.address})` : ''}.
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {nextPendingContract && (
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeSelectedContract(nextPendingContract.contractNumber)
                            }
                            className="tpv-btn-primary px-3 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            Cambiar a {nextPendingContract.contractNumber}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptModalPayment(monthPaidReceipt)}
                          className="underline text-[#0b3c75] cursor-pointer"
                        >
                          Imprimir Ticket
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentToDelete(monthPaidReceipt)}
                          className="tpv-btn-bevel px-2 py-0.5 text-[11px] font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer"
                          title="Eliminar este pago registrado"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SALDOS PENDIENTES / ABONOS DEL CLIENTE */}
                  {!isAdvanceMode && selectedCustomerCredits.length > 0 && (
                    <div className="p-3 bg-[#fffbeb] border border-[#f59e0b] space-y-2">
                      <p className="text-xs font-bold text-[#92400e]">
                        Abonos / Saldos Pendientes ({selectedCustomerCredits.length}):
                      </p>
                      {selectedCustomerCredits.map((cr) => {
                        const isSettlingThis = settlingCredit?.id === cr.id;
                        const crFrac =
                          cr.totalDueUSD > 0
                            ? Math.min(1, Math.max(0, cr.remainingUSD / cr.totalDueUSD))
                            : 1;
                        const crRemDivisa = round2(DIVISA_FULL_USD * crFrac);
                        const crRemBs = round2(billingAmounts.fullBsTotalBs * crFrac);
                        return (
                          <div
                            key={cr.id}
                            className="p-2 bg-white border border-[#fcd34d] flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-bold text-slate-900 font-mono tabular-nums">
                                Ctr {cr.contractNumber} · Mes {cr.billingMonth} · Restante:{' '}
                                <span className="text-[#15803d]">${crRemDivisa.toFixed(2)}</span> /{' '}
                                <span className="text-[#b91c1c]">
                                  Bs. {crRemBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600">
                                Recibo {cr.receiptNumber} · Compromiso: <strong>{cr.creditDueDate || '—'}</strong> · Abonado: ${cr.paidUSD.toFixed(2)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {isSettlingThis && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      fillMethodRemaining('usdCash');
                                      setFeedbackError(null);
                                      setIsPaymentModalOpen(true);
                                    }}
                                    className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                                  >
                                    Liquidar (${billingAmounts.dueDivisaUSD.toFixed(2)})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      fillMethodRemaining('bsTransfer');
                                      setFeedbackError(null);
                                      setIsPaymentModalOpen(true);
                                    }}
                                    className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                                  >
                                    Liquidar Bs.
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isSettlingThis) {
                                    setSettlingCredit(null);
                                  } else {
                                    setSettlingCredit(cr);
                                    setSelectedContractNumber(cr.contractNumber || effectiveContractNum);
                                    setBillingMonth(cr.billingMonth || currentMonthStr);
                                  }
                                }}
                                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                  isSettlingThis ? 'tpv-btn-active' : 'tpv-btn-primary'
                                }`}
                              >
                                {isSettlingThis ? 'Liquidando' : 'Seleccionar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPaymentToDelete(cr)}
                                className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#b91c1c] cursor-pointer"
                                title="Eliminar abono pendiente"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* BARRA DE ACCIÓN PRINCIPAL: RESUMEN DE TARIFA + BOTÓN COBRAR / ADELANTAR / CONVENIO */}
                  {selectedCustomer.isAgreement ? (
                    <div className="pt-3 border-t border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-[11px] font-bold uppercase text-[#4338ca]">
                          Control Mensual por Convenio (Sin Factura de Cobro)
                        </p>
                        <p className="text-xs text-slate-700">
                          Registra los meses compensados para rebajar la deuda contra gastos que
                          tienes con este cliente sin afectar los totales de caja.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAgreementModalCustomer(selectedCustomer)}
                        className="px-6 py-2.5 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 bg-[#4338ca] hover:bg-[#3730a3] text-white border border-[#312e81]"
                      >
                        <Handshake className="w-4 h-4" />
                        <span>Control de Meses por Convenio</span>
                      </button>
                    </div>
                  ) : (
                  <div className="pt-3 border-t border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      {isAdvanceMode ? (
                        <>
                          <p className="text-[11px] font-bold uppercase text-[#0f766e]">
                            Adelanto Seleccionado (Solo Divisas · $20.00/mes)
                          </p>
                          <p className="font-mono tabular-nums text-sm font-extrabold text-slate-900">
                            {advanceMonthsSelected.length === 0
                              ? 'Seleccione al menos 1 mes arriba para cobrar'
                              : `${advanceMonthsSelected.length} mes(es) · Total: $${billingAmounts.dueDivisaUSD.toFixed(2)} USD`}
                          </p>
                        </>
                      ) : isCurrentMonthAlreadyCovered ? (
                        <p className="text-xs font-bold text-[#166534]">
                          El servicio ya está cancelado ({formatMonthLabel(activeBillingMonth, false)} · ACTIVO). Si el cliente desea adelantar meses futuros, pulse el botón.
                        </p>
                      ) : (
                        <>
                          <p className="text-[11px] font-bold uppercase text-slate-500">
                            {settlingCredit
                              ? `Saldo pendiente del abono (${settlingCredit.receiptNumber})`
                              : `Monto a cobrar · Contrato ${effectiveContractNum} (${formatMonthLabel(activeBillingMonth, false)})`}
                          </p>
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 font-mono tabular-nums">
                            <span className="text-sm font-extrabold text-[#15803d]">
                              Divisas: ${billingAmounts.dueDivisaUSD.toFixed(2)}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-sm font-extrabold text-[#0b3c75]">
                              Bolívares: Bs. {billingAmounts.dueBsTotal.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {isCurrentMonthAlreadyCovered ? (
                      <button
                        type="button"
                        onClick={() =>
                          enterAdvanceModeForCustomer(selectedCustomer, effectiveContractNum)
                        }
                        className="px-6 py-2.5 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 bg-[#0f766e] hover:bg-[#115e59] text-white border border-[#0d9488]"
                      >
                        <FastForward className="w-4 h-4" />
                        <span>Hacer Adelanto ($20/mes)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isAdvanceMode && advanceMonthsSelected.length === 0}
                        onClick={() => {
                          setFeedbackError(null);
                          setIsPaymentModalOpen(true);
                        }}
                        className={`px-6 py-2.5 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
                          isAdvanceMode
                            ? 'bg-[#0f766e] hover:bg-[#115e59] text-white border border-[#0d9488]'
                            : 'tpv-btn-primary'
                        }`}
                      >
                        {isAdvanceMode ? (
                          <FastForward className="w-4 h-4" />
                        ) : (
                          <CreditCard className="w-4 h-4" />
                        )}
                        <span>
                          {isAdvanceMode
                            ? `Cobrar Adelanto ($${billingAmounts.dueDivisaUSD.toFixed(2)})`
                            : settlingCredit
                            ? 'Cobrar Abono'
                            : 'Cobrar'}
                        </span>
                      </button>
                    )}
                  </div>
                  )}
                </div>

                {/* ============================================================
                    VENTANA MODAL DE COBRO (SE ABRE AL PULSAR EL BOTÓN COBRAR)
                   ============================================================ */}
                {isPaymentModalOpen && (
                  <div
                    className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Ventana de Cobro de Internet"
                  >
                    <form
                      onSubmit={handleSubmitPayment}
                      className="w-full max-w-3xl bg-[#ece9d8] border border-[#94a3b8] shadow-2xl flex flex-col max-h-[92vh] text-xs"
                    >
                      {/* CABECERA DE LA VENTANA DE COBRO */}
                      <div className="px-4 py-3 bg-white border-b border-[#94a3b8] flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div className="min-w-0">
                          <h2 className="text-sm font-extrabold text-[#0b3c75] flex items-center gap-2">
                            {isAdvanceMode ? (
                              <FastForward className="w-4 h-4 text-[#0f766e] shrink-0" />
                            ) : (
                              <CreditCard className="w-4 h-4 shrink-0" />
                            )}
                            <span className={isAdvanceMode ? 'text-[#0f766e]' : ''}>
                              {isAdvanceMode
                                ? `Ventana de Cobro · Adelanto (${advanceMonthsSelected.length} mes/es)`
                                : settlingCredit
                                ? `Ventana de Cobro · Liquidar Abono (${settlingCredit.receiptNumber})`
                                : 'Ventana de Cobro de Internet'}
                            </span>
                          </h2>
                          <p className="text-[11px] font-mono text-slate-600 truncate mt-0.5">
                            <strong className="uppercase text-slate-900">{selectedCustomer.name}</strong> · CI/RIF {selectedCustomer.idDoc} · Contrato <strong>{effectiveContractNum}</strong>
                            {!isAdvanceMode && ` · ${formatMonthLabel(activeBillingMonth, false)}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-[11px] font-bold text-slate-700">BCV:</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={useLiveRate ? effectiveRate.toFixed(2) : customRateInput}
                              disabled={useLiveRate}
                              onChange={(e) => setCustomRateInput(sanitizeDecimalInput(e.target.value))}
                              className={`w-22 px-2 py-1 text-xs font-mono tabular-nums font-bold ${
                                useLiveRate
                                  ? 'bg-[#f1f0ea] border border-[#cbd5e1] text-[#0b3c75]'
                                  : EDITABLE_INPUT_CLASS
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (useLiveRate) {
                                  setCustomRateInput(round2(exchangeRate).toFixed(2));
                                  setUseLiveRate(false);
                                } else {
                                  setUseLiveRate(true);
                                }
                              }}
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              {useLiveRate ? 'Editar' : 'BCV vivo'}
                            </button>
                            <button
                              type="button"
                              onClick={() => fetchLiveBCVRate()}
                              disabled={isFetchingBCV}
                              title="Sincronizar tasa BCV"
                              className="tpv-btn-bevel p-1.5 cursor-pointer"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 text-[#0b3c75] ${isFetchingBCV ? 'animate-spin' : ''}`} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsPaymentModalOpen(false)}
                            className="tpv-btn-bevel p-1.5 text-slate-700 cursor-pointer"
                            title="Cerrar ventana de cobro"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* CUERPO DESPLAZABLE DE LA VENTANA DE COBRO */}
                      <div className="p-4 space-y-3.5 overflow-y-auto">
                        {feedbackError && (
                          <div className="px-3 py-2 bg-[#fee2e2] border border-[#dc2626] flex items-center justify-between text-xs text-[#991b1b]">
                            <div className="flex items-center gap-2 font-bold">
                              <AlertCircle className="w-4 h-4 shrink-0" />
                              <span>{feedbackError}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setFeedbackError(null)}
                              className="font-bold px-1 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        {/* MONTOS A COBRAR */}
                        {isAdvanceMode ? (
                          <div className="bg-[#f0fdfa] border border-[#0d9488] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-extrabold uppercase text-[#0f766e]">
                                Total Adelanto (Solo Dólares · $20.00/mes)
                              </p>
                              <p className="text-xs text-slate-700 font-semibold">
                                {advanceMonthsSelected.map((m) => formatMonthLabel(m, true)).join(', ')}
                              </p>
                            </div>
                            <p className="font-mono tabular-nums font-extrabold text-2xl text-[#0f766e] shrink-0">
                              ${billingAmounts.dueDivisaUSD.toFixed(2)}
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="bg-[#f0fdf4] border border-[#16a34a] px-4 py-3 flex items-center justify-between gap-3">
                              <div>
                                <p className="text-[11px] font-extrabold uppercase text-[#166534]">
                                  {settlingCredit ? 'Saldo Divisas' : 'Tarifa Divisas'}
                                </p>
                                <p className="text-xs text-[#166534]">
                                  Efectivo $ · Zelle · USDT (Sin IVA)
                                </p>
                              </div>
                              <p className="font-mono tabular-nums font-extrabold text-2xl text-[#15803d] shrink-0">
                                ${billingAmounts.dueDivisaUSD.toFixed(2)}
                              </p>
                            </div>

                            <div className="bg-[#fefce8] border border-[#0b3c75] px-4 py-3 flex items-center justify-between gap-3">
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-extrabold uppercase text-[#0b3c75]">
                                  {settlingCredit
                                    ? `Saldo Bolívares ($${billingAmounts.dueBsTotalUSD.toFixed(2)} BCV)`
                                    : 'Tarifa Bolívares ($25.00 BCV · IVA inc.)'}
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-slate-700">
                                  Base: Bs. {billingAmounts.dueBsBaseBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · IVA 16%: Bs. {billingAmounts.dueBsTaxBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </div>
                              <p className="font-mono tabular-nums font-extrabold text-xl text-[#0b3c75] shrink-0">
                                Bs. {billingAmounts.dueBsTotal.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* MÉTODOS DE PAGO */}
                        <div className="bg-white border border-[#94a3b8] p-3.5 space-y-4">
                          {/* GRUPO 1: DIVISAS */}
                          <div className="space-y-2">
                            <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#166534] flex flex-wrap items-center justify-between gap-2">
                              <span>Divisas ($20.00 / mes)</span>
                              <span className="font-mono tabular-nums">
                                {splitCalc.remainingDivisaUSD > 0.01
                                  ? `Falta en Divisas: $${splitCalc.remainingDivisaUSD.toFixed(2)}`
                                  : 'Cubierto en Divisas'}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              {/* 1. $ Efectivo */}
                              <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <label className="text-xs font-bold text-[#15803d]">1. $ Efectivo</label>
                                  <button
                                    type="button"
                                    onClick={() => fillMethodRemaining('usdCash')}
                                    className="px-2 py-0.5 text-[10px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac] hover:bg-[#bbf7d0] cursor-pointer"
                                  >
                                    100%
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={usdCashStr}
                                  onChange={(e) => setUsdCashStr(sanitizeDecimalInput(e.target.value))}
                                  placeholder="0.00"
                                  className={`w-full px-2.5 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                />
                              </div>

                              {/* 2. $ Zelle */}
                              <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <label className="text-xs font-bold text-[#0b3c75]">2. $ Zelle</label>
                                  <button
                                    type="button"
                                    onClick={() => fillMethodRemaining('usdZelle')}
                                    className="px-2 py-0.5 text-[10px] font-bold bg-[#dbeafe] text-[#0b3c75] border border-[#93c5fd] hover:bg-[#bfdbfe] cursor-pointer"
                                  >
                                    100%
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={usdZelleStr}
                                    onChange={(e) => setUsdZelleStr(sanitizeDecimalInput(e.target.value))}
                                    placeholder="0.00"
                                    className={`w-full px-2 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                  />
                                  <input
                                    type="text"
                                    value={zelleRef}
                                    onChange={(e) => setZelleRef(e.target.value)}
                                    placeholder="Ref. Zelle"
                                    className={`w-full px-2 py-1.5 text-[11px] font-semibold ${EDITABLE_INPUT_CLASS}`}
                                  />
                                </div>
                              </div>

                              {/* 3. $ USDT */}
                              <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <label className="text-xs font-bold text-[#0f766e]">3. $ USDT</label>
                                  <button
                                    type="button"
                                    onClick={() => fillMethodRemaining('usdUsdt')}
                                    className="px-2 py-0.5 text-[10px] font-bold bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4] hover:bg-[#99f6e4] cursor-pointer"
                                  >
                                    100%
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={usdUsdtStr}
                                    onChange={(e) => setUsdUsdtStr(sanitizeDecimalInput(e.target.value))}
                                    placeholder="0.00"
                                    className={`w-full px-2 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                  />
                                  <input
                                    type="text"
                                    value={usdtRef}
                                    onChange={(e) => setUsdtRef(e.target.value)}
                                    placeholder="Hash / ID"
                                    className={`w-full px-2 py-1.5 text-[11px] font-semibold ${EDITABLE_INPUT_CLASS}`}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* GRUPO 2: BOLÍVARES */}
                          {isAdvanceMode ? (
                            <div className="px-3 py-2 bg-[#f1f5f9] border border-dashed border-[#94a3b8] text-xs text-slate-700 font-semibold flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-[#0f766e] shrink-0" />
                              <span>
                                Bolívares deshabilitado en modo Adelanto (solo $ Efectivo, Zelle o USDT a $20.00/mes).
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-2 pt-3 border-t border-[#e2e8f0]">
                              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#0b3c75] flex flex-wrap items-center justify-between gap-2">
                                <span>Bolívares ($25.00 al BCV · IVA incluido)</span>
                                {splitCalc.remainingBs > 0.01 && (
                                  <span className="font-mono tabular-nums text-[#b45309]">
                                    Falta en Bs.: Bs. {splitCalc.remainingBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                {/* 4. Bs. Efectivo */}
                                <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-slate-800">4. Bs. Efectivo</label>
                                    <button
                                      type="button"
                                      onClick={() => fillMethodRemaining('bsCash')}
                                      className="px-2 py-0.5 text-[10px] font-bold bg-[#f1f5f9] text-slate-800 border border-[#94a3b8] hover:bg-[#e2e8f0] cursor-pointer"
                                    >
                                      100%
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={bsCashStr}
                                    onChange={(e) => setBsCashStr(sanitizeDecimalInput(e.target.value))}
                                    placeholder="0.00"
                                    className={`w-full px-2.5 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                  />
                                </div>

                                {/* 5. Bs. Transferencia */}
                                <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-slate-800">5. Bs. Transferencia</label>
                                    <button
                                      type="button"
                                      onClick={() => fillMethodRemaining('bsTransfer')}
                                      className="px-2 py-0.5 text-[10px] font-bold bg-[#f1f5f9] text-slate-800 border border-[#94a3b8] hover:bg-[#e2e8f0] cursor-pointer"
                                    >
                                      100%
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={bsTransferStr}
                                      onChange={(e) => setBsTransferStr(sanitizeDecimalInput(e.target.value))}
                                      placeholder="0.00"
                                      className={`w-full px-2 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                    />
                                    <input
                                      type="text"
                                      value={transferRef}
                                      onChange={(e) => setTransferRef(e.target.value)}
                                      placeholder="Ref. / Banco"
                                      className={`w-full px-2 py-1.5 text-[11px] font-semibold ${EDITABLE_INPUT_CLASS}`}
                                    />
                                  </div>
                                </div>

                                {/* 6. Bs. Punto de Venta */}
                                <div className="bg-[#f8fafc] border border-[#cbd5e1] p-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-slate-800">6. Bs. Punto de Venta</label>
                                    <button
                                      type="button"
                                      onClick={() => fillMethodRemaining('bsPos')}
                                      className="px-2 py-0.5 text-[10px] font-bold bg-[#f1f5f9] text-slate-800 border border-[#94a3b8] hover:bg-[#e2e8f0] cursor-pointer"
                                    >
                                      100%
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={bsPosStr}
                                      onChange={(e) => setBsPosStr(sanitizeDecimalInput(e.target.value))}
                                      placeholder="0.00"
                                      className={`w-full px-2 py-1.5 font-mono tabular-nums font-bold ${EDITABLE_INPUT_CLASS}`}
                                    />
                                    <input
                                      type="text"
                                      value={posRef}
                                      onChange={(e) => setPosRef(e.target.value)}
                                      placeholder="Lote / Ref."
                                      className={`w-full px-2 py-1.5 text-[11px] font-semibold ${EDITABLE_INPUT_CLASS}`}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* RESUMEN EN VIVO: RECIBIDO / POR COBRAR / VUELTO */}
                          {isAdvanceMode ? (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#e2e8f0]">
                              <div className="px-3 py-2 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between">
                                <span className="text-[11px] font-bold text-[#166534]">Recibido ($)</span>
                                <span className="font-mono tabular-nums text-base font-extrabold text-[#14532d]">
                                  ${splitCalc.sumUSDOnly.toFixed(2)}
                                </span>
                              </div>
                              <div
                                className={`px-3 py-2 border flex items-center justify-between ${
                                  splitCalc.remainingDivisaUSD > 0.01
                                    ? 'bg-[#fef9c3] border-[#eab308]'
                                    : 'bg-[#f8fafc] border-[#cbd5e1]'
                                }`}
                              >
                                <span className="text-[11px] font-bold text-slate-700">Falta ($)</span>
                                <span className="font-mono tabular-nums text-base font-extrabold text-[#b45309]">
                                  ${splitCalc.remainingDivisaUSD.toFixed(2)}
                                </span>
                              </div>
                              <div className="px-3 py-2 bg-[#f8fafc] border border-[#cbd5e1] flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-600">Vuelto ($)</span>
                                <span className="font-mono tabular-nums text-base font-extrabold text-[#0b3c75]">
                                  ${splitCalc.changeUSD.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#e2e8f0]">
                              <div className="px-3 py-2 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between gap-2">
                                <div>
                                  <span className="text-[10px] font-bold text-[#166534] block">
                                    {splitCalc.isMixed
                                      ? 'Recibido Mixto'
                                      : splitCalc.isPureDivisa
                                      ? 'Recibido (Divisas)'
                                      : 'Recibido (Bolívares)'}
                                  </span>
                                  <span className="font-mono tabular-nums font-extrabold text-sm text-[#14532d]">
                                    {splitCalc.isPureDivisa
                                      ? `$${splitCalc.sumUSDOnly.toFixed(2)}`
                                      : `Bs. ${splitCalc.sumBsOnly.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                  </span>
                                </div>
                                {splitCalc.isMixed && (
                                  <span className="font-mono tabular-nums text-xs font-extrabold text-[#15803d]">
                                    + ${splitCalc.sumUSDOnly.toFixed(2)}
                                  </span>
                                )}
                              </div>

                              <div
                                className={`px-3 py-2 border flex items-center justify-between gap-2 ${
                                  splitCalc.remainingDivisaUSD > 0.01
                                    ? 'bg-[#fef9c3] border-[#eab308]'
                                    : 'bg-[#f8fafc] border-[#cbd5e1]'
                                }`}
                              >
                                <div>
                                  <span className="text-[10px] font-bold text-slate-700 block">
                                    Por Cobrar (Bs.)
                                  </span>
                                  <span className="font-mono tabular-nums font-extrabold text-sm text-[#b45309]">
                                    Bs. {splitCalc.remainingBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-[9px] font-bold text-slate-600 block">Divisas</span>
                                  <span className="font-mono tabular-nums text-xs font-extrabold text-[#15803d]">
                                    ${splitCalc.remainingDivisaUSD.toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              <div className="px-3 py-2 bg-[#f8fafc] border border-[#cbd5e1] flex items-center justify-between gap-2">
                                <div>
                                  <span className="text-[10px] font-bold text-slate-600 block">Vuelto</span>
                                  <span className="font-mono tabular-nums font-extrabold text-sm text-[#0b3c75]">
                                    Bs. {splitCalc.changeBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                                <span className="font-mono tabular-nums text-xs font-extrabold text-[#0b3c75]">
                                  ${splitCalc.changeUSD.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* ABONO / CRÉDITO Y NOTAS */}
                        <div className="bg-white border border-[#94a3b8] p-3 space-y-2">
                          {isAdvanceMode ? (
                            <input
                              type="text"
                              value={paymentNotes}
                              onChange={(e) => setPaymentNotes(e.target.value)}
                              placeholder="Observación del adelanto (opcional)..."
                              className={`w-full px-2.5 py-1.5 text-xs ${EDITABLE_INPUT_CLASS}`}
                            />
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-3">
                                <label className="inline-flex items-center gap-1.5 font-bold text-slate-900 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={splitCalc.isPartialOrCredit}
                                    onChange={(e) => setForceCreditMode(e.target.checked)}
                                    className="w-3.5 h-3.5 accent-[#0b3c75]"
                                  />
                                  <span>Registrar como Abono / Crédito</span>
                                </label>
                                {splitCalc.isPartialOrCredit && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-[#92400e] whitespace-nowrap">
                                      Fecha compromiso:
                                    </span>
                                    <input
                                      type="date"
                                      required
                                      value={creditDueDate}
                                      onChange={(e) => setCreditDueDate(e.target.value)}
                                      className={`px-2 py-1 text-xs font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                                    />
                                  </div>
                                )}
                              </div>
                              <input
                                type="text"
                                value={paymentNotes}
                                onChange={(e) => setPaymentNotes(e.target.value)}
                                placeholder={
                                  splitCalc.isPartialOrCredit
                                    ? 'Acuerdo u observación del abono...'
                                    : 'Notas adicionales del pago (opcional)...'
                                }
                                className={`w-full px-2.5 py-1.5 text-xs ${EDITABLE_INPUT_CLASS}`}
                              />
                            </>
                          )}
                        </div>
                      </div>

                      {/* PIE DE LA VENTANA DE COBRO */}
                      <div className="px-4 py-3 bg-white border-t border-[#94a3b8] flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsPaymentModalOpen(false)}
                            className="tpv-btn-bevel px-3.5 py-2 font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={resetPaymentInputs}
                            className="tpv-btn-bevel px-3.5 py-2 font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Limpiar Montos
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={
                            isSubmittingPayment ||
                            !selectedCustomer ||
                            (isAdvanceMode && advanceMonthsSelected.length === 0)
                          }
                          className={`px-6 py-2 font-extrabold text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                            isAdvanceMode
                              ? 'bg-[#0f766e] hover:bg-[#115e59] text-white border border-[#0d9488]'
                              : 'tpv-btn-primary'
                          }`}
                        >
                          {isSubmittingPayment
                            ? 'Registrando...'
                            : isAdvanceMode
                            ? `Confirmar Adelanto ($${billingAmounts.dueDivisaUSD.toFixed(2)})`
                            : splitCalc.isPartialOrCredit
                            ? 'Registrar Abono / Crédito'
                            : settlingCredit
                            ? 'Liquidar y Emitir Ticket'
                            : 'Cobrar y Emitir Ticket'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ============================================================
          SUBTAB: LISTA DE ADELANTOS POR CLIENTES (SOLO DIVISAS $)
         ============================================================ */}
      {subTab === 'adelantos' && (
        <div className="bg-[#ece9d8] border border-[#94a3b8] p-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8c3b4] pb-2">
            <div>
              <h2 className="text-sm font-bold text-[#0f766e] flex items-center gap-1.5">
                <FastForward className="w-4 h-4" />
                <span>Lista de Adelantos de Mensualidad por Cliente (Solo Dólares · $20/mes)</span>
              </h2>
              <p className="text-[11px] text-slate-600">
                Registro de clientes con meses futuros ya cancelados por adelantado en Divisas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#0369a1] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={advanceListSearch}
                  onChange={(e) => setAdvanceListSearch(e.target.value)}
                  placeholder="Buscar cliente, cédula, contrato o mes..."
                  className={`pl-7 pr-2.5 py-1 text-xs w-60 ${EDITABLE_INPUT_CLASS}`}
                />
              </div>
              <select
                value={advanceListMonthFilter}
                onChange={(e) => setAdvanceListMonthFilter(e.target.value)}
                className={`px-2 py-1 text-xs font-bold ${EDITABLE_INPUT_CLASS}`}
              >
                <option value="ALL">Todos los meses adelantados</option>
                {advanceAvailableMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatMonthLabel(ym, false)} ({ym})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'adelantos_internet_clientes',
                    [
                      'Cliente',
                      'Cédula/RIF',
                      'Teléfono',
                      'Contrato',
                      'Dirección',
                      'Cant. Meses',
                      'Meses Adelantados',
                      'Total USD',
                      'Métodos',
                      'Último Recibo',
                    ],
                    advanceClientsGrouped.map((g) => [
                      g.customerName,
                      g.customerIdDoc,
                      g.customerPhone,
                      g.contractNumber,
                      g.address,
                      String(g.items.length),
                      g.items.map((it) => `${formatMonthLabel(it.billingMonth, true)} (${it.billingMonth})`).join(' | '),
                      g.totalUSD.toFixed(2),
                      g.methods.join(' + '),
                      g.latestPayment.receiptNumber,
                    ])
                  )
                }
                className="tpv-btn-bevel px-2.5 py-1 font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
              {advancePaymentsAll.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setBulkDeleteTarget({
                      title: `Eliminar todos los adelantos (${advancePaymentsAll.length})`,
                      description:
                        'Se eliminarán todos los pagos adelantados registrados en el módulo de Pagos de Internet. Los clientes permanecerán registrados en el directorio.',
                      paymentIds: advancePaymentsAll.map((p) => p.id),
                    })
                  }
                  className="px-2.5 py-1 font-bold bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] border border-[#dc2626] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar Todos</span>
                </button>
              )}
            </div>
          </div>

          {/* KPI STRIP ADELANTOS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-white border border-[#94a3b8] p-2">
              <span className="text-[10px] font-bold uppercase text-slate-600 block">Clientes con Adelanto</span>
              <span className="font-mono text-lg font-extrabold text-[#0b3c75]">
                {advanceSummaryStats.uniqueClients}
              </span>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <span className="text-[10px] font-bold uppercase text-slate-600 block">Contratos Adelantados</span>
              <span className="font-mono text-lg font-extrabold text-[#0f766e]">
                {advanceSummaryStats.totalContracts}
              </span>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <span className="text-[10px] font-bold uppercase text-slate-600 block">Total Meses Adelantados</span>
              <span className="font-mono text-lg font-extrabold text-[#15803d]">
                {advanceSummaryStats.totalMonths}
              </span>
            </div>
            <div className="bg-[#f0fdf4] border border-[#16a34a] p-2">
              <span className="text-[10px] font-bold uppercase text-[#166534] block">Total Recibido en Divisas</span>
              <span className="font-mono text-lg font-extrabold text-[#15803d]">
                ${advanceSummaryStats.totalUSD.toFixed(2)}
              </span>
            </div>
          </div>

          {/* TABLA DE ADELANTOS POR CLIENTE */}
          <div className="bg-white border border-[#94a3b8] overflow-x-auto">
            {advanceClientsGrouped.length === 0 ? (
              <div className="p-6 text-center space-y-2 text-slate-600">
                <p className="font-bold text-slate-800">
                  No hay adelantos de mensualidad registrados para este filtro.
                </p>
                <p className="text-[11px]">
                  Para registrar un adelanto, seleccione un cliente en <strong>Cobro Rápido</strong> y pulse el botón{' '}
                  <strong>Adelantar ($)</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('pago')}
                  className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer"
                >
                  Ir a Cobro Rápido
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#dce6f2] border-b border-[#94a3b8] text-[#0b3c75] text-[11px]">
                    <th className="p-2 font-bold">Cliente / Cédula</th>
                    <th className="p-2 font-bold">Contrato y Dirección</th>
                    <th className="p-2 font-bold">Meses Adelantados (clic para Ticket)</th>
                    <th className="p-2 font-bold text-center">Meses</th>
                    <th className="p-2 font-bold text-right">Total ($)</th>
                    <th className="p-2 font-bold">Método</th>
                    <th className="p-2 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {advanceClientsGrouped.map((row) => (
                    <tr key={row.key} className="hover:bg-[#f8fafc] align-top">
                      <td className="p-2">
                        <div className="font-bold text-slate-900">{row.customerName}</div>
                        <div className="font-mono text-[10px] text-slate-600">
                          CI/RIF: {row.customerIdDoc} {row.customerPhone ? `· ${row.customerPhone}` : ''}
                        </div>
                      </td>
                      <td className="p-2 max-w-[230px]">
                        <div className="font-mono font-bold text-[#0b3c75]">{row.contractNumber}</div>
                        <div className="text-[10px] text-slate-600 break-words">{row.address}</div>
                      </td>
                      <td className="p-2">
                        <div className="flex flex-wrap gap-1">
                          {row.items.map((it) => (
                            <span
                              key={it.payment.id}
                              className="inline-flex items-center bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4] font-mono text-[10px] font-bold"
                            >
                              <button
                                type="button"
                                onClick={() => setReceiptModalPayment(it.payment)}
                                title={`Recibo ${it.payment.receiptNumber} · $${it.payment.paidUSD.toFixed(2)} · Clic para imprimir ticket 80mm`}
                                className="px-2 py-0.5 hover:bg-[#99f6e4] cursor-pointer"
                              >
                                {formatMonthLabel(it.billingMonth, true)} (${it.payment.paidUSD.toFixed(0)})
                              </button>
                              <button
                                type="button"
                                onClick={() => setPaymentToDelete(it.payment)}
                                title={`Eliminar adelanto de ${formatMonthLabel(it.billingMonth, false)} (${it.payment.receiptNumber})`}
                                className="px-1.5 py-0.5 border-l border-[#5eead4] text-[#b91c1c] hover:bg-[#fee2e2] cursor-pointer"
                              >
                                ✕
                              </button>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-2 text-center font-mono font-extrabold text-[#0f766e]">
                        {row.items.length}
                      </td>
                      <td className="p-2 text-right font-mono font-extrabold text-[#15803d]">
                        ${row.totalUSD.toFixed(2)}
                      </td>
                      <td className="p-2 text-[11px] font-semibold text-slate-700">
                        {row.methods.join(' + ')}
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setReceiptModalPayment(row.latestPayment)}
                            className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#0b3c75] cursor-pointer"
                            title="Imprimir último ticket 80mm"
                          >
                            Ticket
                          </button>
                          {row.customer && (
                            <>
                              <button
                                type="button"
                                onClick={() => openCustomerStatusView(row.customer!)}
                                className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-slate-800 cursor-pointer"
                              >
                                Estado
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  enterAdvanceModeForCustomer(row.customer!, row.contractNumber)
                                }
                                className="px-2 py-0.5 text-[10px] font-bold bg-[#0f766e] text-white border border-[#0d9488] cursor-pointer"
                              >
                                + Adelantar
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setBulkDeleteTarget({
                                title: `Eliminar adelantos de ${row.customerName}`,
                                description: `Se eliminarán ${row.items.length} mes(es) adelantado(s) del contrato ${row.contractNumber}.`,
                                paymentIds: row.items.map((it) => it.payment.id),
                              })
                            }
                            className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer"
                            title="Eliminar todos los adelantos de este contrato"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          SUBTAB: CONSULTAR ESTADO COMPLETO DEL CLIENTE
         ============================================================ */}
      {subTab === 'estado_cliente' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start text-xs">
          {/* COLUMNA IZQUIERDA (4 COLS): BUSCAR Y SELECCIONAR CLIENTE */}
          <div className="lg:col-span-4 bg-[#ece9d8] border border-[#94a3b8] p-2.5 space-y-2">
            <div className="flex items-center justify-between border-b border-[#c8c3b4] pb-1.5">
              <span className="font-bold text-[#0b3c75] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Consultar Cliente ({statusSearchCustomers.length})</span>
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#0369a1] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={statusQuery}
                onChange={(e) => setStatusQuery(e.target.value)}
                placeholder="Buscar Nombre, Cédula, Contrato o Dir..."
                className={`w-full pl-8 pr-7 py-1.5 text-xs font-semibold ${EDITABLE_INPUT_CLASS}`}
              />
              {statusQuery && (
                <button
                  type="button"
                  onClick={() => setStatusQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#0369a1] font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="bg-white border border-[#94a3b8] max-h-[540px] overflow-y-auto divide-y divide-[#e2e8f0]">
              {statusSearchCustomers.length === 0 ? (
                <div className="p-4 text-center text-slate-500">
                  No se encontraron clientes con esa búsqueda.
                </div>
              ) : (
                statusSearchCustomers.map((cust) => {
                  const st = evaluateCustomerServiceStatus(cust);
                  const ctrs = getCustomerContractsList(cust);
                  const sum = getCustomerContractSummary(cust, currentMonthStr);
                  const creds = getOpenCreditsForCustomer(cust);
                  const advCnt = getCustomerAdvanceCount(cust);
                  const isSel = inspectedCustomerId === cust.id;
                  return (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => {
                        setInspectedCustomerId(cust.id);
                        setStatusQuery('');
                      }}
                      className={`w-full text-left px-2.5 py-2 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#dbeafe] border-l-4 border-[#0b3c75]'
                          : 'hover:bg-[#fefce8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-slate-900 truncate">{cust.name}</span>
                        <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                          {ctrs.length > 1 && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#e0e7ff] text-[#3730a3] border border-[#a5b4fc]">
                              {ctrs.length} CTR
                            </span>
                          )}
                          {advCnt > 0 && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4]">
                              +{advCnt} ADEL
                            </span>
                          )}
                          {creds.length > 0 && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#ffedd5] text-[#9a3412] border border-[#fdba74]">
                              ABONO
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-bold border ${
                              sum.isPartiallyActive
                                ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                : st === 'ACTIVO'
                                ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                : st === 'CORTADO'
                                ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                                : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                            }`}
                          >
                            {sum.isPartiallyActive
                              ? `ACTIVO ${sum.paidContracts.length}/${ctrs.length}`
                              : st}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-[10px] text-slate-600 mt-0.5 flex flex-wrap gap-x-2">
                        <span>CI/RIF: {cust.idDoc}</span>
                        <span>Ctr: {ctrs.map((c) => c.contractNumber).join(', ') || '—'}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* COLUMNA DERECHA (8 COLS): EXPEDIENTE Y ESTADO DE CUENTA DEL CLIENTE */}
          <div className="lg:col-span-8 space-y-2.5">
            {!inspectedCustomerReport ? (
              <div className="bg-[#ece9d8] border border-[#94a3b8] p-8 text-center space-y-2">
                <Eye className="w-8 h-8 text-[#0b3c75] mx-auto" />
                <h3 className="text-sm font-bold text-[#0b3c75]">
                  Seleccione un cliente en la lista izquierda
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Podrá consultar su estado actual (Activo, Pendiente o Cortado), cantidad de facturas canceladas,
                  meses pagados y adelantados, abonos pendientes e identificación detallada de todos sus contratos.
                </p>
              </div>
            ) : (
              (() => {
                const rep = inspectedCustomerReport;
                const c = rep.customer;
                return (
                  <div className="bg-[#ece9d8] border border-[#94a3b8] p-3 space-y-2.5">
                    {/* ENCABEZADO DEL CLIENTE CONSULTADO */}
                    <div className="bg-white border-2 border-[#0b3c75] p-2.5 flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-extrabold text-[#0b3c75]">{c.name}</h2>
                          <span className="font-mono text-[11px] font-bold bg-slate-100 border border-slate-300 px-2 py-0.5">
                            Cédula / RIF: {c.idDoc}
                          </span>
                          {rep.contractDetails.length > 1 && (
                            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-[#e0e7ff] text-[#3730a3] border border-[#818cf8] flex items-center gap-1">
                              <Layers className="w-3 h-3" />
                              <span>CLIENTE MULTI-CONTRATO ({rep.contractDetails.length})</span>
                            </span>
                          )}
                          {c.isAgreement && (
                            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-[#eef2ff] text-[#312e81] border border-[#6366f1] flex items-center gap-1">
                              <Handshake className="w-3 h-3" />
                              <span>
                                CONVENIO · ${(c.agreementMonthlyUSD ?? 20).toFixed(2)}/mes (Sin factura)
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-700">
                          {c.phone && (
                            <span>
                              <strong>Teléfono:</strong> {c.phone}
                            </span>
                          )}
                          {c.email && (
                            <span>
                              <strong>Correo:</strong> {c.email}
                            </span>
                          )}
                          <span>
                            <strong>Día de Corte:</strong> Día {c.cutoffDay || 10}
                          </span>
                          {c.registrationDate && (
                            <span>
                              <strong>Registro:</strong> {c.registrationDate}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.isAgreement ? (
                          <button
                            type="button"
                            onClick={() => setAgreementModalCustomer(c)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-[#4338ca] hover:bg-[#3730a3] text-white border border-[#312e81] flex items-center gap-1 cursor-pointer"
                          >
                            <Handshake className="w-3 h-3" />
                            <span>Control Convenio</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectCustomer(c);
                                setSubTab('pago');
                              }}
                              className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                            >
                              Cobrar Mensualidad
                            </button>
                            <button
                              type="button"
                              onClick={() => enterAdvanceModeForCustomer(c)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-[#0f766e] text-white border border-[#0d9488] flex items-center gap-1 cursor-pointer"
                            >
                              <FastForward className="w-3 h-3" />
                              <span>Adelantar Meses ($)</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditCustomerModal(c)}
                          className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                          title="Modificar datos personales o contratos del cliente"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modificar Datos</span>
                        </button>
                        {(() => {
                          const movSummary = getCustomerMovementsSummary(c);
                          return (
                            <button
                              type="button"
                              disabled={!movSummary.canDelete}
                              onClick={() => {
                                if (movSummary.canDelete) {
                                  setCustomerToDelete(c);
                                }
                              }}
                              className={`tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 ${
                                movSummary.canDelete
                                  ? 'text-[#b91c1c] cursor-pointer'
                                  : 'text-slate-400 opacity-55 cursor-not-allowed'
                              }`}
                              title={
                                movSummary.canDelete
                                  ? 'Eliminar cliente (sin movimientos registrados)'
                                  : movSummary.reason
                              }
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Eliminar Cliente</span>
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() =>
                            exportCsv(
                              `estado_cliente_${c.idDoc || c.name}`,
                              [
                                'Recibo',
                                'Fecha',
                                'Contrato',
                                'Mes Facturado',
                                'Tipo',
                                'Estado',
                                'Pagado USD',
                                'Pagado Bs',
                                'Restante USD',
                                'Cajero',
                              ],
                              rep.allInternetPayments.map((p) => [
                                p.receiptNumber,
                                (p.date || '').slice(0, 16).replace('T', ' '),
                                p.contractNumber,
                                p.billingMonth,
                                p.isAgreementOffset
                                  ? 'CONVENIO (REBAJA)'
                                  : p.isAdvancePayment
                                  ? 'ADELANTO'
                                  : p.status === 'ABONO_CREDITO'
                                  ? 'ABONO'
                                  : 'MENSUALIDAD',
                                p.status,
                                p.paidUSD.toFixed(2),
                                p.paidBs.toFixed(2),
                                p.remainingUSD.toFixed(2),
                                p.operatorName,
                              ])
                            )
                          }
                          className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>CSV</span>
                        </button>
                        {(rep.allInternetPayments.length > 0 || Boolean(c.lastPaidMonth)) && (
                          <button
                            type="button"
                            onClick={() =>
                              setBulkDeleteTarget({
                                title: `Eliminar todos los pagos de ${c.name}`,
                                description: `Se eliminarán ${rep.allInternetPayments.length} registro(s) de pago (pagados, adelantados y abonos pendientes) y se reiniciará su estado de pago. La ficha del cliente no será borrada.`,
                                paymentIds: rep.allInternetPayments.map((p) => p.id),
                                customerIdsToReset: [c.id],
                              })
                            }
                            className="px-2.5 py-1 text-[11px] font-bold bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] border border-[#dc2626] flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Eliminar Pagos</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 5 TARJETAS KPI DEL ESTADO DEL CLIENTE */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {/* 1. Estado del Servicio */}
                      <div
                        className={`p-2 border-2 ${
                          rep.overallStatus === 'ACTIVO'
                            ? 'bg-[#f0fdf4] border-[#16a34a]'
                            : rep.overallStatus === 'CORTADO'
                            ? 'bg-[#fef2f2] border-[#dc2626]'
                            : 'bg-[#fefce8] border-[#eab308]'
                        }`}
                      >
                        <span className="text-[10px] font-bold uppercase text-slate-600 block">
                          Estado Servicio
                        </span>
                        <span
                          className={`text-sm font-extrabold block mt-0.5 ${
                            rep.overallStatus === 'ACTIVO'
                              ? 'text-[#15803d]'
                              : rep.overallStatus === 'CORTADO'
                              ? 'text-[#b91c1c]'
                              : 'text-[#a16207]'
                          }`}
                        >
                          {rep.overallStatus}
                        </span>
                        {rep.contractSummaryCurrent.isPartiallyActive && (
                          <span className="text-[10px] font-bold text-[#92400e] block">
                            {rep.contractSummaryCurrent.pendingContracts.length} ctr. pendiente
                          </span>
                        )}
                      </div>

                      {/* 2. Facturas / Recibos Cancelados */}
                      <div className="p-2 bg-white border border-[#94a3b8]">
                        <span className="text-[10px] font-bold uppercase text-slate-600 block">
                          Facturas Canceladas
                        </span>
                        <span className="font-mono text-lg font-extrabold text-[#0b3c75] block leading-tight">
                          {rep.totalCancelledInvoices}
                        </span>
                        <span className="text-[10px] text-slate-600">
                          {rep.paidInternetReceipts.length} Internet · {rep.paidSalesInvoices.length} Ventas
                        </span>
                      </div>

                      {/* 3. Meses Pagados y Adelantados */}
                      <div className="p-2 bg-white border border-[#94a3b8]">
                        <span className="text-[10px] font-bold uppercase text-slate-600 block">
                          Meses Pagados
                        </span>
                        <span className="font-mono text-lg font-extrabold text-[#15803d] block leading-tight">
                          {rep.totalPaidContractMonths}
                        </span>
                        <span className="text-[10px] font-bold text-[#0f766e]">
                          {rep.totalAdvanceMonthsCount > 0
                            ? `Incluye ${rep.totalAdvanceMonthsCount} adelantado(s)`
                            : 'Sin adelantos futuros'}
                        </span>
                      </div>

                      {/* 4. Abonos Pendientes */}
                      <div
                        className={`p-2 border ${
                          rep.openCredits.length > 0
                            ? 'bg-[#fffbeb] border-[#f59e0b]'
                            : 'bg-white border-[#94a3b8]'
                        }`}
                      >
                        <span className="text-[10px] font-bold uppercase text-slate-600 block">
                          Abonos Pendientes
                        </span>
                        <span
                          className={`font-mono text-lg font-extrabold block leading-tight ${
                            rep.openCredits.length > 0 ? 'text-[#b45309]' : 'text-slate-700'
                          }`}
                        >
                          {rep.openCredits.length}
                        </span>
                        <span className="text-[10px] font-mono text-slate-700">
                          {rep.openCredits.length > 0
                            ? `Debe $${rep.totalOpenCreditUSD.toFixed(2)}`
                            : 'Solvente ($0.00)'}
                        </span>
                      </div>

                      {/* 5. Contratos Registrados */}
                      <div className="p-2 bg-white border border-[#94a3b8]">
                        <span className="text-[10px] font-bold uppercase text-slate-600 block">
                          Contratos
                        </span>
                        <span className="font-mono text-lg font-extrabold text-[#3730a3] block leading-tight">
                          {rep.contractDetails.length}
                        </span>
                        <span className="text-[10px] text-slate-600">
                          {rep.contractSummaryCurrent.paidContracts.length} Act. ·{' '}
                          {rep.contractSummaryCurrent.pendingContracts.length} Pend.
                        </span>
                      </div>
                    </div>

                    {/* IDENTIFICACIÓN DETALLADA DE CONTRATOS DEL CLIENTE */}
                    <div className="bg-white border border-[#94a3b8] p-2.5 space-y-2">
                      <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-1">
                        <h3 className="text-xs font-bold text-[#0b3c75] flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" />
                          <span>
                            Contratos Identificados del Cliente ({rep.contractDetails.length})
                          </span>
                        </h3>
                        <span className="text-[10px] text-slate-600 font-semibold">
                          Total histórico cancelado: <strong className="font-mono text-[#15803d]">${rep.totalHistoricPaidUSD.toFixed(2)}</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {rep.contractDetails.map((cd) => (
                          <div
                            key={cd.contract.id || cd.index}
                            className={`p-2.5 border-2 space-y-1.5 ${
                              cd.status === 'ACTIVO'
                                ? 'bg-[#f8fafc] border-[#86efac]'
                                : cd.status === 'CORTADO'
                                ? 'bg-[#fef2f2] border-[#fca5a5]'
                                : 'bg-[#fefce8] border-[#fde047]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-extrabold text-xs text-[#0b3c75]">
                                Contrato #{cd.index}: {cd.contract.contractNumber || 'Sin N°'}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-bold border ${
                                  cd.status === 'ACTIVO'
                                    ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                    : cd.status === 'CORTADO'
                                    ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                                    : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                                }`}
                              >
                                {cd.status} ({formatMonthLabel(currentMonthStr, true)})
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-800">
                              <strong>Dirección:</strong> {cd.address}
                            </p>

                            {(cd.contract.ip || cd.contract.mac) && (
                              <div className="flex flex-wrap gap-x-3 text-[10px] font-mono text-slate-600">
                                {cd.contract.ip && <span>IP: {cd.contract.ip}</span>}
                                {cd.contract.mac && <span>MAC: {cd.contract.mac}</span>}
                              </div>
                            )}

                            {/* MESES PAGADOS DE ESTE CONTRATO */}
                            <div className="space-y-1 pt-1 border-t border-slate-200">
                              <span className="text-[10px] font-bold text-slate-600 block">
                                Meses Pagados ({cd.paidMonths.length})
                                {cd.advanceMonths.length > 0 && (
                                  <span className="text-[#0f766e]">
                                    {' '}
                                    · {cd.advanceMonths.length} adelantado(s)
                                  </span>
                                )}
                                :
                              </span>
                              {cd.paidMonths.length === 0 ? (
                                <span className="text-[10px] text-slate-500 italic">
                                  Sin meses cancelados aún.
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {cd.paidMonths.map((pm) => (
                                    <button
                                      key={pm.payment.id}
                                      type="button"
                                      onClick={() => setReceiptModalPayment(pm.payment)}
                                      title={`Recibo ${pm.payment.receiptNumber} · Clic para Ticket 80mm`}
                                      className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border cursor-pointer ${
                                        pm.isAdvance
                                          ? 'bg-[#ccfbf1] text-[#0f766e] border-[#5eead4]'
                                          : 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                      }`}
                                    >
                                      {formatMonthLabel(pm.billingMonth, true)}
                                      {pm.isAdvance ? ' ★ADEL' : ''}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <span className="text-[10px] font-mono text-slate-600">
                                Pagado: <strong className="text-[#15803d]">${cd.totalPaidUSD.toFixed(2)}</strong>
                                {cd.openCredits.length > 0 && (
                                  <span className="text-[#b45309] font-bold">
                                    {' '}
                                    · {cd.openCredits.length} Abono(s)
                                  </span>
                                )}
                              </span>
                              <div className="flex items-center gap-1">
                                {cd.status !== 'ACTIVO' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSelectCustomer(c);
                                      setSelectedContractNumber(cd.contract.contractNumber);
                                      setSubTab('pago');
                                    }}
                                    className="tpv-btn-primary px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                                  >
                                    Cobrar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    enterAdvanceModeForCustomer(c, cd.contract.contractNumber)
                                  }
                                  className="px-2 py-0.5 text-[10px] font-bold bg-[#0f766e] text-white border border-[#0d9488] cursor-pointer"
                                >
                                  + Adelantar
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* ABONOS / CRÉDITOS ABIERTOS */}
                    {rep.openCredits.length > 0 && (
                      <div className="bg-[#fffbeb] border-2 border-[#f59e0b] p-2.5 space-y-1.5">
                        <h3 className="text-xs font-bold text-[#92400e] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Abonos / Saldos Pendientes ({rep.openCredits.length})</span>
                        </h3>
                        {rep.openCredits.map((cr) => {
                          const frac =
                            cr.totalDueUSD > 0
                              ? Math.min(1, Math.max(0, cr.remainingUSD / cr.totalDueUSD))
                              : 1;
                          const remDiv = round2(DIVISA_FULL_USD * frac);
                          const remBs = round2(billingAmounts.fullBsTotalBs * frac);
                          return (
                            <div
                              key={cr.id}
                              className="bg-white border border-[#fcd34d] p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                            >
                              <div>
                                <div className="font-bold text-slate-900">
                                  Recibo {cr.receiptNumber} · Contrato{' '}
                                  <span className="font-mono text-[#0b3c75]">{cr.contractNumber}</span> · Mes{' '}
                                  <span className="font-mono">{formatMonthLabel(cr.billingMonth, true)}</span>
                                </div>
                                <div className="text-slate-600">
                                  Abonado: <strong className="text-[#15803d]">${cr.paidUSD.toFixed(2)}</strong> ·
                                  Resta: <strong className="text-[#15803d]">${remDiv.toFixed(2)} Divisas</strong> /{' '}
                                  <strong className="text-[#b91c1c]">
                                    Bs. {remBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </strong>{' '}
                                  · Compromiso: <strong>{cr.creditDueDate || '—'}</strong>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setReceiptModalPayment(cr)}
                                  className="tpv-btn-bevel px-2 py-1 text-[10px] font-bold text-[#0b3c75] cursor-pointer"
                                >
                                  Ticket
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsAdvanceMode(false);
                                    setAdvanceMonthsSelected([]);
                                    setBlockedActiveNotice(null);
                                    setSelectedCustomerId(c.id);
                                    setSelectedContractNumber(cr.contractNumber || '');
                                    setSettlingCredit(cr);
                                    setBillingMonth(cr.billingMonth || currentMonthStr);
                                    if (cr.creditDueDate) setCreditDueDate(cr.creditDueDate);
                                    setSubTab('pago');
                                  }}
                                  className="tpv-btn-primary px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                                >
                                  Ir a Liquidar Abono
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPaymentToDelete(cr)}
                                  className="tpv-btn-bevel px-2 py-1 text-[10px] font-bold text-[#b91c1c] cursor-pointer"
                                  title="Eliminar abono pendiente"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* HISTORIAL DE RECIBOS DE INTERNET */}
                    <div className="bg-white border border-[#94a3b8] p-2.5 space-y-1.5">
                      <h3 className="text-xs font-bold text-[#0b3c75] flex items-center gap-1.5 border-b border-[#e2e8f0] pb-1">
                        <FileText className="w-3.5 h-3.5" />
                        <span>
                          Historial de Recibos de Internet ({rep.allInternetPayments.length})
                        </span>
                      </h3>
                      {rep.allInternetPayments.length === 0 ? (
                        <p className="text-[11px] text-slate-500 py-2">
                          Este cliente aún no tiene pagos ni abonos de internet registrados.
                        </p>
                      ) : (
                        <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[#dce6f2] text-[#0b3c75] border-b border-[#94a3b8]">
                                <th className="p-1.5 font-bold">Fecha</th>
                                <th className="p-1.5 font-bold">Recibo</th>
                                <th className="p-1.5 font-bold">Contrato</th>
                                <th className="p-1.5 font-bold">Mes</th>
                                <th className="p-1.5 font-bold">Tipo / Estado</th>
                                <th className="p-1.5 font-bold text-right">Pagado</th>
                                <th className="p-1.5 font-bold text-right">Restante</th>
                                <th className="p-1.5 font-bold text-right">Ticket</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e2e8f0]">
                              {rep.allInternetPayments.map((p) => {
                                const isAdv =
                                  Boolean(p.isAdvancePayment) ||
                                  (p.status === 'PAGADO' && p.billingMonth > currentMonthStr);
                                return (
                                  <tr key={p.id} className="hover:bg-[#f8fafc]">
                                    <td className="p-1.5 font-mono text-[10px]">
                                      {(p.date || '').slice(0, 16).replace('T', ' ')}
                                    </td>
                                    <td className="p-1.5 font-mono font-bold text-[#0b3c75]">
                                      {p.receiptNumber}
                                    </td>
                                    <td className="p-1.5 font-mono">{p.contractNumber}</td>
                                    <td className="p-1.5 font-mono font-bold">
                                      {formatMonthLabel(p.billingMonth, true)}
                                    </td>
                                    <td className="p-1.5">
                                      {p.status === 'ABONO_CREDITO' ? (
                                        <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#ffedd5] text-[#9a3412] border border-[#fdba74]">
                                          ABONO
                                        </span>
                                      ) : isAdv ? (
                                        <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4]">
                                          ADELANTO ($)
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac]">
                                          PAGADO
                                        </span>
                                      )}
                                    </td>
                                    <td className="p-1.5 text-right font-mono font-bold text-[#15803d]">
                                      {(() => {
                                        const spUsd = round2(
                                          (p.splitPayment?.usdCash || 0) +
                                            (p.splitPayment?.usdZelle || 0) +
                                            (p.splitPayment?.usdUsdt || 0)
                                        );
                                        const spBs = round2(
                                          (p.splitPayment?.bsCash || 0) +
                                            (p.splitPayment?.bsTransfer || 0) +
                                            (p.splitPayment?.bsPos || 0)
                                        );
                                        if (spUsd > 0 && spBs > 0) {
                                          return (
                                            <>
                                              <span>${spUsd.toFixed(2)}</span>
                                              <span className="block text-[9px] text-[#0b3c75]">
                                                + Bs. {spBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                                              </span>
                                            </>
                                          );
                                        }
                                        if (spBs > 0 && spUsd === 0) {
                                          return (
                                            <>
                                              <span>
                                                Bs. {spBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                                              </span>
                                              <span className="block text-[9px] text-slate-500">
                                                ${p.paidUSD.toFixed(2)} BCV
                                              </span>
                                            </>
                                          );
                                        }
                                        return <span>${(spUsd > 0 ? spUsd : p.paidUSD).toFixed(2)}</span>;
                                      })()}
                                    </td>
                                    <td className="p-1.5 text-right font-mono text-[#b91c1c]">
                                      {p.remainingUSD > 0.01 ? `$${p.remainingUSD.toFixed(2)}` : '—'}
                                    </td>
                                    <td className="p-1.5 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => setReceiptModalPayment(p)}
                                          className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#0b3c75] cursor-pointer"
                                        >
                                          80mm
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setPaymentToDelete(p)}
                                          className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold text-[#b91c1c] cursor-pointer"
                                          title="Eliminar este registro de pago"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* FACTURAS DE VENTAS / EQUIPOS CANCELADAS (SI TIENE) */}
                    {rep.paidSalesInvoices.length > 0 && (
                      <div className="bg-white border border-[#94a3b8] p-2.5 space-y-1.5">
                        <h3 className="text-xs font-bold text-[#0b3c75] flex items-center gap-1.5 border-b border-[#e2e8f0] pb-1">
                          <Receipt className="w-3.5 h-3.5" />
                          <span>
                            Facturas de Ventas / Equipos Canceladas ({rep.paidSalesInvoices.length})
                          </span>
                        </h3>
                        <div className="overflow-x-auto max-h-[180px] overflow-y-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[#dce6f2] text-[#0b3c75] border-b border-[#94a3b8]">
                                <th className="p-1.5 font-bold">Fecha</th>
                                <th className="p-1.5 font-bold">Factura</th>
                                <th className="p-1.5 font-bold">Artículos / Equipos</th>
                                <th className="p-1.5 font-bold text-right">Total USD</th>
                                <th className="p-1.5 font-bold text-right">Total Bs.</th>
                                <th className="p-1.5 font-bold">Vendedor</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e2e8f0]">
                              {rep.paidSalesInvoices.map((s) => (
                                <tr key={s.id} className="hover:bg-[#f8fafc]">
                                  <td className="p-1.5 font-mono text-[10px]">
                                    {(s.date || '').slice(0, 16).replace('T', ' ')}
                                  </td>
                                  <td className="p-1.5 font-mono font-bold text-[#0b3c75]">
                                    {s.invoiceNumber}
                                  </td>
                                  <td className="p-1.5 text-[10px] text-slate-700">
                                    {s.items.map((it) => `${it.quantity}× ${it.productName}`).join(', ')}
                                  </td>
                                  <td className="p-1.5 text-right font-mono font-bold text-[#15803d]">
                                    ${s.totalUSD.toFixed(2)}
                                  </td>
                                  <td className="p-1.5 text-right font-mono text-slate-700">
                                    Bs. {s.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                                  </td>
                                  <td className="p-1.5 text-[10px] text-slate-600">{s.sellerName}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          SUBTAB: GESTIÓN Y ELIMINACIÓN DE PAGOS (PAGADOS, ADELANTADOS Y PENDIENTES)
         ============================================================ */}
      {subTab === 'gestion_pagos' && (() => {
        const visibleIds = mgmtFilteredPayments.map((p) => p.id);
        const visibleSelectedIds = visibleIds.filter((id) => selectedPaymentIds.includes(id));
        const allVisibleSelected =
          visibleIds.length > 0 && visibleSelectedIds.length === visibleIds.length;

        const toggleAllVisible = () => {
          if (allVisibleSelected) {
            const visibleSet = new Set(visibleIds);
            setSelectedPaymentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
          } else {
            setSelectedPaymentIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
          }
        };

        const toggleSinglePayment = (id: string) => {
          setSelectedPaymentIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          );
        };

        return (
          <div className="bg-[#ece9d8] border border-[#94a3b8] p-3 space-y-3 text-xs">
            {/* ENCABEZADO DE GESTIÓN DE PAGOS */}
            <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-[#c8c3b4] pb-2.5">
              <div>
                <h2 className="text-sm font-extrabold text-[#0b3c75] flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-[#0b3c75]" />
                  <span>Pagos de Internet (Pagados, Adelantados y Pendientes)</span>
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Consulte los pagos registrados por categoría o elimine recibos individuales en caso de error. Al eliminar un pago, el estado del cliente se actualiza automáticamente sin borrar su ficha del directorio.
                </p>
              </div>
            </div>

            {/* PESTAÑAS DE FILTRO: TODOS / PAGADOS / ADELANTADOS / PENDIENTES */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMgmtCategory('all')}
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 ${
                    mgmtCategory === 'all' ? 'tpv-btn-active' : 'tpv-btn-bevel text-slate-800'
                  }`}
                >
                  <span>Todos</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-900">
                    {paymentCategories.all.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMgmtCategory('pagados')}
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 ${
                    mgmtCategory === 'pagados' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#166534]'
                  }`}
                >
                  <span>Pagados</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#bbf7d0] text-[#166534] border border-[#86efac]">
                    {paymentCategories.paid.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMgmtCategory('adelantados')}
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 ${
                    mgmtCategory === 'adelantados' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#0f766e]'
                  }`}
                >
                  <span>Adelantados</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4]">
                    {paymentCategories.advances.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMgmtCategory('pendientes')}
                  className={`px-2.5 py-1 font-bold cursor-pointer flex items-center gap-1.5 ${
                    mgmtCategory === 'pendientes' ? 'tpv-btn-active' : 'tpv-btn-bevel text-[#9a3412]'
                  }`}
                >
                  <span>Pendientes / Abonos</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#fed7aa] text-[#9a3412] border border-[#fdba74]">
                    {paymentCategories.pending.length}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#0369a1] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={mgmtSearch}
                    onChange={(e) => setMgmtSearch(e.target.value)}
                    placeholder="Buscar cliente, cédula, contrato o recibo..."
                    className={`pl-7 pr-2.5 py-1 text-xs w-60 ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <select
                  value={mgmtMonthFilter}
                  onChange={(e) => setMgmtMonthFilter(e.target.value)}
                  className={`px-2 py-1 text-xs font-bold ${EDITABLE_INPUT_CLASS}`}
                >
                  <option value="ALL">Todos los meses</option>
                  {mgmtAvailableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthLabel(ym, false)} ({ym})
                    </option>
                  ))}
                </select>
                {visibleSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setBulkDeleteTarget({
                        title: `Eliminar ${visibleSelectedIds.length} registro(s) seleccionado(s)`,
                        description:
                          'Se eliminarán los pagos seleccionados y se actualizará el estado de servicio de cada cliente afectado.',
                        paymentIds: visibleSelectedIds,
                      })
                    }
                    className="px-2.5 py-1 font-bold bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-[#991b1b] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar Seleccionados ({visibleSelectedIds.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* AVISO DE CLIENTES ACTIVOS SIN RECIBO (LEGACY lastPaidMonth) */}
            {paymentCategories.legacyActiveOnlyCustomers.length > 0 && (
              <div className="p-2.5 bg-[#fef9c3] border border-[#ca8a04] flex flex-wrap items-center justify-between gap-2 text-xs text-[#854d0e]">
                <div>
                  <strong>
                    {paymentCategories.legacyActiveOnlyCustomers.length} cliente(s) marcados como ACTIVO sin recibo asociado
                  </strong>{' '}
                  ({paymentCategories.legacyActiveOnlyCustomers.map((c) => c.name).slice(0, 4).join(', ')}
                  {paymentCategories.legacyActiveOnlyCustomers.length > 4 ? '…' : ''}).
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBulkDeleteTarget({
                      title: `Reiniciar estado de ${paymentCategories.legacyActiveOnlyCustomers.length} cliente(s) activos sin recibo`,
                      description:
                        'Se limpiará la marca de último mes pagado de estos clientes para que vuelvan a estado pendiente/cortado según corresponda.',
                      paymentIds: [],
                      customerIdsToReset: paymentCategories.legacyActiveOnlyCustomers.map((c) => c.id),
                    })
                  }
                  className="px-2.5 py-1 font-bold bg-[#dc2626] text-white cursor-pointer"
                >
                  Limpiar Estado Pagado
                </button>
              </div>
            )}

            {/* TABLA UNIFICADA DE PAGOS */}
            <div className="bg-white border border-[#94a3b8] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#dce6f2] border-b border-[#94a3b8] text-[#0b3c75] text-[11px]">
                    <th className="p-2 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllVisible}
                        aria-label="Seleccionar todos los registros visibles"
                        className="cursor-pointer"
                      />
                    </th>
                    <th className="p-2 font-bold">Recibo / Fecha</th>
                    <th className="p-2 font-bold">Cliente / Cédula</th>
                    <th className="p-2 font-bold">Contrato / Mes</th>
                    <th className="p-2 font-bold">Estado</th>
                    <th className="p-2 font-bold text-right">Pagado</th>
                    <th className="p-2 font-bold text-right">Pendiente</th>
                    <th className="p-2 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {mgmtFilteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500 font-semibold">
                        No hay registros de pagos en esta categoría.
                      </td>
                    </tr>
                  ) : (
                    mgmtFilteredPayments.map((p) => {
                      const isPend = p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01;
                      const isAdv =
                        p.status === 'PAGADO' &&
                        (Boolean(p.isAdvancePayment) ||
                          Boolean(p.billingMonth && p.billingMonth > currentMonthStr));
                      const isChecked = selectedPaymentIds.includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={isChecked ? 'bg-[#fef2f2]' : 'hover:bg-[#f8fafc]'}
                        >
                          <td className="p-2 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSinglePayment(p.id)}
                              aria-label={`Seleccionar recibo ${p.receiptNumber}`}
                              className="cursor-pointer"
                            />
                          </td>
                          <td className="p-2 font-mono">
                            <div className="font-bold text-[#0b3c75]">{p.receiptNumber}</div>
                            <div className="text-[10px] text-slate-500">
                              {(p.date || p.createdAt || '').slice(0, 16).replace('T', ' ')}
                            </div>
                          </td>
                          <td className="p-2">
                            <div className="font-bold text-slate-900">{p.customerName}</div>
                            <div className="font-mono text-[10px] text-slate-600">
                              {p.customerIdDoc}
                              {p.customerPhone ? ` · ${p.customerPhone}` : ''}
                            </div>
                          </td>
                          <td className="p-2 font-mono">
                            <div className="font-bold text-slate-800">{p.contractNumber || '—'}</div>
                            <div className="text-[10px] text-slate-600">
                              {formatMonthLabel(p.billingMonth, true)} ({p.billingMonth})
                            </div>
                          </td>
                          <td className="p-2">
                            {isPend ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#fed7aa] text-[#9a3412] border border-[#fdba74]">
                                PENDIENTE / ABONO
                              </span>
                            ) : isAdv ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4]">
                                ADELANTADO ($)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac]">
                                PAGADO
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-[#15803d]">
                            <div>${(p.paidUSD || 0).toFixed(2)}</div>
                            {p.paidBs > 0 && (
                              <div className="text-[10px] text-slate-500 font-normal">
                                Bs. {p.paidBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            )}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-[#b91c1c]">
                            {isPend ? `$${p.remainingUSD.toFixed(2)}` : '—'}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setReceiptModalPayment(p)}
                                className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#0b3c75] cursor-pointer"
                              >
                                Ticket
                              </button>
                              <button
                                type="button"
                                onClick={() => setPaymentToDelete(p)}
                                className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer"
                                title="Eliminar este pago"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ============================================================
          REPORTE POR FECHAS: PAGADOS, POR PAGAR Y ADELANTADOS
          (HOY / MES EN CURSO / RANGO FECHA INICIO -> FECHA FIN)
         ============================================================ */}
      {subTab === 'reporte_fechas' && (() => {
        const rep = dateRangeReport;
        const periodLabel =
          rep.rangeFrom === rep.rangeTo
            ? `Día ${formatDateShortEs(rep.rangeFrom)}`
            : `Del ${formatDateShortEs(rep.rangeFrom)} al ${formatDateShortEs(rep.rangeTo)}`;

        const formatMethodsSummary = (p: InternetPayment): string => {
          if (p.isAgreementOffset) {
            const val = Number(p.agreementOffsetUSD ?? p.totalDueUSD ?? 0);
            return `CONVENIO · Rebaja $${val.toFixed(2)} (Sin factura)`;
          }
          const sp = p.splitPayment;
          const parts: string[] = [];
          if ((sp?.usdCash || 0) > 0) parts.push(`$ Efec. ${sp.usdCash.toFixed(2)}`);
          if ((sp?.usdZelle || 0) > 0) parts.push(`Zelle $${sp.usdZelle.toFixed(2)}`);
          if ((sp?.usdUsdt || 0) > 0) parts.push(`USDT $${sp.usdUsdt.toFixed(2)}`);
          if ((sp?.bsCash || 0) > 0) parts.push(`Bs Efec. ${sp.bsCash.toFixed(2)}`);
          if ((sp?.bsTransfer || 0) > 0) parts.push(`Transf/PM Bs ${sp.bsTransfer.toFixed(2)}`);
          if ((sp?.bsPos || 0) > 0) parts.push(`POS Bs ${sp.bsPos.toFixed(2)}`);
          return parts.length > 0 ? parts.join(' + ') : 'Registrado';
        };

        const findCustomerForPayment = (p: InternetPayment): CustomerRecord | undefined => {
          const normDoc = (p.customerIdDoc || '').trim().toUpperCase();
          return customers.find(
            (c) =>
              c.id === p.customerId ||
              (normDoc && (c.idDoc || '').trim().toUpperCase() === normDoc)
          );
        };

        const handleExportDateReportCsv = () => {
          const rangeSlug = `${rep.rangeFrom}_a_${rep.rangeTo}`;
          if (dateReportTab === 'pagados') {
            exportCsv(
              `pagos_internet_pagados_${rangeSlug}`,
              [
                'Fecha Pago',
                'Recibo',
                'Cliente',
                'Cédula / RIF',
                'Teléfono',
                'Contrato',
                'Mes Facturado',
                'Métodos de Pago',
                'Total Pagado USD',
                'Total Pagado Bs',
                'Cajero',
              ],
              rep.filteredPaidPayments.map((p) => [
                getPaymentDateYmd(p),
                p.receiptNumber,
                p.customerName,
                p.customerIdDoc,
                p.customerPhone || '',
                p.contractNumber || '',
                p.billingMonth,
                formatMethodsSummary(p),
                (p.paidUSD || 0).toFixed(2),
                (p.paidBs || 0).toFixed(2),
                p.operatorName || '',
              ])
            );
          } else if (dateReportTab === 'adelantados') {
            exportCsv(
              `pagos_internet_adelantados_${rangeSlug}`,
              [
                'Fecha Pago',
                'Recibo',
                'Cliente',
                'Cédula / RIF',
                'Teléfono',
                'Contrato',
                'Mes Adelantado',
                'Métodos de Pago',
                'Total Pagado USD',
                'Total Pagado Bs',
                'Cajero',
              ],
              rep.filteredAdvancePayments.map((p) => [
                getPaymentDateYmd(p),
                p.receiptNumber,
                p.customerName,
                p.customerIdDoc,
                p.customerPhone || '',
                p.contractNumber || '',
                p.billingMonth,
                formatMethodsSummary(p),
                (p.paidUSD || 0).toFixed(2),
                (p.paidBs || 0).toFixed(2),
                p.operatorName || '',
              ])
            );
          } else {
            exportCsv(
              `pagos_internet_por_pagar_${rep.targetMonth}_${rangeSlug}`,
              [
                'Cliente',
                'Cédula / RIF',
                'Teléfono',
                'Plan',
                'Contratos Pendientes',
                'Estado',
                'Mes Evaluado',
                'Saldo Abono Pendiente USD',
                'Saldo Abono Pendiente Bs',
              ],
              rep.filteredPendingRows.map((row) => [
                row.customer.name,
                row.customer.idDoc,
                row.customer.phone || '',
                row.planName,
                row.pendingContracts.join(' / '),
                row.statusKind === 'ABONO'
                  ? 'ABONO PENDIENTE'
                  : row.statusKind === 'CORTADO'
                  ? 'CORTADO'
                  : 'PENDIENTE',
                rep.targetMonth,
                row.openCreditRemainingUSD.toFixed(2),
                row.openCreditRemainingBs.toFixed(2),
              ])
            );
          }
        };

        return (
          <div className="space-y-3 text-xs">
            {/* PANEL DE FILTROS DE FECHA: HOY / MES EN CURSO / FECHA INICIO - FECHA FIN */}
            <div className="bg-[#ece9d8] border border-[#94a3b8] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8c3b4] pb-2.5">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0b3c75] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" />
                    <span>Reporte de Pagos de Internet por Fecha</span>
                  </h2>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Período consultado:{' '}
                    <strong className="text-[#0b3c75]">{periodLabel}</strong>
                    {' · '}
                    Mes de referencia para Por Pagar:{' '}
                    <strong className="text-[#0b3c75]">
                      {formatMonthLabel(rep.targetMonth, false)}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyDateReportPreset('hoy')}
                    className={`px-3 py-1.5 font-bold cursor-pointer whitespace-nowrap ${
                      dateReportPreset === 'hoy'
                        ? 'tpv-btn-active'
                        : 'tpv-btn-bevel text-slate-800'
                    }`}
                  >
                    Hoy ({formatDateShortEs(todayStr)})
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDateReportPreset('mes_actual')}
                    className={`px-3 py-1.5 font-bold cursor-pointer whitespace-nowrap ${
                      dateReportPreset === 'mes_actual'
                        ? 'tpv-btn-active'
                        : 'tpv-btn-bevel text-slate-800'
                    }`}
                  >
                    Mes en Curso ({formatMonthLabel(currentMonthStr, true)})
                  </button>
                  <button
                    type="button"
                    onClick={handleExportDateReportCsv}
                    className="tpv-btn-bevel px-3 py-1.5 font-bold text-[#0b3c75] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Exportar la tabla visible a Excel/CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV</span>
                  </button>
                </div>
              </div>

              {/* SELECTORES DE FECHA INICIO / FIN + BUSCADOR */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Fecha Inicio (Desde)
                  </label>
                  <input
                    type="date"
                    value={dateReportFrom}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDateReportFrom(val);
                      if (val === todayStr && dateReportTo === todayStr) {
                        setDateReportPreset('hoy');
                      } else if (
                        val === currentMonthStartStr &&
                        dateReportTo === currentMonthEndStr
                      ) {
                        setDateReportPreset('mes_actual');
                      } else {
                        setDateReportPreset('personalizado');
                      }
                    }}
                    className={`w-full px-2.5 py-1.5 font-mono font-bold text-xs ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Fecha Fin (Hasta)
                  </label>
                  <input
                    type="date"
                    value={dateReportTo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDateReportTo(val);
                      if (dateReportFrom === todayStr && val === todayStr) {
                        setDateReportPreset('hoy');
                      } else if (
                        dateReportFrom === currentMonthStartStr &&
                        val === currentMonthEndStr
                      ) {
                        setDateReportPreset('mes_actual');
                      } else {
                        setDateReportPreset('personalizado');
                      }
                    }}
                    className={`w-full px-2.5 py-1.5 font-mono font-bold text-xs ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Filtrar por cliente, cédula, contrato o recibo
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={dateReportSearch}
                      onChange={(e) => setDateReportSearch(e.target.value)}
                      placeholder="Buscar nombre, cédula, teléfono, contrato o N° recibo..."
                      className={`w-full pl-8 pr-7 py-1.5 text-xs ${EDITABLE_INPUT_CLASS}`}
                    />
                    {dateReportSearch && (
                      <button
                        type="button"
                        onClick={() => setDateReportSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3 TARJETAS PRINCIPALES: PAGADOS / POR PAGAR / ADELANTADOS (CLIC PARA VER DETALLE) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* 1. PAGADOS */}
              <button
                type="button"
                onClick={() => setDateReportTab('pagados')}
                className={`text-left p-3.5 border-2 transition cursor-pointer ${
                  dateReportTab === 'pagados'
                    ? 'bg-[#dcfce7] border-[#15803d] shadow-sm'
                    : 'bg-white border-[#86efac] hover:bg-[#f0fdf4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#166534] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pagados en el Período</span>
                  </span>
                  {dateReportTab === 'pagados' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#15803d] text-white">
                      Viendo
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-[#14532d]">
                    {rep.paidUniqueCustomersCount}
                  </span>
                  <span className="text-xs font-bold text-[#166534]">
                    {rep.paidUniqueCustomersCount === 1 ? 'cliente' : 'clientes'}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono">
                    ({rep.paidPayments.length}{' '}
                    {rep.paidPayments.length === 1 ? 'recibo' : 'recibos'})
                  </span>
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-[#86efac] flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-[#166534]">
                  <span>
                    Total: <strong>${rep.paidTotalUSD.toFixed(2)}</strong>
                  </span>
                  <span>
                    Bs. <strong>{rep.paidTotalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  </span>
                </div>
              </button>

              {/* 2. POR PAGAR */}
              <button
                type="button"
                onClick={() => setDateReportTab('por_pagar')}
                className={`text-left p-3.5 border-2 transition cursor-pointer ${
                  dateReportTab === 'por_pagar'
                    ? 'bg-[#fef3c7] border-[#d97706] shadow-sm'
                    : 'bg-white border-[#fcd34d] hover:bg-[#fffbeb]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#92400e] flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    <span>Por Pagar ({formatMonthLabel(rep.targetMonth, true)})</span>
                  </span>
                  {dateReportTab === 'por_pagar' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#d97706] text-white">
                      Viendo
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-[#78350f]">
                    {rep.pendingRows.length}
                  </span>
                  <span className="text-xs font-bold text-[#92400e]">
                    {rep.pendingRows.length === 1 ? 'cliente' : 'clientes'}
                  </span>
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-[#fcd34d] flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#92400e]">
                  <span>
                    Pendientes: <strong>{rep.pendingOnlyCount}</strong>
                  </span>
                  <span>·</span>
                  <span className="text-[#b91c1c]">
                    Cortados: <strong>{rep.cutOnlyCount}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Abonos: <strong>{rep.abonoCount}</strong>
                  </span>
                </div>
              </button>

              {/* 3. ADELANTADOS */}
              <button
                type="button"
                onClick={() => setDateReportTab('adelantados')}
                className={`text-left p-3.5 border-2 transition cursor-pointer ${
                  dateReportTab === 'adelantados'
                    ? 'bg-[#ccfbf1] border-[#0f766e] shadow-sm'
                    : 'bg-white border-[#5eead4] hover:bg-[#f0fdfa]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0f766e] flex items-center gap-1.5">
                    <FastForward className="w-4 h-4" />
                    <span>Adelantados en el Período</span>
                  </span>
                  {dateReportTab === 'adelantados' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#0f766e] text-white">
                      Viendo
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-[#115e59]">
                    {rep.advanceUniqueCustomersCount}
                  </span>
                  <span className="text-xs font-bold text-[#0f766e]">
                    {rep.advanceUniqueCustomersCount === 1 ? 'cliente' : 'clientes'}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono">
                    ({rep.advancePayments.length}{' '}
                    {rep.advancePayments.length === 1 ? 'mes' : 'meses'})
                  </span>
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-[#5eead4] flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-[#0f766e]">
                  <span>
                    Total: <strong>${rep.advanceTotalUSD.toFixed(2)}</strong>
                  </span>
                  <span>
                    Bs. <strong>{rep.advanceTotalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  </span>
                </div>
              </button>
            </div>

            {/* BARRA RESUMEN DE CAJA RECAUDADA EN EL PERÍODO (PAGADOS + ADELANTADOS + ABONOS) */}
            <div className="bg-white border border-[#94a3b8] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[11px] font-extrabold uppercase text-[#0b3c75] flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Total Recaudado ({rep.totalReceiptsInRange} mov.):</span>
                </span>
                <span className="font-mono tabular-nums text-xs font-extrabold text-[#15803d]">
                  ${rep.methodTotals.totalUSD.toFixed(2)} USD
                </span>
                <span className="text-slate-400">|</span>
                <span className="font-mono tabular-nums text-xs font-extrabold text-[#0b3c75]">
                  Bs. {rep.methodTotals.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums text-slate-700">
                <span>$ Efec: <strong>${rep.methodTotals.usdCash.toFixed(2)}</strong></span>
                <span>Zelle: <strong>${rep.methodTotals.usdZelle.toFixed(2)}</strong></span>
                <span>USDT: <strong>${rep.methodTotals.usdUsdt.toFixed(2)}</strong></span>
                <span>Bs Efec: <strong>{rep.methodTotals.bsCash.toFixed(2)}</strong></span>
                <span>Transf/PM: <strong>{rep.methodTotals.bsTransfer.toFixed(2)}</strong></span>
                <span>POS: <strong>{rep.methodTotals.bsPos.toFixed(2)}</strong></span>
              </div>
            </div>

            {/* TABLA DETALLADA SEGÚN TARJETA SELECCIONADA */}
            {dateReportTab === 'pagados' && (
              <div className="bg-white border border-[#94a3b8] overflow-x-auto">
                <div className="px-3 py-2 bg-[#dcfce7] border-b border-[#86efac] flex items-center justify-between text-xs font-bold text-[#166534]">
                  <span>
                    Detalle de Pagados ({rep.filteredPaidPayments.length}{' '}
                    {rep.filteredPaidPayments.length === 1 ? 'recibo' : 'recibos'}) — {periodLabel}
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#dce6f2] border-b border-[#94a3b8] text-[#0b3c75] text-[11px]">
                      <th className="p-2 font-bold">Fecha / Recibo</th>
                      <th className="p-2 font-bold">Cliente / Cédula</th>
                      <th className="p-2 font-bold">Contrato / Mes</th>
                      <th className="p-2 font-bold">Forma de Pago</th>
                      <th className="p-2 font-bold text-right">Pagado USD</th>
                      <th className="p-2 font-bold text-right">Pagado Bs.</th>
                      <th className="p-2 font-bold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {rep.filteredPaidPayments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-500 font-semibold">
                          No hay pagos de mensualidad registrados en el período seleccionado ({periodLabel}).
                        </td>
                      </tr>
                    ) : (
                      rep.filteredPaidPayments.map((p) => {
                        const cust = findCustomerForPayment(p);
                        return (
                          <tr key={p.id} className="hover:bg-[#f8fafc]">
                            <td className="p-2 font-mono whitespace-nowrap">
                              <div className="font-bold text-[#0b3c75]">
                                {formatDateShortEs(getPaymentDateYmd(p))}
                              </div>
                              <div className="text-[10px] text-slate-500">{p.receiptNumber}</div>
                            </td>
                            <td className="p-2">
                              <div className="font-bold text-slate-900">{p.customerName}</div>
                              <div className="font-mono text-[10px] text-slate-600">
                                {p.customerIdDoc}
                                {p.customerPhone ? ` · ${p.customerPhone}` : ''}
                              </div>
                            </td>
                            <td className="p-2 font-mono whitespace-nowrap">
                              <div className="font-bold text-slate-800">{p.contractNumber || '—'}</div>
                              <div className="text-[10px] text-slate-600">
                                {formatMonthLabel(p.billingMonth, true)}
                              </div>
                            </td>
                            <td className="p-2 text-[11px] text-slate-700">
                              {p.isAgreementOffset ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#eef2ff] text-[#312e81] border border-[#6366f1] font-bold text-[10px]">
                                  <Handshake className="w-3 h-3" />
                                  <span>
                                    CONVENIO (Rebaja ${(p.agreementOffsetUSD ?? p.totalDueUSD).toFixed(2)})
                                  </span>
                                </span>
                              ) : (
                                formatMethodsSummary(p)
                              )}
                            </td>
                            <td className="p-2 text-right font-mono tabular-nums font-bold text-[#15803d] whitespace-nowrap">
                              {p.isAgreementOffset ? (
                                <span className="text-[#4338ca]">$0.00 (Canje)</span>
                              ) : (
                                `$${(p.paidUSD || 0).toFixed(2)}`
                              )}
                            </td>
                            <td className="p-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              Bs. {(p.paidBs || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="p-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setReceiptModalPayment(p)}
                                  className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                                  title="Ver o imprimir recibo"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>Ticket</span>
                                </button>
                                {cust && (
                                  <button
                                    type="button"
                                    onClick={() => openCustomerStatusView(cust)}
                                    className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                                    title="Ver estado del cliente"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Estado</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {dateReportTab === 'por_pagar' && (
              <div className="bg-white border border-[#94a3b8] overflow-x-auto">
                <div className="px-3 py-2 bg-[#fef3c7] border-b border-[#fcd34d] flex items-center justify-between text-xs font-bold text-[#92400e]">
                  <span>
                    Clientes Por Pagar ({rep.filteredPendingRows.length}) — Mes evaluado:{' '}
                    {formatMonthLabel(rep.targetMonth, false)}
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#dce6f2] border-b border-[#94a3b8] text-[#0b3c75] text-[11px]">
                      <th className="p-2 font-bold">Cliente / Cédula</th>
                      <th className="p-2 font-bold">Teléfono</th>
                      <th className="p-2 font-bold">Contrato(s) Pendiente(s)</th>
                      <th className="p-2 font-bold">Estado</th>
                      <th className="p-2 font-bold text-right">Saldo Abono Pend.</th>
                      <th className="p-2 font-bold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {rep.filteredPendingRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-[#15803d] font-bold">
                          ¡Excelente! No hay clientes pendientes por pagar para {formatMonthLabel(rep.targetMonth, false)}.
                        </td>
                      </tr>
                    ) : (
                      rep.filteredPendingRows.map((row) => (
                        <tr key={row.customer.id} className="hover:bg-[#f8fafc]">
                          <td className="p-2">
                            <div className="font-bold text-slate-900">{row.customer.name}</div>
                            <div className="font-mono text-[10px] text-slate-600">
                              {row.customer.idDoc} · {row.planName}
                            </div>
                          </td>
                          <td className="p-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {row.customer.phone || '—'}
                          </td>
                          <td className="p-2 font-mono text-[11px] text-slate-800">
                            {row.pendingContracts.length > 0
                              ? row.pendingContracts.join(', ')
                              : 'Solo abono pendiente'}
                          </td>
                          <td className="p-2 whitespace-nowrap">
                            {row.statusKind === 'ABONO' ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#fed7aa] text-[#9a3412] border border-[#fdba74]">
                                ABONO PENDIENTE
                              </span>
                            ) : row.statusKind === 'CORTADO' ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#fee2e2] text-[#991b1b] border border-[#fca5a5]">
                                CORTADO
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#fef9c3] text-[#854d0e] border border-[#fde047]">
                                PENDIENTE
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-right font-mono tabular-nums whitespace-nowrap">
                            {row.openCreditRemainingUSD > 0.01 ? (
                              <div className="font-bold text-[#9a3412]">
                                ${row.openCreditRemainingUSD.toFixed(2)}
                                <div className="text-[10px] font-normal text-slate-600">
                                  Bs. {row.openCreditRemainingBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-600">Mensualidad completa</span>
                            )}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectCustomer(row.customer);
                                  setSubTab('pago');
                                }}
                                className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                Cobrar
                              </button>
                              <button
                                type="button"
                                onClick={() => openCustomerStatusView(row.customer)}
                                className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Estado</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {dateReportTab === 'adelantados' && (
              <div className="bg-white border border-[#94a3b8] overflow-x-auto">
                <div className="px-3 py-2 bg-[#ccfbf1] border-b border-[#5eead4] flex items-center justify-between text-xs font-bold text-[#0f766e]">
                  <span>
                    Detalle de Pagos Adelantados ({rep.filteredAdvancePayments.length}{' '}
                    {rep.filteredAdvancePayments.length === 1 ? 'mes' : 'meses'}) — {periodLabel}
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#dce6f2] border-b border-[#94a3b8] text-[#0b3c75] text-[11px]">
                      <th className="p-2 font-bold">Fecha / Recibo</th>
                      <th className="p-2 font-bold">Cliente / Cédula</th>
                      <th className="p-2 font-bold">Contrato</th>
                      <th className="p-2 font-bold">Mes Adelantado</th>
                      <th className="p-2 font-bold">Forma de Pago</th>
                      <th className="p-2 font-bold text-right">Monto USD</th>
                      <th className="p-2 font-bold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {rep.filteredAdvancePayments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-500 font-semibold">
                          No hay pagos adelantados registrados en el período seleccionado ({periodLabel}).
                        </td>
                      </tr>
                    ) : (
                      rep.filteredAdvancePayments.map((p) => {
                        const cust = findCustomerForPayment(p);
                        return (
                          <tr key={p.id} className="hover:bg-[#f8fafc]">
                            <td className="p-2 font-mono whitespace-nowrap">
                              <div className="font-bold text-[#0f766e]">
                                {formatDateShortEs(getPaymentDateYmd(p))}
                              </div>
                              <div className="text-[10px] text-slate-500">{p.receiptNumber}</div>
                            </td>
                            <td className="p-2">
                              <div className="font-bold text-slate-900">{p.customerName}</div>
                              <div className="font-mono text-[10px] text-slate-600">
                                {p.customerIdDoc}
                                {p.customerPhone ? ` · ${p.customerPhone}` : ''}
                              </div>
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                              {p.contractNumber || '—'}
                            </td>
                            <td className="p-2 whitespace-nowrap">
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4] font-mono">
                                {formatMonthLabel(p.billingMonth, false)}
                              </span>
                            </td>
                            <td className="p-2 text-[11px] text-slate-700">
                              {formatMethodsSummary(p)}
                            </td>
                            <td className="p-2 text-right font-mono tabular-nums font-bold text-[#0f766e] whitespace-nowrap">
                              ${(p.paidUSD || 0).toFixed(2)}
                            </td>
                            <td className="p-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setReceiptModalPayment(p)}
                                  className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                                  title="Ver o imprimir recibo"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>Ticket</span>
                                </button>
                                {cust && (
                                  <button
                                    type="button"
                                    onClick={() => openCustomerStatusView(cust)}
                                    className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                                    title="Ver estado del cliente"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Estado</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* ============================================================
          SUBTAB 2: PLANES DE INTERNET SUSCRITOS
         ============================================================ */}
      {subTab === 'planes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <form
            onSubmit={handleSavePlan}
            className="lg:col-span-5 bg-[#ece9d8] border border-[#94a3b8] p-3.5 space-y-2.5 text-xs"
          >
            <h2 className="text-sm font-bold text-[#0b3c75] border-b border-[#c8c3b4] pb-1.5">
              {editingPlanId ? 'Modificar Plan de Internet' : 'Agregar Nuevo Plan de Internet'}
            </h2>

            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                Nombre del Plan <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={planNameInput}
                onChange={(e) => setPlanNameInput(e.target.value)}
                placeholder="Ej. Plan Fibra Hogar 50 Mbps"
                className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Velocidad
                </label>
                <input
                  type="text"
                  value={planSpeedInput}
                  onChange={(e) => setPlanSpeedInput(e.target.value)}
                  placeholder="Ej. 50 Mbps"
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Base USD ($) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={planPriceInput}
                  onChange={(e) => setPlanPriceInput(sanitizeDecimalInput(e.target.value))}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono font-bold text-[#0b3c75]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  IVA (%)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={planTaxInput}
                  onChange={(e) => setPlanTaxInput(sanitizeDecimalInput(e.target.value))}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="p-2 bg-white border border-[#cbd5e1] flex items-center justify-between text-[11px]">
              <span>Total a Pagar en Bs. (IVA incl. al BCV):</span>
              <strong className="font-mono text-[#15803d]">
                Bs.{' '}
                {round2(
                  round2(parseAmount(planPriceInput) * (1 + parseAmount(planTaxInput) / 100)) *
                    exchangeRate
                ).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                <span className="text-[#0b3c75]">
                  (Ref. $
                  {round2(
                    parseAmount(planPriceInput) * (1 + parseAmount(planTaxInput) / 100)
                  ).toFixed(2)}{' '}
                  USD)
                </span>
              </strong>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                Descripción
              </label>
              <input
                type="text"
                value={planDescInput}
                onChange={(e) => setPlanDescInput(e.target.value)}
                placeholder="Detalles del plan..."
                className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs"
              />
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={planIsDefault}
                onChange={(e) => setPlanIsDefault(e.target.checked)}
                className="w-4 h-4 accent-[#0b3c75]"
              />
              <span>Establecer como Plan por Defecto</span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              {editingPlanId && (
                <button
                  type="button"
                  onClick={resetPlanForm}
                  className="tpv-btn-bevel px-3 py-1 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={isSavingPlan}
                className="tpv-btn-primary px-4 py-1.5 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingPlanId ? 'Guardar Cambios' : 'Agregar Plan'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#94a3b8] overflow-hidden">
            <div className="bg-[#f1f0ea] px-3 py-2 border-b border-[#cbd5e1] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0b3c75] uppercase">
                Planes de Internet Registrados ({availablePlans.length})
              </span>
              <span className="text-[11px] text-slate-600">
                BCV Actual: {exchangeRate.toFixed(2)} Bs/$
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#ece9d8] border-b border-[#94a3b8]">
                    <th className="py-2 px-3">Plan</th>
                    <th className="py-2 px-3 text-right">Base ($)</th>
                    <th className="py-2 px-3 text-right">IVA</th>
                    <th className="py-2 px-3 text-right">Total Bs. (BCV)</th>
                    <th className="py-2 px-3 text-right">Ref. ($)</th>
                    <th className="py-2 px-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {availablePlans.map((pl) => {
                    const tot = round2(pl.priceUSD * (1 + (pl.taxRate ?? 0.16)));
                    const totBs = round2(tot * exchangeRate);
                    return (
                      <tr key={pl.id} className="tpv-row-yellow">
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{pl.name}</span>
                            {pl.isDefault && (
                              <span className="px-1.5 py-0.2 text-[9px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac]">
                                POR DEFECTO
                              </span>
                            )}
                          </div>
                          {(pl.speedMbps || pl.description) && (
                            <p className="text-[11px] text-slate-600">
                              {pl.speedMbps ? `${pl.speedMbps} · ` : ''}
                              {pl.description}
                            </p>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">${pl.priceUSD.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {((pl.taxRate ?? 0.16) * 100).toFixed(0)}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#15803d]">
                          Bs. {totBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#0b3c75]">
                          ${tot.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditPlan(pl)}
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3 inline mr-0.5" />
                              Editar
                            </button>
                            {pl.id !== DEFAULT_INTERNET_PLAN.id && (
                              <button
                                type="button"
                                onClick={() => setPlanToDelete(pl)}
                                className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#b91c1c] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3 inline" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          SUBTAB 3: REPORTE DE CLIENTES PAGADOS
         ============================================================ */}
      {subTab === 'pagados' && (
        <div className="space-y-3">
          <div className="bg-[#ece9d8] border border-[#94a3b8] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#0b3c75] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Mes Facturado:
              </span>
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="bg-[#fefce8] border border-[#94a3b8] px-2 py-1 font-mono font-bold"
              />
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Filtrar cliente, cédula, contrato o recibo..."
                className="bg-white border border-[#94a3b8] px-2.5 py-1 min-w-[230px]"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `clientes_pagados_${reportMonth}`,
                  ['Recibo', 'Fecha', 'Cliente', 'Cédula', 'Contrato', 'Plan', 'Total USD', 'Total Bs', '$ Efec', 'Zelle', 'USDT', 'Bs Efec', 'Bs Transf', 'Bs POS'],
                  subscribersClassified.paidPaymentsForMonth.map((p) => [
                    p.receiptNumber,
                    p.date.slice(0, 10),
                    p.customerName,
                    p.customerIdDoc,
                    p.contractNumber,
                    p.planName,
                    p.paidUSD.toFixed(2),
                    p.paidBs.toFixed(2),
                    (p.splitPayment?.usdCash || 0).toFixed(2),
                    (p.splitPayment?.usdZelle || 0).toFixed(2),
                    (p.splitPayment?.usdUsdt || 0).toFixed(2),
                    (p.splitPayment?.bsCash || 0).toFixed(2),
                    (p.splitPayment?.bsTransfer || 0).toFixed(2),
                    (p.splitPayment?.bsPos || 0).toFixed(2),
                  ])
                )
              }
              className="tpv-btn-bevel px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#15803d]" />
              <span>Exportar CSV</span>
            </button>
          </div>

          {/* RESUMEN POR LOS 6 MÉTODOS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">$ Efectivo</p>
              <p className="font-mono font-bold text-[#15803d]">${paidMethodTotals.usdCash.toFixed(2)}</p>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">$ Zelle</p>
              <p className="font-mono font-bold text-[#0b3c75]">${paidMethodTotals.usdZelle.toFixed(2)}</p>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">$ USDT</p>
              <p className="font-mono font-bold text-[#0f766e]">${paidMethodTotals.usdUsdt.toFixed(2)}</p>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">Bs. Efectivo</p>
              <p className="font-mono font-bold text-slate-800">
                Bs. {paidMethodTotals.bsCash.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">Bs. Transferencia</p>
              <p className="font-mono font-bold text-slate-800">
                Bs. {paidMethodTotals.bsTransfer.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-white border border-[#94a3b8] p-2">
              <p className="text-[10px] text-slate-500 font-semibold">Bs. Punto Venta</p>
              <p className="font-mono font-bold text-slate-800">
                Bs. {paidMethodTotals.bsPos.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-[#dcfce7] border border-[#86efac] p-2">
              <p className="text-[10px] text-[#166534] font-bold">Total Consolidado (Bs.)</p>
              <p className="font-mono font-bold text-[#14532d]">
                Bs. {paidMethodTotals.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[10px] font-mono text-[#166534]">
                Ref. ${paidMethodTotals.totalUSD.toFixed(2)} USD
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#94a3b8] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#ece9d8] border-b border-[#94a3b8]">
                  <th className="py-2 px-3">Recibo / Fecha</th>
                  <th className="py-2 px-3">Cliente / Cédula</th>
                  <th className="py-2 px-3">Contrato &amp; Plan</th>
                  <th className="py-2 px-3">Desglose Fraccionado</th>
                  <th className="py-2 px-3 text-right">Total Pagado</th>
                  <th className="py-2 px-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {subscribersClassified.paidPaymentsForMonth.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No hay pagos completados registrados para el mes {reportMonth}.
                    </td>
                  </tr>
                ) : (
                  subscribersClassified.paidPaymentsForMonth.map((p) => (
                    <tr key={p.id} className="tpv-row-yellow">
                      <td className="py-2 px-3 font-mono">
                        <div className="font-bold text-[#0b3c75]">{p.receiptNumber}</div>
                        <div className="text-[10px] text-slate-500">{p.date.slice(0, 10)}</div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900">{p.customerName}</div>
                        <div className="text-[11px] font-mono text-slate-600">{p.customerIdDoc}</div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-mono font-bold">{p.contractNumber}</div>
                        <div className="text-[11px] text-slate-600">{p.planName}</div>
                      </td>
                      <td className="py-2 px-3 text-[11px] font-mono space-x-2">
                        {p.isAgreementOffset ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#eef2ff] text-[#312e81] border border-[#6366f1] font-sans font-bold text-[10px]">
                            <Handshake className="w-3 h-3" />
                            <span>
                              CONVENIO · Rebaja ${(p.agreementOffsetUSD ?? p.totalDueUSD).toFixed(2)} (Sin factura)
                            </span>
                          </span>
                        ) : (
                          <>
                            {p.splitPayment.usdCash > 0 && <span>$Efec: ${p.splitPayment.usdCash.toFixed(2)}</span>}
                            {p.splitPayment.usdZelle > 0 && <span>Zelle: ${p.splitPayment.usdZelle.toFixed(2)}</span>}
                            {p.splitPayment.usdUsdt > 0 && <span>USDT: ${p.splitPayment.usdUsdt.toFixed(2)}</span>}
                            {p.splitPayment.bsCash > 0 && <span>BsEfec: {p.splitPayment.bsCash.toFixed(2)}</span>}
                            {p.splitPayment.bsTransfer > 0 && <span>Transf: {p.splitPayment.bsTransfer.toFixed(2)}</span>}
                            {p.splitPayment.bsPos > 0 && <span>POS: {p.splitPayment.bsPos.toFixed(2)}</span>}
                          </>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {p.isAgreementOffset ? (
                          <>
                            <div className="font-bold text-[#4338ca]">
                              Rebaja ${(p.agreementOffsetUSD ?? p.totalDueUSD).toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-500">Caja: Bs. 0,00</div>
                          </>
                        ) : (
                          <>
                            <div className="font-bold text-[#15803d]">
                              Bs. {p.paidBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Ref. ${p.paidUSD.toFixed(2)} USD
                            </div>
                          </>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => setReceiptModalPayment(p)}
                            className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                          >
                            Recibo
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentToDelete(p)}
                            className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#b91c1c] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================
          SUBTAB 4: CLIENTES CORTADOS (CORTE AUTOMÁTICO DÍA 10 · 00:00)
         ============================================================ */}
      {subTab === 'cortados' && (
        <div className="space-y-3">
          <div className="bg-[#ece9d8] border border-[#94a3b8] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#991b1b] flex items-center gap-1">
                <WifiOff className="w-4 h-4" />
                Suscriptores Cortados por Falta de Pago (Corte Día 10 a Medianoche 00:00)
              </span>
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Buscar cliente cortado..."
                className="bg-white border border-[#94a3b8] px-2.5 py-1 min-w-[220px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isRunningCutoff}
                onClick={handleManualCutoffCheck}
                className="tpv-btn-primary px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRunningCutoff ? 'animate-spin' : ''}`} />
                <span>Ejecutar Corte Día 10 (00:00)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'clientes_cortados',
                    ['Cédula/RIF', 'Nombre', 'Teléfono', 'Contrato', 'Plan', 'Inscripción', 'Día Corte', 'Estado'],
                    subscribersClassified.cutList.map((c) => [
                      c.idDoc,
                      c.name,
                      c.phone || '',
                      c.contractNumber || '',
                      c.internetPlanName || defaultPlan.name,
                      c.registrationDate || c.createdAt.slice(0, 10),
                      String(c.cutoffDay || 10),
                      'CORTADO',
                    ])
                  )
                }
                className="tpv-btn-bevel px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#15803d]" />
                <span>Exportar CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#94a3b8] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#ece9d8] border-b border-[#94a3b8]">
                  <th className="py-2 px-3">Cédula / RIF</th>
                  <th className="py-2 px-3">Cliente</th>
                  <th className="py-2 px-3">Contrato / IP / MAC</th>
                  <th className="py-2 px-3">Inscripción &amp; Corte</th>
                  <th className="py-2 px-3">Plan</th>
                  <th className="py-2 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {subscribersClassified.cutList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No hay clientes en estado CORTADO en este momento.
                    </td>
                  </tr>
                ) : (
                  subscribersClassified.cutList.map((c) => (
                    <tr key={c.id} className="bg-[#fff5f5] hover:bg-[#fee2e2]">
                      <td className="py-2 px-3 font-mono font-bold text-[#991b1b]">{c.idDoc}</td>
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-[11px] font-mono text-slate-600">{c.phone}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        <div>Ctr: <strong>{c.contractNumber || '—'}</strong></div>
                        {c.ip && <div>IP: {c.ip}</div>}
                        {c.mac && <div>MAC: {c.mac}</div>}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        <div>Inscr: {c.registrationDate || c.createdAt.slice(0, 10)}</div>
                        <div className="text-[#dc2626] font-bold">
                          Corte día {c.cutoffDay || 10} (00:00)
                        </div>
                      </td>
                      <td className="py-2 px-3 text-[11px]">
                        {c.internetPlanName || defaultPlan.name}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectCustomer(c);
                            setClientSearch(c.name);
                            setSubTab('pago');
                          }}
                          className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                        >
                          Cobrar y Reconectar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================
          SUBTAB 5: REPORTE DE CLIENTES POR COBRAR / PENDIENTE POR PAGAR
         ============================================================ */}
      {subTab === 'por_cobrar' && (
        <div className="space-y-3">
          <div className="bg-[#ece9d8] border border-[#94a3b8] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-[#92400e]">
                Cuentas por Cobrar / Abonos y Créditos Pendientes ({subscribersClassified.accountsReceivable.length})
              </span>
              <span className="px-2 py-0.5 bg-[#fef9c3] border border-[#eab308] font-mono font-bold text-[#854d0e]">
                Total Por Cobrar: Bs.{' '}
                {round2(totalReceivableUSD * exchangeRate).toLocaleString('es-VE', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                (Ref. ${totalReceivableUSD.toFixed(2)} USD)
              </span>
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Buscar cliente con deuda..."
                className="bg-white border border-[#94a3b8] px-2.5 py-1 min-w-[200px]"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                exportCsv(
                  'clientes_por_cobrar',
                  ['Recibo', 'Cliente', 'Cédula', 'Teléfono', 'Contrato', 'Mes', 'Total Plan USD', 'Abonado USD', 'Pendiente USD', 'Pendiente Bs', 'Fecha Compromiso Pago'],
                  subscribersClassified.accountsReceivable.map((p) => [
                    p.receiptNumber,
                    p.customerName,
                    p.customerIdDoc,
                    p.customerPhone || '',
                    p.contractNumber,
                    p.billingMonth,
                    p.totalDueUSD.toFixed(2),
                    p.paidUSD.toFixed(2),
                    p.remainingUSD.toFixed(2),
                    round2(p.remainingUSD * exchangeRate).toFixed(2),
                    p.creditDueDate || '',
                  ])
                )
              }
              className="tpv-btn-bevel px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#15803d]" />
              <span>Exportar CSV</span>
            </button>
          </div>

          <div className="bg-white border border-[#94a3b8] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#ece9d8] border-b border-[#94a3b8]">
                  <th className="py-2 px-3">Recibo / Mes</th>
                  <th className="py-2 px-3">Cliente / Teléfono</th>
                  <th className="py-2 px-3">Contrato / Plan</th>
                  <th className="py-2 px-3 text-right">Total Plan</th>
                  <th className="py-2 px-3 text-right">Abonado</th>
                  <th className="py-2 px-3 text-right">Resta por Pagar</th>
                  <th className="py-2 px-3">Fecha que Pagará el Resto</th>
                  <th className="py-2 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {subscribersClassified.accountsReceivable.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      No hay clientes con créditos o saldos pendientes por cobrar.
                    </td>
                  </tr>
                ) : (
                  subscribersClassified.accountsReceivable.map((cr) => {
                    const isOverdue = cr.creditDueDate && cr.creditDueDate < todayStr;
                    return (
                      <tr key={cr.id} className="tpv-row-yellow">
                        <td className="py-2 px-3 font-mono">
                          <div className="font-bold text-[#0b3c75]">{cr.receiptNumber}</div>
                          <div className="text-[10px] text-slate-500">Mes {cr.billingMonth}</div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900">{cr.customerName}</div>
                          <div className="text-[11px] font-mono text-slate-600">
                            {cr.customerIdDoc} {cr.customerPhone ? `· ${cr.customerPhone}` : ''}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-mono font-bold">{cr.contractNumber}</div>
                          <div className="text-[11px] text-slate-600">{cr.planName}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          <div>
                            Bs. {round2(cr.totalDueUSD * (cr.bcvRate || exchangeRate)).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-slate-500">${cr.totalDueUSD.toFixed(2)}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#15803d]">
                          <div>
                            Bs. {round2(cr.paidBs || cr.paidUSD * (cr.bcvRate || exchangeRate)).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-slate-500">${cr.paidUSD.toFixed(2)}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          <div className="font-bold text-[#b91c1c]">
                            Bs. {round2(cr.remainingUSD * exchangeRate).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Ref. ${cr.remainingUSD.toFixed(2)} USD
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-bold border ${
                              isOverdue
                                ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                                : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                            }`}
                          >
                            {cr.creditDueDate || 'Sin fecha'} {isOverdue ? '(Vencido)' : ''}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const normCrDoc = (cr.customerIdDoc || '').trim().toUpperCase();
                                const cust = customers.find(
                                  (c) =>
                                    c.id === cr.customerId ||
                                    (normCrDoc && (c.idDoc || '').trim().toUpperCase() === normCrDoc)
                                );
                                if (cust) {
                                  handleSelectCustomer(cust);
                                  setClientSearch(cust.name);
                                }
                                setSettlingCredit(cr);
                                setSubTab('pago');
                              }}
                              className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                            >
                              Registrar Pago Resto
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaymentToDelete(cr)}
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#b91c1c] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL DE REGISTRO RÁPIDO DE CLIENTE (SI NO EXISTE EN BÚSQUEDA)
         ============================================================ */}
      {isQuickRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <form
            onSubmit={handleSaveQuickClient}
            className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden"
          >
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold text-white">
              <span>
                {qrExistingCustomer
                  ? `Crear Nuevo Contrato para Cliente Existente — ${qrExistingCustomer.name}`
                  : 'Registrar Nuevo Cliente de Internet'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsQuickRegisterOpen(false);
                  setQrExistingCustomer(null);
                  setQrDismissedMatchId(null);
                }}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs max-h-[85vh] overflow-y-auto">
              {quickClientError && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold">
                  {quickClientError}
                </div>
              )}

              {/* ALERTA EN VIVO: CLIENTE YA EXISTE AL INTRODUCIR LA CÉDULA */}
              {qrMatchedExistingCustomer &&
                qrMatchedExistingCustomer.id !== qrDismissedMatchId && (
                  <div className="p-3 bg-[#fef9c3] border-2 border-[#ca8a04] space-y-2">
                    <div className="font-bold text-[#854d0e] text-xs flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-[#ca8a04] shrink-0" />
                      <span>
                        Este cliente ya existe: {qrMatchedExistingCustomer.name} (Cédula / RIF:{' '}
                        <span className="font-mono">{qrMatchedExistingCustomer.idDoc}</span>)
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-900">
                      ¿Desea crearle otro contrato? Se traerán todos los datos del cliente excepto la
                      dirección, ya que debe ser diferente.
                    </p>
                    <div className="text-[11px] text-slate-700">
                      Contratos actuales:{' '}
                      <strong>{getCustomerContractsList(qrMatchedExistingCustomer).length}</strong>
                      {qrMatchedExistingCustomer.address && (
                        <span> · Dir. registrada: {qrMatchedExistingCustomer.address}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleAcceptQrAddContract(qrMatchedExistingCustomer)}
                        className="tpv-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Sí, crear otro contrato</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetCust = qrMatchedExistingCustomer;
                          setIsQuickRegisterOpen(false);
                          setQrExistingCustomer(null);
                          setQrDismissedMatchId(null);
                          openEditCustomerModal(targetCust);
                        }}
                        className="tpv-btn-bevel px-3 py-1.5 text-xs font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modificar datos</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrDismissedMatchId(qrMatchedExistingCustomer.id)}
                        className="tpv-btn-bevel px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  </div>
                )}

              {/* RESUMEN DE CONTRATOS EXISTENTES CUANDO SE CREA OTRO CONTRATO */}
              {qrExistingCustomer && (
                <div className="p-2.5 bg-[#f8fafc] border border-[#94a3b8] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0b3c75]">
                      Datos cargados de {qrExistingCustomer.name} ({qrExistingCustomer.idDoc}) — Ingrese el nuevo contrato con dirección diferente:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setQrExistingCustomer(null);
                        setQrIdDoc('');
                        setQrName('');
                        setQrPhone('');
                        setQrEmail('');
                        setQrAddress('');
                        setQrContractNumber('');
                        setQrIp('');
                        setQrMac('');
                      }}
                      className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-semibold text-slate-700 cursor-pointer"
                    >
                      Cambiar cliente
                    </button>
                  </div>
                  <div className="space-y-1">
                    {getCustomerContractsList(qrExistingCustomer).map((ct, idx) => (
                      <div
                        key={ct.id || idx}
                        className="text-[10px] bg-white border border-[#cbd5e1] px-2 py-1 text-slate-700"
                      >
                        <strong className="font-mono text-[#0b3c75]">
                          Contrato #{idx + 1}: {ct.contractNumber || '—'}
                        </strong>{' '}
                        · Dir. registrada:{' '}
                        <span>{ct.address || qrExistingCustomer.address || 'Sin dirección'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Cédula / RIF <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    readOnly={Boolean(qrExistingCustomer)}
                    value={qrIdDoc}
                    onChange={(e) => {
                      setQrIdDoc(e.target.value.toUpperCase());
                      setQrDismissedMatchId(null);
                    }}
                    placeholder="Ej. V-18456789"
                    className={`w-full px-2.5 py-1 font-mono font-bold uppercase ${
                      qrExistingCustomer
                        ? 'bg-[#f1f0ea] border border-[#cbd5e1] text-slate-700 cursor-not-allowed'
                        : EDITABLE_INPUT_CLASS
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Nombre Completo / Razón Social <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={qrName}
                    onChange={(e) => setQrName(e.target.value.toUpperCase())}
                    placeholder="NOMBRE DEL CLIENTE"
                    className={`w-full px-2.5 py-1 font-semibold uppercase ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Teléfono</label>
                  <input
                    type="text"
                    value={qrPhone}
                    onChange={(e) => setQrPhone(e.target.value)}
                    placeholder="Ej. 0414-1234567"
                    className={`w-full px-2.5 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Correo Electrónico</label>
                  <input
                    type="email"
                    value={qrEmail}
                    onChange={(e) => setQrEmail(e.target.value)}
                    placeholder="correo@cliente.com"
                    className={`w-full px-2.5 py-1 ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-0.5">
                    {qrExistingCustomer ? (
                      <span className="text-[#0c4a6e]">
                        Dirección del Nuevo Contrato (Debe ser diferente){' '}
                        <span className="text-red-600">*</span>
                      </span>
                    ) : (
                      'Dirección'
                    )}
                  </label>
                  <input
                    type="text"
                    required={Boolean(qrExistingCustomer)}
                    value={qrAddress}
                    onChange={(e) => setQrAddress(e.target.value)}
                    placeholder={
                      qrExistingCustomer
                        ? 'Ingrese una dirección DIFERENTE a la ya registrada...'
                        : 'Dirección completa de instalación'
                    }
                    className={`w-full px-2.5 py-1 font-semibold ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    {qrExistingCustomer ? 'N° de Nuevo Contrato' : 'N° de Contrato'}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={qrContractNumber}
                    onChange={(e) => setQrContractNumber(e.target.value)}
                    placeholder="Ej. CTR-00120"
                    className={`w-full px-2.5 py-1 font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Plan de Internet Suscrito
                  </label>
                  <select
                    value={qrPlanId}
                    onChange={(e) => setQrPlanId(e.target.value)}
                    className={`w-full px-2 py-1 font-semibold ${EDITABLE_INPUT_CLASS}`}
                  >
                    {availablePlans.map((pl) => {
                      const totUSD = round2(pl.priceUSD * (1 + (pl.taxRate ?? 0.16)));
                      const totBs = round2(totUSD * exchangeRate);
                      return (
                        <option key={pl.id} value={pl.id}>
                          {pl.name} — Bs. {totBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${totUSD.toFixed(2)})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Dirección IP</label>
                  <input
                    type="text"
                    value={qrIp}
                    onChange={(e) => setQrIp(e.target.value)}
                    placeholder="192.168.x.x"
                    className={`w-full px-2.5 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Dirección MAC</label>
                  <input
                    type="text"
                    value={qrMac}
                    onChange={(e) => setQrMac(e.target.value.toUpperCase())}
                    placeholder="AA:BB:CC:11:22:33"
                    className={`w-full px-2.5 py-1 font-mono uppercase ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Fecha de Inscripción
                  </label>
                  <input
                    type="date"
                    value={qrRegDate}
                    onChange={(e) => setQrRegDate(e.target.value)}
                    className={`w-full px-2.5 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Día de Corte (Por defecto día 10 a las 00:00)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={qrCutoffDay}
                    onChange={(e) => setQrCutoffDay(e.target.value)}
                    className={`w-full px-2.5 py-1 font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* CLIENTE POR CONVENIO / CANJE */}
              <div
                className={`p-2.5 border ${
                  qrIsAgreement
                    ? 'bg-[#eef2ff] border-[#4338ca]'
                    : 'bg-[#f8fafc] border-[#cbd5e1]'
                }`}
              >
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={qrIsAgreement}
                    onChange={(e) => setQrIsAgreement(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#4338ca] cursor-pointer"
                  />
                  <div>
                    <div className="font-bold text-[#312e81] flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-[#4338ca]" />
                      <span>
                        Cliente por Convenio / Canje (Sin factura de cobro — Rebaja contra gastos)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Lleva el control de los meses para rebajar la deuda contra gastos sin emitir
                      factura de cobro.
                    </p>
                  </div>
                </label>
                {qrIsAgreement && (
                  <div className="mt-2 pt-2 border-t border-[#c7d2fe] grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-[#312e81] mb-0.5">
                        Valor Mensual ($ USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={qrAgreementMonthlyUSD}
                        onChange={(e) => setQrAgreementMonthlyUSD(e.target.value)}
                        className="w-full bg-white border border-[#6366f1] px-2 py-1 text-xs font-mono font-bold text-[#312e81]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-[#312e81] mb-0.5">
                        Concepto / Detalle del Convenio
                      </label>
                      <input
                        type="text"
                        value={qrAgreementNotes}
                        onChange={(e) => setQrAgreementNotes(e.target.value)}
                        placeholder="Ej. Alquiler de torre, mantenimiento, suministros..."
                        maxLength={300}
                        className="w-full bg-white border border-[#6366f1] px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickRegisterOpen(false);
                    setQrExistingCustomer(null);
                    setQrDismissedMatchId(null);
                  }}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuickClient}
                  className="tpv-btn-primary px-5 py-1.5 font-bold cursor-pointer"
                >
                  {isSavingQuickClient
                    ? 'Guardando...'
                    : qrExistingCustomer
                    ? 'Guardar Nuevo Contrato y Cobrar'
                    : 'Guardar Cliente y Cobrar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================
          MODAL MODIFICAR DATOS DEL CLIENTE Y SUS CONTRATOS
         ============================================================ */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <form
            onSubmit={handleSaveEditedCustomer}
            className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden"
          >
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5" />
                <span>Modificar Datos del Cliente — {editingCustomer.name}</span>
              </span>
              <button
                type="button"
                disabled={isSavingEditClient}
                onClick={() => setEditingCustomer(null)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs max-h-[85vh] overflow-y-auto">
              {editClientError && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold">
                  {editClientError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Cédula / RIF <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editIdDoc}
                    onChange={(e) => setEditIdDoc(e.target.value.toUpperCase())}
                    placeholder="Ej. V-18456789"
                    className={`w-full px-2.5 py-1 font-mono font-bold uppercase ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Nombre Completo / Razón Social <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value.toUpperCase())}
                    placeholder="NOMBRE DEL CLIENTE"
                    className={`w-full px-2.5 py-1 font-semibold uppercase ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Teléfono</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="Ej. 0414-1234567"
                    className={`w-full px-2.5 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">Correo Electrónico</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="correo@cliente.com"
                    className={`w-full px-2.5 py-1 ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-0.5">Dirección Principal</label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder="Dirección completa de instalación"
                    className={`w-full px-2.5 py-1 font-semibold ${EDITABLE_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Plan de Internet Suscrito
                  </label>
                  <select
                    value={editPlanId}
                    onChange={(e) => setEditPlanId(e.target.value)}
                    className={`w-full px-2 py-1 font-semibold ${EDITABLE_INPUT_CLASS}`}
                  >
                    {availablePlans.map((pl) => {
                      const totUSD = round2(pl.priceUSD * (1 + (pl.taxRate ?? 0.16)));
                      const totBs = round2(totUSD * exchangeRate);
                      return (
                        <option key={pl.id} value={pl.id}>
                          {pl.name} — Bs.{' '}
                          {totBs.toLocaleString('es-VE', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          (${totUSD.toFixed(2)})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold mb-0.5">
                      Fecha Inscripción
                    </label>
                    <input
                      type="date"
                      value={editRegDate}
                      onChange={(e) => setEditRegDate(e.target.value)}
                      className={`w-full px-2 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-0.5">Día de Corte</label>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      value={editCutoffDay}
                      onChange={(e) => setEditCutoffDay(e.target.value)}
                      className={`w-full px-2 py-1 font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                    />
                  </div>
                </div>
              </div>

              {/* CLIENTE POR CONVENIO / CANJE */}
              <div
                className={`p-2.5 border ${
                  editIsAgreement
                    ? 'bg-[#eef2ff] border-[#4338ca]'
                    : 'bg-[#f8fafc] border-[#cbd5e1]'
                }`}
              >
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={editIsAgreement}
                    onChange={(e) => setEditIsAgreement(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#4338ca] cursor-pointer"
                  />
                  <div>
                    <div className="font-bold text-[#312e81] flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-[#4338ca]" />
                      <span>
                        Cliente por Convenio / Canje (Sin factura de cobro — Rebaja contra gastos)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Controla mensualmente los meses compensados contra gastos sin emitir factura
                      de cobro.
                    </p>
                  </div>
                </label>
                {editIsAgreement && (
                  <div className="mt-2 pt-2 border-t border-[#c7d2fe] grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-[#312e81] mb-0.5">
                        Valor Mensual ($ USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editAgreementMonthlyUSD}
                        onChange={(e) => setEditAgreementMonthlyUSD(e.target.value)}
                        className="w-full bg-white border border-[#6366f1] px-2 py-1 text-xs font-mono font-bold text-[#312e81]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-[#312e81] mb-0.5">
                        Concepto / Detalle del Convenio
                      </label>
                      <input
                        type="text"
                        value={editAgreementNotes}
                        onChange={(e) => setEditAgreementNotes(e.target.value)}
                        placeholder="Ej. Alquiler de torre, mantenimiento, suministros..."
                        maxLength={300}
                        className="w-full bg-white border border-[#6366f1] px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CONTRATOS DEL CLIENTE (EDITABLES) */}
              <div className="border-t border-[#c8c3b4] pt-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#0b3c75] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Contratos del Cliente ({editContracts.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditContracts((prev) => [
                        ...prev,
                        {
                          id: `CTR-${prev.length + 1}-${Date.now().toString(36)}`,
                          contractNumber: '',
                          ip: '',
                          mac: '',
                          address: '',
                        },
                      ])
                    }
                    className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Agregar Contrato</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {editContracts.map((ct, idx) => (
                    <div
                      key={ct.id || idx}
                      className="bg-white border border-[#94a3b8] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#0b3c75]">
                          Contrato #{idx + 1}
                        </span>
                        {editContracts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditContracts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Quitar</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            N° de Contrato <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={ct.contractNumber}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditContracts((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, contractNumber: val } : item
                                )
                              );
                            }}
                            placeholder="Ej. CTR-00120"
                            className={`w-full px-2 py-1 font-mono font-bold ${EDITABLE_INPUT_CLASS}`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            Dirección IP
                          </label>
                          <input
                            type="text"
                            value={ct.ip}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditContracts((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, ip: val } : item))
                              );
                            }}
                            placeholder="192.168.x.x"
                            className={`w-full px-2 py-1 font-mono ${EDITABLE_INPUT_CLASS}`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            Dirección MAC
                          </label>
                          <input
                            type="text"
                            value={ct.mac}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setEditContracts((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, mac: val } : item))
                              );
                            }}
                            placeholder="AA:BB:CC:11:22:33"
                            className={`w-full px-2 py-1 font-mono uppercase ${EDITABLE_INPUT_CLASS}`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          Dirección de este Contrato
                        </label>
                        <input
                          type="text"
                          value={ct.address || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditContracts((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, address: val } : item))
                            );
                          }}
                          placeholder="Dirección de instalación del contrato"
                          className={`w-full px-2 py-1 ${EDITABLE_INPUT_CLASS}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#c8c3b4]">
                <div>
                  {(() => {
                    const editMovSummary = getCustomerMovementsSummary(editingCustomer);
                    if (editMovSummary.canDelete) {
                      return (
                        <button
                          type="button"
                          disabled={isSavingEditClient}
                          onClick={() => {
                            const target = editingCustomer;
                            setEditingCustomer(null);
                            setCustomerToDelete(target);
                          }}
                          className="tpv-btn-bevel px-3 py-1.5 font-bold text-[#b91c1c] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          title="Eliminar este cliente (no tiene movimientos registrados)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar Cliente</span>
                        </button>
                      );
                    }
                    return (
                      <span
                        className="text-[11px] text-slate-500 font-semibold"
                        title={editMovSummary.reason}
                      >
                        No eliminable: tiene {editMovSummary.totalCount} movimiento(s) registrado(s).
                      </span>
                    );
                  })()}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingEditClient}
                    onClick={() => setEditingCustomer(null)}
                    className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEditClient}
                    className="tpv-btn-primary px-5 py-1.5 font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isSavingEditClient ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================
          MODAL DE DOBLE CONFIRMACIÓN PARA ELIMINAR CLIENTE (SOLO SIN MOVIMIENTOS)
         ============================================================ */}
      {(() => {
        const delSummary = customerToDelete
          ? getCustomerMovementsSummary(customerToDelete)
          : null;
        return (
          <ConfirmDeleteModal
            isOpen={Boolean(customerToDelete)}
            title="Eliminar Cliente"
            warningTitle="Se eliminará este cliente del registro"
            description="Este cliente no tiene movimientos registrados. Se eliminará permanentemente del registro junto con sus contratos asociados."
            secondWarningQuestion={
              customerToDelete
                ? `¿Está seguro de eliminar al cliente "${customerToDelete.name}" (${customerToDelete.idDoc})?`
                : '¿Está seguro de eliminar este cliente?'
            }
            blockedReason={delSummary && !delSummary.canDelete ? delSummary.reason : null}
            details={
              customerToDelete && delSummary ? (
                <>
                  <div>
                    <span className="text-slate-500">Cédula / RIF: </span>
                    <strong className="font-mono text-[#0b3c75]">{customerToDelete.idDoc}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Nombre / Razón Social: </span>
                    <strong className="text-slate-900">{customerToDelete.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Contratos registrados: </span>
                    <strong className="text-slate-900">
                      {getCustomerContractsList(customerToDelete).length}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Movimientos registrados: </span>
                    <strong className={delSummary.canDelete ? 'text-[#15803d]' : 'text-[#b91c1c]'}>
                      {delSummary.totalCount === 0
                        ? '0 (Apto para eliminar)'
                        : `${delSummary.totalCount} movimiento(s)`}
                    </strong>
                  </div>
                </>
              ) : undefined
            }
            isLoading={isDeletingCustomer}
            onCancel={() => setCustomerToDelete(null)}
            onConfirm={handleConfirmDeleteCustomer}
          />
        );
      })()}

      {/* ============================================================
          MODAL DE RECIBO TÉRMICO 80MM IMPRIMIBLE (ESTRICTAMENTE 2 COPIAS)
         ============================================================ */}
      {receiptModalPayment && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 print:static print:inset-auto print:block print:bg-white print:p-0 print:overflow-visible">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] shadow-2xl max-h-[92vh] flex flex-col print:border-0 print:shadow-none print:bg-white print:max-h-none print:block print:overflow-visible">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between gap-4 text-xs text-white print:hidden">
              <div className="flex flex-col">
                <span className="font-bold">
                  Ticket Térmico 80mm — {receiptModalPayment.receiptNumber}
                </span>
                <span className="text-[10px] text-sky-200 font-normal">
                  Imprime exactamente 2 copias: Cliente + Contabilidad REDSURCA
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-[#1d6ec2] border border-sky-300/70 font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#257ad4]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir 2 Copias (80mm)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptModalPayment(null)}
                  className="w-6 h-6 bg-[#e0522b] flex items-center justify-center cursor-pointer"
                  title="Cerrar"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-3 overflow-y-auto flex justify-center print:p-0 print:block print:overflow-visible">
              {/* LOTE DE IMPRESIÓN 80MM: EXACTAMENTE 2 COPIAS (1. CLIENTE, 2. CONTABILIDAD REDSURCA) */}
              <div className="thermal-ticket-80mm-batch flex flex-col items-center gap-4 print:block print:gap-0">
                {(() => {
                  const p = receiptModalPayment;
                  const bcv = p.bcvRate || exchangeRate || 1;
                  const advList =
                    p.isAdvancePayment && p.advanceMonths && p.advanceMonths.length > 0
                      ? p.advanceMonths
                      : null;
                  const monthsCount = advList ? advList.length : 1;

                  // En el ticket TODO se refleja en Bolívares con desglose de 16% IVA
                  // sobre la tarifa total fiscal de $25.00 al BCV por mes ($21.55 Base + 16% IVA).
                  const fiscalTotalBs = round2(BS_FULL_USD * monthsCount * bcv);
                  const fiscalBaseBs = round2(fiscalTotalBs / (1 + BS_TAX_RATE));
                  const fiscalTaxBs = round2(fiscalTotalBs - fiscalBaseBs);

                  const isPendingAbono = p.status === 'ABONO_CREDITO' && p.remainingUSD > 0.01;
                  const remFrac =
                    isPendingAbono && p.totalDueUSD > 0
                      ? Math.min(1, Math.max(0, p.remainingUSD / p.totalDueUSD))
                      : 0;
                  const fiscalRemBs = isPendingAbono
                    ? round2(round2(BS_FULL_USD * monthsCount * remFrac) * bcv)
                    : 0;
                  const fiscalPaidBs = isPendingAbono
                    ? round2(Math.max(0, fiscalTotalBs - fiscalRemBs))
                    : fiscalTotalBs;

                  const dateObj = new Date(p.date);
                  const dateFmt = Number.isNaN(dateObj.getTime())
                    ? p.date.slice(0, 16).replace('T', ' ')
                    : `${String(dateObj.getDate()).padStart(2, '0')}/${String(
                        dateObj.getMonth() + 1
                      ).padStart(2, '0')}/${dateObj.getFullYear()} ${String(
                        dateObj.getHours()
                      ).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;

                  const fmtBs = (v: number) =>
                    `Bs. ${v.toLocaleString('es-VE', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`;

                  const rcust = customers.find(
                    (c) =>
                      c.id === p.customerId ||
                      (c.idDoc || '').trim().toUpperCase() ===
                        (p.customerIdDoc || '').trim().toUpperCase()
                  );
                  const rctr = rcust
                    ? getCustomerContractsList(rcust).find(
                        (ct) =>
                          (ct.contractNumber || '').trim().toUpperCase() ===
                          (p.contractNumber || '').trim().toUpperCase()
                      )
                    : undefined;
                  const receiptAddr = rctr?.address?.trim() || rcust?.address?.trim() || '';

                  const copies = [
                    {
                      id: 'cliente',
                      copyClass: 'thermal-ticket-80mm-copy-1',
                      headerLabel: 'COPIA 1/2 · CLIENTE',
                      footerLabel: 'ORIGINAL — COPIA PARA EL CLIENTE',
                      screenHint: 'Copia 1 de 2: Cliente',
                    },
                    {
                      id: 'contabilidad',
                      copyClass: 'thermal-ticket-80mm-copy-2',
                      headerLabel: 'COPIA 2/2 · CONTABILIDAD REDSURCA',
                      footerLabel: 'COPIA PARA CONTABILIDAD REDSURCA',
                      screenHint: 'Copia 2 de 2: Contabilidad REDSURCA',
                    },
                  ] as const;

                  return copies.map((copy, copyIdx) => (
                    <React.Fragment key={copy.id}>
                      {copyIdx === 1 && (
                        <div className="thermal-ticket-80mm-screen-only w-[308px] flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <span className="flex-1 border-t border-dashed border-slate-400" />
                          <span>✂ Corte · {copy.screenHint}</span>
                          <span className="flex-1 border-t border-dashed border-slate-400" />
                        </div>
                      )}

                      <div
                        className={`thermal-ticket-80mm ${copy.copyClass} bg-white text-[#000000] font-mono font-bold w-[308px] border border-dashed border-black px-3.5 py-3 text-[12px] leading-[1.4] shadow-sm`}
                      >
                        <div className="space-y-2 text-[#000000] font-bold">
                          {/* ENCABEZADO CENTRADO + ETIQUETA DE COPIA */}
                          <div className="text-center border-b border-dashed border-black pb-2">
                            <p className="text-[11px] border border-black py-0.5 px-1 mb-1 uppercase">
                              {copy.headerLabel}
                            </p>
                            <p className="text-[14px] tracking-wide">RED SURAMERICA, C.A.</p>
                            <p className="text-[11px]">(REDSURCA)</p>
                            {p.isAdvancePayment && (
                              <p className="mt-1 border border-black py-0.5 px-1 text-[11px] uppercase">
                                PAGO POR ADELANTADO
                              </p>
                            )}
                          </div>

                          {/* DATOS DEL COMPROBANTE */}
                          <div className="space-y-0.5 border-b border-dashed border-black pb-2">
                            <div className="flex justify-between gap-2">
                              <span>FACTURA N°:</span>
                              <span>{p.receiptNumber}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span>FECHA:</span>
                              <span>{dateFmt}</span>
                            </div>
                          </div>

                          {/* DATOS DEL CLIENTE */}
                          <div className="space-y-0.5 border-b border-dashed border-black pb-2">
                            <div>
                              <span>CLIENTE: </span>
                              <span className="uppercase break-words">{p.customerName}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span>CEDULA / RIF:</span>
                              <span>{p.customerIdDoc}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span>CONTRATO:</span>
                              <span>{p.contractNumber}</span>
                            </div>
                            {receiptAddr && (
                              <div>
                                <span>DIRECCION: </span>
                                <span className="break-words">{receiptAddr}</span>
                              </div>
                            )}
                            {advList ? (
                              <div>
                                <span>MES(ES) FACTURADOS ({advList.length}): </span>
                                <span className="uppercase break-words">
                                  {advList.map((m) => formatMonthLabel(m, false)).join(', ')}
                                </span>
                              </div>
                            ) : (
                              <div className="flex justify-between gap-2">
                                <span>MES FACTURADO:</span>
                                <span className="uppercase">
                                  {formatMonthLabel(p.billingMonth, false)}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* DESGLOSE FISCAL EN BOLÍVARES (BASE IMPONIBLE + 16% IVA) */}
                          <div className="space-y-0.5 border-b border-dashed border-black pb-2">
                            <div className="flex justify-between gap-2">
                              <span>SUBTOTAL (BASE IMP.):</span>
                              <span>{fmtBs(fiscalBaseBs)}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span>IVA (16%):</span>
                              <span>{fmtBs(fiscalTaxBs)}</span>
                            </div>
                          </div>

                          {/* TOTALES EN BOLÍVARES */}
                          <div className="space-y-1 border-b border-dashed border-black pb-2">
                            <div className="flex justify-between items-baseline text-[13px]">
                              <span>TOTAL FACTURA:</span>
                              <span>{fmtBs(fiscalTotalBs)}</span>
                            </div>
                            {isPendingAbono && (
                              <>
                                <div className="flex justify-between items-baseline text-[13px]">
                                  <span>ABONO RECIBIDO:</span>
                                  <span>{fmtBs(fiscalPaidBs)}</span>
                                </div>
                                <div className="pt-1 border-t border-dotted border-black space-y-0.5">
                                  <div className="flex justify-between text-[13px]">
                                    <span>SALDO RESTANTE:</span>
                                    <span>{fmtBs(fiscalRemBs)}</span>
                                  </div>
                                  {p.creditDueDate && (
                                    <div className="flex justify-between">
                                      <span>COMPROMISO:</span>
                                      <span>{p.creditDueDate}</span>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>

                          {/* ESTADO, DESTINO DE COPIA Y REFERENCIA BCV AL FINAL */}
                          <div className="text-center space-y-1.5 pt-0.5">
                            <div className="border border-black py-1 px-2 text-[12px] uppercase">
                              {p.isAdvancePayment
                                ? 'ADELANTO PAGADO - SERVICIO ACTIVO'
                                : p.status === 'PAGADO'
                                ? 'PAGADO - SERVICIO ACTIVO'
                                : 'ABONO / SALDO PENDIENTE'}
                            </div>
                            {p.notes && (
                              <p className="text-[11px] text-left break-words">
                                NOTA: {p.notes}
                              </p>
                            )}
                            <p className="text-[11px] pt-1">
                              *** GRACIAS POR SU PAGO ***
                            </p>
                            <p className="text-[11px] uppercase">{copy.footerLabel}</p>
                            <p className="text-[11px] pt-1 border-t border-dashed border-black">
                              REF. TASA BCV:{' '}
                              {bcv.toLocaleString('es-VE', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}{' '}
                              Bs.
                            </p>
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  ));
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DOBLE CONFIRMACIÓN: ELIMINAR PLAN */}
      <ConfirmDeleteModal
        isOpen={Boolean(planToDelete)}
        title="Eliminar Plan de Internet"
        warningTitle="Se eliminará este plan de internet"
        description={
          planToDelete
            ? `Se eliminará permanentemente el plan "${planToDelete.name}" del catálogo de planes.`
            : ''
        }
        secondWarningQuestion={
          planToDelete
            ? `¿Está seguro de eliminar el plan "${planToDelete.name}"?`
            : '¿Está seguro de eliminar este plan?'
        }
        onCancel={() => setPlanToDelete(null)}
        onConfirm={async () => {
          if (!planToDelete) return;
          await deleteInternetPlan(planToDelete.id);
          setPlanToDelete(null);
          setFeedbackSuccess('Plan eliminado.');
        }}
      />

      {/* MODAL DOBLE CONFIRMACIÓN: ELIMINAR PAGO INDIVIDUAL */}
      <ConfirmDeleteModal
        isOpen={Boolean(paymentToDelete)}
        title="Eliminar Pago de Internet"
        warningTitle="Se eliminará este recibo de pago"
        description={
          paymentToDelete ? (
            <>
              Se eliminará el recibo <strong className="font-mono">{paymentToDelete.receiptNumber}</strong> de{' '}
              <strong>{paymentToDelete.customerName}</strong>. El estado de servicio del cliente se actualizará automáticamente.
            </>
          ) : (
            ''
          )
        }
        details={
          paymentToDelete ? (
            <>
              <div>
                <span className="text-slate-500">Recibo: </span>
                <strong className="font-mono text-[#0b3c75]">{paymentToDelete.receiptNumber}</strong>
              </div>
              <div>
                <span className="text-slate-500">Cliente: </span>
                <strong>{paymentToDelete.customerName}</strong> ({paymentToDelete.customerIdDoc})
              </div>
              <div>
                <span className="text-slate-500">Mes / Contrato: </span>
                <strong className="font-mono">
                  {formatMonthLabel(paymentToDelete.billingMonth, false)} ·{' '}
                  {paymentToDelete.contractNumber || '—'}
                </strong>
              </div>
            </>
          ) : undefined
        }
        secondWarningQuestion={
          paymentToDelete
            ? `¿Está seguro de eliminar el recibo ${paymentToDelete.receiptNumber} de ${paymentToDelete.customerName}?`
            : '¿Está seguro de eliminar este pago?'
        }
        isLoading={isDeletingPayments}
        onCancel={() => setPaymentToDelete(null)}
        onConfirm={async () => {
          if (!paymentToDelete || isDeletingPayments) return;
          setIsDeletingPayments(true);
          setFeedbackError(null);
          try {
            const delId = paymentToDelete.id;
            const delRec = paymentToDelete.receiptNumber;
            await deleteInternetPayment(delId);
            if (settlingCredit?.id === delId) {
              setSettlingCredit(null);
            }
            setPaymentToDelete(null);
            setFeedbackSuccess(`Registro de pago ${delRec} eliminado correctamente.`);
          } catch (err: any) {
            setFeedbackError(`Error al eliminar el pago: ${err?.message || String(err)}`);
          } finally {
            setIsDeletingPayments(false);
          }
        }}
      />

      {/* MODAL DOBLE CONFIRMACIÓN: ELIMINACIÓN DE SELECCIONADOS */}
      <ConfirmDeleteModal
        isOpen={Boolean(bulkDeleteTarget)}
        title={bulkDeleteTarget?.title || 'Eliminar Registros'}
        warningTitle={bulkDeleteTarget?.title || 'Eliminación de Registros'}
        description={bulkDeleteTarget?.description || ''}
        secondWarningQuestion={`¿Está seguro de confirmar: ${bulkDeleteTarget?.title || 'esta eliminación'}?`}
        finalConfirmLabel="Sí, Estoy Seguro — Eliminar"
        isLoading={isDeletingPayments}
        onCancel={() => setBulkDeleteTarget(null)}
        onConfirm={async () => {
          if (!bulkDeleteTarget || isDeletingPayments) return;
          setIsDeletingPayments(true);
          setFeedbackError(null);
          try {
            const target = bulkDeleteTarget;
            const res = await deleteInternetPaymentsBatch(target.paymentIds, {
              resetLegacyPaidCustomers: target.resetLegacyPaidCustomers,
              customerIdsToReset: target.customerIdsToReset,
            });
            if (settlingCredit && target.paymentIds.includes(settlingCredit.id)) {
              setSettlingCredit(null);
            }
            setSelectedPaymentIds((prev) =>
              prev.filter((id) => !target.paymentIds.includes(id))
            );
            setBulkDeleteTarget(null);
            setFeedbackSuccess(
              res.deletedCount > 0
                ? `Se eliminaron ${res.deletedCount} registro(s) de pago y se actualizó el estado de ${res.updatedCustomersCount} cliente(s).`
                : `Se reinició el estado de pago de ${res.updatedCustomersCount} cliente(s).`
            );
          } catch (err: any) {
            setFeedbackError(
              `Error al eliminar los registros: ${err?.message || String(err)}`
            );
          } finally {
            setIsDeletingPayments(false);
          }
        }}
      />

      {/* MODAL CONTROL DE MESES POR CONVENIO / CANJE */}
      <AgreementControlModal
        customer={agreementModalCustomer}
        onClose={() => setAgreementModalCustomer(null)}
      />
    </div>
  );
};
