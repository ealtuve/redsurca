import React, { createContext, useContext, useEffect, useState } from 'react';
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
  deleteOperatorFromCloud,
  deleteProductFromCloud,
  deleteSupplierFromCloud,
  fetchCategoriesFromCloud,
  fetchDailyCashFromCloud,
  fetchDefectCategoriesFromCloud,
  fetchMovementsFromCloud,
  fetchONTUnitsFromCloud,
  fetchOperatorsFromCloud,
  fetchProductsFromCloud,
  fetchSuppliersFromCloud,
  fetchSalesFromCloud,
  fetchCustomersFromCloud,
  fetchWarrantyReturnsFromCloud,
  saveCategoryToCloud,
  saveDailyCashToCloud,
  saveDefectCategoryToCloud,
  saveMovementToCloud,
  saveONTUnitToCloud,
  saveONTUnitsBatchToCloud,
  saveOperatorToCloud,
  saveProductToCloud,
  saveSaleToCloud,
  saveSupplierToCloud,
  saveCustomerToCloud,
  saveWarrantyReturnToCloud,
  subscribeToCategories,
  subscribeToDailyCash,
  subscribeToDefectCategories,
  subscribeToMovements,
  subscribeToONTUnits,
  subscribeToOperators,
  subscribeToProducts,
  subscribeToSales,
  subscribeToSuppliers,
  subscribeToCustomers,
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
  ThemeMode,
  UserRole,
  WarrantyActionType,
  WarrantyReturn,
} from '../types/inventory';

export type ActiveTabType =
  | 'caja'
  | 'ventas'
  | 'inventario'
  | 'mercancia'
  | 'proveedores'
  | 'operadores'
  | 'reportes';

interface InventoryContextType {
  // Theme mode ('dark' | 'soft' | 'light')
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;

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
    supplierId?: string;
    invoiceOrDoc: string;
    quantity: number;
    serials?: Array<{ serialNumber: string; macAddress: string }>;
    notes?: string;
  }) => void;

  addSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  updateSupplier: (supplier: Supplier) => void;
  deleteSupplier: (id: string) => void;

  addProduct: (product: Omit<Product, 'id' | 'stock'> & { initialSerials?: Array<{ serialNumber: string; macAddress: string }>; initialStock?: number }) => Product;
  updateProduct: (product: Product) => void;

  // Daily Cash Register Actions
  saveDailyCash: (record: DailyCashRecord) => void;
  updateDailyCashField: (dateKey: string, field: keyof DailyCashRecord, value: any) => void;
  addQuickCashEntry: (dateKey: string, entry: Omit<QuickCashEntry, 'id' | 'dateKey' | 'time'>) => void;
  deleteQuickCashEntry: (dateKey: string, entryId: string) => void;
  getDailyCashRecord: (dateKey: string) => DailyCashRecord;

  getAvailableONTs: (productId?: string) => ONTUnit[];
  resetToDefaults: () => void;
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
  saveCustomer: (customerData: CustomerInfo) => Promise<CustomerRecord>;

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
};

const createEmptyDailyRecord = (dateKey: string, rate: number): DailyCashRecord => {
  const emptyConcepts: Record<PaymentConcept, { usd: number; bs: number }> = {
    MENSUALIDAD_INTERNET: { usd: 0, bs: 0 },
    ANTENA: { usd: 0, bs: 0 },
    ROUTER_WIFI: { usd: 0, bs: 0 },
    MINI_UPS: { usd: 0, bs: 0 },
    RELOJ_ACCESORIOS: { usd: 0, bs: 0 },
    ONU_WIFI: { usd: 0, bs: 0 },
    PRODUCTOS_VARIOS: { usd: 0, bs: 0 },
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
  // Theme Mode ('light' | 'soft' | 'dark') - Defaults to classic administrative ERP desktop
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.THEME_MODE) as ThemeMode | null;
      if (stored === 'dark' || stored === 'soft' || stored === 'light') {
        document.documentElement.setAttribute('data-theme', stored);
        return stored;
      }
      document.documentElement.setAttribute('data-theme', 'light');
      return 'light';
    } catch {
      document.documentElement.setAttribute('data-theme', 'light');
      return 'light';
    }
  });

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, mode);
      document.documentElement.setAttribute('data-theme', mode);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
  }, [themeMode]);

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
      // Elimina cualquier rastro antiguo en localStorage para forzar login limpio
      localStorage.removeItem('isp_current_user_v1');
      const sessionStored = sessionStorage.getItem('isp_session_user_v2');
      if (sessionStored) {
        return JSON.parse(sessionStored);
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
      return stored ? parseFloat(stored) : 893.22;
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
        setExchangeRate(result.promedio);
        setBcvUpdatedAt(result.fechaActualizacion);
        return result.promedio;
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

  const [activeTab, setActiveTab] = useState<ActiveTabType>('caja');

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OPERATOR_USERS, JSON.stringify(operatorUsers));
      if (currentUser) {
        sessionStorage.setItem('isp_session_user_v2', JSON.stringify(currentUser));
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
    } catch {
      // ignore
    }
  }, [operatorUsers, currentUser, suppliers, products, ontUnits, movements, dailyCashRecords, exchangeRate, sales, customers, warrantyReturns, categories, defectCategories]);

  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // Active fetch for all collections from Firestore Cloud
  const refreshFromCloud = async () => {
    setIsSyncing(true);
    try {
      const connected = await testFirestoreConnection();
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
      ]);

      if (cloudUsers && cloudUsers.length > 0) {
        setOperatorUsers(cloudUsers);
      } else if (connected) {
        // Seed initial operators to Firestore so any remote device can log in immediately
        for (const op of INITIAL_OPERATORS) {
          await saveOperatorToCloud(op);
        }
      }
      if (cloudProducts && cloudProducts.length > 0) {
        setProducts(cloudProducts);
      }
      if (cloudUnits && cloudUnits.length > 0) {
        setOntUnits(cloudUnits);
      }
      if (cloudMovements && cloudMovements.length > 0) {
        setMovements(cloudMovements);
      }
      if (cloudCash && cloudCash.length > 0) {
        setDailyCashRecords(cloudCash);
      }
      if (cloudSuppliers && cloudSuppliers.length > 0) {
        setSuppliers(cloudSuppliers);
      }
      if (cloudSales && cloudSales.length > 0) {
        setSales(cloudSales);
      }
      if (cloudCustomers && cloudCustomers.length > 0) {
        setCustomers(cloudCustomers);
      }
      if (cloudWarrantyReturns && cloudWarrantyReturns.length > 0) {
        setWarrantyReturns(cloudWarrantyReturns);
      }
      if (cloudCategories && cloudCategories.length > 0) {
        setCategories((prev) => mergeCategories(cloudCategories, prev));
      }
      if (cloudDefectCategories && cloudDefectCategories.length > 0) {
        setDefectCategories((prev) => mergeDefectCategories(cloudDefectCategories, prev));
      }

      setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
      setIsCloudSynced(connected);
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
      if (Array.isArray(units) && units.length > 0) {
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
      if (Array.isArray(prods) && prods.length > 0) {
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
      if (Array.isArray(catsData) && catsData.length > 0) {
        setCategories((prev) => mergeCategories(catsData, prev));
        setLastSyncTime(new Date().toLocaleTimeString('es-ES'));
        setIsCloudSynced(true);
      }
    });

    // 12. Real-time active listener: Defect Categories
    const unsubDefects = subscribeToDefectCategories((defData) => {
      if (Array.isArray(defData) && defData.length > 0) {
        setDefectCategories((prev) => mergeDefectCategories(defData, prev));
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

    if (found) {
      const updatedUser = { ...found, lastLogin: new Date().toISOString() };
      setCurrentUser(updatedUser);
      setOperatorUsers(
        candidateList.map((u) => (u.id === found!.id ? updatedUser : u))
      );
      await saveOperatorToCloud(updatedUser);

      // Route according to role
      if (found.role === 'cajero') {
        setActiveTab('caja');
      } else if (found.role === 'almacen' || found.role === 'tecnico') {
        setActiveTab('inventario');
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

  // Register Entry (Entrada de Mercancía) - Automatically saves to Cloud and Local
  const registerEntry = ({
    productId,
    supplierId,
    invoiceOrDoc,
    quantity,
    serials = [],
    notes = '',
  }: {
    productId: string;
    supplierId?: string;
    invoiceOrDoc: string;
    quantity: number;
    serials?: Array<{ serialNumber: string; macAddress: string }>;
    notes?: string;
  }) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const supplier = suppliers.find((s) => s.id === supplierId);
    const timestamp = new Date().toISOString();
    const movId = `MOV-${Date.now().toString().slice(-4)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    const operatorName = currentUser?.name || 'Encargado de Almacén';

    if (product.isONT) {
      const newUnits: ONTUnit[] = serials.map((sn, idx) => ({
        id: `ONT-U-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        productId: product.id,
        productName: product.name,
        model: product.model,
        brand: product.brand,
        serialNumber: sn.serialNumber.trim().toUpperCase(),
        macAddress: sn.macAddress.trim().toUpperCase() || 'N/A',
        status: 'disponible',
        entryDate: timestamp,
        entryDocument: invoiceOrDoc,
        supplierName: supplier?.name || '',
        notes: notes || '',
      }));

      setOntUnits((prev) => [...newUnits, ...prev]);
      saveONTUnitsBatchToCloud(newUnits);

      const newMovement: Movement = {
        id: movId,
        type: 'ENTRADA',
        date: timestamp,
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        isONT: true,
        quantity: serials.length,
        unit: 'unidad',
        supplierId: supplier?.id || '',
        supplierName: supplier?.name || '',
        invoiceOrDoc,
        selectedSerials: serials.map((s) => ({
          serialNumber: s.serialNumber.trim().toUpperCase(),
          macAddress: s.macAddress.trim().toUpperCase(),
        })),
        notes: notes || `Entrada de ${serials.length} ONTs registradas con Serial/MAC`,
        createdBy: operatorName,
      };

      setMovements((prev) => [newMovement, ...prev]);
      saveMovementToCloud(newMovement);
    } else {
      const updatedProduct = { ...product, stock: product.stock + quantity };
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? updatedProduct : p))
      );
      saveProductToCloud(updatedProduct);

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

      setMovements((prev) => [newMovement, ...prev]);
      saveMovementToCloud(newMovement);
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
    const newId = `PROD-${Date.now().toString().slice(-5)}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const calculatedStock = productData.isONT ? initialSerials.length : initialStock;

    const newProduct: Product = {
      ...productData,
      id: newId,
      stock: calculatedStock,
    };

    setProducts((prev) => [newProduct, ...prev]);
    saveProductToCloud(newProduct);

    if (productData.isONT && initialSerials.length > 0) {
      const timestamp = new Date().toISOString();
      const operatorName = currentUser?.name || 'Encargado de Almacén';

      const newUnits: ONTUnit[] = initialSerials.map((sn, idx) => ({
        id: `ONT-U-${Date.now()}-${idx}`,
        productId: newId,
        productName: newProduct.name,
        model: newProduct.model,
        brand: newProduct.brand,
        serialNumber: sn.serialNumber.trim().toUpperCase(),
        macAddress: sn.macAddress.trim().toUpperCase() || 'N/A',
        status: 'disponible',
        entryDate: timestamp,
        entryDocument: 'INVENTARIO-INICIAL',
        notes: 'Carga inicial al registrar producto',
      }));

      setOntUnits((prev) => [...newUnits, ...prev]);
      saveONTUnitsBatchToCloud(newUnits);

      const newMov: Movement = {
        id: `MOV-${Date.now().toString().slice(-4)}`,
        type: 'ENTRADA',
        date: timestamp,
        productId: newId,
        productName: newProduct.name,
        productSku: newProduct.sku,
        isONT: true,
        quantity: initialSerials.length,
        unit: 'unidad',
        invoiceOrDoc: 'INVENTARIO-INICIAL',
        selectedSerials: initialSerials,
        notes: 'Inventario inicial al registrar la mercancía',
        createdBy: operatorName,
      };

      setMovements((prev) => [newMov, ...prev]);
      saveMovementToCloud(newMov);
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

  const saveDailyCash = (record: DailyCashRecord) => {
    const updated = { ...record, updatedAt: new Date().toISOString() };
    setDailyCashRecords((prev) => {
      const filtered = prev.filter((r) => r.date !== record.date);
      return [updated, ...filtered];
    });
    saveDailyCashToCloud(updated);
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

      const concepts: Record<PaymentConcept, { usd: number; bs: number }> = {
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0 },
        ANTENA: { usd: 0, bs: 0 },
        ROUTER_WIFI: { usd: 0, bs: 0 },
        MINI_UPS: { usd: 0, bs: 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0 },
        ONU_WIFI: { usd: 0, bs: 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0 },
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

      const concepts: Record<PaymentConcept, { usd: number; bs: number }> = {
        MENSUALIDAD_INTERNET: { usd: 0, bs: 0 },
        ANTENA: { usd: 0, bs: 0 },
        ROUTER_WIFI: { usd: 0, bs: 0 },
        MINI_UPS: { usd: 0, bs: 0 },
        RELOJ_ACCESORIOS: { usd: 0, bs: 0 },
        ONU_WIFI: { usd: 0, bs: 0 },
        PRODUCTOS_VARIOS: { usd: 0, bs: 0 },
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
      currentConcepts[targetConcept] = { usd: 0, bs: 0 };
    }

    const totalUsdPortion = (saleData.splitPayment.usdCash || 0) + (saleData.splitPayment.usdZelle || 0);
    const totalBsPortion =
      (saleData.splitPayment.bsCash || 0) +
      (saleData.splitPayment.bsTransfer || 0) +
      (saleData.splitPayment.bsPos || 0);

    currentConcepts[targetConcept] = {
      usd: Number(((currentConcepts[targetConcept]?.usd || 0) + totalUsdPortion).toFixed(2)),
      bs: Number(((currentConcepts[targetConcept]?.bs || 0) + totalBsPortion).toFixed(2)),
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

    saveDailyCash(updatedDailyCash);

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
  const saveCustomer = async (customerData: CustomerInfo): Promise<CustomerRecord> => {
    const cleanIdDoc = customerData.idDoc.trim().toUpperCase();
    const cleanName = customerData.name.trim();
    const cleanPhone = (customerData.phone || '').trim();
    const cleanEmail = (customerData.email || '').trim();
    const cleanAddress = (customerData.address || '').trim();

    const sanitizedDocKey = cleanIdDoc.replace(/[^A-Z0-9_-]/g, '_').slice(0, 100);
    const existing = customers.find(
      (c) => c.idDoc.trim().toUpperCase() === cleanIdDoc
    );
    const docId = existing?.id || (sanitizedDocKey ? `CUST-${sanitizedDocKey}` : `CUST-${Date.now()}`);
    const nowIso = new Date().toISOString();

    const record: CustomerRecord = {
      id: docId,
      idDoc: cleanIdDoc,
      name: cleanName,
      phone: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(cleanAddress ? { address: cleanAddress } : {}),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setCustomers((prev) => {
      const others = prev.filter(
        (c) => c.id !== docId && c.idDoc.trim().toUpperCase() !== cleanIdDoc
      );
      return [record, ...others];
    });

    await saveCustomerToCloud(record);
    return record;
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

  const resetToDefaults = () => {
    setSuppliers(INITIAL_SUPPLIERS);
    setProducts(INITIAL_PRODUCTS);
    setOntUnits(INITIAL_ONT_UNITS);
    setMovements(INITIAL_MOVEMENTS);
    setDailyCashRecords(INITIAL_DAILY_CASH);
    setOperatorUsers(INITIAL_OPERATORS);
    setCurrentUser(INITIAL_OPERATORS[0]);
    setCategories(DEFAULT_CATEGORIES_LIST);
    setDefectCategories(DEFAULT_DEFECT_CATEGORIES_LIST);
    setExchangeRate(893.22);
    localStorage.clear();
  };

  return (
    <InventoryContext.Provider
      value={{
        themeMode,
        setThemeMode,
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
        resetToDefaults,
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
