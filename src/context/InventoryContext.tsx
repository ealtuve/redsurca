import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_DAILY_CASH,
  INITIAL_MOVEMENTS,
  INITIAL_ONT_UNITS,
  INITIAL_OPERATORS,
  INITIAL_PRODUCTS,
  INITIAL_SUPPLIERS,
} from '../data/seedData';
import { testFirestoreConnection } from '../firebase';
import { fetchOfficialBCVRate } from '../services/bcvService';
import {
  clearAllCollectionsFromCloud,
  clearAllInternetPaymentsAndCustomersFromCloud,
  deleteAllONTUnitsAndResetStockInCloud,
  deleteCustomerFromCloud,
  deleteInstallationOrderFromCloud,
  deleteInternetPaymentFromCloud,
  deleteInternetPaymentsBatchFromCloud,
  deleteInternetPlanFromCloud,
  deleteMovementFromCloud,
  deleteONTUnitFromCloud,
  deleteOperatorFromCloud,
  deleteProductFromCloud,
  deleteProductONTUnitsAndResetStockInCloud,
  deleteSupplierFromCloud,
  deleteSupplierMovementsFromCloud,
  deleteTechnicianFromCloud,
  ensureCleanStartResetOnce,
  ensureClearAx3000MovementsOnce,
  ensureClearAx3000SerialsOnce,
  ensureClearInternetPaymentsAndCustomersOnce,
  ensureDeletePendingCustomersOnce,
  fetchCategoriesFromCloud,
  fetchDailyCashFromCloud,
  fetchDefectCategoriesFromCloud,
  fetchInstallationOrdersFromCloud,
  fetchInternetPaymentsFromCloud,
  fetchInternetPlansFromCloud,
  fetchMovementsFromCloud,
  fetchONTUnitsFromCloud,
  fetchOperatorsFromCloud,
  fetchProductsFromCloud,
  fetchSuppliersFromCloud,
  fetchSalesFromCloud,
  fetchCustomersFromCloud,
  fetchTechniciansFromCloud,
  fetchWarrantyReturnsFromCloud,
  saveCategoryToCloud,
  saveDailyCashToCloud,
  saveDefectCategoryToCloud,
  saveInstallationOrderToCloud,
  saveInternetPaymentToCloud,
  saveInternetPlanToCloud,
  saveMovementToCloud,
  saveONTUnitToCloud,
  saveONTUnitsBatchToCloud,
  saveOperatorToCloud,
  saveProductToCloud,
  savePurchaseEntryAtomicallyToCloud,
  saveSaleToCloud,
  saveSupplierToCloud,
  saveCustomerToCloud,
  saveTechnicianToCloud,
  saveWarrantyReturnToCloud,
  subscribeToCategories,
  subscribeToDailyCash,
  subscribeToDefectCategories,
  subscribeToInstallationOrders,
  subscribeToInternetPayments,
  subscribeToInternetPlans,
  subscribeToMovements,
  subscribeToONTUnits,
  subscribeToOperators,
  subscribeToProducts,
  subscribeToSales,
  subscribeToSuppliers,
  subscribeToCustomers,
  subscribeToTechnicians,
  subscribeToWarrantyReturns,
} from '../services/firestoreSync';
import {
  CATEGORIES,
  CategoryInfo,
  CustomerInfo,
  CustomerRecord,
  DailyCashRecord,
  DEFECT_CATEGORIES,
  DefectCategory,
  DefectCategoryInfo,
  InstallationOrder,
  InstallationOrderItem,
  InstallationOrderStatus,
  InternetPayment,
  InternetPlan,
  InternetServiceStatus,
  InternetSplitPayment,
  Movement,
  ONTUnit,
  OperatorUser,
  PaymentConcept,
  Product,
  QuickCashEntry,
  SaleInvoice,
  SaleItem,
  SplitPayment,
  Supplier,
  Technician,
  ThemeMode,
  UiMode,
  UserRole,
  WarrantyActionType,
  WarrantyReturn,
} from '../types/inventory';
import { isFieldPortalUrl } from '../hooks/usePWAInstall';

export type ActiveTabType =
  | 'inicio'
  | 'caja'
  | 'ventas'
  | 'pagos_internet'
  | 'instalaciones'
  | 'inventario'
  | 'mercancia'
  | 'operadores'
  | 'reportes';

export interface GlobalSearchIntent {
  query: string;
  tab?: ActiveTabType;
  customerId?: string;
  productId?: string;
  ts: number;
}

export interface CustomerMovementsSummary {
  internetPaymentsCount: number;
  salesCount: number;
  installationsCount: number;
  warrantiesCount: number;
  totalCount: number;
  canDelete: boolean;
  reason: string;
}

interface InventoryContextType {
  // Theme mode ('dark' | 'soft' | 'light') & reversible UI mode ('modern' | 'classic')
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  uiMode: UiMode;
  setUiMode: (mode: UiMode) => void;

  // Global live search bridge across all modules
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  globalSearchIntent: GlobalSearchIntent | null;
  triggerGlobalSearch: (intent: Omit<GlobalSearchIntent, 'ts'>) => void;

  // Authentication & Operators
  currentUser: OperatorUser | null;
  operatorUsers: OperatorUser[];
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  addOperatorUser: (user: Omit<OperatorUser, 'id' | 'createdAt'>) => void;
  deleteOperatorUser: (id: string) => void;
  updateOperatorPassword: (id: string, newPass: string) => void;

  // Main Data
  suppliers: Supplier[];
  products: Product[];
  ontUnits: ONTUnit[];
  movements: Movement[];
  dailyCashRecords: DailyCashRecord[];
  exchangeRate: number;
  setExchangeRate: (rate: number) => void;
  bcvUpdatedAt: string;
  isFetchingBCV: boolean;
  fetchLiveBCVRate: () => Promise<number>;
  activeTab: ActiveTabType;
  setActiveTab: (tab: ActiveTabType) => void;

  // Inventory & Movement Actions (Salidas solo desde Ventas y Facturación)
  registerEntry: (params: {
    productId: string;
    productSnapshot?: Product;
    supplierId?: string;
    invoiceOrDoc: string;
    quantity: number;
    serials?: Array<{ serialNumber: string; macAddress: string }>;
    notes?: string;
  }) => Promise<void>;

  addSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  updateSupplier: (supplier: Supplier) => void;
  deleteSupplier: (id: string) => void;

  addProduct: (product: Omit<Product, 'id' | 'stock'> & { initialSerials?: Array<{ serialNumber: string; macAddress: string }>; initialStock?: number }) => Product;
  updateProduct: (product: Product) => void;

  // Daily Cash Register Actions
  saveDailyCash: (record: DailyCashRecord) => Promise<void>;
  updateDailyCashField: (dateKey: string, field: keyof DailyCashRecord, value: any) => void;
  addQuickCashEntry: (dateKey: string, entry: Omit<QuickCashEntry, 'id' | 'dateKey' | 'time'>) => void;
  deleteQuickCashEntry: (dateKey: string, entryId: string) => void;
  getDailyCashRecord: (dateKey: string) => DailyCashRecord;

  getAvailableONTs: (productId?: string) => ONTUnit[];
  deleteONTUnit: (unitId: string) => Promise<void>;
  clearProductONTUnitsStock: (productId: string) => Promise<number>;
  clearAllONTUnitsStock: () => Promise<number>;
  deleteMovement: (movementId: string) => Promise<void>;
  clearSupplierMovements: (supplierId: string) => Promise<number>;
  resetToDefaults: () => void;
  clearAllDataToZero: () => Promise<void>;
  syncAllToCloud: () => Promise<void>;
  isCloudSynced: boolean;
  isSyncing: boolean;
  lastSyncTime: string | null;
  refreshFromCloud: () => Promise<void>;

  // Sales & Multicurrency Split Invoicing
  sales: SaleInvoice[];
  createSaleInvoice: (saleData: Omit<SaleInvoice, 'id' | 'createdAt'>) => Promise<SaleInvoice>;
  cancelSaleInvoice: (saleId: string) => Promise<void>;

  // Registered Customers Directory
  customers: CustomerRecord[];
  saveCustomer: (customerData: CustomerInfo, existingId?: string) => Promise<CustomerRecord>;
  getCustomerMovementsSummary: (cust: CustomerRecord) => CustomerMovementsSummary;
  deleteCustomer: (customerId: string) => Promise<void>;

  // Internet Plans & Payments + Auto Cutoff
  internetPlans: InternetPlan[];
  saveInternetPlan: (
    planData: Omit<InternetPlan, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<InternetPlan>;
  deleteInternetPlan: (planId: string) => Promise<void>;
  internetPayments: InternetPayment[];
  registerInternetPayment: (
    paymentData: Omit<InternetPayment, 'id' | 'receiptNumber' | 'createdAt' | 'updatedAt'>
  ) => Promise<InternetPayment>;
  settleInternetCreditPayment: (params: {
    creditPayment: InternetPayment;
    splitPayment: InternetSplitPayment;
    bcvRate: number;
    newCreditDueDate?: string;
    notes?: string;
    isSettledInFull?: boolean;
    overrideRemainingUSD?: number;
    overrideRemainingBs?: number;
  }) => Promise<InternetPayment>;
  deleteInternetPayment: (paymentId: string) => Promise<void>;
  deleteInternetPaymentsBatch: (
    paymentIds: string[],
    options?: { resetLegacyPaidCustomers?: boolean; customerIdsToReset?: string[] }
  ) => Promise<{ deletedCount: number; updatedCustomersCount: number }>;
  clearAllInternetPaymentsAndCustomers: () => Promise<{
    deletedPayments: number;
    deletedCustomers: number;
  }>;
  evaluateCustomerServiceStatus: (cust: CustomerRecord, refDate?: Date) => InternetServiceStatus;
  runMidnightCutoffCheck: () => Promise<{ cutCount: number; activeCount: number }>;

  // Installation Orders (strictly tied to invoiced equipment ONT / ONU / Router)
  installationOrders: InstallationOrder[];
  createInstallationOrder: (params: {
    invoice: SaleInvoice;
    items: InstallationOrderItem[];
    technicianName: string;
    scheduledDate: string;
    status?: InstallationOrderStatus;
    notes?: string;
  }) => Promise<InstallationOrder>;
  updateInstallationOrder: (
    orderId: string,
    updates: {
      technicianName?: string;
      scheduledDate?: string;
      status?: InstallationOrderStatus;
      notes?: string;
      assignedIp?: string;
      opticalPowerDbi?: string;
      temperatureC?: string;
      napBoxNumber?: string;
      fieldObservation?: string;
      installedAt?: string;
      installedBy?: string;
    }
  ) => Promise<InstallationOrder>;
  deleteInstallationOrder: (orderId: string) => Promise<void>;

  // Registered Installer Technicians Directory
  technicians: Technician[];
  saveTechnician: (
    data: Omit<Technician, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<Technician>;
  deleteTechnician: (technicianId: string) => Promise<void>;

  // Dynamic Categories (Products, Suppliers & Defects)
  categories: CategoryInfo[];
  addCategory: (name: string, description?: string) => Promise<CategoryInfo>;
  getCategoryName: (catId: string) => string;
  defectCategories: DefectCategoryInfo[];
  addDefectCategory: (label: string, description?: string) => Promise<DefectCategoryInfo>;
  getDefectCategoryLabel: (defectId: string) => string;

  // Devoluciones y Reemplazos de Mercancía Facturada
  warrantyReturns: WarrantyReturn[];
  registerWarrantyReturn: (params: {
    type: WarrantyActionType;
    invoice: SaleInvoice;
    returnedItem: SaleItem;
    returnedQuantity: number;
    returnedSerials?: Array<{ serialNumber: string; macAddress: string; unitId?: string }>;
    defectCategory: DefectCategory;
    damageNote: string;
    replacementProduct?: Product;
    replacementQuantity?: number;
    replacementONTUnits?: ONTUnit[];
  }) => Promise<WarrantyReturn>;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

const DEFAULT_CATEGORIES_LIST: CategoryInfo[] = Object.values(CATEGORIES);
const DEFAULT_DEFECT_CATEGORIES_LIST: DefectCategoryInfo[] = Object.entries(DEFECT_CATEGORIES).map(
  ([id, info]) => ({ id, label: info.label, description: info.description })
);

const mergeCategories = (incoming: CategoryInfo[], base: CategoryInfo[]): CategoryInfo[] => {
  const map = new Map<string, CategoryInfo>();
  base.forEach((c) => map.set(c.id, c));
  incoming.forEach((c) => {
    if (c && c.id && c.name) map.set(c.id, c);
  });
  return Array.from(map.values());
};

const mergeDefectCategories = (
  incoming: DefectCategoryInfo[],
  base: DefectCategoryInfo[]
): DefectCategoryInfo[] => {
  const map = new Map<string, DefectCategoryInfo>();
  base.forEach((d) => map.set(d.id, d));
  incoming.forEach((d) => {
    if (d && d.id && d.label) map.set(d.id, d);
  });
  return Array.from(map.values());
};

const STORAGE_KEYS = {
  THEME_MODE: 'isp_theme_mode_v1',
  CURRENT_USER: 'isp_current_user_v1',
  OPERATOR_USERS: 'isp_operators_v1',
  SUPPLIERS: 'isp_simple_suppliers_v2',
  PRODUCTS: 'isp_simple_products_v2',
  ONT_UNITS: 'isp_simple_ont_units_v2',
  MOVEMENTS: 'isp_simple_movements_v2',
  DAILY_CASH: 'isp_daily_cash_v3',
  RATE: 'isp_simple_rate_v3',
  SALES: 'isp_sales_v2',
  CUSTOMERS: 'isp_customers_v1',
  WARRANTY_RETURNS: 'isp_warranty_returns_v1',
  CATEGORIES: 'isp_categories_v1',
  DEFECT_CATEGORIES: 'isp_defect_categories_v1',
  INTERNET_PLANS: 'isp_internet_plans_v1',
  INTERNET_PAYMENTS: 'isp_internet_payments_v1',
  INSTALLATION_ORDERS: 'isp_installation_orders_v1',
  TECHNICIANS: 'isp_technicians_v1',
};

export const DEFAULT_INTERNET_PLAN: InternetPlan = {
  id: 'PLAN-DEFAULT-STD',
  name: 'Mensualidad Internet',
  speedMbps: 'Estándar',
  priceUSD: 21.55,
  taxRate: 0.16,
  description: 'Divisas ($ Efectivo / Zelle / USDT): $20.00 · Bolívares: $25.00 al BCV ($21.55 + 16% IVA)',
  isDefault: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const computeDefaultCutoffDate = (
  registrationDateStr?: string,
  cutoffDay: number = 10
): string => {
  const safeDay = Math.min(28, Math.max(1, Math.round(cutoffDay || 10)));
  const baseDate = registrationDateStr && /^\d{4}-\d{2}-\d{2}$/.test(registrationDateStr)
    ? new Date(`${registrationDateStr}T12:00:00`)
    : new Date();
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const regDay = baseDate.getDate();

  const targetMonthDate =
    regDay <= safeDay
      ? new Date(year, month, safeDay)
      : new Date(year, month + 1, safeDay);

  const yyyy = targetMonthDate.getFullYear();
  const mm = String(targetMonthDate.getMonth() + 1).padStart(2, '0');
  const dd = String(targetMonthDate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const createEmptyDailyRecord = (dateKey: string, rate: number): DailyCashRecord => {
  const emptyConcepts: Record<PaymentConcept, { usd: number; bs: number; qty?: number }> = {
    MENSUALIDAD_INTERNET: { usd: 0, bs: 0, qty: 0 },
    ANTENA: { usd: 0, bs: 0, qty: 0 },
    ROUTER_WIFI: { usd: 0, bs: 0, qty: 0 },
    MINI_UPS: { usd: 0, bs: 0, qty: 0 },
    RELOJ_ACCESORIOS: { usd: 0, bs: 0, qty: 0 },
    ONU_WIFI: { usd: 0, bs: 0, qty: 0 },
    PRODUCTOS_VARIOS: { usd: 0, bs: 0, qty: 0 },
  };

  return {
    id: `CUADRE-${dateKey}`,
    date: dateKey,
    exchangeRate: rate,
    usdCash: 0,
    usdZelle: 0,
    bsCash: 0,
    bsTransfer: 0,
    bsPos: 0,
    conceptTotals: emptyConcepts,
    entries: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };
};

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Reversible UI Mode: 'modern' (Dark Slate-Indigo Dashboard) | 'classic' (Original Windows TPV)
  const [uiMode, setUiModeState] = useState<UiMode>(() => {
    try {
      const saved = localStorage.getItem('redsurca_ui_mode_v1');
      if (saved === 'classic' || saved === 'modern') return saved;
    } catch {
      // ignore
    }
    return 'modern';
  });

  const [themeMode] = useState<ThemeMode>('light');

  const setThemeMode = (_mode: ThemeMode) => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, 'light');
      document.documentElement.setAttribute('data-theme', 'light');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', uiMode === 'modern' ? 'dark' : 'light');
    document.documentElement.setAttribute('data-ui-mode', uiMode);
    if (uiMode === 'modern') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('redsurca_ui_mode_v1', uiMode);
    } catch {
      // ignore
    }
  }, [uiMode]);

  // Operators & Current User
  const [operatorUsers, setOperatorUsers] = useState<OperatorUser[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.OPERATOR_USERS);
      return stored ? JSON.parse(stored) : INITIAL_OPERATORS;
    } catch {
      return INITIAL_OPERATORS;
    }
  });

  const [currentUser, setCurrentUser] = useState<OperatorUser | null>(() => {
    try {
      // Elimina cualquier rastro antiguo en localStorage para forzar login limpio en oficina
      localStorage.removeItem('isp_current_user_v1');
      const sessionStored = sessionStorage.getItem('isp_session_user_v2');
      if (sessionStored) {
        return JSON.parse(sessionStored);
      }
      // En el enlace directo / app instalada de Técnico en Campo, recuerda la sesión del técnico en su teléfono
      if (isFieldPortalUrl()) {
        const campoStored = localStorage.getItem('isp_campo_user_v1');
        if (campoStored) {
          const parsed = JSON.parse(campoStored) as OperatorUser;
          if (parsed && (parsed.role === 'tecnico' || parsed.username?.toLowerCase() === 'tecnico')) {
            return parsed;
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
      return stored ? JSON.parse(stored) : INITIAL_SUPPLIERS;
    } catch {
      return INITIAL_SUPPLIERS;
    }
  });

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      return stored ? JSON.parse(stored) : INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  const [ontUnits, setOntUnits] = useState<ONTUnit[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.ONT_UNITS);
      return stored ? JSON.parse(stored) : INITIAL_ONT_UNITS;
    } catch {
      return INITIAL_ONT_UNITS;
    }
  });

  const [movements, setMovements] = useState<Movement[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.MOVEMENTS);
      return stored ? JSON.parse(stored) : INITIAL_MOVEMENTS;
    } catch {
      return INITIAL_MOVEMENTS;
    }
  });

  const [exchangeRate, setExchangeRate] = useState<number>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.RATE);
      const parsed = stored ? parseFloat(stored) : 893.22;
      return Number.isFinite(parsed) && parsed > 0
        ? Math.round((parsed + Number.EPSILON) * 100) / 100
        : 893.22;
    } catch {
      return 893.22;
    }
  });

  const [bcvUpdatedAt, setBcvUpdatedAt] = useState<string>('');
  const [isFetchingBCV, setIsFetchingBCV] = useState<boolean>(false);

  // Auto-fetch live official BCV rate for the current day
  const fetchLiveBCVRate = async (): Promise<number> => {
    setIsFetchingBCV(true);
    try {
      const result = await fetchOfficialBCVRate();
      if (result.promedio && result.promedio > 0) {
        const cleanRate = Math.round((result.promedio + Number.EPSILON) * 100) / 100;
        setExchangeRate(cleanRate);
        setBcvUpdatedAt(result.fechaActualizacion);
        return cleanRate;
      }
    } catch (err) {
      console.warn('BCV en vivo no disponible, usando tasa guardada:', err);
    } finally {
      setIsFetchingBCV(false);
    }
    return exchangeRate;
  };

  useEffect(() => {
    fetchLiveBCVRate();
  }, []);

  const [dailyCashRecords, setDailyCashRecords] = useState<DailyCashRecord[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.DAILY_CASH);
      return stored ? JSON.parse(stored) : INITIAL_DAILY_CASH;
    } catch {
      return INITIAL_DAILY_CASH;
    }
  });

  const [sales, setSales] = useState<SaleInvoice[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SALES);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [warrantyReturns, setWarrantyReturns] = useState<WarrantyReturn[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.WARRANTY_RETURNS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [categories, setCategories] = useState<CategoryInfo[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (stored) {
        return mergeCategories(JSON.parse(stored), DEFAULT_CATEGORIES_LIST);
      }
      return DEFAULT_CATEGORIES_LIST;
    } catch {
      return DEFAULT_CATEGORIES_LIST;
    }
  });

  const [defectCategories, setDefectCategories] = useState<DefectCategoryInfo[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.DEFECT_CATEGORIES);
      if (stored) {
        return mergeDefectCategories(JSON.parse(stored), DEFAULT_DEFECT_CATEGORIES_LIST);
      }
      return DEFAULT_DEFECT_CATEGORIES_LIST;
    } catch {
      return DEFAULT_DEFECT_CATEGORIES_LIST;
    }
  });

  const [internetPlans, setInternetPlans] = useState<InternetPlan[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.INTERNET_PLANS);
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_INTERNET_PLAN];
    } catch {
      return [DEFAULT_INTERNET_PLAN];
    }
  });

  const [internetPayments, setInternetPayments] = useState<InternetPayment[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.INTERNET_PAYMENTS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const customersRef = useRef<CustomerRecord[]>(customers);
  customersRef.current = customers;
  const internetPaymentsRef = useRef<InternetPayment[]>(internetPayments);
  internetPaymentsRef.current = internetPayments;
  const hasHydratedCloudRef = useRef<boolean>(false);
  const isWipingInternetDataRef = useRef<boolean>(false);

  const [installationOrders, setInstallationOrders] = useState<InstallationOrder[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.INSTALLATION_ORDERS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const salesRef = useRef<SaleInvoice[]>(sales);
  salesRef.current = sales;
  const installationOrdersRef = useRef<InstallationOrder[]>(installationOrders);
  installationOrdersRef.current = installationOrders;
  const warrantyReturnsRef = useRef<WarrantyReturn[]>(warrantyReturns);
  warrantyReturnsRef.current = warrantyReturns;

  const [technicians, setTechnicians] = useState<Technician[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.TECHNICIANS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [globalSearchIntent, setGlobalSearchIntent] = useState<GlobalSearchIntent | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTabType>(() => {
    if (
      currentUser &&
      (currentUser.role === 'tecnico' || currentUser.username.toLowerCase() === 'tecnico')
    ) {
      return 'instalaciones';
    }
    if (
      currentUser &&
      (currentUser.role === 'cajero' ||
        currentUser.username.toLowerCase() === 'caja' ||
        currentUser.username.toLowerCase() === 'caka')
    ) {
      return 'pagos_internet';
    }
    try {
      const savedUi = localStorage.getItem('redsurca_ui_mode_v1');
      if (savedUi !== 'classic') return 'inicio';
    } catch {
      return 'inicio';
    }
    return 'caja';
  });

  const setUiMode = (mode: UiMode) => {
    setUiModeState(mode);
    if (mode === 'classic' && activeTab === 'inicio') {
      if (
        currentUser &&
        (currentUser.role === 'cajero' ||
          currentUser.username.toLowerCase() === 'caja' ||
          currentUser.username.toLowerCase() === 'caka')
      ) {
        setActiveTab('pagos_internet');
      } else if (currentUser && (currentUser.role === 'almacen' || currentUser.role === 'tecnico')) {
        setActiveTab('inventario');
      } else {
        setActiveTab('caja');
      }
    }
  };

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OPERATOR_USERS, JSON.stringify(operatorUsers));
      if (currentUser) {
        sessionStorage.setItem('isp_session_user_v2', JSON.stringify(currentUser));
        if (
          isFieldPortalUrl() &&
          (currentUser.role === 'tecnico' || currentUser.username.toLowerCase() === 'tecnico')
        ) {
          localStorage.setItem('isp_campo_user_v1', JSON.stringify(currentUser));
        }
      } else {
        sessionStorage.removeItem('isp_session_user_v2');
      }
      localStorage.removeItem('isp_current_user_v1');
      localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(suppliers));
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
      localStorage.setItem(STORAGE_KEYS.ONT_UNITS, JSON.stringify(ontUnits));
      localStorage.setItem(STORAGE_KEYS.MOVEMENTS, JSON.stringify(movements));
      localStorage.setItem(STORAGE_KEYS.DAILY_CASH, JSON.stringify(dailyCashRecords));
      localStorage.setItem(STORAGE_KEYS.RATE, exchangeRate.toString());
      localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
      localStorage.setItem(STORAGE_KEYS.WARRANTY_RETURNS, JSON.stringify(warrantyReturns));
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
      localStorage.setItem(STORAGE_KEYS.DEFECT_CATEGORIES, JSON.stringify(defectCategories));
      localStorage.setItem(STORAGE_KEYS.INTERNET_PLANS, JSON.stringify(internetPlans));
      localStorage.setItem(STORAGE_KEYS.INTERNET_PAYMENTS, JSON.stringify(internetPayments));
      localStorage.setItem(STORAGE_KEYS.INSTALLATION_ORDERS, JSON.stringify(installationOrders));
      localStorage.setItem(STORAGE_KEYS.TECHNICIANS, JSON.stringify(technicians));
    } catch {
      // ignore
    }
  }, [operatorUsers, currentUser, suppliers, products, ontUnits, movements, dailyCashRecords, exchangeRate, sales, customers, warrantyReturns, categories, defectCategories, internetPlans, internetPayments, installationOrders, technicians]);

  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const applyLocalEmptyReset = (adminAccount: OperatorUser) => {
    setSuppliers([]);
    setProducts([]);
    setOntUnits([]);
    setMovements([]);
    setDailyCashRecords([]);
    setSales([]);
    setCustomers([]);
    setWarrantyReturns([]);
    setCategories(DEFAULT_CATEGORIES_LIST);
    setDefectCategories(DEFAULT_DEFECT_CATEGORIES_LIST);
    setInternetPlans([DEFAULT_INTERNET_PLAN]);
    setInternetPayments([]);
    setInstallationOrders([]);
    setTechnicians([]);
    setOperatorUsers([adminAccount]);
    try {
      Object.values(STORAGE_KEYS).forEach((key) => {
        if (key !== STORAGE_KEYS.THEME_MODE && key !== STORAGE_KEYS.RATE) {
          localStorage.removeItem(key);
        }
      });
    } catch {
      // ignore
    }
  };

  // Active fetch for all collections from Firestore Cloud
  const refreshFromCloud = async () => {
    setIsSyncing(true);
    try {
      const connected = await testFirestoreConnection();

      if (connected) {
        const cleanResult = await ensureCleanStartResetOnce(INITIAL_OPERATORS[0]);
        if (cleanResult.wiped) {
          applyLocalEmptyReset(cleanResult.adminUser || INITIAL_OPERATORS[0]);
        }

        const ax3000Wiped = await ensureClearAx3000SerialsOnce();
        const ax3000MovsWiped = await ensureClearAx3000MovementsOnce();
        if (ax3000Wiped || ax3000MovsWiped) {
          const isAx3000 = (v?: string) => {
            const norm = (v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return norm.includes('onuapax3000') || norm.includes('ax3000');
          };
          setOntUnits((prev) =>
            prev.filter((u) => !isAx3000(u.productName) && !isAx3000(u.model))
          );
          setProducts((prev) =>
            prev.map((p) =>
              isAx3000(p.name) || isAx3000(p.model) || isAx3000(p.sku)
                ? { ...p, stock: 0 }
                : p
            )
          );
          setMovements((prev) =>
            prev.filter(
              (m) =>
                !(
                  m.type === 'ENTRADA' &&
                  (isAx3000(m.productName) || isAx3000(m.productSku) || isAx3000(m.productId))
                )
            )
          );
        }

        isWipingInternetDataRef.current = true;
        try {
          const internetCleanRes = await ensureClearInternetPaymentsAndCustomersOnce();
          if (internetCleanRes.wiped) {
            customersRef.current = [];
            internetPaymentsRef.current = [];
            setCustomers([]);
            setInternetPayments([]);
            try {
              localStorage.removeItem(STORAGE_KEYS.CUSTOMERS);
              localStorage.removeItem(STORAGE_KEYS.INTERNET_PAYMENTS);
            } catch {
              // ignore
            }
          }

          const pendingCleanRes = await ensureDeletePendingCustomersOnce();
          if (pendingCleanRes.cleaned && pendingCleanRes.deletedCustomerIds.length > 0) {
            const removedSet = new Set(pendingCleanRes.deletedCustomerIds);
            const remaining = customersRef.current.filter((c) => !removedSet.has(c.id));
            customersRef.current = remaining;
            setCustomers(remaining);
            try {
              localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(remaining));
            } catch {
              // ignore
            }
          }
        } finally {
          isWipingInternetDataRef.current = false;
        }
      }

      const [
        cloudUsers,
        cloudProducts,
        cloudUnits,
        cloudMovements,
        cloudCash,
        cloudSuppliers,
        cloudSales,
        cloudCustomers,
        cloudWarrantyReturns,
        cloudCategories,
        cloudDefectCategories,
        cloudInternetPlans,
        cloudInternetPayments,
        cloudInstallationOrders,
        cloudTechnicians,
      ] = await Promise.all([
        fetchOperatorsFromCloud(),
        fetchProductsFromCloud(),
        fetchONTUnitsFromCloud(),
        fetchMovementsFromCloud(),
        fetchDailyCashFromCloud(),
        fetchSuppliersFromCloud(),
        fetchSalesFromCloud(),
        fetchCustomersFromCloud(),
        fetchWarrantyReturnsFromCloud(),
        fetchCategoriesFromCloud(),
        fetchDefectCategoriesFromCloud(),
        fetchInternetPlansFromCloud(),
        fetchInternetPaymentsFromCloud(),
        fetchInstallationOrdersFromCloud(),
        fetchTechniciansFromCloud(),
      ]);

      if (cloudUsers !== null) {
        if (cloudUsers.length > 0) {
          let mergedUsers = cloudUsers;
          const hasTecnico = cloudUsers.some(
            (u) => u.username.trim().toLowerCase() === 'tecnico'
          );
          const defaultTecnico = INITIAL_OPERATORS.find((u) => u.username === 'tecnico');
          if (!hasTecnico && defaultTecnico && connected) {
            await saveOperatorToCloud(defaultTecnico);
            mergedUsers = [...cloudUsers, defaultTecnico];
          }
          setOperatorUsers(mergedUsers);
        } else if (connected) {
          for (const op of INITIAL_OPERATORS) {
            await saveOperatorToCloud(op);
          }
          setOperatorUsers(INITIAL_OPERATORS);
        }
      }
      if (cloudProducts !== null) {
        setProducts(cloudProducts);
      }
      if (cloudUnits !== null) {
        setOntUnits(cloudUnits);
      }
      if (cloudMovements !== null) {
        setMovements(cloudMovements);
      }
      if (cloudCash !== null) {
        setDailyCashRecords(cloudCash);
      }
      if (cloudSuppliers !== null) {
        setSuppliers(cloudSuppliers);
      }
      if (cloudSales !== null) {
        setSales(cloudSales);
      }
      if (cloudCustomers !== null) {
        setCustomers(cloudCustomers);
      }
      if (cloudWarrantyReturns !== null) {
        setWarrantyReturns(cloudWarrantyReturns);
      }
      if (cloudCategories !== null) {
        setCategories(mergeCategories(cloudCategories, DEFAULT_CATEGORIES_LIST));
      }
      if (cloudDefectCategories !== null) {
        setDefectCategories(
          mergeDefectCategories(cloudDefectCategories, DEFAULT_DEFECT_CATEGORIES_LIST)
        );
      }
      if (cloudInternetPlans !== null) {
        if (cloudInternetPlans.length > 0) {
          setInternetPlans(cloudInternetPlans);
        } else if (connected) {
          await saveInternetPlanToCloud(DEFAULT_INTERNET_PLAN);
          setInternetPlans([DEFAULT_INTERNET_PLAN]);
        }
      }
      if (cloudInternetPayments !== null) {
        setInternetPayments(cloudInternetPayments);
      }
      if (cloudInstallationOrders !== null) {
        setInstallationOrders(cloudInstallationOrders);
      }
      if (cloudTechnicians !== null) {
        setTechnicians(cloudTechnicians);
      }

      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(connected);
      hasHydratedCloudRef.current = true;
    } catch (err) {
      console.warn('Error refreshing from cloud:', err);
      setIsCloudSynced(false);
    } finally {
      setIsSyncing(false);
    }
  };

  // Real-time Firestore Subscriptions for instantaneous multi-device sync
  useEffect(() => {
    // 1. Initial hydration fetch from cloud
    refreshFromCloud();

    // 2. Real-time active listener: ONTs (S/N & MAC)
    const unsubONT = subscribeToONTUnits((units) => {
      if (Array.isArray(units)) {
        setOntUnits(units);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 3. Real-time active listener: Movements (Entradas & Salidas)
    const unsubMov = subscribeToMovements((movs) => {
      if (Array.isArray(movs)) {
        setMovements(movs);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 4. Real-time active listener: Products & Stocks
    const unsubProd = subscribeToProducts((prods) => {
      if (Array.isArray(prods)) {
        setProducts(prods);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 5. Real-time active listener: Daily Cash Records
    const unsubCash = subscribeToDailyCash((records) => {
      if (Array.isArray(records)) {
        setDailyCashRecords(records);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 6. Real-time active listener: Suppliers
    const unsubSup = subscribeToSuppliers((sups) => {
      if (Array.isArray(sups)) {
        setSuppliers(sups);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 7. Real-time active listener: Operators / Users
    const unsubUsers = subscribeToOperators((users) => {
      if (Array.isArray(users) && users.length > 0) {
        setOperatorUsers(users);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 8. Real-time active listener: Sales & Invoices
    const unsubSales = subscribeToSales((salesData) => {
      if (Array.isArray(salesData)) {
        setSales(salesData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 9. Real-time active listener: Registered Customers
    const unsubCustomers = subscribeToCustomers((custData) => {
      if (Array.isArray(custData)) {
        setCustomers(custData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 10. Real-time active listener: Warranty Returns & Replacements
    const unsubWarranty = subscribeToWarrantyReturns((wrData) => {
      if (Array.isArray(wrData)) {
        setWarrantyReturns(wrData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 11. Real-time active listener: Categories
    const unsubCategories = subscribeToCategories((catsData) => {
      if (Array.isArray(catsData)) {
        setCategories(mergeCategories(catsData, DEFAULT_CATEGORIES_LIST));
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 12. Real-time active listener: Defect Categories
    const unsubDefects = subscribeToDefectCategories((defData) => {
      if (Array.isArray(defData)) {
        setDefectCategories(mergeDefectCategories(defData, DEFAULT_DEFECT_CATEGORIES_LIST));
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 13. Real-time active listener: Internet Plans
    const unsubPlans = subscribeToInternetPlans((plansData) => {
      if (Array.isArray(plansData) && plansData.length > 0) {
        setInternetPlans(plansData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 14. Real-time active listener: Internet Payments
    const unsubIntPayments = subscribeToInternetPayments((payData) => {
      if (Array.isArray(payData)) {
        setInternetPayments(payData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 15. Real-time active listener: Installation Orders
    const unsubInstallOrders = subscribeToInstallationOrders((ordersData) => {
      if (Array.isArray(ordersData)) {
        setInstallationOrders(ordersData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 16. Real-time active listener: Technicians Directory
    const unsubTechnicians = subscribeToTechnicians((techsData) => {
      if (Array.isArray(techsData)) {
        setTechnicians(techsData);
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    return () => {
      unsubONT();
      unsubMov();
      unsubProd();
      unsubCash();
      unsubSup();
      unsubUsers();
      unsubSales();
      unsubCustomers();
      unsubWarranty();
      unsubCategories();
      unsubDefects();
      unsubPlans();
      unsubIntPayments();
      unsubInstallOrders();
      unsubTechnicians();
    };
  }, []);

  // Recalculate ONT stocks accurately whenever ontUnits change and sync to Cloud
  useEffect(() => {
    setProducts((prev) =>
      prev.map((prod) => {
        if (!prod.isONT) return prod;
        const availableCount = ontUnits.filter(
          (u) => u.productId === prod.id && u.status === 'disponible'
        ).length;
        if (prod.stock !== availableCount) {
          const updated = { ...prod, stock: availableCount };
          saveProductToCloud(updated);
          return updated;
        }
        return prod;
      })
    );
  }, [ontUnits]);

  // Auth Operations (supports instant login from any device worldwide via Firestore lookup)
  const login = async (
    usernameInput: string,
    passwordInput: string
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanUser = usernameInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();

    let candidateList = operatorUsers;
    let found = candidateList.find(
      (u) => u.username.toLowerCase() === cleanUser && u.passwordHash === cleanPass
    );

    // Always verify live against Firestore if not matched locally (e.g. brand-new device or recently registered user)
    if (!found) {
      const cloudUsers = await fetchOperatorsFromCloud();
      if (cloudUsers && cloudUsers.length > 0) {
        candidateList = cloudUsers;
        setOperatorUsers(cloudUsers);
        found = cloudUsers.find(
          (u) => u.username.toLowerCase() === cleanUser && u.passwordHash === cleanPass
        );
      }
    }

    // Fallback: permitir acceso inmediato con usuario caja (o alias caka) y clave caja123
    if (!found && (cleanUser === 'caja' || cleanUser === 'caka') && cleanPass === 'caja123') {
      const existingCaja = candidateList.find(
        (u) =>
          (u.username.toLowerCase() === 'caja' || u.username.toLowerCase() === 'caka') &&
          u.passwordHash === cleanPass
      );
      if (existingCaja) {
        found = existingCaja;
      } else {
        const defaultCaja: OperatorUser = {
          id: 'USR-002',
          username: cleanUser === 'caka' ? 'caka' : 'caja',
          name: 'Operador de Caja',
          role: 'cajero',
          passwordHash: 'caja123',
          createdAt: new Date().toISOString(),
        };
        candidateList = [...candidateList, defaultCaja];
        found = defaultCaja;
      }
    }

    // Fallback: permitir acceso inmediato con usuario tecnico y clave tecnico123
    if (!found && cleanUser === 'tecnico' && cleanPass === 'tecnico123') {
      const existingTecnico = candidateList.find(
        (u) => u.username.toLowerCase() === 'tecnico' && u.passwordHash === cleanPass
      );
      if (existingTecnico) {
        found = existingTecnico;
      } else {
        const defaultTecnico: OperatorUser = {
          id: 'USR-003',
          username: 'tecnico',
          name: 'Técnico de Campo',
          role: 'tecnico',
          passwordHash: 'tecnico123',
          createdAt: new Date().toISOString(),
        };
        candidateList = [...candidateList, defaultTecnico];
        found = defaultTecnico;
      }
    }

    if (found) {
      const updatedUser = { ...found, lastLogin: new Date().toISOString() };
      setCurrentUser(updatedUser);
      setOperatorUsers(
        candidateList.map((u) => (u.id === found!.id ? updatedUser : u))
      );
      await saveOperatorToCloud(updatedUser);

      // Route according to role (tecnico activa Instalaciones en Campo, caja activa Pagos Internet)
      const lowerName = found.username.toLowerCase();
      if (found.role === 'tecnico' || lowerName === 'tecnico') {
        setActiveTab('instalaciones');
      } else if (found.role === 'cajero' || lowerName === 'caja' || lowerName === 'caka') {
        setActiveTab('pagos_internet');
      } else if (found.role === 'almacen') {
        setActiveTab('inventario');
      } else {
        setActiveTab(uiMode === 'modern' ? 'inicio' : 'caja');
      }

      return { success: true };
    }

    return { success: false, error: 'Usuario o contraseña incorrectos.' };
  };

  const logout = () => {
    setCurrentUser(null);
    try {
      sessionStorage.removeItem('isp_session_user_v2');
      localStorage.removeItem('isp_current_user_v1');
      localStorage.removeItem('isp_campo_user_v1');
    } catch {
      // ignore
    }
  };

  const addOperatorUser = (userData: Omit<OperatorUser, 'id' | 'createdAt'>) => {
    const newUser: OperatorUser = {
      ...userData,
      id: `USR-${Date.now().toString().slice(-4)}`,
      username: userData.username.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };

    setOperatorUsers((prev) => [...prev, newUser]);
    saveOperatorToCloud(newUser);
  };

  const deleteOperatorUser = (id: string) => {
    setOperatorUsers((prev) => prev.filter((u) => u.id !== id));
    deleteOperatorFromCloud(id);
  };

  const updateOperatorPassword = (id: string, newPass: string) => {
    setOperatorUsers((prev) =>
      prev.map((u) => {
        if (u.id === id) {
          const updated = { ...u, passwordHash: newPass.trim() };
          saveOperatorToCloud(updated);
          return updated;
        }
        return u;
      })
    );
  };

  const getAvailableONTs = (productId?: string) => {
    return ontUnits.filter((u) => {
      const matchStatus = u.status === 'disponible';
      return productId ? matchStatus && u.productId === productId : matchStatus;
    });
  };

  // Register Entry (Entrada de Mercancía) - Atomic commit to Cloud & Local
  const registerEntry = async ({
    productId,
    productSnapshot,
    supplierId,
    invoiceOrDoc,
    quantity,
    serials = [],
    notes = '',
  }: {
    productId: string;
    productSnapshot?: Product;
    supplierId?: string;
    invoiceOrDoc: string;
    quantity: number;
    serials?: Array<{ serialNumber: string; macAddress: string }>;
    notes?: string;
  }): Promise<void> => {
    const product = products.find((p) => p.id === productId) || productSnapshot;
    if (!product) {
      throw new Error('No se encontró el artículo seleccionado para registrar la entrada.');
    }

    const supplier = suppliers.find((s) => s.id === supplierId);
    const timestamp = new Date().toISOString();
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const movId = `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    const operatorName = currentUser?.name || 'Encargado de Almacén';

    const normalizedSerials = (serials || [])
      .map((sn) => ({
        serialNumber: (sn.serialNumber || '').trim().toUpperCase().slice(0, 64),
        macAddress: (sn.macAddress || '').trim().toUpperCase() || 'N/A',
      }))
      .filter((sn) => sn.serialNumber.length > 0);

    const isSerializedEntry = product.isONT || normalizedSerials.length > 0;

    if (isSerializedEntry) {
      const newUnits: ONTUnit[] = normalizedSerials.map((sn, idx) => ({
        id: `ONT-U-${uniqueSuffix}-${idx}`,
        productId: product.id,
        productName: product.name,
        model: product.model,
        brand: product.brand,
        serialNumber: sn.serialNumber,
        macAddress: sn.macAddress,
        status: 'disponible',
        entryDate: timestamp,
        entryDocument: invoiceOrDoc,
        supplierName: supplier?.name || '',
        notes: notes || '',
      }));

      const existingAvailableCount = ontUnits.filter(
        (u) => u.productId === product.id && u.status === 'disponible'
      ).length;
      const updatedProduct: Product = {
        ...product,
        isONT: true,
        stock: existingAvailableCount + newUnits.length,
      };

      const newMovement: Movement = {
        id: movId,
        type: 'ENTRADA',
        date: timestamp,
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        isONT: true,
        quantity: normalizedSerials.length > 0 ? normalizedSerials.length : quantity,
        unit: 'unidad',
        supplierId: supplier?.id || '',
        supplierName: supplier?.name || '',
        invoiceOrDoc,
        selectedSerials: normalizedSerials.map((s) => ({
          serialNumber: s.serialNumber,
          macAddress: s.macAddress,
        })),
        notes:
          notes ||
          `Entrada de ${normalizedSerials.length} equipos registrados con Serial/MAC`,
        createdBy: operatorName,
      };

      if (newUnits.length > 0) {
        setOntUnits((prev) => [...newUnits, ...prev]);
      }
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        return exists
          ? prev.map((p) => (p.id === product.id ? updatedProduct : p))
          : [updatedProduct, ...prev];
      });
      setMovements((prev) => [newMovement, ...prev]);

      await savePurchaseEntryAtomicallyToCloud({
        ontUnits: newUnits,
        movement: newMovement,
        updatedProduct,
      });
    } else {
      const updatedProduct: Product = { ...product, stock: product.stock + quantity };
      const newMovement: Movement = {
        id: movId,
        type: 'ENTRADA',
        date: timestamp,
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        isONT: false,
        quantity,
        unit: product.unit,
        supplierId: supplier?.id || '',
        supplierName: supplier?.name || '',
        invoiceOrDoc,
        notes: notes || `Recepción conforme de ${quantity} ${product.unit}`,
        createdBy: operatorName,
      };

      setProducts((prev) => {
        const exists = prev.some((p) => p.id === productId);
        return exists
          ? prev.map((p) => (p.id === productId ? updatedProduct : p))
          : [updatedProduct, ...prev];
      });
      setMovements((prev) => [newMovement, ...prev]);

      await savePurchaseEntryAtomicallyToCloud({
        movement: newMovement,
        updatedProduct,
      });
    }
  };

  // Supplier CRUD
  const addSupplier = (supplierData: Omit<Supplier, 'id' | 'createdAt'>): Supplier => {
    const newSupplier: Supplier = {
      ...supplierData,
      id: `PROV-${Date.now().toString().slice(-5)}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => [newSupplier, ...prev]);
    saveSupplierToCloud(newSupplier);
    return newSupplier;
  };

  const updateSupplier = (updated: Supplier) => {
    setSuppliers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    saveSupplierToCloud(updated);
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    deleteSupplierFromCloud(id);
  };

  // Product CRUD
  const addProduct = ({
    initialSerials = [],
    initialStock = 0,
    ...productData
  }: Omit<Product, 'id' | 'stock'> & {
    initialSerials?: Array<{ serialNumber: string; macAddress: string }>;
    initialStock?: number;
  }): Product => {
    const normalizedInitialSerials = (initialSerials || [])
      .map((sn) => ({
        serialNumber: (sn.serialNumber || '').trim().toUpperCase().slice(0, 64),
        macAddress: (sn.macAddress || '').trim().toUpperCase() || 'N/A',
      }))
      .filter((sn) => sn.serialNumber.length > 0);

    const newId = `PROD-${Date.now().toString().slice(-5)}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const isSerialized = productData.isONT || normalizedInitialSerials.length > 0;
    const calculatedStock = isSerialized ? normalizedInitialSerials.length : initialStock;

    const newProduct: Product = {
      ...productData,
      isONT: isSerialized,
      id: newId,
      stock: calculatedStock,
    };

    setProducts((prev) => [newProduct, ...prev]);

    if (isSerialized && normalizedInitialSerials.length > 0) {
      const timestamp = new Date().toISOString();
      const operatorName = currentUser?.name || 'Encargado de Almacén';
      const suffix = `${Date.now()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

      const newUnits: ONTUnit[] = normalizedInitialSerials.map((sn, idx) => ({
        id: `ONT-U-${suffix}-${idx}`,
        productId: newId,
        productName: newProduct.name,
        model: newProduct.model,
        brand: newProduct.brand,
        serialNumber: sn.serialNumber,
        macAddress: sn.macAddress,
        status: 'disponible',
        entryDate: timestamp,
        entryDocument: 'INVENTARIO-INICIAL',
        notes: 'Carga inicial al registrar producto',
      }));

      setOntUnits((prev) => [...newUnits, ...prev]);

      const newMov: Movement = {
        id: `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
        type: 'ENTRADA',
        date: timestamp,
        productId: newId,
        productName: newProduct.name,
        productSku: newProduct.sku,
        isONT: true,
        quantity: normalizedInitialSerials.length,
        unit: 'unidad',
        invoiceOrDoc: 'INVENTARIO-INICIAL',
        selectedSerials: normalizedInitialSerials,
        notes: 'Inventario inicial al registrar la mercancía',
        createdBy: operatorName,
      };

      setMovements((prev) => [newMov, ...prev]);
      savePurchaseEntryAtomicallyToCloud({
        ontUnits: newUnits,
        movement: newMov,
        updatedProduct: newProduct,
      }).catch((err) => {
        console.warn('Error sincronizando producto inicial en Firestore:', err);
      });
    } else {
      saveProductToCloud(newProduct);
    }

    return newProduct;
  };

  const updateProduct = (updated: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    saveProductToCloud(updated);
  };

  // Daily Cash Actions (Arqueo y Cuadre de Caja Diario)
  const getDailyCashRecord = (dateKey: string): DailyCashRecord => {
    const found = dailyCashRecords.find((r) => r.date === dateKey);
    if (found) return found;
    return createEmptyDailyRecord(dateKey, exchangeRate);
  };

  const saveDailyCash = async (record: DailyCashRecord): Promise<void> => {
    const updated = { ...record, updatedAt: new Date().toISOString() };
    setDailyCashRecords((prev) => {
      const filtered = prev.filter((r) => r.date !== record.date);
      return [updated, ...filtered].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    });
    await saveDailyCashToCloud(updated);
  };

  const updateDailyCashField = (dateKey: string, field: keyof DailyCashRecord, value: any) => {
    setDailyCashRecords((prev) => {
      const existing = prev.find((r) => r.date === dateKey) || createEmptyDailyRecord(dateKey, exchangeRate);
      const updated: DailyCashRecord = {
        ...existing,
        [field]: value,
        updatedAt: new Date().toISOString(),
      };
      saveDailyCashToCloud(updated);
      const filtered = prev.filter((r) => r.date !== dateKey);
      return [updated, ...filtered];
    });
  };

  const addQuickCashEntry = (dateKey: string, entryData: Omit<QuickCashEntry, 'id' | 'dateKey' | 'time'>) => {
    const timeNow = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const newEntry: QuickCashEntry = {
      ...entryData,
      id: `ENT-${Date.now().toString().slice(-5)}`,
      dateKey,
      time: timeNow,
    };

    setDailyCashRecords((prev) => {
      const current = prev.find((r) => r.date === dateKey) || createEmptyDailyRecord(dateKey, exchangeRate);
      const updatedEntries = [newEntry, ...current.entries];

      let usdCash = 0;
      let usdZelle = 0;
      let bsCash = 0;
      let bsTransfer = 0;
      let bsPos = 0;

      const concepts: Record<PaymentConcept, { usd: number; bs: number; qty?: number }> = {
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0, qty: current.conceptTotals?.MENSUALIDAD_INTERNET?.qty || 0 },
        ANTENA: { usd: 0, bs: 0, qty: current.conceptTotals?.ANTENA?.qty || 0 },
        ROUTER_WIFI: { usd: 0, bs: 0, qty: current.conceptTotals?.ROUTER_WIFI?.qty || 0 },
        MINI_UPS: { usd: 0, bs: 0, qty: current.conceptTotals?.MINI_UPS?.qty || 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0, qty: current.conceptTotals?.RELOJ_ACCESORIOS?.qty || 0 },
        ONU_WIFI: { usd: 0, bs: 0, qty: current.conceptTotals?.ONU_WIFI?.qty || 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0, qty: current.conceptTotals?.PRODUCTOS_VARIOS?.qty || 0 },
      };

      updatedEntries.forEach((e) => {
        if (e.paymentMethod === 'USD_EFECTIVO') usdCash += e.amount;
        else if (e.paymentMethod === 'USD_ZELLE') usdZelle += e.amount;
        else if (e.paymentMethod === 'BS_EFECTIVO') bsCash += e.amount;
        else if (e.paymentMethod === 'BS_TRANSFERENCIA') bsTransfer += e.amount;
        else if (e.paymentMethod === 'BS_PUNTO_VENTA') bsPos += e.amount;

        if (concepts[e.concept]) {
          if (e.currency === 'USD') {
            concepts[e.concept].usd += e.amount;
          } else {
            concepts[e.concept].bs += e.amount;
          }
          concepts[e.concept].qty = (concepts[e.concept].qty || 0) + 1;
        }
      });

      const updatedRecord: DailyCashRecord = {
        ...current,
        usdCash,
        usdZelle,
        bsCash,
        bsTransfer,
        bsPos,
        conceptTotals: concepts,
        entries: updatedEntries,
        updatedAt: new Date().toISOString(),
      };

      saveDailyCashToCloud(updatedRecord);
      const filtered = prev.filter((r) => r.date !== dateKey);
      return [updatedRecord, ...filtered];
    });
  };

  const deleteQuickCashEntry = (dateKey: string, entryId: string) => {
    setDailyCashRecords((prev) => {
      const current = prev.find((r) => r.date === dateKey);
      if (!current) return prev;

      const updatedEntries = current.entries.filter((e) => e.id !== entryId);

      let usdCash = 0;
      let usdZelle = 0;
      let bsCash = 0;
      let bsTransfer = 0;
      let bsPos = 0;

      const concepts: Record<PaymentConcept, { usd: number; bs: number; qty?: number }> = {
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0, qty: current.conceptTotals?.MENSUALIDAD_INTERNET?.qty || 0 },
        ANTENA: { usd: 0, bs: 0, qty: current.conceptTotals?.ANTENA?.qty || 0 },
        ROUTER_WIFI: { usd: 0, bs: 0, qty: current.conceptTotals?.ROUTER_WIFI?.qty || 0 },
        MINI_UPS: { usd: 0, bs: 0, qty: current.conceptTotals?.MINI_UPS?.qty || 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0, qty: current.conceptTotals?.RELOJ_ACCESORIOS?.qty || 0 },
        ONU_WIFI: { usd: 0, bs: 0, qty: current.conceptTotals?.ONU_WIFI?.qty || 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0, qty: current.conceptTotals?.PRODUCTOS_VARIOS?.qty || 0 },
      };

      updatedEntries.forEach((e) => {
        if (e.paymentMethod === 'USD_EFECTIVO') usdCash += e.amount;
        else if (e.paymentMethod === 'USD_ZELLE') usdZelle += e.amount;
        else if (e.paymentMethod === 'BS_EFECTIVO') bsCash += e.amount;
        else if (e.paymentMethod === 'BS_TRANSFERENCIA') bsTransfer += e.amount;
        else if (e.paymentMethod === 'BS_PUNTO_VENTA') bsPos += e.amount;

        if (concepts[e.concept]) {
          if (e.currency === 'USD') {
            concepts[e.concept].usd += e.amount;
          } else {
            concepts[e.concept].bs += e.amount;
          }
        }
      });

      const updatedRecord: DailyCashRecord = {
        ...current,
        usdCash,
        usdZelle,
        bsCash,
        bsTransfer,
        bsPos,
        conceptTotals: concepts,
        entries: updatedEntries,
        updatedAt: new Date().toISOString(),
      };

      saveDailyCashToCloud(updatedRecord);
      const filtered = prev.filter((r) => r.date !== dateKey);
      return [updatedRecord, ...filtered];
    });
  };

  // Sync entire local dataset to Firestore cloud database
  const syncAllToCloud = async () => {
    for (const p of products) await saveProductToCloud(p);
    for (const u of ontUnits) await saveONTUnitToCloud(u);
    for (const s of suppliers) await saveSupplierToCloud(s);
    for (const m of movements) await saveMovementToCloud(m);
    for (const c of dailyCashRecords) await saveDailyCashToCloud(c);
    for (const usr of operatorUsers) await saveOperatorToCloud(usr);
    for (const sale of sales) await saveSaleToCloud(sale);
    for (const cust of customers) await saveCustomerToCloud(cust);
    for (const wr of warrantyReturns) await saveWarrantyReturnToCloud(wr);
    for (const cat of categories) await saveCategoryToCloud(cat);
    for (const def of defectCategories) await saveDefectCategoryToCloud(def);
    for (const pl of internetPlans) await saveInternetPlanToCloud(pl);
    for (const pay of internetPayments) await saveInternetPaymentToCloud(pay);
    for (const ord of installationOrders) await saveInstallationOrderToCloud(ord);
    for (const tech of technicians) await saveTechnicianToCloud(tech);
  };

  // Sales & Multicurrency Split Invoicing Engine
  const createSaleInvoice = async (saleData: Omit<SaleInvoice, 'id' | 'createdAt'>): Promise<SaleInvoice> => {
    const timestamp = new Date().toISOString();
    const saleId = `FAC-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

    const newSale: SaleInvoice = {
      ...saleData,
      id: saleId,
      createdAt: timestamp,
    };

    // 1. Descontar inventario de cada producto y dar salida a seriales si es ONT
    for (const item of saleData.items) {
      if (item.isONT && item.selectedSerials && item.selectedSerials.length > 0) {
        const serialStrings = item.selectedSerials.map((s) => s.serialNumber.trim().toUpperCase());

        // Actualizar estado de las ONTs seleccionadas a instalado_salida
        setOntUnits((prev) =>
          prev.map((unit) => {
            if (serialStrings.includes(unit.serialNumber.trim().toUpperCase())) {
              const updatedUnit: ONTUnit = {
                ...unit,
                status: 'instalado_salida',
                exitDate: timestamp,
                exitDocument: saleData.invoiceNumber,
                recipient: `${saleData.customer.name} (CI: ${saleData.customer.idDoc})`,
                notes: `Venta Factura ${saleData.invoiceNumber}`,
              };
              saveONTUnitToCloud(updatedUnit);
              return updatedUnit;
            }
            return unit;
          })
        );

        // Registrar movimiento de SALIDA por venta de ONT
        const newMov: Movement = {
          id: `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
          type: 'SALIDA',
          date: timestamp,
          productId: item.productId,
          productName: item.productName,
          productSku: item.sku,
          isONT: true,
          quantity: item.selectedSerials.length,
          unit: 'unidad',
          recipientName: `${saleData.customer.name} (CI: ${saleData.customer.idDoc})`,
          workOrderOrDestination: `Factura ${saleData.invoiceNumber}`,
          saleInvoiceId: saleId,
          invoiceOrDoc: saleData.invoiceNumber,
          selectedSerials: item.selectedSerials.map((s) => ({
            serialNumber: s.serialNumber,
            macAddress: s.macAddress,
          })),
          notes: `Venta Factura ${saleData.invoiceNumber} - Cliente: ${saleData.customer.name}`,
          createdBy: saleData.sellerName,
        };
        setMovements((prev) => [newMov, ...prev]);
        saveMovementToCloud(newMov);
      } else {
        // Descontar stock de mercancía general
        setProducts((prev) =>
          prev.map((prod) => {
            if (prod.id === item.productId) {
              const newStock = Math.max(0, prod.stock - item.quantity);
              const updatedProd = { ...prod, stock: newStock };
              saveProductToCloud(updatedProd);
              return updatedProd;
            }
            return prod;
          })
        );

        // Registrar movimiento de SALIDA por venta general
        const newMov: Movement = {
          id: `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
          type: 'SALIDA',
          date: timestamp,
          productId: item.productId,
          productName: item.productName,
          productSku: item.sku,
          isONT: false,
          quantity: item.quantity,
          unit: item.unit,
          recipientName: `${saleData.customer.name} (CI: ${saleData.customer.idDoc})`,
          workOrderOrDestination: `Factura ${saleData.invoiceNumber}`,
          saleInvoiceId: saleId,
          invoiceOrDoc: saleData.invoiceNumber,
          notes: `Venta Factura ${saleData.invoiceNumber} - Cliente: ${saleData.customer.name}`,
          createdBy: saleData.sellerName,
        };
        setMovements((prev) => [newMov, ...prev]);
        saveMovementToCloud(newMov);
      }
    }

    // 2. Integrar automáticamente el pago fraccionado al Cuadre de Caja del día
    const todayKey = timestamp.slice(0, 10);
    const currentDayRecord = getDailyCashRecord(todayKey);

    // Mapear el concepto de ingreso
    let targetConcept: PaymentConcept = saleData.concept;
    if (!targetConcept && saleData.items.length > 0) {
      const first = saleData.items[0];
      if (first.isONT) targetConcept = 'ONU_WIFI';
      else if (first.productName.toLowerCase().includes('router')) targetConcept = 'ROUTER_WIFI';
      else if (first.productName.toLowerCase().includes('antena')) targetConcept = 'ANTENA';
      else if (first.productName.toLowerCase().includes('ups')) targetConcept = 'MINI_UPS';
      else targetConcept = 'PRODUCTOS_VARIOS';
    }

    const currentConcepts = { ...currentDayRecord.conceptTotals };
    if (!currentConcepts[targetConcept]) {
      currentConcepts[targetConcept] = { usd: 0, bs: 0, qty: 0 };
    }

    const totalUsdPortion = (saleData.splitPayment.usdCash || 0) + (saleData.splitPayment.usdZelle || 0);
    const totalBsPortion =
      (saleData.splitPayment.bsCash || 0) +
      (saleData.splitPayment.bsTransfer || 0) +
      (saleData.splitPayment.bsPos || 0);
    const soldItemsQty = saleData.items.reduce((sum, item) => sum + (item.quantity || 0), 0);

    currentConcepts[targetConcept] = {
      usd: Number(((currentConcepts[targetConcept]?.usd || 0) + totalUsdPortion).toFixed(2)),
      bs: Number(((currentConcepts[targetConcept]?.bs || 0) + totalBsPortion).toFixed(2)),
      qty: Number(((currentConcepts[targetConcept]?.qty || 0) + soldItemsQty).toFixed(0)),
    };

    const updatedDailyCash: DailyCashRecord = {
      ...currentDayRecord,
      usdCash: Number(((currentDayRecord.usdCash || 0) + (saleData.splitPayment.usdCash || 0)).toFixed(2)),
      usdZelle: Number(((currentDayRecord.usdZelle || 0) + (saleData.splitPayment.usdZelle || 0)).toFixed(2)),
      bsCash: Number(((currentDayRecord.bsCash || 0) + (saleData.splitPayment.bsCash || 0)).toFixed(2)),
      bsTransfer: Number(((currentDayRecord.bsTransfer || 0) + (saleData.splitPayment.bsTransfer || 0)).toFixed(2)),
      bsPos: Number(((currentDayRecord.bsPos || 0) + (saleData.splitPayment.bsPos || 0)).toFixed(2)),
      conceptTotals: currentConcepts,
      updatedAt: timestamp,
    };

    saveDailyCash(updatedDailyCash).catch((err) => {
      console.warn('Error sincronizando cuadre tras venta:', err);
    });

    // 3. Guardar factura en estado local y Firestore
    setSales((prev) => [newSale, ...prev]);
    await saveSaleToCloud(newSale);

    return newSale;
  };

  const cancelSaleInvoice = async (saleId: string) => {
    setSales((prev) =>
      prev.map((s) => {
        if (s.id === saleId) {
          const updated: SaleInvoice = { ...s, status: 'ANULADA' };
          saveSaleToCloud(updated);
          return updated;
        }
        return s;
      })
    );
  };

  // Register or update a customer in the persisted directory
  const saveCustomer = async (
    customerData: CustomerInfo,
    existingId?: string
  ): Promise<CustomerRecord> => {
    const cleanIdDoc = customerData.idDoc.trim().toUpperCase();
    const cleanName = customerData.name.trim().toUpperCase();
    const cleanPhone = (customerData.phone || '').trim();
    const cleanEmail = (customerData.email || '').trim();
    const cleanAddress = (customerData.address || '').trim();

    const sanitizedDocKey = cleanIdDoc.replace(/[^A-Z0-9_-]/g, '_').slice(0, 100);
    const existing = existingId
      ? customers.find((c) => c.id === existingId)
      : customers.find((c) => c.idDoc.trim().toUpperCase() === cleanIdDoc);
    const docId =
      existingId ||
      existing?.id ||
      (sanitizedDocKey ? `CUST-${sanitizedDocKey}` : `CUST-${Date.now()}`);
    const nowIso = new Date().toISOString();

    const cleanContracts =
      customerData.contracts !== undefined
        ? customerData.contracts.map((ct, idx) => ({
            id: ct.id || `CTR-${idx + 1}`,
            contractNumber: (ct.contractNumber || '').trim(),
            ip: (ct.ip || '').trim(),
            mac: (ct.mac || '').trim().toUpperCase(),
            address: (ct.address || '').trim(),
          }))
        : existing?.contracts;

    const primaryContract = cleanContracts && cleanContracts.length > 0 ? cleanContracts[0] : undefined;
    const cleanContractNumber =
      customerData.contractNumber !== undefined
        ? customerData.contractNumber.trim()
        : primaryContract?.contractNumber ?? existing?.contractNumber;
    const cleanIp =
      customerData.ip !== undefined
        ? customerData.ip.trim()
        : primaryContract?.ip ?? existing?.ip;
    const cleanMac =
      customerData.mac !== undefined
        ? customerData.mac.trim().toUpperCase()
        : primaryContract?.mac ?? existing?.mac;
    const cleanHasMore =
      customerData.hasMoreContracts !== undefined
        ? Boolean(customerData.hasMoreContracts)
        : existing?.hasMoreContracts ?? (cleanContracts ? cleanContracts.length > 1 : false);

    const cleanRegDate =
      customerData.registrationDate !== undefined
        ? customerData.registrationDate.trim()
        : existing?.registrationDate || new Date().toISOString().slice(0, 10);
    const cleanCutoffDay =
      customerData.cutoffDay !== undefined
        ? Math.min(28, Math.max(1, Math.round(customerData.cutoffDay)))
        : existing?.cutoffDay || 10;
    const cleanCutoffDate =
      customerData.cutoffDate !== undefined
        ? customerData.cutoffDate.trim()
        : existing?.cutoffDate || computeDefaultCutoffDate(cleanRegDate, cleanCutoffDay);
    const cleanPlanId =
      customerData.internetPlanId !== undefined
        ? customerData.internetPlanId.trim()
        : existing?.internetPlanId || DEFAULT_INTERNET_PLAN.id;
    const matchedPlan = internetPlans.find((p) => p.id === cleanPlanId);
    const cleanPlanName =
      customerData.internetPlanName !== undefined
        ? customerData.internetPlanName.trim()
        : matchedPlan?.name || existing?.internetPlanName || DEFAULT_INTERNET_PLAN.name;
    const cleanLastPaidMonth =
      customerData.lastPaidMonth !== undefined
        ? customerData.lastPaidMonth.trim()
        : existing?.lastPaidMonth;
    const cleanServiceStatus: InternetServiceStatus =
      customerData.internetServiceStatus ||
      existing?.internetServiceStatus ||
      'ACTIVO';
    const cleanIsAgreement =
      customerData.isAgreement !== undefined
        ? Boolean(customerData.isAgreement)
        : Boolean(existing?.isAgreement);
    const cleanAgreementMonthlyUSD =
      cleanIsAgreement
        ? Math.max(
            0,
            Math.round(
              ((customerData.agreementMonthlyUSD !== undefined
                ? Number(customerData.agreementMonthlyUSD)
                : existing?.agreementMonthlyUSD ?? 20) || 0) * 100
            ) / 100
          )
        : undefined;
    const cleanAgreementNotes =
      cleanIsAgreement
        ? (customerData.agreementNotes !== undefined
            ? customerData.agreementNotes
            : existing?.agreementNotes || ''
          )
            .trim()
            .slice(0, 300)
        : '';

    const record: CustomerRecord = {
      id: docId,
      idDoc: cleanIdDoc,
      name: cleanName,
      phone: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(cleanAddress ? { address: cleanAddress } : {}),
      ...(cleanContractNumber ? { contractNumber: cleanContractNumber } : {}),
      ...(cleanIp ? { ip: cleanIp } : {}),
      ...(cleanMac ? { mac: cleanMac } : {}),
      hasMoreContracts: cleanHasMore,
      ...(cleanContracts ? { contracts: cleanContracts } : {}),
      registrationDate: cleanRegDate,
      cutoffDay: cleanCutoffDay,
      cutoffDate: cleanCutoffDate,
      internetPlanId: cleanPlanId,
      internetPlanName: cleanPlanName,
      internetServiceStatus: cleanServiceStatus,
      ...(cleanLastPaidMonth ? { lastPaidMonth: cleanLastPaidMonth } : {}),
      isAgreement: cleanIsAgreement,
      ...(cleanIsAgreement && cleanAgreementMonthlyUSD !== undefined
        ? { agreementMonthlyUSD: cleanAgreementMonthlyUSD }
        : {}),
      ...(cleanIsAgreement && cleanAgreementNotes
        ? { agreementNotes: cleanAgreementNotes }
        : {}),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const nextCustomers = [
      record,
      ...customersRef.current.filter(
        (c) => c.id !== docId && (existingId ? true : c.idDoc.trim().toUpperCase() !== cleanIdDoc)
      ),
    ];
    customersRef.current = nextCustomers;
    setCustomers(nextCustomers);

    await saveCustomerToCloud(record);
    return record;
  };

  // Summarize all movements registered for a customer across all modules
  const getCustomerMovementsSummary = (cust: CustomerRecord): CustomerMovementsSummary => {
    const normDoc = (cust.idDoc || '').trim().toUpperCase();
    const normName = (cust.name || '').trim().toUpperCase();

    const matchesCustomerInfo = (info?: CustomerInfo): boolean => {
      if (!info) return false;
      const infoDoc = (info.idDoc || '').trim().toUpperCase();
      if (normDoc && infoDoc) return infoDoc === normDoc;
      if (!infoDoc && normName) {
        return (info.name || '').trim().toUpperCase() === normName;
      }
      return false;
    };

    const internetPaymentsCount = internetPaymentsRef.current.filter((p) => {
      if (p.customerId === cust.id) return true;
      const pDoc = (p.customerIdDoc || '').trim().toUpperCase();
      if (normDoc && pDoc) return pDoc === normDoc;
      if (!pDoc && normName) {
        return (p.customerName || '').trim().toUpperCase() === normName;
      }
      return false;
    }).length;

    const salesCount = salesRef.current.filter((s) => matchesCustomerInfo(s.customer)).length;
    const installationsCount = installationOrdersRef.current.filter((o) =>
      matchesCustomerInfo(o.customer)
    ).length;
    const warrantiesCount = warrantyReturnsRef.current.filter((w) =>
      matchesCustomerInfo(w.customer)
    ).length;

    const totalCount =
      internetPaymentsCount + salesCount + installationsCount + warrantiesCount;
    const canDelete = totalCount === 0;

    let reason = '';
    if (!canDelete) {
      const parts: string[] = [];
      if (internetPaymentsCount > 0) {
        parts.push(`${internetPaymentsCount} pago(s) de internet`);
      }
      if (salesCount > 0) {
        parts.push(`${salesCount} factura(s) de venta`);
      }
      if (installationsCount > 0) {
        parts.push(`${installationsCount} orden(es) de instalación`);
      }
      if (warrantiesCount > 0) {
        parts.push(`${warrantiesCount} garantía(s)/devolución(es)`);
      }
      reason = `No se puede eliminar este cliente porque tiene movimientos registrados (${parts.join(', ')}).`;
    }

    return {
      internetPaymentsCount,
      salesCount,
      installationsCount,
      warrantiesCount,
      totalCount,
      canDelete,
      reason,
    };
  };

  // Delete a customer permanently from local state and Firestore ONLY IF they have 0 movements
  const deleteCustomer = async (customerId: string): Promise<void> => {
    const target = customersRef.current.find((c) => c.id === customerId);
    if (target) {
      const summary = getCustomerMovementsSummary(target);
      if (!summary.canDelete) {
        throw new Error(summary.reason);
      }
    }
    const nextCustomers = customersRef.current.filter((c) => c.id !== customerId);
    customersRef.current = nextCustomers;
    setCustomers(nextCustomers);
    await deleteCustomerFromCloud(customerId);
  };

  // Evaluates whether a customer is ACTIVO (Pagado), CORTADO (sin pago pasado día 10 medianoche), or PENDIENTE
  const evaluateCustomerServiceStatus = (
    cust: CustomerRecord,
    refDate: Date = new Date(),
    paymentsSource: InternetPayment[] = internetPaymentsRef.current
  ): InternetServiceStatus => {
    const currentMonth = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;
    const cutoffDay = cust.cutoffDay || 10;
    const normCustDoc = (cust.idDoc || '').trim().toUpperCase();

    // 1. Check if customer has a full PAGADO payment for current month (including pre-paid advance for currentMonth)
    const customerPayments = paymentsSource.filter((p) => {
      if (p.customerId === cust.id) return true;
      const normPayDoc = (p.customerIdDoc || '').trim().toUpperCase();
      return Boolean(normCustDoc && normPayDoc && normCustDoc === normPayDoc);
    });
    const paidForCurrentMonth = customerPayments.some(
      (p) => p.status === 'PAGADO' && (p.billingMonth || '') === currentMonth
    );
    const hasOnlyFutureAdvances =
      !paidForCurrentMonth &&
      customerPayments.some(
        (p) => p.status === 'PAGADO' && Boolean(p.isAdvancePayment) && (p.billingMonth || '') > currentMonth
      );
    const paidByLegacyLastPaidMonth =
      !hasOnlyFutureAdvances &&
      Boolean(cust.lastPaidMonth) &&
      (cust.lastPaidMonth || '') >= currentMonth &&
      customerPayments.every((p) => !p.isAdvancePayment || (p.billingMonth || '') <= currentMonth);

    if (paidForCurrentMonth || paidByLegacyLastPaidMonth) return 'ACTIVO';

    // 2. Determine cutoff midnight timestamp for current month (YYYY-MM-10 00:00:00)
    const monthCutoffMidnight = new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      cutoffDay,
      0,
      0,
      0,
      0
    );
    const monthCutoffStr = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(cutoffDay).padStart(2, '0')}`;

    const regDateStr = (cust.registrationDate || cust.createdAt || '').slice(0, 10);

    // If customer registered AFTER this month's day 10 cutoff, they aren't cut off until next month's day 10
    if (regDateStr && regDateStr > monthCutoffStr) {
      return 'PENDIENTE';
    }

    // If midnight of day 10 has passed and customer has not paid in full -> CORTADO
    if (refDate.getTime() >= monthCutoffMidnight.getTime()) {
      return 'CORTADO';
    }

    return 'PENDIENTE';
  };

  const runMidnightCutoffCheck = async (): Promise<{ cutCount: number; activeCount: number }> => {
    if (!hasHydratedCloudRef.current || isWipingInternetDataRef.current) {
      return { cutCount: 0, activeCount: 0 };
    }
    const now = new Date();
    const latestCustomers = customersRef.current;
    const latestPayments = internetPaymentsRef.current;
    let cutCount = 0;
    let activeCount = 0;
    const updatedList: CustomerRecord[] = [];
    const toPersist: CustomerRecord[] = [];

    for (const cust of latestCustomers) {
      const nextStatus = evaluateCustomerServiceStatus(cust, now, latestPayments);
      if (nextStatus === 'CORTADO') cutCount++;
      if (nextStatus === 'ACTIVO') activeCount++;

      if (cust.internetServiceStatus !== nextStatus) {
        const updatedCust: CustomerRecord = {
          ...cust,
          internetServiceStatus: nextStatus,
          updatedAt: now.toISOString(),
        };
        updatedList.push(updatedCust);
        toPersist.push(updatedCust);
      } else {
        updatedList.push(cust);
      }
    }

    if (toPersist.length > 0) {
      customersRef.current = updatedList;
      setCustomers(updatedList);
      await Promise.all(toPersist.map((c) => saveCustomerToCloud(c)));
    }

    return { cutCount, activeCount };
  };

  // Automatic check on load and every 60s to catch 00:00 midnight on day 10
  useEffect(() => {
    if (customers.length === 0) return;
    runMidnightCutoffCheck().catch(() => {});
    const timer = setInterval(() => {
      runMidnightCutoffCheck().catch(() => {});
    }, 60000);
    return () => clearInterval(timer);
  }, [customers.length, internetPayments.length]);

  // CRUD Internet Plans
  const saveInternetPlan = async (
    planData: Omit<InternetPlan, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<InternetPlan> => {
    const nowIso = new Date().toISOString();
    const existing = existingId ? internetPlans.find((p) => p.id === existingId) : undefined;
    const planId = existingId || `PLAN-${Date.now().toString(36).toUpperCase()}`;

    const newPlan: InternetPlan = {
      ...planData,
      id: planId,
      name: planData.name.trim(),
      priceUSD: Number((planData.priceUSD || 0).toFixed(2)),
      taxRate: Number((planData.taxRate ?? 0.16).toFixed(4)),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    let nextPlans: InternetPlan[];
    if (newPlan.isDefault) {
      nextPlans = internetPlans
        .filter((p) => p.id !== planId)
        .map((p) => ({ ...p, isDefault: false }));
      nextPlans = [newPlan, ...nextPlans];
    } else {
      const filtered = internetPlans.filter((p) => p.id !== planId);
      nextPlans = [newPlan, ...filtered];
    }

    setInternetPlans(nextPlans);
    await saveInternetPlanToCloud(newPlan);
    if (newPlan.isDefault) {
      for (const p of nextPlans) {
        if (p.id !== planId) {
          await saveInternetPlanToCloud(p);
        }
      }
    }
    return newPlan;
  };

  const deleteInternetPlan = async (planId: string): Promise<void> => {
    setInternetPlans((prev) => prev.filter((p) => p.id !== planId));
    await deleteInternetPlanFromCloud(planId);
  };

  // Register Internet Payment or Partial Payment (Abono / Crédito)
  const registerInternetPayment = async (
    paymentData: Omit<InternetPayment, 'id' | 'receiptNumber' | 'createdAt' | 'updatedAt'>
  ): Promise<InternetPayment> => {
    const nowIso = new Date().toISOString();
    const payId = `PAY-${Date.now().toString().slice(-6)}-${Math.random()
      .toString(36)
      .substring(2, 5)
      .toUpperCase()}`;
    const receiptPrefix = paymentData.isAgreementOffset ? 'CONV' : 'REC';
    const receiptNumber = `${receiptPrefix}-${new Date().getFullYear()}-${String(internetPaymentsRef.current.length + 1).padStart(4, '0')}`;

    const newPayment: InternetPayment = {
      ...paymentData,
      id: payId,
      receiptNumber,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextPayments = [newPayment, ...internetPaymentsRef.current];
    internetPaymentsRef.current = nextPayments;
    setInternetPayments(nextPayments);

    // Update customer status synchronously before cloud awaits so timers/views see updated ACTIVO status immediately
    const normPayDoc = (paymentData.customerIdDoc || '').trim().toUpperCase();
    const cust = customersRef.current.find(
      (c) =>
        c.id === paymentData.customerId ||
        (normPayDoc && (c.idDoc || '').trim().toUpperCase() === normPayDoc)
    );
    let updatedCust: CustomerRecord | null = null;
    if (cust) {
      const nowRef = new Date();
      const currentMonthNow = `${nowRef.getFullYear()}-${String(nowRef.getMonth() + 1).padStart(2, '0')}`;
      const isPaidInFull = newPayment.status === 'PAGADO';
      const isFutureAdvance = Boolean(newPayment.isAdvancePayment) && paymentData.billingMonth > currentMonthNow;
      const nextLastPaidMonth =
        isPaidInFull && !isFutureAdvance
          ? cust.lastPaidMonth && cust.lastPaidMonth > paymentData.billingMonth
            ? cust.lastPaidMonth
            : paymentData.billingMonth
          : cust.lastPaidMonth;
      const tempCust: CustomerRecord = {
        ...cust,
        ...(nextLastPaidMonth ? { lastPaidMonth: nextLastPaidMonth } : {}),
      };
      const evaluatedNextStatus = evaluateCustomerServiceStatus(tempCust, nowRef, nextPayments);
      updatedCust = {
        ...tempCust,
        internetServiceStatus:
          isPaidInFull && !isFutureAdvance ? 'ACTIVO' : evaluatedNextStatus,
        updatedAt: nowIso,
      };
      const nextCustomers = customersRef.current.map((c) => (c.id === cust.id ? updatedCust! : c));
      customersRef.current = nextCustomers;
      setCustomers(nextCustomers);
    }

    await saveInternetPaymentToCloud(newPayment);
    if (updatedCust) {
      await saveCustomerToCloud(updatedCust);
    }

    return newPayment;
  };

  // Settle / Abonar remaining balance on an existing ABONO_CREDITO payment
  const settleInternetCreditPayment = async ({
    creditPayment,
    splitPayment,
    bcvRate,
    newCreditDueDate,
    notes,
    isSettledInFull,
    overrideRemainingUSD,
    overrideRemainingBs,
  }: {
    creditPayment: InternetPayment;
    splitPayment: InternetSplitPayment;
    bcvRate: number;
    newCreditDueDate?: string;
    notes?: string;
    isSettledInFull?: boolean;
    overrideRemainingUSD?: number;
    overrideRemainingBs?: number;
  }): Promise<InternetPayment> => {
    const nowIso = new Date().toISOString();
    const additionalPaidUSD = Number((splitPayment.totalPaidUSD || 0).toFixed(2));
    const additionalPaidBs = Number(
      (splitPayment.totalPaidBs || additionalPaidUSD * bcvRate).toFixed(2)
    );
    const rawTotalPaidUSD = Number((creditPayment.paidUSD + additionalPaidUSD).toFixed(2));
    const rawTotalPaidBs = Number(((creditPayment.paidBs || 0) + additionalPaidBs).toFixed(2));
    const computedRemUSD =
      overrideRemainingUSD !== undefined
        ? Number(Math.max(0, overrideRemainingUSD).toFixed(2))
        : Number(Math.max(0, creditPayment.totalDueUSD - rawTotalPaidUSD).toFixed(2));
    const isNowPaid =
      isSettledInFull !== undefined
        ? isSettledInFull
        : computedRemUSD <= 0.02 || (bcvRate > 0 && computedRemUSD * bcvRate <= 0.05);

    const newTotalPaidUSD = isNowPaid
      ? rawTotalPaidUSD
      : Number(Math.min(creditPayment.totalDueUSD, rawTotalPaidUSD).toFixed(2));
    const newTotalPaidBs = rawTotalPaidBs;
    const newRemainingUSD = isNowPaid ? 0 : computedRemUSD;
    const newRemainingBs = isNowPaid
      ? 0
      : overrideRemainingBs !== undefined
      ? Number(Math.max(0, overrideRemainingBs).toFixed(2))
      : Number((newRemainingUSD * bcvRate).toFixed(2));

    const mergedSplit: InternetSplitPayment = {
      usdCash: Number(((creditPayment.splitPayment.usdCash || 0) + (splitPayment.usdCash || 0)).toFixed(2)),
      usdZelle: Number(((creditPayment.splitPayment.usdZelle || 0) + (splitPayment.usdZelle || 0)).toFixed(2)),
      zelleReference: splitPayment.zelleReference || creditPayment.splitPayment.zelleReference,
      usdUsdt: Number(((creditPayment.splitPayment.usdUsdt || 0) + (splitPayment.usdUsdt || 0)).toFixed(2)),
      usdtReference: splitPayment.usdtReference || creditPayment.splitPayment.usdtReference,
      bsCash: Number(((creditPayment.splitPayment.bsCash || 0) + (splitPayment.bsCash || 0)).toFixed(2)),
      bsTransfer: Number(((creditPayment.splitPayment.bsTransfer || 0) + (splitPayment.bsTransfer || 0)).toFixed(2)),
      transferReference: splitPayment.transferReference || creditPayment.splitPayment.transferReference,
      bsPos: Number(((creditPayment.splitPayment.bsPos || 0) + (splitPayment.bsPos || 0)).toFixed(2)),
      posReference: splitPayment.posReference || creditPayment.splitPayment.posReference,
      totalPaidUSD: newTotalPaidUSD,
      totalPaidBs: newTotalPaidBs,
    };

    const mergedUsdSum = Number(
      ((mergedSplit.usdCash || 0) + (mergedSplit.usdZelle || 0) + (mergedSplit.usdUsdt || 0)).toFixed(2)
    );
    const mergedBsSum = Number(
      ((mergedSplit.bsCash || 0) + (mergedSplit.bsTransfer || 0) + (mergedSplit.bsPos || 0)).toFixed(2)
    );
    const updatedPlanName =
      mergedUsdSum > 0 && mergedBsSum > 0
        ? 'Pago Mixto ($ / Bs.)'
        : creditPayment.planName;

    const updatedPayment: InternetPayment = {
      ...creditPayment,
      date: nowIso,
      bcvRate,
      planName: updatedPlanName,
      splitPayment: mergedSplit,
      paidUSD: newTotalPaidUSD,
      paidBs: newTotalPaidBs,
      remainingUSD: newRemainingUSD,
      remainingBs: newRemainingBs,
      status: isNowPaid ? 'PAGADO' : 'ABONO_CREDITO',
      isCredit: !isNowPaid,
      creditDueDate: isNowPaid ? undefined : (newCreditDueDate || creditPayment.creditDueDate),
      notes: notes ? `${creditPayment.notes ? creditPayment.notes + ' | ' : ''}${notes}` : creditPayment.notes,
      updatedAt: nowIso,
    };

    const nextPayments = internetPaymentsRef.current.map((p) =>
      p.id === creditPayment.id ? updatedPayment : p
    );
    internetPaymentsRef.current = nextPayments;
    setInternetPayments(nextPayments);

    let updatedCust: CustomerRecord | null = null;
    if (isNowPaid) {
      const normPayDoc = (creditPayment.customerIdDoc || '').trim().toUpperCase();
      const cust = customersRef.current.find(
        (c) =>
          c.id === creditPayment.customerId ||
          (normPayDoc && (c.idDoc || '').trim().toUpperCase() === normPayDoc)
      );
      if (cust) {
        const nextLastPaidMonth =
          cust.lastPaidMonth && cust.lastPaidMonth > creditPayment.billingMonth
            ? cust.lastPaidMonth
            : creditPayment.billingMonth;
        const tempCust: CustomerRecord = {
          ...cust,
          lastPaidMonth: nextLastPaidMonth,
        };
        const nextStatus = evaluateCustomerServiceStatus(tempCust, new Date(), nextPayments);
        updatedCust = {
          ...tempCust,
          internetServiceStatus: nextStatus === 'ACTIVO' || creditPayment.billingMonth >= `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}` ? 'ACTIVO' : nextStatus,
          updatedAt: nowIso,
        };
        const nextCustomers = customersRef.current.map((c) =>
          c.id === cust.id ? updatedCust! : c
        );
        customersRef.current = nextCustomers;
        setCustomers(nextCustomers);
      }
    }

    await saveInternetPaymentToCloud(updatedPayment);
    if (updatedCust) {
      await saveCustomerToCloud(updatedCust);
    }

    return updatedPayment;
  };

  const deleteInternetPayment = async (paymentId: string): Promise<void> => {
    const target = internetPaymentsRef.current.find((p) => p.id === paymentId);
    const nextPayments = internetPaymentsRef.current.filter((p) => p.id !== paymentId);
    internetPaymentsRef.current = nextPayments;
    setInternetPayments(nextPayments);
    await deleteInternetPaymentFromCloud(paymentId);

    if (target) {
      const normPayDoc = (target.customerIdDoc || '').trim().toUpperCase();
      const cust = customersRef.current.find(
        (c) =>
          c.id === target.customerId ||
          (normPayDoc && (c.idDoc || '').trim().toUpperCase() === normPayDoc)
      );
      if (cust) {
        const normCustDoc = (cust.idDoc || '').trim().toUpperCase();
        const remainingPaidMonths = nextPayments
          .filter(
            (p) =>
              p.status === 'PAGADO' &&
              (p.customerId === cust.id ||
                (normCustDoc && (p.customerIdDoc || '').trim().toUpperCase() === normCustDoc))
          )
          .map((p) => p.billingMonth || '')
          .filter(Boolean)
          .sort();
        const latestMonth =
          remainingPaidMonths.length > 0
            ? remainingPaidMonths[remainingPaidMonths.length - 1]
            : undefined;
        const { lastPaidMonth: _removedLastPaid, ...custWithoutLastPaid } = cust;
        const tempCust: CustomerRecord = {
          ...custWithoutLastPaid,
          ...(latestMonth ? { lastPaidMonth: latestMonth } : {}),
        };
        const nextStatus = evaluateCustomerServiceStatus(tempCust, new Date(), nextPayments);
        const updatedCust: CustomerRecord = {
          ...tempCust,
          internetServiceStatus: nextStatus,
          updatedAt: new Date().toISOString(),
        };
        const nextCustomers = customersRef.current.map((c) =>
          c.id === cust.id ? updatedCust : c
        );
        customersRef.current = nextCustomers;
        setCustomers(nextCustomers);
        await saveCustomerToCloud(updatedCust);
      }
    }
  };

  const deleteInternetPaymentsBatch = async (
    paymentIds: string[],
    options?: { resetLegacyPaidCustomers?: boolean; customerIdsToReset?: string[] }
  ): Promise<{ deletedCount: number; updatedCustomersCount: number }> => {
    const uniqueIds = Array.from(new Set(paymentIds.filter(Boolean)));
    const idSet = new Set(uniqueIds);
    const deletedTargets = internetPaymentsRef.current.filter((p) => idSet.has(p.id));

    const nextPayments = internetPaymentsRef.current.filter((p) => !idSet.has(p.id));
    internetPaymentsRef.current = nextPayments;
    setInternetPayments(nextPayments);

    if (uniqueIds.length > 0) {
      await deleteInternetPaymentsBatchFromCloud(uniqueIds);
    }

    const affectedCustomerIds = new Set<string>(options?.customerIdsToReset || []);
    const affectedDocs = new Set<string>();
    for (const p of deletedTargets) {
      if (p.customerId) affectedCustomerIds.add(p.customerId);
      const normDoc = (p.customerIdDoc || '').trim().toUpperCase();
      if (normDoc) affectedDocs.add(normDoc);
    }

    const nowIso = new Date().toISOString();
    const toPersist: CustomerRecord[] = [];
    const nextCustomers = customersRef.current.map((cust) => {
      const normCustDoc = (cust.idDoc || '').trim().toUpperCase();
      const isDirectlyAffected =
        affectedCustomerIds.has(cust.id) || (normCustDoc && affectedDocs.has(normCustDoc));
      const isLegacyPaidReset =
        Boolean(options?.resetLegacyPaidCustomers) &&
        (Boolean(cust.lastPaidMonth) || cust.internetServiceStatus === 'ACTIVO');

      if (!isDirectlyAffected && !isLegacyPaidReset) {
        return cust;
      }

      const remainingPaidMonths = nextPayments
        .filter(
          (p) =>
            p.status === 'PAGADO' &&
            (p.customerId === cust.id ||
              (normCustDoc && (p.customerIdDoc || '').trim().toUpperCase() === normCustDoc))
        )
        .map((p) => p.billingMonth || '')
        .filter(Boolean)
        .sort();

      const latestMonth =
        remainingPaidMonths.length > 0
          ? remainingPaidMonths[remainingPaidMonths.length - 1]
          : undefined;

      const { lastPaidMonth: _removedLastPaid, ...custWithoutLastPaid } = cust;
      const tempCust: CustomerRecord = {
        ...custWithoutLastPaid,
        ...(latestMonth ? { lastPaidMonth: latestMonth } : {}),
      };
      const nextStatus = evaluateCustomerServiceStatus(tempCust, new Date(), nextPayments);
      const updatedCust: CustomerRecord = {
        ...tempCust,
        internetServiceStatus: nextStatus,
        updatedAt: nowIso,
      };
      toPersist.push(updatedCust);
      return updatedCust;
    });

    if (toPersist.length > 0) {
      customersRef.current = nextCustomers;
      setCustomers(nextCustomers);
      await Promise.all(toPersist.map((c) => saveCustomerToCloud(c)));
    }

    return {
      deletedCount: uniqueIds.length,
      updatedCustomersCount: toPersist.length,
    };
  };

  const clearAllInternetPaymentsAndCustomers = async (): Promise<{
    deletedPayments: number;
    deletedCustomers: number;
  }> => {
    isWipingInternetDataRef.current = true;
    try {
      const localPayCount = internetPaymentsRef.current.length;
      const localCustCount = customersRef.current.length;

      internetPaymentsRef.current = [];
      customersRef.current = [];
      setInternetPayments([]);
      setCustomers([]);
      try {
        localStorage.removeItem(STORAGE_KEYS.INTERNET_PAYMENTS);
        localStorage.removeItem(STORAGE_KEYS.CUSTOMERS);
      } catch {
        // ignore
      }

      const cloudRes = await clearAllInternetPaymentsAndCustomersFromCloud();
      return {
        deletedPayments: Math.max(localPayCount, cloudRes.deletedPayments),
        deletedCustomers: Math.max(localCustCount, cloudRes.deletedCustomers),
      };
    } finally {
      isWipingInternetDataRef.current = false;
    }
  };

  // Installation Orders CRUD (Strictly requires a valid paid SaleInvoice)
  const createInstallationOrder = async ({
    invoice,
    items,
    technicianName,
    scheduledDate,
    status = 'PROGRAMADA',
    notes,
  }: {
    invoice: SaleInvoice;
    items: InstallationOrderItem[];
    technicianName: string;
    scheduledDate: string;
    status?: InstallationOrderStatus;
    notes?: string;
  }): Promise<InstallationOrder> => {
    const validInvoice = sales.find(
      (s) => s.id === invoice.id && s.status !== 'ANULADA'
    );
    if (!validInvoice) {
      throw new Error(
        'Solo se puede emitir una orden de instalación si el equipo pertenece a una factura activa y pagada.'
      );
    }
    if (!items || items.length === 0) {
      throw new Error('Debe seleccionar al menos un equipo facturado para darle salida de instalación.');
    }
    const cleanTech = technicianName.trim();
    if (cleanTech.length < 2) {
      throw new Error('Debe ingresar el nombre del técnico encargado de la instalación.');
    }
    if (!scheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      throw new Error('Debe indicar una fecha de instalación válida.');
    }

    // Evitar duplicar orden si exactamente la misma factura y los mismos equipos ya tienen una orden activa
    const incomingItemsSig = items
      .map((it) => `${it.saleItemId || it.productId}:${it.quantity}`)
      .sort()
      .join('|');
    const existingDuplicate = installationOrders.find((ord) => {
      if (ord.status === 'ANULADA' || ord.invoiceId !== validInvoice.id) return false;
      const ordSig = (ord.items || [])
        .map((it) => `${it.saleItemId || it.productId}:${it.quantity}`)
        .sort()
        .join('|');
      return ordSig === incomingItemsSig;
    });
    if (existingDuplicate) {
      return existingDuplicate;
    }

    const nowIso = new Date().toISOString();
    const orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.random()
      .toString(36)
      .substring(2, 5)
      .toUpperCase()}`;
    const orderNumber = `INST-${new Date().getFullYear()}-${String(
      installationOrders.length + 1
    ).padStart(4, '0')}`;

    const newOrder: InstallationOrder = {
      id: orderId,
      orderNumber,
      invoiceId: validInvoice.id,
      invoiceNumber: validInvoice.invoiceNumber,
      invoiceDate: validInvoice.date,
      customer: {
        name: (validInvoice.customer.name || '').trim().toLocaleUpperCase('es-VE'),
        idDoc: (validInvoice.customer.idDoc || '').trim().toLocaleUpperCase('es-VE'),
        phone: (validInvoice.customer.phone || '').trim().toLocaleUpperCase('es-VE'),
        ...(validInvoice.customer.email
          ? { email: validInvoice.customer.email.trim().toLocaleUpperCase('es-VE') }
          : {}),
        ...(validInvoice.customer.address
          ? { address: validInvoice.customer.address.trim().toLocaleUpperCase('es-VE') }
          : {}),
        ...(validInvoice.customer.contractNumber
          ? { contractNumber: validInvoice.customer.contractNumber.trim().toLocaleUpperCase('es-VE') }
          : {}),
      },
      items,
      technicianName: cleanTech,
      scheduledDate,
      status,
      ...(notes && notes.trim() ? { notes: notes.trim() } : {}),
      createdBy: currentUser?.name || 'Sistema',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Update ONT units metadata with technician & installation order reference (no double stock deduction)
    const selectedSerialsUpper = new Set(
      items.flatMap((it) =>
        (it.selectedSerials || []).map((s) => s.serialNumber.trim().toUpperCase())
      )
    );
    if (selectedSerialsUpper.size > 0) {
      setOntUnits((prev) =>
        prev.map((unit) => {
          if (selectedSerialsUpper.has(unit.serialNumber.trim().toUpperCase())) {
            const updatedUnit: ONTUnit = {
              ...unit,
              status: 'instalado_salida',
              exitDocument: `${validInvoice.invoiceNumber} / ${orderNumber}`,
              recipient: `Técnico: ${cleanTech} -> Cliente: ${validInvoice.customer.name} (${validInvoice.customer.idDoc})`,
              notes: `Orden ${orderNumber} · Fecha Inst: ${scheduledDate} · Técnico: ${cleanTech}`,
            };
            saveONTUnitToCloud(updatedUnit);
            return updatedUnit;
          }
          return unit;
        })
      );
    }

    setInstallationOrders((prev) => [newOrder, ...prev]);
    await saveInstallationOrderToCloud(newOrder);
    return newOrder;
  };

  const updateInstallationOrder = async (
    orderId: string,
    updates: {
      technicianName?: string;
      scheduledDate?: string;
      status?: InstallationOrderStatus;
      notes?: string;
      assignedIp?: string;
      opticalPowerDbi?: string;
      temperatureC?: string;
      napBoxNumber?: string;
      fieldObservation?: string;
      installedAt?: string;
      installedBy?: string;
    }
  ): Promise<InstallationOrder> => {
    const existing = installationOrders.find((o) => o.id === orderId);
    if (!existing) {
      throw new Error('No se encontró la orden de instalación solicitada.');
    }

    const nowIso = new Date().toISOString();
    const nextTech =
      updates.technicianName !== undefined
        ? updates.technicianName.trim().slice(0, 120)
        : existing.technicianName;
    if (nextTech.length < 2) {
      throw new Error('El nombre del técnico no puede estar vacío.');
    }
    const nextDate = updates.scheduledDate || existing.scheduledDate;
    const dateChanged = nextDate !== existing.scheduledDate;
    const nextStatus =
      updates.status ||
      (dateChanged && existing.status !== 'INSTALADA' ? 'REPROGRAMADA' : existing.status);

    const nextIp =
      updates.assignedIp !== undefined
        ? updates.assignedIp.trim().slice(0, 64)
        : existing.assignedIp;
    const nextPower =
      updates.opticalPowerDbi !== undefined
        ? updates.opticalPowerDbi.trim().slice(0, 32)
        : existing.opticalPowerDbi;
    const nextTemp =
      updates.temperatureC !== undefined
        ? updates.temperatureC.trim().slice(0, 32)
        : existing.temperatureC;
    const nextNapBox =
      updates.napBoxNumber !== undefined
        ? updates.napBoxNumber.trim().toLocaleUpperCase('es-VE').slice(0, 64)
        : existing.napBoxNumber;
    const nextFieldObs =
      updates.fieldObservation !== undefined
        ? updates.fieldObservation.trim().slice(0, 500)
        : existing.fieldObservation;
    const nextInstalledAt =
      updates.installedAt !== undefined
        ? updates.installedAt
        : nextStatus === 'INSTALADA'
        ? existing.installedAt || nowIso
        : existing.installedAt;
    const nextInstalledBy =
      updates.installedBy !== undefined
        ? updates.installedBy.trim().slice(0, 120)
        : nextStatus === 'INSTALADA'
        ? existing.installedBy || currentUser?.name || nextTech
        : existing.installedBy;

    const updatedOrder: InstallationOrder = {
      ...existing,
      technicianName: nextTech,
      scheduledDate: nextDate,
      ...(existing.originalScheduledDate || dateChanged
        ? {
            originalScheduledDate:
              existing.originalScheduledDate || existing.scheduledDate,
          }
        : {}),
      status: nextStatus,
      notes: updates.notes !== undefined ? updates.notes.trim().slice(0, 500) : existing.notes,
      ...(nextIp !== undefined ? { assignedIp: nextIp } : {}),
      ...(nextPower !== undefined ? { opticalPowerDbi: nextPower } : {}),
      ...(nextTemp !== undefined ? { temperatureC: nextTemp } : {}),
      ...(nextNapBox !== undefined ? { napBoxNumber: nextNapBox } : {}),
      ...(nextFieldObs !== undefined ? { fieldObservation: nextFieldObs } : {}),
      ...(nextInstalledAt ? { installedAt: nextInstalledAt } : {}),
      ...(nextInstalledBy ? { installedBy: nextInstalledBy } : {}),
      updatedAt: nowIso,
      updatedBy: currentUser?.name || 'Sistema',
    };

    // Propagate updated technician / date / telemetry to ONT traceability notes
    const orderSerialsUpper = new Set(
      updatedOrder.items.flatMap((it) =>
        (it.selectedSerials || []).map((s) => s.serialNumber.trim().toUpperCase())
      )
    );
    if (orderSerialsUpper.size > 0) {
      const techSummary = [
        updatedOrder.assignedIp ? `IP: ${updatedOrder.assignedIp}` : '',
        updatedOrder.opticalPowerDbi ? `Pot: ${updatedOrder.opticalPowerDbi} dBi` : '',
        updatedOrder.temperatureC ? `Temp: ${updatedOrder.temperatureC}°C` : '',
        updatedOrder.napBoxNumber ? `NAP: ${updatedOrder.napBoxNumber}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      setOntUnits((prev) =>
        prev.map((unit) => {
          if (orderSerialsUpper.has(unit.serialNumber.trim().toUpperCase())) {
            const updatedUnit: ONTUnit = {
              ...unit,
              recipient: `Técnico: ${updatedOrder.technicianName} -> Cliente: ${updatedOrder.customer.name} (${updatedOrder.customer.idDoc})`,
              notes: `Orden ${updatedOrder.orderNumber} (${updatedOrder.status}) · Fecha Inst: ${updatedOrder.scheduledDate} · Técnico: ${updatedOrder.technicianName}${
                techSummary ? ` · ${techSummary}` : ''
              }`,
            };
            saveONTUnitToCloud(updatedUnit);
            return updatedUnit;
          }
          return unit;
        })
      );
    }

    setInstallationOrders((prev) =>
      prev.map((o) => (o.id === orderId ? updatedOrder : o))
    );
    await saveInstallationOrderToCloud(updatedOrder);
    return updatedOrder;
  };

  const deleteInstallationOrder = async (orderId: string): Promise<void> => {
    setInstallationOrders((prev) => prev.filter((o) => o.id !== orderId));
    await deleteInstallationOrderFromCloud(orderId);
  };

  // Installer Technicians Directory CRUD
  const saveTechnician = async (
    data: Omit<Technician, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<Technician> => {
    const cleanName = (data.name || '').trim().slice(0, 120);
    if (cleanName.length < 2) {
      throw new Error('Debe ingresar el nombre completo del técnico (mínimo 2 caracteres).');
    }

    const dup = technicians.find(
      (t) =>
        t.id !== existingId &&
        t.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      throw new Error(`Ya existe un técnico registrado con el nombre "${dup.name}".`);
    }

    const existing = existingId
      ? technicians.find((t) => t.id === existingId)
      : undefined;
    const nowIso = new Date().toISOString();
    const docId =
      existingId ||
      `TEC-${Date.now().toString().slice(-6)}-${Math.random()
        .toString(36)
        .substring(2, 5)
        .toUpperCase()}`;

    const cleanIdDoc = (data.idDoc || '').trim().toUpperCase().slice(0, 40);
    const cleanPhone = (data.phone || '').trim().slice(0, 40);
    const cleanSpecialty = (data.specialty || '').trim().slice(0, 120);

    const record: Technician = {
      id: docId,
      name: cleanName,
      ...(cleanIdDoc ? { idDoc: cleanIdDoc } : {}),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      ...(cleanSpecialty ? { specialty: cleanSpecialty } : {}),
      active: data.active !== undefined ? Boolean(data.active) : true,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setTechnicians((prev) => {
      const others = prev.filter((t) => t.id !== docId);
      return [...others, record].sort((a, b) => a.name.localeCompare(b.name));
    });
    await saveTechnicianToCloud(record);
    return record;
  };

  const deleteTechnician = async (technicianId: string): Promise<void> => {
    setTechnicians((prev) => prev.filter((t) => t.id !== technicianId));
    await deleteTechnicianFromCloud(technicianId);
  };

  // Register Warranty Return or Merchandise Replacement strictly backed by a SaleInvoice
  const registerWarrantyReturn = async ({
    type,
    invoice,
    returnedItem,
    returnedQuantity,
    returnedSerials = [],
    defectCategory,
    damageNote,
    replacementProduct,
    replacementQuantity = 0,
    replacementONTUnits = [],
  }: {
    type: WarrantyActionType;
    invoice: SaleInvoice;
    returnedItem: SaleItem;
    returnedQuantity: number;
    returnedSerials?: Array<{ serialNumber: string; macAddress: string; unitId?: string }>;
    defectCategory: DefectCategory;
    damageNote: string;
    replacementProduct?: Product;
    replacementQuantity?: number;
    replacementONTUnits?: ONTUnit[];
  }): Promise<WarrantyReturn> => {
    const timestamp = new Date().toISOString();
    const recordId = `WR-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    const prefix = type === 'REEMPLAZO' ? 'REEMP' : 'DEV';
    const correlativeCode = `${prefix}-${new Date().getFullYear()}-${String(warrantyReturns.length + 1).padStart(4, '0')}`;
    const operatorName = currentUser?.name || 'Cajero / Facturación';
    const operatorUsername = currentUser?.username || 'caja';
    const defectLabel =
      defectCategories.find((d) => d.id === defectCategory)?.label ||
      DEFECT_CATEGORIES[defectCategory]?.label ||
      defectCategory;
    const cleanNote = damageNote.trim();

    // 1. Marcar las ONTs devueltas como dañadas/devueltas para que no regresen a stock vendible
    if (returnedItem.isONT && returnedSerials.length > 0) {
      const returnedSerialStrings = returnedSerials.map((s) => s.serialNumber.trim().toUpperCase());
      setOntUnits((prev) =>
        prev.map((unit) => {
          if (returnedSerialStrings.includes(unit.serialNumber.trim().toUpperCase())) {
            const updatedUnit: ONTUnit = {
              ...unit,
              status: 'danado_devuelto',
              notes: `DEVUELTO (${defectLabel}) s/ Factura ${invoice.invoiceNumber}: ${cleanNote}`,
            };
            saveONTUnitToCloud(updatedUnit);
            return updatedUnit;
          }
          return unit;
        })
      );
    }

    // 2. Si es REEMPLAZO, descontar la mercancía entregada y registrar SALIDA vinculada a la Factura
    let repSerialsSummary: Array<{ serialNumber: string; macAddress: string; unitId?: string }> | undefined;
    let finalRepQty = replacementQuantity;

    if (type === 'REEMPLAZO' && replacementProduct) {
      if (replacementProduct.isONT && replacementONTUnits.length > 0) {
        finalRepQty = replacementONTUnits.length;
        repSerialsSummary = replacementONTUnits.map((u) => ({
          serialNumber: u.serialNumber,
          macAddress: u.macAddress,
          unitId: u.id,
        }));
        const repIds = replacementONTUnits.map((u) => u.id);

        setOntUnits((prev) =>
          prev.map((unit) => {
            if (repIds.includes(unit.id)) {
              const updatedUnit: ONTUnit = {
                ...unit,
                status: 'instalado_salida',
                exitDate: timestamp,
                exitDocument: `${invoice.invoiceNumber} (${correlativeCode})`,
                recipient: `${invoice.customer.name} (CI: ${invoice.customer.idDoc})`,
                notes: `Reemplazo ${correlativeCode} s/ Factura ${invoice.invoiceNumber} (${defectLabel})`,
              };
              saveONTUnitToCloud(updatedUnit);
              return updatedUnit;
            }
            return unit;
          })
        );

        const newMov: Movement = {
          id: `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
          type: 'SALIDA',
          date: timestamp,
          productId: replacementProduct.id,
          productName: replacementProduct.name,
          productSku: replacementProduct.sku,
          isONT: true,
          quantity: replacementONTUnits.length,
          unit: 'unidad',
          recipientName: `${invoice.customer.name} (CI: ${invoice.customer.idDoc})`,
          workOrderOrDestination: `Reemplazo ${correlativeCode} · Factura ${invoice.invoiceNumber}`,
          saleInvoiceId: invoice.id,
          invoiceOrDoc: `${invoice.invoiceNumber} (${correlativeCode})`,
          selectedSerials: replacementONTUnits.map((u) => ({
            serialNumber: u.serialNumber,
            macAddress: u.macAddress,
          })),
          notes: `Reemplazo de ${returnedItem.productName} por defecto (${defectLabel}): ${cleanNote}`,
          createdBy: operatorName,
        };
        setMovements((prev) => [newMov, ...prev]);
        saveMovementToCloud(newMov);
      } else if (!replacementProduct.isONT && finalRepQty > 0) {
        setProducts((prev) =>
          prev.map((prod) => {
            if (prod.id === replacementProduct.id) {
              const updatedProd: Product = {
                ...prod,
                stock: Math.max(0, prod.stock - finalRepQty),
              };
              saveProductToCloud(updatedProd);
              return updatedProd;
            }
            return prod;
          })
        );

        const newMov: Movement = {
          id: `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
          type: 'SALIDA',
          date: timestamp,
          productId: replacementProduct.id,
          productName: replacementProduct.name,
          productSku: replacementProduct.sku,
          isONT: false,
          quantity: finalRepQty,
          unit: replacementProduct.unit,
          recipientName: `${invoice.customer.name} (CI: ${invoice.customer.idDoc})`,
          workOrderOrDestination: `Reemplazo ${correlativeCode} · Factura ${invoice.invoiceNumber}`,
          saleInvoiceId: invoice.id,
          invoiceOrDoc: `${invoice.invoiceNumber} (${correlativeCode})`,
          notes: `Reemplazo de ${returnedItem.productName} por defecto (${defectLabel}): ${cleanNote}`,
          createdBy: operatorName,
        };
        setMovements((prev) => [newMov, ...prev]);
        saveMovementToCloud(newMov);
      }
    }

    const newRecord: WarrantyReturn = {
      id: recordId,
      code: correlativeCode,
      date: timestamp,
      type,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.date,
      customer: {
        name: invoice.customer.name,
        idDoc: invoice.customer.idDoc,
        phone: invoice.customer.phone || '',
        ...(invoice.customer.email ? { email: invoice.customer.email } : {}),
        ...(invoice.customer.address ? { address: invoice.customer.address } : {}),
      },
      returnedProductId: returnedItem.productId,
      returnedProductName: returnedItem.productName,
      returnedSku: returnedItem.sku,
      returnedIsONT: returnedItem.isONT,
      returnedQuantity,
      returnedUnit: returnedItem.unit,
      ...(returnedSerials.length > 0 ? { returnedSerials } : {}),
      defectCategory,
      damageNote: cleanNote,
      ...(type === 'REEMPLAZO' && replacementProduct
        ? {
            replacementProductId: replacementProduct.id,
            replacementProductName: replacementProduct.name,
            replacementSku: replacementProduct.sku,
            replacementIsONT: replacementProduct.isONT,
            replacementQuantity: finalRepQty,
            replacementUnit: replacementProduct.unit,
            ...(repSerialsSummary ? { replacementSerials: repSerialsSummary } : {}),
          }
        : {}),
      operatorName,
      operatorUsername,
      createdAt: timestamp,
    };

    setWarrantyReturns((prev) => [newRecord, ...prev]);
    await saveWarrantyReturnToCloud(newRecord);
    return newRecord;
  };

  // Dynamic Categories Helpers
  const addCategory = async (nameInput: string, descriptionInput?: string): Promise<CategoryInfo> => {
    const cleanName = nameInput.trim();
    const existing = categories.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) return existing;

    const normalizedSlug = cleanName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);

    let newId = normalizedSlug || `CAT_${Date.now()}`;
    if (categories.some((c) => c.id === newId)) {
      newId = `${newId}_${Date.now().toString().slice(-4)}`;
    }

    const newCat: CategoryInfo = {
      id: newId,
      name: cleanName,
      description: (descriptionInput || '').trim() || `Categoría personalizada: ${cleanName}`,
      createdAt: new Date().toISOString(),
    };

    setCategories((prev) => [...prev, newCat]);
    await saveCategoryToCloud(newCat);
    return newCat;
  };

  const getCategoryName = (catId: string): string => {
    return (
      categories.find((c) => c.id === catId)?.name ||
      CATEGORIES[catId]?.name ||
      catId
    );
  };

  const addDefectCategory = async (
    labelInput: string,
    descriptionInput?: string
  ): Promise<DefectCategoryInfo> => {
    const cleanLabel = labelInput.trim();
    const existing = defectCategories.find(
      (d) => d.label.trim().toLowerCase() === cleanLabel.toLowerCase()
    );
    if (existing) return existing;

    const normalizedSlug = cleanLabel
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);

    let newId = normalizedSlug || `DEF_${Date.now()}`;
    if (defectCategories.some((d) => d.id === newId)) {
      newId = `${newId}_${Date.now().toString().slice(-4)}`;
    }

    const newDef: DefectCategoryInfo = {
      id: newId,
      label: cleanLabel,
      description: (descriptionInput || '').trim() || `Falla personalizada: ${cleanLabel}`,
      createdAt: new Date().toISOString(),
    };

    setDefectCategories((prev) => [...prev, newDef]);
    await saveDefectCategoryToCloud(newDef);
    return newDef;
  };

  const getDefectCategoryLabel = (defectId: string): string => {
    return (
      defectCategories.find((d) => d.id === defectId)?.label ||
      DEFECT_CATEGORIES[defectId]?.label ||
      defectId
    );
  };

  const deleteONTUnit = async (unitId: string): Promise<void> => {
    const targetUnit = ontUnits.find((u) => u.id === unitId);
    const remaining = ontUnits.filter((u) => u.id !== unitId);
    setOntUnits(remaining);
    await deleteONTUnitFromCloud(unitId);

    if (targetUnit) {
      const serialUpper = (targetUnit.serialNumber || '').toUpperCase();
      const updatedMovs: Movement[] = [];
      const movsToSave: Movement[] = [];
      const movIdsToDelete: string[] = [];

      for (const m of movements) {
        if (
          m.type === 'ENTRADA' &&
          m.productId === targetUnit.productId &&
          Array.isArray(m.selectedSerials) &&
          m.selectedSerials.some((s) => (s.serialNumber || '').toUpperCase() === serialUpper)
        ) {
          const nextSerials = m.selectedSerials.filter(
            (s) => (s.serialNumber || '').toUpperCase() !== serialUpper
          );
          if (nextSerials.length === 0) {
            movIdsToDelete.push(m.id);
          } else {
            const updatedMov: Movement = {
              ...m,
              quantity: nextSerials.length,
              selectedSerials: nextSerials,
            };
            updatedMovs.push(updatedMov);
            movsToSave.push(updatedMov);
          }
        } else {
          updatedMovs.push(m);
        }
      }

      if (movsToSave.length > 0 || movIdsToDelete.length > 0) {
        setMovements(updatedMovs);
        await Promise.all([
          ...movIdsToDelete.map((id) => deleteMovementFromCloud(id)),
          ...movsToSave.map((m) => saveMovementToCloud(m)),
        ]);
      }
    }

    setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
  };

  const clearProductONTUnitsStock = async (productId: string): Promise<number> => {
    setIsSyncing(true);
    try {
      const targetProd = products.find((p) => p.id === productId);
      const updatedProd = targetProd ? { ...targetProd, stock: 0 } : undefined;

      const prevUnits = ontUnits;
      setOntUnits((prev) => prev.filter((u) => u.productId !== productId));
      setMovements((prev) =>
        prev.filter((m) => !(m.type === 'ENTRADA' && m.productId === productId))
      );
      if (updatedProd) {
        setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProd : p)));
      }

      const { deletedUnits } = await deleteProductONTUnitsAndResetStockInCloud(
        productId,
        prevUnits,
        updatedProd
      );
      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(true);
      return deletedUnits;
    } finally {
      setIsSyncing(false);
    }
  };

  const clearAllONTUnitsStock = async (): Promise<number> => {
    setIsSyncing(true);
    try {
      const updatedONTProducts = products
        .filter((p) => p.isONT && p.stock !== 0)
        .map((p) => ({ ...p, stock: 0 }));

      const prevUnits = ontUnits;
      setOntUnits([]);
      setMovements((prev) =>
        prev.filter(
          (m) =>
            !(
              m.type === 'ENTRADA' &&
              (m.isONT || (Array.isArray(m.selectedSerials) && m.selectedSerials.length > 0))
            )
        )
      );
      if (updatedONTProducts.length > 0) {
        setProducts((prev) => prev.map((p) => (p.isONT ? { ...p, stock: 0 } : p)));
      }

      const { deletedUnits } = await deleteAllONTUnitsAndResetStockInCloud(
        prevUnits,
        updatedONTProducts
      );
      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(true);
      return deletedUnits;
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteMovement = async (movementId: string): Promise<void> => {
    setMovements((prev) => prev.filter((m) => m.id !== movementId));
    await deleteMovementFromCloud(movementId);
    setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
  };

  const clearSupplierMovements = async (supplierId: string): Promise<number> => {
    setIsSyncing(true);
    try {
      setMovements((prev) => prev.filter((m) => m.supplierId !== supplierId));
      const deletedIds = await deleteSupplierMovementsFromCloud(supplierId);
      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(true);
      return deletedIds.length;
    } finally {
      setIsSyncing(false);
    }
  };

  const clearAllDataToZero = async () => {
    setIsSyncing(true);
    try {
      const preservedAdmin = await clearAllCollectionsFromCloud(INITIAL_OPERATORS[0]);
      applyLocalEmptyReset(preservedAdmin);
      if (currentUser?.id === preservedAdmin.id) {
        setCurrentUser(preservedAdmin);
      }
      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const resetToDefaults = () => {
    applyLocalEmptyReset(INITIAL_OPERATORS[0]);
    setCurrentUser(INITIAL_OPERATORS[0]);
  };

  return (
    <InventoryContext.Provider
      value={{
        themeMode,
        setThemeMode,
        uiMode,
        setUiMode,
        currentUser,
        operatorUsers,
        login,
        logout,
        addOperatorUser,
        deleteOperatorUser,
        updateOperatorPassword,
        suppliers,
        products,
        ontUnits,
        movements,
        dailyCashRecords,
        exchangeRate,
        setExchangeRate,
        bcvUpdatedAt,
        isFetchingBCV,
        fetchLiveBCVRate,
        activeTab,
        setActiveTab,
        globalSearchQuery,
        setGlobalSearchQuery,
        globalSearchIntent,
        triggerGlobalSearch: (intent) => {
          if (intent.tab) {
            setActiveTab(intent.tab);
          }
          setGlobalSearchQuery(intent.query);
          setGlobalSearchIntent({ ...intent, ts: Date.now() });
        },
        registerEntry,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addProduct,
        updateProduct,
        saveDailyCash,
        updateDailyCashField,
        addQuickCashEntry,
        deleteQuickCashEntry,
        getDailyCashRecord,
        getAvailableONTs,
        deleteONTUnit,
        clearProductONTUnitsStock,
        clearAllONTUnitsStock,
        deleteMovement,
        clearSupplierMovements,
        resetToDefaults,
        clearAllDataToZero,
        syncAllToCloud,
        isCloudSynced,
        isSyncing,
        lastSyncTime,
        refreshFromCloud,
        sales,
        createSaleInvoice,
        cancelSaleInvoice,
        customers,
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
        clearAllInternetPaymentsAndCustomers,
        evaluateCustomerServiceStatus,
        runMidnightCutoffCheck,
        installationOrders,
        createInstallationOrder,
        updateInstallationOrder,
        deleteInstallationOrder,
        technicians,
        saveTechnician,
        deleteTechnician,
        categories,
        addCategory,
        getCategoryName,
        defectCategories,
        addDefectCategory,
        getDefectCategoryLabel,
        warrantyReturns,
        registerWarrantyReturn,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
};

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return context;
};
