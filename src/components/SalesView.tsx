import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileText,
  History,
  Mail,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShoppingCart,
  User,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  CustomerInfo,
  PaymentConcept,
  Product,
  SaleInvoice,
  SaleItem,
  SplitPayment,
} from '../types/inventory';
import { matchesSearchQuery } from '../utils/searchMatch';
import { ClientesView } from './ClientesView';
import { WarrantyReplacementPanel } from './WarrantyReplacementPanel';

export const SalesView: React.FC = () => {
  const {
    products,
    getAvailableONTs,
    sales,
    movements,
    warrantyReturns,
    createSaleInvoice,
    customers,
    saveCustomer,
    exchangeRate,
    fetchLiveBCVRate,
    isFetchingBCV,
    currentUser,
    categories,
    addCategory,
    getCategoryName,
    activeTab,
    globalSearchQuery,
    globalSearchIntent,
  } = useInventory();

  // Sub-tab: TPV Mostrador vs Clientes vs Historial (Libro de Ventas) vs Reemplazos / Devoluciones
  const [activeSubTab, setActiveSubTab] = useState<'pos' | 'clientes' | 'history' | 'replacements'>('pos');
  const [preselectedInvoiceForReturn, setPreselectedInvoiceForReturn] = useState<string | null>(null);
  const [isAddingSalesCat, setIsAddingSalesCat] = useState(false);
  const [newSalesCatName, setNewSalesCatName] = useState('');

  // Direct Merchandise Autocomplete Search Bar
  const [merchSearch, setMerchSearch] = useState('');
  const [isMerchDropdownOpen, setIsMerchDropdownOpen] = useState(false);
  const [highlightedMerchIdx, setHighlightedMerchIdx] = useState(0);
  const merchSearchContainerRef = useRef<HTMLDivElement>(null);
  const merchSearchInputRef = useRef<HTMLInputElement>(null);
  const [stockWarning, setStockWarning] = useState<string | null>(null);

  // Table Row Quantity Focus & Draft Editing State
  const qtyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [pendingFocusProductId, setPendingFocusProductId] = useState<string | null>(null);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});

  // Catalog Browser Modal (opened by "+ Buscar Artículo en Catálogo")
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Cart & Discounts per item id
  const [cartItems, setCartItems] = useState<SaleItem[]>([]);
  const [itemDiscounts, setItemDiscounts] = useState<Record<string, number>>({});

  // ONT Serial Picker Modal
  const [ontPickerProduct, setOntPickerProduct] = useState<Product | null>(null);
  const [selectedONTSerials, setSelectedONTSerials] = useState<
    Array<{ serialNumber: string; macAddress: string; unitId: string }>
  >([]);

  // Step 1: Customer-First Lookup, Confirmation & Registration State
  const [customer, setCustomer] = useState<CustomerInfo>({
    name: '',
    idDoc: '',
    phone: '',
    email: '',
    address: '',
  });
  const [isCustomerConfirmed, setIsCustomerConfirmed] = useState(false);
  const [customerLookupQuery, setCustomerLookupQuery] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [highlightedCustomerIdx, setHighlightedCustomerIdx] = useState(0);
  const [notFoundCustomerQuery, setNotFoundCustomerQuery] = useState<string | null>(null);
  const [customerStepNotice, setCustomerStepNotice] = useState<string | null>(null);
  const customerSearchContainerRef = useRef<HTMLDivElement>(null);
  const customerSearchInputRef = useRef<HTMLInputElement>(null);
  const registerPromptBtnRef = useRef<HTMLButtonElement>(null);

  // Customer Registration / Edit Modal
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<'create' | 'edit'>('create');
  const [customerForm, setCustomerForm] = useState<CustomerInfo>({
    idDoc: '',
    name: '',
    phone: '',
    email: '',
    address: '',
  });
  const [customerModalError, setCustomerModalError] = useState<string | null>(null);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);

  // Payment Modal (Formas de pagos)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  // Multicurrency & BCV Rate
  const [customBcvRate, setCustomBcvRate] = useState<string>(
    exchangeRate > 0 ? exchangeRate.toFixed(2) : '893.22'
  );
  const effectiveBcvRate = useMemo(() => {
    const parsed = parseFloat(customBcvRate.replace(/,/g, '.'));
    return isNaN(parsed) || parsed <= 0 ? (exchangeRate > 0 ? exchangeRate : 893.22) : parsed;
  }, [customBcvRate, exchangeRate]);

  // Split Payment Inputs
  const [usdCash, setUsdCash] = useState<string>('');
  const [usdZelle, setUsdZelle] = useState<string>('');
  const [zelleRef, setZelleRef] = useState<string>('');
  const [bsCash, setBsCash] = useState<string>('');
  const [bsTransfer, setBsTransfer] = useState<string>('');
  const [transferRef, setTransferRef] = useState<string>('');
  const [bsPos, setBsPos] = useState<string>('');
  const [posRef, setPosRef] = useState<string>('');
  const [saleNotes, setSaleNotes] = useState<string>('');

  // Receipt Modal
  const [printedSale, setPrintedSale] = useState<SaleInvoice | null>(null);

  // History Search
  const [historySearch, setHistorySearch] = useState('');

  // Validation Error
  const [formError, setFormError] = useState<string | null>(null);

  const parseNum = (val: string): number => {
    if (!val) return 0;
    const clean = val.trim().replace(/\s/g, '').replace(/,/g, '.');
    const n = parseFloat(clean);
    return isNaN(n) ? 0 : n;
  };

  // Merge registered customers directory + historical sales customers
  const knownCustomers = useMemo(() => {
    const map = new Map<string, CustomerInfo>();
    // Seed from historical sales first so registered directory overrides with freshest info
    sales.forEach((s) => {
      const docKey = s.customer?.idDoc?.trim().toUpperCase();
      if (docKey && docKey !== '00000000X') {
        map.set(docKey, {
          idDoc: docKey,
          name: s.customer.name || '',
          phone: s.customer.phone || '',
          email: s.customer.email || '',
          address: s.customer.address || '',
        });
      }
    });
    customers.forEach((c) => {
      const docKey = c.idDoc?.trim().toUpperCase();
      if (docKey) {
        map.set(docKey, {
          idDoc: docKey,
          name: c.name || '',
          phone: c.phone || '',
          email: c.email || '',
          address: c.address || '',
        });
      }
    });
    return Array.from(map.values());
  }, [customers, sales]);

  const matchingCustomers = useMemo(() => {
    const raw = customerLookupQuery.trim().toLowerCase();
    const compact = raw.replace(/[^a-z0-9]/g, '');
    if (!raw) return [];
    return knownCustomers.filter((c) => {
      const idLow = c.idDoc.toLowerCase();
      const idCompact = idLow.replace(/[^a-z0-9]/g, '');
      const nameLow = c.name.toLowerCase();
      const phoneLow = (c.phone || '').toLowerCase();
      return (
        idLow.includes(raw) ||
        (compact.length > 0 && idCompact.includes(compact)) ||
        nameLow.includes(raw) ||
        phoneLow.includes(raw)
      );
    });
  }, [knownCustomers, customerLookupQuery]);

  // Cart & Tax Calculations (Desglose de 16% IVA incluido en el PVP — NO se suma IVA encima)

  const grossSubtotalUSD = useMemo(() => {
    return Number(
      cartItems
        .reduce((acc, item) => acc + item.quantity * item.unitPriceUSD, 0)
        .toFixed(2)
    );
  }, [cartItems]);

  const totalDiscountUSD = useMemo(() => {
    return Number(
      cartItems
        .reduce((acc, item) => {
          const discPct = itemDiscounts[item.id] || 0;
          const lineGross = item.quantity * item.unitPriceUSD;
          return acc + lineGross * (discPct / 100);
        }, 0)
        .toFixed(2)
    );
  }, [cartItems, itemDiscounts]);

  const taxRate = 0.16;

  // El total a cobrar es el PVP menos descuento (IVA 16% YA INCLUIDO, sin sumar encima)
  const totalUSD = useMemo(() => {
    return Number(Math.max(0, grossSubtotalUSD - totalDiscountUSD).toFixed(2));
  }, [grossSubtotalUSD, totalDiscountUSD]);

  // Base Imponible (Sin IVA) = Total / 1.16
  const subtotalUSD = useMemo(() => {
    return Number((totalUSD / (1 + taxRate)).toFixed(2));
  }, [totalUSD]);

  // IVA Desglosado (16%) = Total - Base Imponible
  const taxUSD = useMemo(() => {
    return Number((totalUSD - subtotalUSD).toFixed(2));
  }, [totalUSD, subtotalUSD]);

  const subtotalBs = useMemo(() => {
    return Number((subtotalUSD * effectiveBcvRate).toFixed(2));
  }, [subtotalUSD, effectiveBcvRate]);

  const taxBs = useMemo(() => {
    return Number((taxUSD * effectiveBcvRate).toFixed(2));
  }, [taxUSD, effectiveBcvRate]);

  const totalBs = useMemo(() => {
    return Number((totalUSD * effectiveBcvRate).toFixed(2));
  }, [totalUSD, effectiveBcvRate]);

  // Split Payment Totals
  const numUsdCash = parseNum(usdCash);
  const numUsdZelle = parseNum(usdZelle);
  const numBsCash = parseNum(bsCash);
  const numBsTransfer = parseNum(bsTransfer);
  const numBsPos = parseNum(bsPos);

  const totalPaidUSD = useMemo(() => {
    const usdDirect = numUsdCash + numUsdZelle;
    const bsToUsd = (numBsCash + numBsTransfer + numBsPos) / (effectiveBcvRate || 1);
    return Number((usdDirect + bsToUsd).toFixed(2));
  }, [numUsdCash, numUsdZelle, numBsCash, numBsTransfer, numBsPos, effectiveBcvRate]);

  const totalPaidBs = useMemo(() => {
    const bsDirect = numBsCash + numBsTransfer + numBsPos;
    const usdToBs = (numUsdCash + numUsdZelle) * (effectiveBcvRate || 1);
    return Number((bsDirect + usdToBs).toFixed(2));
  }, [numUsdCash, numUsdZelle, numBsCash, numBsTransfer, numBsPos, effectiveBcvRate]);

  const remainingUSD = useMemo(() => {
    const diff = totalUSD - totalPaidUSD;
    return diff > 0.009 ? Number(diff.toFixed(2)) : 0;
  }, [totalUSD, totalPaidUSD]);

  const remainingBs = useMemo(() => {
    return Number((remainingUSD * effectiveBcvRate).toFixed(2));
  }, [remainingUSD, effectiveBcvRate]);

  const isPaymentExceeded = useMemo(() => {
    return totalPaidUSD > totalUSD + 0.009;
  }, [totalPaidUSD, totalUSD]);

  const excessUSD = useMemo(() => {
    return isPaymentExceeded ? Number((totalPaidUSD - totalUSD).toFixed(2)) : 0;
  }, [isPaymentExceeded, totalPaidUSD, totalUSD]);

  const excessBs = useMemo(() => {
    return Number((excessUSD * effectiveBcvRate).toFixed(2));
  }, [excessUSD, effectiveBcvRate]);

  const isPaymentComplete = totalUSD > 0 && remainingUSD <= 0.009 && !isPaymentExceeded;

  // Autocomplete search results for automatic product search bar
  const merchSearchResults = useMemo(() => {
    const term = merchSearch.toLowerCase().trim();
    if (!term) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.model.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term) ||
        getCategoryName(p.category).toLowerCase().includes(term)
    );
  }, [products, merchSearch, categories]);

  // Sincronizar búsqueda global desde la barra superior del shell
  useEffect(() => {
    if (activeTab !== 'ventas') return;
    if (globalSearchIntent?.customerId) {
      const target = customers.find((c) => c.id === globalSearchIntent.customerId);
      if (target) {
        setActiveSubTab('pos');
        setCustomer({
          idDoc: target.idDoc,
          name: target.name,
          phone: target.phone || '',
          email: target.email || '',
          address: target.address || '',
        });
        setIsCustomerConfirmed(true);
        setCustomerLookupQuery(target.idDoc);
        setIsCustomerDropdownOpen(false);
        setNotFoundCustomerQuery(null);
        setCustomerStepNotice(null);
        return;
      }
    }
    if (globalSearchIntent?.productId) {
      const prod = products.find((p) => p.id === globalSearchIntent.productId);
      if (prod) {
        setActiveSubTab('pos');
        setMerchSearch(prod.sku || prod.name);
        if (isCustomerConfirmed) {
          setIsMerchDropdownOpen(true);
        } else {
          setCustomerStepNotice(
            `Producto "${prod.name}" ubicado. Seleccione primero el cliente en el Paso 1 para facturarlo.`
          );
          setIsCustomerDropdownOpen(true);
        }
        return;
      }
    }
    if (globalSearchQuery.trim()) {
      if (activeSubTab === 'history') {
        setHistorySearch(globalSearchQuery);
      } else if (activeSubTab === 'pos') {
        if (!isCustomerConfirmed) {
          setCustomerLookupQuery(globalSearchQuery);
          setIsCustomerDropdownOpen(true);
        } else {
          setMerchSearch(globalSearchQuery);
          setIsMerchDropdownOpen(true);
        }
      }
    }
  }, [activeTab, globalSearchQuery, globalSearchIntent]);

  // Close autocomplete dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        merchSearchContainerRef.current &&
        !merchSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsMerchDropdownOpen(false);
      }
      if (
        customerSearchContainerRef.current &&
        !customerSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-focus customer lookup input first when entering POS without a confirmed customer
  useEffect(() => {
    if (
      activeSubTab === 'pos' &&
      !isCustomerConfirmed &&
      !isCustomerModalOpen &&
      !printedSale &&
      !notFoundCustomerQuery
    ) {
      setTimeout(() => {
        customerSearchInputRef.current?.focus();
      }, 40);
    }
  }, [activeSubTab, isCustomerConfirmed, isCustomerModalOpen, printedSale, notFoundCustomerQuery]);

  // Focus "Sí, Registrar Cliente" button when customer-not-found prompt appears
  useEffect(() => {
    if (notFoundCustomerQuery) {
      setTimeout(() => {
        registerPromptBtnRef.current?.focus();
      }, 30);
    }
  }, [notFoundCustomerQuery]);

  // Auto-focus and select the ticket table's quantity input after adding/selecting a product
  useEffect(() => {
    if (!pendingFocusProductId) return;
    const targetItem = cartItems.find((i) => i.productId === pendingFocusProductId && !i.isONT);
    if (targetItem) {
      const input = qtyInputRefs.current[targetItem.id];
      if (input) {
        setTimeout(() => {
          input.focus();
          input.select();
        }, 20);
        setPendingFocusProductId(null);
      }
    }
  }, [cartItems, pendingFocusProductId]);

  // Filter catalog modal products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      const term = productSearch.toLowerCase().trim();
      if (!term) return matchCat;
      return (
        matchCat &&
        (p.name.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term) ||
          p.brand.toLowerCase().includes(term) ||
          p.model.toLowerCase().includes(term))
      );
    });
  }, [products, selectedCategory, productSearch]);

  const availableONTUnitsForPicker = useMemo(() => {
    if (!ontPickerProduct) return [];
    return getAvailableONTs(ontPickerProduct.id);
  }, [ontPickerProduct, getAvailableONTs]);

  // Unified Merchandise Selection Helper (always checks existence and warns in RED if 0 stock)
  const getEffectiveStock = (product: Product): number => {
    if (product.isONT) {
      return getAvailableONTs(product.id).length;
    }
    return product.stock;
  };

  // Add standard product
  const handleAddStandardProduct = (product: Product, quantityToAdd: number = 1): boolean => {
    setFormError(null);
    setStockWarning(null);
    if (product.stock <= 0) {
      const msg = `ADVERTENCIA: La mercancía "${product.name}" (${product.sku}) NO tiene existencia disponible en almacén (Stock actual: 0). Registre una entrada de mercancía antes de facturar.`;
      setStockWarning(msg);
      setFormError(msg);
      return false;
    }
    const safeQty = Math.max(1, quantityToAdd);
    const defaultPrice =
      product.salePriceUSD || Number((product.costUnitUSD * 1.35).toFixed(2)) || 10;

    let addedOk = true;
    setCartItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity + safeQty > product.stock) {
          const msg = `ADVERTENCIA: Stock máximo disponible para "${product.name}": ${product.stock} ${product.unit}. No puede facturar más unidades de las existentes.`;
          setStockWarning(msg);
          setFormError(msg);
          addedOk = false;
          return prev;
        }
        const updatedQty = existing.quantity + safeQty;
        const disc = itemDiscounts[existing.id] || 0;
        const updatedSubtotalUSD = Number(
          (updatedQty * existing.unitPriceUSD * (1 - disc / 100)).toFixed(2)
        );
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: updatedQty,
                subtotalUSD: updatedSubtotalUSD,
                subtotalBs: Number((updatedSubtotalUSD * effectiveBcvRate).toFixed(2)),
              }
            : item
        );
      }

      const newItem: SaleItem = {
        id: `ITEM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        brand: product.brand,
        model: product.model,
        isONT: false,
        unit: product.unit,
        quantity: safeQty,
        unitPriceUSD: defaultPrice,
        subtotalUSD: Number((defaultPrice * safeQty).toFixed(2)),
        subtotalBs: Number((defaultPrice * safeQty * effectiveBcvRate).toFixed(2)),
      };
      return [...prev, newItem];
    });
    return addedOk;
  };

  // Open ONT Picker
  const handleOpenONTPicker = (product: Product): boolean => {
    setFormError(null);
    setStockWarning(null);
    const available = getAvailableONTs(product.id);
    if (available.length === 0 || product.stock <= 0) {
      const msg = `ADVERTENCIA: La mercancía "${product.name}" (${product.sku}) NO tiene existencia disponible en almacén (0 seriales S/N disponibles). Registre una entrada de mercancía antes de facturar.`;
      setStockWarning(msg);
      setFormError(msg);
      return false;
    }
    setOntPickerProduct(product);
    setSelectedONTSerials([]);
    return true;
  };

  // Customer-First Actions
  const handleSelectExistingCustomer = (picked: CustomerInfo) => {
    setCustomer({
      idDoc: picked.idDoc.trim().toUpperCase(),
      name: picked.name.trim(),
      phone: picked.phone?.trim() || '',
      email: picked.email?.trim() || '',
      address: picked.address?.trim() || '',
    });
    setIsCustomerConfirmed(true);
    setCustomerLookupQuery('');
    setIsCustomerDropdownOpen(false);
    setNotFoundCustomerQuery(null);
    setCustomerStepNotice(null);
    setFormError(null);

    // Move focus immediately to merchandise search
    setTimeout(() => {
      merchSearchInputRef.current?.focus();
    }, 30);
  };

  const handleSelectWalkInCustomer = () => {
    handleSelectExistingCustomer({
      idDoc: '00000000X',
      name: 'Consumidor Final / Mostrador',
      phone: '',
      email: '',
      address: '',
    });
  };

  const openCustomerModal = (mode: 'create' | 'edit', seedQuery?: string) => {
    setCustomerModalMode(mode);
    setCustomerModalError(null);
    if (mode === 'edit') {
      setCustomerForm({
        idDoc: customer.idDoc,
        name: (customer.name || '').toUpperCase(),
        phone: customer.phone || '',
        email: customer.email || '',
        address: customer.address || '',
      });
    } else {
      const q = (seedQuery || '').trim();
      const looksLikeDoc =
        /^[VEJGPvejgpc]-?\d+/i.test(q) || /^\d{5,12}$/.test(q);
      setCustomerForm({
        idDoc: looksLikeDoc ? q.toUpperCase() : '',
        name: looksLikeDoc ? '' : q.toUpperCase(),
        phone: '',
        email: '',
        address: '',
      });
    }
    setIsCustomerModalOpen(true);
    setIsCustomerDropdownOpen(false);
  };

  const handleLookupCustomerSubmit = (rawQuery?: string) => {
    const query = (rawQuery !== undefined ? rawQuery : customerLookupQuery).trim();
    if (!query) {
      setCustomerStepNotice('Ingrese la Cédula, RIF o Nombre del cliente para buscar.');
      customerSearchInputRef.current?.focus();
      return;
    }

    const qUpper = query.toUpperCase();
    const qCompact = qUpper.replace(/[^A-Z0-9]/g, '');

    // 1. Check exact C.I./RIF or exact Name match
    const exactMatch = knownCustomers.find((c) => {
      const cUpper = c.idDoc.trim().toUpperCase();
      const cCompact = cUpper.replace(/[^A-Z0-9]/g, '');
      return (
        cUpper === qUpper ||
        (qCompact.length >= 4 && cCompact === qCompact) ||
        c.name.trim().toUpperCase() === qUpper
      );
    });

    if (exactMatch) {
      handleSelectExistingCustomer(exactMatch);
      return;
    }

    // 2. If there is a unique partial match and user searched/hit Enter, select it;
    //    if 0 matches, ask if they want to register the customer
    if (matchingCustomers.length === 1) {
      handleSelectExistingCustomer(matchingCustomers[0]);
      return;
    }

    if (matchingCustomers.length === 0) {
      setIsCustomerDropdownOpen(false);
      setNotFoundCustomerQuery(query);
      setCustomerStepNotice(null);
      return;
    }

    // Multiple partial matches: if user explicitly clicked Buscar without selecting one,
    // still offer prompt or keep list visible
    setIsCustomerDropdownOpen(true);
    setCustomerStepNotice(
      `Se encontraron ${matchingCustomers.length} coincidencias. Seleccione un cliente de la lista o registre «${query}» como cliente nuevo.`
    );
  };

  const handleSaveCustomerModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomerModalError(null);

    const cleanDoc = customerForm.idDoc.trim().toUpperCase();
    const cleanName = customerForm.name.trim().toUpperCase();

    if (cleanDoc.length < 3) {
      setCustomerModalError('Debe ingresar una Cédula o RIF válida (mínimo 3 caracteres).');
      return;
    }
    if (cleanName.length < 2) {
      setCustomerModalError('Debe ingresar el Nombre o Razón Social del cliente.');
      return;
    }

    const editingExistingCustomer =
      customerModalMode === 'edit'
        ? customers.find(
            (c) => c.idDoc.trim().toUpperCase() === customer.idDoc.trim().toUpperCase()
          )
        : undefined;

    // Verify no duplicate exists with the same C.I./RIF on a different customer
    const dup =
      customers.find(
        (c) =>
          c.idDoc.trim().toUpperCase() === cleanDoc &&
          (!editingExistingCustomer || c.id !== editingExistingCustomer.id)
      ) ||
      (customerModalMode === 'create'
        ? knownCustomers.find((c) => c.idDoc.trim().toUpperCase() === cleanDoc)
        : undefined);
    if (dup) {
      setCustomerModalError(
        `Ya existe otro cliente registrado con C.I./RIF ${dup.idDoc} (${dup.name}).`
      );
      return;
    }

    setIsSavingCustomer(true);
    try {
      const saved = await saveCustomer(
        {
          idDoc: cleanDoc,
          name: cleanName,
          phone: customerForm.phone.trim(),
          email: customerForm.email?.trim() || '',
          address: customerForm.address?.trim() || '',
        },
        editingExistingCustomer?.id
      );
      setIsCustomerModalOpen(false);
      setNotFoundCustomerQuery(null);
      handleSelectExistingCustomer(saved);
    } catch (err: any) {
      setCustomerModalError(`No se pudo guardar el cliente: ${err?.message || String(err)}`);
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleResetCustomerSelection = () => {
    setIsCustomerConfirmed(false);
    setCustomer({
      name: '',
      idDoc: '',
      phone: '',
      email: '',
      address: '',
    });
    setCustomerLookupQuery('');
    setNotFoundCustomerQuery(null);
    setCustomerStepNotice(null);
    setIsMerchDropdownOpen(false);
    setTimeout(() => {
      customerSearchInputRef.current?.focus();
    }, 30);
  };

  // Unified Select Merchandise entry point (autocomplete search, quick-read, catalog, scanner)
  const handleSelectMerchandise = (
    product: Product,
    quantityToAdd: number = 1,
    closeCatalogOnSuccess: boolean = false,
    focusTableQuantity: boolean = true
  ): boolean => {
    if (!isCustomerConfirmed) {
      setCustomerStepNotice(
        'Primero debe buscar o registrar el cliente arriba antes de seleccionar mercancía.'
      );
      setIsCatalogOpen(false);
      setIsMerchDropdownOpen(false);
      setTimeout(() => {
        customerSearchInputRef.current?.focus();
      }, 20);
      return false;
    }

    const effectiveStock = getEffectiveStock(product);
    if (effectiveStock <= 0) {
      const msg = `ADVERTENCIA: La mercancía "${product.name}" (${product.sku}) NO tiene existencia disponible en almacén (Stock actual: 0 ${product.unit}).`;
      setStockWarning(msg);
      setFormError(msg);
      return false;
    }

    if (product.isONT) {
      const ok = handleOpenONTPicker(product);
      if (ok && closeCatalogOnSuccess) {
        setIsCatalogOpen(false);
      }
      return ok;
    }

    const existingItem = cartItems.find((item) => item.productId === product.id);
    if (existingItem) {
      // If already in ticket, jump straight to its quantity input in the table so user can adjust & press Enter
      setStockWarning(null);
      setFormError(null);
      if (closeCatalogOnSuccess) {
        setIsCatalogOpen(false);
      }
      if (focusTableQuantity) {
        setPendingFocusProductId(product.id);
      } else {
        handleAddStandardProduct(product, quantityToAdd);
      }
      return true;
    }

    const ok = handleAddStandardProduct(product, quantityToAdd);
    if (ok) {
      if (closeCatalogOnSuccess) {
        setIsCatalogOpen(false);
      }
      if (focusTableQuantity) {
        setPendingFocusProductId(product.id);
      }
    }
    return ok;
  };

  const handleToggleONTSerial = (unit: {
    id: string;
    serialNumber: string;
    macAddress: string;
  }) => {
    setSelectedONTSerials((prev) => {
      const exists = prev.some((s) => s.unitId === unit.id);
      if (exists) return prev.filter((s) => s.unitId !== unit.id);
      return [
        ...prev,
        { serialNumber: unit.serialNumber, macAddress: unit.macAddress, unitId: unit.id },
      ];
    });
  };

  const handleConfirmAddONTs = () => {
    if (!ontPickerProduct || selectedONTSerials.length === 0) return;

    const defaultPrice =
      ontPickerProduct.salePriceUSD ||
      Number((ontPickerProduct.costUnitUSD * 1.35).toFixed(2)) ||
      35;
    const qty = selectedONTSerials.length;
    const itemSubtotal = Number((qty * defaultPrice).toFixed(2));

    const newItem: SaleItem = {
      id: `ITEM-ONT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      productId: ontPickerProduct.id,
      productName: ontPickerProduct.name,
      sku: ontPickerProduct.sku,
      brand: ontPickerProduct.brand,
      model: ontPickerProduct.model,
      isONT: true,
      unit: 'unidad',
      quantity: qty,
      unitPriceUSD: defaultPrice,
      subtotalUSD: itemSubtotal,
      subtotalBs: Number((itemSubtotal * effectiveBcvRate).toFixed(2)),
      selectedSerials: selectedONTSerials,
    };

    setCartItems((prev) => [...prev, newItem]);
    setOntPickerProduct(null);
    setSelectedONTSerials([]);
    // Return focus to Buscar Mercancía to ask for the next product
    setTimeout(() => {
      setMerchSearch('');
      merchSearchInputRef.current?.focus();
    }, 30);
  };

  // Update item quantity
  const handleUpdateItemQty = (itemId: string, newQty: number) => {
    if (newQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.id !== itemId));
      return;
    }

    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const prod = products.find((p) => p.id === item.productId);
          if (prod && newQty > prod.stock) {
            const msg = `ADVERTENCIA: Stock máximo disponible para "${item.productName}": ${prod.stock} ${prod.unit}.`;
            setStockWarning(msg);
            setFormError(msg);
            return item;
          }
          setStockWarning(null);
          setFormError(null);
          const disc = itemDiscounts[item.id] || 0;
          const subtotal = Number((newQty * item.unitPriceUSD * (1 - disc / 100)).toFixed(2));
          return {
            ...item,
            quantity: newQty,
            subtotalUSD: subtotal,
            subtotalBs: Number((subtotal * effectiveBcvRate).toFixed(2)),
          };
        }
        return item;
      })
    );
  };

  // Update item price
  const handleUpdateItemPrice = (itemId: string, newPriceUSD: number) => {
    if (newPriceUSD < 0) return;
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const disc = itemDiscounts[item.id] || 0;
          const subtotal = Number((item.quantity * newPriceUSD * (1 - disc / 100)).toFixed(2));
          return {
            ...item,
            unitPriceUSD: newPriceUSD,
            subtotalUSD: subtotal,
            subtotalBs: Number((subtotal * effectiveBcvRate).toFixed(2)),
          };
        }
        return item;
      })
    );
  };

  // Update item discount %
  const handleUpdateItemDiscount = (itemId: string, newDiscount: number) => {
    const safeDisc = Math.min(100, Math.max(0, newDiscount || 0));
    setItemDiscounts((prev) => ({ ...prev, [itemId]: safeDisc }));
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const subtotal = Number(
            (item.quantity * item.unitPriceUSD * (1 - safeDisc / 100)).toFixed(2)
          );
          return {
            ...item,
            subtotalUSD: subtotal,
            subtotalBs: Number((subtotal * effectiveBcvRate).toFixed(2)),
          };
        }
        return item;
      })
    );
  };

  // Clear ticket & payments (also asks for the next customer first)
  const handleClearTicket = () => {
    setCartItems([]);
    setItemDiscounts({});
    setUsdCash('');
    setUsdZelle('');
    setZelleRef('');
    setBsCash('');
    setBsTransfer('');
    setTransferRef('');
    setBsPos('');
    setPosRef('');
    setSaleNotes('');
    setFormError(null);
    setStockWarning(null);
    setQtyDrafts({});
    setPendingFocusProductId(null);
    setCustomer({
      name: '',
      idDoc: '',
      phone: '',
      email: '',
      address: '',
    });
    setIsCustomerConfirmed(false);
    setCustomerLookupQuery('');
    setNotFoundCustomerQuery(null);
    setCustomerStepNotice(null);
  };

  // Quick fill payment buttons
  const handleFillAllUsdCash = () => {
    setUsdCash(totalUSD.toFixed(2));
    setUsdZelle('');
    setBsCash('');
    setBsTransfer('');
    setBsPos('');
  };

  const handleFillAllBsPos = () => {
    setBsPos(totalBs.toFixed(2));
    setUsdCash('');
    setUsdZelle('');
    setBsCash('');
    setBsTransfer('');
  };

  const handleFillAllBsTransfer = () => {
    setBsTransfer(totalBs.toFixed(2));
    setUsdCash('');
    setUsdZelle('');
    setBsCash('');
    setBsPos('');
  };

  const handleFillRemainingBs = () => {
    if (remainingBs > 0) {
      setBsTransfer((prev) => (parseNum(prev) + remainingBs).toFixed(2));
    }
  };

  const handleFillRemainingUsd = () => {
    if (remainingUSD > 0) {
      setUsdCash((prev) => (parseNum(prev) + remainingUSD).toFixed(2));
    }
  };

  // Process & Finalize Invoice
  const handleProcessSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isCustomerConfirmed || !customer.idDoc.trim() || !customer.name.trim()) {
      setFormError('Primero debe identificar o registrar el cliente antes de emitir la factura.');
      setCustomerStepNotice('Primero debe buscar o registrar el cliente.');
      customerSearchInputRef.current?.focus();
      return;
    }

    if (cartItems.length === 0) {
      setFormError('El ticket está vacío. Agrega mercancía para facturar.');
      return;
    }

    if (isPaymentExceeded) {
      setFormError(
        `Los pagos fraccionados no deben exceder el monto total de la factura ($${totalUSD.toFixed(
          2
        )} USD). Exceso: $${excessUSD.toFixed(2)} USD.`
      );
      return;
    }

    if (!isPaymentComplete) {
      setFormError(
        `El pago está incompleto. Faltan $${remainingUSD.toFixed(2)} USD (Bs. ${remainingBs.toLocaleString(
          'es-VE'
        )}) para cubrir el total de la factura.`
      );
      return;
    }

    const correlativeNumber = `FAC-${new Date().getFullYear()}-${String(sales.length + 1).padStart(
      4,
      '0'
    )}`;

    const splitData: SplitPayment = {
      usdCash: numUsdCash,
      usdZelle: numUsdZelle,
      zelleReference: zelleRef.trim() || undefined,
      bsCash: numBsCash,
      bsTransfer: numBsTransfer,
      transferReference: transferRef.trim() || undefined,
      bsPos: numBsPos,
      posReference: posRef.trim() || undefined,
      totalPaidUSD,
      totalPaidBs,
      remainingUSD: 0,
      changeUSD: 0,
      changeBs: 0,
    };

    let mappedConcept: PaymentConcept = 'PRODUCTOS_VARIOS';
    const firstItem = cartItems[0];
    if (firstItem.isONT) mappedConcept = 'ONU_WIFI';
    else if (firstItem.productName.toLowerCase().includes('router')) mappedConcept = 'ROUTER_WIFI';
    else if (firstItem.productName.toLowerCase().includes('antena')) mappedConcept = 'ANTENA';
    else if (firstItem.productName.toLowerCase().includes('ups')) mappedConcept = 'MINI_UPS';

    try {
      const created = await createSaleInvoice({
        invoiceNumber: correlativeNumber,
        date: new Date().toISOString(),
        customer: {
          name: customer.name.trim(),
          idDoc: customer.idDoc.trim().toUpperCase(),
          phone: customer.phone.trim(),
          email: customer.email?.trim() || '',
          address: customer.address?.trim() || '',
        },
        items: cartItems,
        subtotalUSD,
        subtotalBs,
        taxRate: 0.16,
        taxUSD,
        taxBs,
        totalUSD,
        bcvRate: effectiveBcvRate,
        totalBs,
        splitPayment: splitData,
        concept: mappedConcept,
        status: 'PAGADA',
        sellerName: currentUser?.name || 'Cajero de Turno',
        sellerUsername: currentUser?.username || 'caja',
        notes: saleNotes.trim() || undefined,
      });

      handleClearTicket();
      setPrintedSale(created);
    } catch (err: any) {
      setFormError(`Error al procesar la venta: ${err?.message || String(err)}`);
    }
  };

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (!historySearch.trim()) return true;
      const itemFields: Array<string | undefined> = [];
      (s.items || []).forEach((it) => {
        itemFields.push(it.productName, it.sku, it.brand, it.model);
        (it.selectedSerials || []).forEach((sn) => {
          itemFields.push(sn.serialNumber, sn.macAddress);
        });
      });
      return matchesSearchQuery(historySearch, [
        s.invoiceNumber,
        s.customer?.name,
        s.customer?.idDoc,
        s.customer?.phone,
        s.customer?.address,
        s.customer?.email,
        s.sellerName,
        s.notes,
        s.concept,
        ...itemFields,
      ]);
    });
  }, [sales, historySearch]);

  const filteredSalesExits = useMemo(() => {
    return movements.filter((m) => {
      if (m.type !== 'SALIDA') return false;
      const isInvoicedExit =
        Boolean(m.saleInvoiceId) ||
        m.invoiceOrDoc?.startsWith('FAC-') ||
        m.invoiceOrDoc?.includes('REEMP-') ||
        m.workOrderOrDestination?.includes('Factura');
      if (!isInvoicedExit) return false;
      if (!historySearch.trim()) return true;
      const serialFields: Array<string | undefined> = [];
      (m.selectedSerials || []).forEach((sn) => {
        serialFields.push(sn.serialNumber, sn.macAddress);
      });
      return matchesSearchQuery(historySearch, [
        m.recipientName,
        m.invoiceOrDoc,
        m.workOrderOrDestination,
        m.productName,
        m.productSku,
        m.notes,
        m.createdBy,
        ...serialFields,
      ]);
    });
  }, [movements, historySearch]);

  const historySummary = useMemo(() => {
    const active = filteredSales.filter((s) => s.status !== 'ANULADA');
    const totalUSD = active.reduce((acc, s) => acc + (s.totalUSD || 0), 0);
    const totalBs = active.reduce((acc, s) => acc + (s.totalBs || 0), 0);
    const totalUnits = active.reduce(
      (acc, s) => acc + (s.items || []).reduce((sum, it) => sum + (it.quantity || 0), 0),
      0
    );
    return {
      invoicesCount: filteredSales.length,
      activeCount: active.length,
      totalUSD,
      totalBs,
      totalUnits,
      exitsCount: filteredSalesExits.length,
    };
  }, [filteredSales, filteredSalesExits]);

  const lastSale = sales[0] || null;

  return (
    <div className="space-y-2.5 text-slate-900">
      {/* SUB-MÓDULOS DE VENTAS Y FACTURACIÓN: TPV, CLIENTES, HISTORIAL Y REEMPLAZOS */}
      <div className="tpv-panel rounded-[2px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 bg-[#f3f3f0]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('pos')}
            className={`px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'pos' ? 'tpv-btn-active' : 'tpv-btn-bevel'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5 text-[#155aa1]" />
            <span>Punto de Venta y Facturación (TPV)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('clientes')}
            className={`px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'clientes' ? 'tpv-btn-active' : 'tpv-btn-bevel'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-[#155aa1]" />
            <span>Clientes ({customers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'history' ? 'tpv-btn-active' : 'tpv-btn-bevel'
            }`}
          >
            <History className="w-3.5 h-3.5 text-[#155aa1]" />
            <span>Historial ({sales.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('replacements')}
            className={`px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'replacements' ? 'tpv-btn-active' : 'tpv-btn-bevel'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#b45309]" />
            <span>Reemplazos ({warrantyReturns.length})</span>
          </button>
        </div>
        <span className="text-[11px] text-slate-600 hidden sm:inline">
          {activeSubTab === 'pos'
            ? 'Facture equipos, registre pagos fraccionados y emita comprobantes.'
            : activeSubTab === 'clientes'
            ? 'Registre, modifique y administre clientes con sus contratos, IP y MAC.'
            : activeSubTab === 'history'
            ? 'Consulte facturas emitidas, reimprima tickets y revise salidas.'
            : 'Gestione garantías, devoluciones y reemplazos de equipos facturados.'}
        </span>
      </div>

      {/* VIEW: DIRECTORIO Y REGISTRO DE CLIENTES */}
      {activeSubTab === 'clientes' && <ClientesView />}

      {/* 1. TOP BAR: VENTA & FACTURACIÓN + PASO 1: IDENTIFICAR / REGISTRAR CLIENTE (solo en TPV) */}
      {activeSubTab === 'pos' && (
      <div className="bg-[#ece9d8] border border-[#c5c2b4] rounded-[2px] px-3 py-2 space-y-2 relative z-40">
        {/* Fila superior: Título y datos de caja/tienda */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#d4d0c2]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a]">
            <ShoppingCart className="w-4 h-4 text-[#155aa1]" />
            <span>Venta &amp; Facturación</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-0.5 rounded-[2px] text-slate-700">
              Caja: <strong className="font-mono text-[#0f172a]">01 Principal</strong>
            </div>
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-0.5 rounded-[2px] text-slate-700 hidden sm:block">
              Tienda: <strong className="text-[#0f172a]">Red Suramerica, C.A. (REDSURCA)</strong>
            </div>
          </div>
        </div>

        {/* Fila dedicada de ancho completo: Paso 1 - Búsqueda de Cliente */}
        <div className="flex flex-col md:flex-row md:items-center gap-2 w-full">
          <span className="text-xs font-bold text-[#0f2d6b] shrink-0">
            1. Cliente (C.I. / RIF):
          </span>

          {!isCustomerConfirmed ? (
            <div
              ref={customerSearchContainerRef}
              className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 flex-1 w-full min-w-0 relative"
            >
              <div className="relative flex-1 min-w-[220px] w-full">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600 pointer-events-none" />
                <input
                  ref={customerSearchInputRef}
                  type="text"
                  value={customerLookupQuery}
                  onFocus={() => {
                    if (customerLookupQuery.trim()) {
                      setIsCustomerDropdownOpen(true);
                      setHighlightedCustomerIdx(0);
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerLookupQuery(val);
                    setIsCustomerDropdownOpen(Boolean(val.trim()));
                    setHighlightedCustomerIdx(0);
                    setNotFoundCustomerQuery(null);
                    setCustomerStepNotice(null);
                  }}
                  onKeyDown={(e) => {
                    const totalOptions =
                      matchingCustomers.length + (customerLookupQuery.trim() ? 1 : 0);
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      if (customerLookupQuery.trim()) {
                        setIsCustomerDropdownOpen(true);
                        if (totalOptions > 0) {
                          setHighlightedCustomerIdx((prev) => (prev + 1) % totalOptions);
                        }
                      }
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      if (customerLookupQuery.trim()) {
                        setIsCustomerDropdownOpen(true);
                        if (totalOptions > 0) {
                          setHighlightedCustomerIdx(
                            (prev) => (prev - 1 + totalOptions) % totalOptions
                          );
                        }
                      }
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      if (
                        isCustomerDropdownOpen &&
                        highlightedCustomerIdx < matchingCustomers.length &&
                        matchingCustomers[highlightedCustomerIdx]
                      ) {
                        handleSelectExistingCustomer(
                          matchingCustomers[highlightedCustomerIdx]
                        );
                      } else if (
                        isCustomerDropdownOpen &&
                        customerLookupQuery.trim() &&
                        highlightedCustomerIdx === matchingCustomers.length
                      ) {
                        setIsCustomerDropdownOpen(false);
                        setNotFoundCustomerQuery(customerLookupQuery.trim());
                      } else {
                        handleLookupCustomerSubmit();
                      }
                    } else if (e.key === 'Escape') {
                      setIsCustomerDropdownOpen(false);
                    }
                  }}
                  placeholder="Escriba Cédula/RIF o Nombre para buscar automáticamente..."
                  className="tpv-input-yellow w-full rounded-[2px] pl-8 pr-7 py-1.5 text-xs font-bold focus:outline-hidden focus:border-[#155aa1]"
                />
                {customerLookupQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerLookupQuery('');
                      setNotFoundCustomerQuery(null);
                      setCustomerStepNotice(null);
                      setIsCustomerDropdownOpen(false);
                      customerSearchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 text-xs font-bold cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    ✕
                  </button>
                )}

                {/* Customer Autocomplete Dropdown (solo aparece al escribir una consulta) */}
                {isCustomerDropdownOpen && customerLookupQuery.trim().length > 0 && (
                  <div className="tpv-dropdown-panel absolute left-0 top-full mt-1.5 w-full min-w-[300px] sm:min-w-[520px] max-w-[calc(100vw-2rem)] rounded-lg shadow-2xl max-h-80 overflow-y-auto overflow-x-hidden z-[80]">
                    {matchingCustomers.length === 0 ? (
                      <div className="p-3.5 text-xs text-slate-600 text-center">
                        No se encontró ningún cliente con &ldquo;{customerLookupQuery}&rdquo;.
                      </div>
                    ) : (
                      matchingCustomers.map((c, idx) => {
                        const isHighlighted = idx === highlightedCustomerIdx;
                        return (
                          <button
                            key={c.idDoc}
                            type="button"
                            onMouseEnter={() => setHighlightedCustomerIdx(idx)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectExistingCustomer(c);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 cursor-pointer block ${
                              isHighlighted ? 'tpv-dropdown-item-active' : 'tpv-dropdown-item'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-bold text-[13px] text-slate-900 uppercase truncate min-w-0">
                                {c.name}
                              </span>
                              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-900 shrink-0">
                                {c.idDoc}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 mt-1">
                              <span className="font-mono shrink-0">
                                Tel: {c.phone || 'Sin telf.'}
                              </span>
                              {c.contractNumber && (
                                <span className="font-mono shrink-0">
                                  Ctr: {c.contractNumber}
                                </span>
                              )}
                              {c.address && (
                                <span className="truncate max-w-full">
                                  {c.address}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}

                    {customerLookupQuery.trim() && (
                      <button
                        type="button"
                        onMouseEnter={() =>
                          setHighlightedCustomerIdx(matchingCustomers.length)
                        }
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setIsCustomerDropdownOpen(false);
                          openCustomerModal('create', customerLookupQuery.trim());
                        }}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold cursor-pointer ${
                          highlightedCustomerIdx === matchingCustomers.length
                            ? 'tpv-dropdown-item-active text-[#0f2d6b]'
                            : 'bg-[#eff6ff] text-[#155aa1] hover:bg-[#dbeafe]'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Registrar nuevo cliente: &ldquo;{customerLookupQuery.trim()}&rdquo;
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleLookupCustomerSubmit()}
                  className="tpv-btn-primary px-3 py-1.5 text-xs font-bold rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Buscar</span>
                </button>

                <button
                  type="button"
                  onClick={() => openCustomerModal('create', customerLookupQuery.trim())}
                  className="tpv-btn-bevel px-2.5 py-1.5 text-xs font-bold text-[#155aa1] rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                  title="Registrar un nuevo cliente manualmente"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Registrar</span>
                </button>

                <button
                  type="button"
                  onClick={handleSelectWalkInCustomer}
                  className="tpv-btn-bevel px-2.5 py-1.5 text-xs font-semibold text-slate-700 rounded-[2px] cursor-pointer shrink-0"
                  title="Venta rápida sin datos fiscales (Consumidor Final)"
                >
                  Mostrador
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
              <div className="tpv-input-yellow rounded-[2px] px-2.5 py-1.5 text-xs font-bold flex items-center gap-2 min-w-0">
                <UserCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                <span className="font-mono text-[#0f2d6b] shrink-0">{customer.idDoc}</span>
                <span className="text-slate-800 uppercase break-words">— {customer.name}</span>
              </div>
              <button
                type="button"
                onClick={() => openCustomerModal('edit')}
                className="tpv-btn-bevel px-2.5 py-1.5 text-xs font-semibold rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                title="Editar datos del cliente actual"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#155aa1]" />
                <span>Editar Datos</span>
              </button>
              <button
                type="button"
                onClick={handleResetCustomerSelection}
                className="tpv-btn-bevel px-2.5 py-1.5 text-xs font-bold text-[#0f2d6b] rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                title="Buscar o seleccionar otro cliente"
              >
                <User className="w-3.5 h-3.5 text-[#155aa1]" />
                <span>Cambiar Cliente</span>
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      {/* PROMPT BANNER: CLIENTE NO EXISTE -> ¿DESEA REGISTRAR EL CLIENTE? */}
      {activeSubTab === 'pos' && !isCustomerConfirmed && notFoundCustomerQuery && (
        <div
          role="alertdialog"
          aria-label="Cliente no encontrado"
          className="bg-[#fef3c7] border-2 border-[#d97706] rounded-[2px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5 text-xs text-[#78350f]">
            <AlertTriangle className="w-5 h-5 text-[#d97706] shrink-0" />
            <div>
              <span className="font-black uppercase mr-1.5">Cliente no registrado:</span>
              <span>
                El cliente <strong>&ldquo;{notFoundCustomerQuery}&rdquo;</strong> no existe en el
                sistema. <strong>¿Desea registrar el cliente?</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              ref={registerPromptBtnRef}
              type="button"
              onClick={() => openCustomerModal('create', notFoundCustomerQuery)}
              className="tpv-btn-primary px-3.5 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sí, Registrar Cliente</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNotFoundCustomerQuery(null);
                setCustomerLookupQuery('');
                setTimeout(() => customerSearchInputRef.current?.focus(), 20);
              }}
              className="tpv-btn-bevel px-3 py-1.5 rounded-[2px] text-xs font-bold cursor-pointer"
            >
              No, Buscar Otro
            </button>
          </div>
        </div>
      )}

      {/* CUSTOMER STEP VALIDATION NOTICE */}
      {activeSubTab === 'pos' && customerStepNotice && (
        <div
          role="alert"
          className="bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] rounded-[2px] px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#dc2626] shrink-0" />
            <span>{customerStepNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCustomerStepNotice(null)}
            className="px-1.5 py-0.5 hover:bg-[#fecaca] rounded-[2px] cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* VERIFIED CUSTOMER DETAILS CARD (IF EXISTS -> SHOW CUSTOMER DATA) */}
      {activeSubTab === 'pos' && isCustomerConfirmed && (
        <div className="bg-white border border-[#0d427c] rounded-[2px] px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 bg-[#dcfce7] border border-[#86efac] text-[#15803d] rounded-[2px] text-[10px] font-black uppercase">
                {customer.idDoc === '00000000X' ? 'Mostrador' : 'Datos del Cliente'}
              </span>
              <span className="font-mono font-black text-[#0f2d6b]">{customer.idDoc}</span>
            </div>

            <div className="flex items-center gap-1 text-slate-900">
              <User className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Nombre / Razón Social:</span>
              <strong className="text-[#0f172a]">{customer.name}</strong>
            </div>

            <div className="flex items-center gap-1 text-slate-800">
              <Phone className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Teléfono:</span>
              <strong className="font-mono">
                {customer.phone ? customer.phone : 'No registrado'}
              </strong>
            </div>

            <div className="flex items-center gap-1 text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Dirección:</span>
              <strong>{customer.address ? customer.address : 'No registrada'}</strong>
            </div>

            {customer.email && (
              <div className="flex items-center gap-1 text-slate-800">
                <Mail className="w-3.5 h-3.5 text-[#155aa1]" />
                <span className="text-slate-500 font-semibold">Correo:</span>
                <strong className="font-mono">{customer.email}</strong>
              </div>
            )}
          </div>

          <div className="text-[11px] font-semibold text-[#15803d] flex items-center gap-1 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Listo para facturar</span>
          </div>
        </div>
      )}

      {/* VIEW 1: TPV MOSTRADOR */}
      {activeSubTab === 'pos' && (
        <>
          {/* 2. AUTOMATIC LIVE MERCHANDISE SEARCH BAR */}
          <div
            className={`bg-[#ece9d8] border border-[#c5c2b4] rounded-[2px] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 relative z-20 ${
              !isCustomerConfirmed ? 'opacity-75' : ''
            }`}
          >
            <div
              ref={merchSearchContainerRef}
              className="flex items-center gap-2 flex-1 min-w-[280px] relative"
            >
              <span className="text-xs font-bold text-[#0f172a] flex items-center gap-1 shrink-0">
                <Package className="w-3.5 h-3.5 text-[#155aa1]" />
                <span>2. Buscar Mercancía:</span>
              </span>
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-2.5 top-1.5 w-3.5 h-3.5 text-slate-600 pointer-events-none" />
                <input
                  ref={merchSearchInputRef}
                  type="text"
                  value={merchSearch}
                  onFocus={() => {
                    if (!isCustomerConfirmed) {
                      setCustomerStepNotice(
                        'Primero debe identificar o registrar el cliente arriba (Paso 1) antes de buscar mercancía.'
                      );
                      customerSearchInputRef.current?.focus();
                      return;
                    }
                    if (merchSearch.trim()) {
                      setIsMerchDropdownOpen(true);
                      setHighlightedMerchIdx(0);
                    }
                  }}
                  onChange={(e) => {
                    if (!isCustomerConfirmed) {
                      setCustomerStepNotice(
                        'Primero debe identificar o registrar el cliente arriba (Paso 1).'
                      );
                      customerSearchInputRef.current?.focus();
                      return;
                    }
                    const val = e.target.value;
                    setMerchSearch(val);
                    setIsMerchDropdownOpen(Boolean(val.trim()));
                    setHighlightedMerchIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (!isCustomerConfirmed) {
                      e.preventDefault();
                      setCustomerStepNotice(
                        'Primero debe identificar o registrar el cliente arriba (Paso 1).'
                      );
                      customerSearchInputRef.current?.focus();
                      return;
                    }
                    if (!isMerchDropdownOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
                      if (merchSearch.trim()) {
                        setIsMerchDropdownOpen(true);
                      }
                      return;
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setHighlightedMerchIdx((prev) =>
                        merchSearchResults.length > 0 ? (prev + 1) % merchSearchResults.length : 0
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setHighlightedMerchIdx((prev) =>
                        merchSearchResults.length > 0
                          ? (prev - 1 + merchSearchResults.length) % merchSearchResults.length
                          : 0
                      );
                    } else if (e.key === 'Enter') {
                      if (isMerchDropdownOpen && merchSearchResults.length > 0) {
                        e.preventDefault();
                        const chosen = merchSearchResults[highlightedMerchIdx] || merchSearchResults[0];
                        if (chosen) {
                          setIsMerchDropdownOpen(false);
                          setMerchSearch('');
                          handleSelectMerchandise(chosen, 1, false, true);
                        }
                      }
                    } else if (e.key === 'Escape') {
                      setIsMerchDropdownOpen(false);
                    }
                  }}
                  placeholder={
                    isCustomerConfirmed
                      ? 'Escriba SKU, nombre o marca para buscar automáticamente...'
                      : 'Primero seleccione el cliente en el Paso 1 arriba...'
                  }
                  className="tpv-input-yellow w-full rounded-[2px] pl-8 pr-7 py-1 text-xs font-bold focus:outline-hidden focus:border-[#155aa1]"
                />
                {merchSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMerchSearch('');
                      setIsMerchDropdownOpen(false);
                      merchSearchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1 text-slate-500 hover:text-slate-900 text-xs font-bold cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    ✕
                  </button>
                )}

                {/* Automatic Live Results Dropdown (solo aparece al escribir una consulta) */}
                {isMerchDropdownOpen && merchSearch.trim().length > 0 && (
                  <div className="tpv-dropdown-panel absolute left-0 top-full mt-1.5 w-full min-w-[300px] sm:min-w-[520px] max-w-[calc(100vw-2rem)] rounded-lg shadow-2xl max-h-80 overflow-y-auto overflow-x-hidden z-[75]">
                    {merchSearchResults.length === 0 ? (
                      <div className="p-3.5 text-xs text-slate-500 text-center">
                        No hay mercancía que coincida con &ldquo;{merchSearch}&rdquo;.
                      </div>
                    ) : (
                      merchSearchResults.map((p, idx) => {
                        const effStock = getEffectiveStock(p);
                        const noStock = effStock <= 0;
                        const saleUsd =
                          p.salePriceUSD || Number((p.costUnitUSD * 1.35).toFixed(2)) || 10;
                        const isHighlighted = idx === highlightedMerchIdx;

                        return (
                          <button
                            key={p.id}
                            type="button"
                            onMouseEnter={() => setHighlightedMerchIdx(idx)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setIsMerchDropdownOpen(false);
                              setMerchSearch('');
                              handleSelectMerchandise(p, 1, false, true);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs cursor-pointer ${
                              isHighlighted ? 'tpv-dropdown-item-active' : 'tpv-dropdown-item'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-bold text-[#0f2d6b] shrink-0">
                                  {p.sku}
                                </span>
                                <span className="font-bold text-slate-900 truncate">
                                  {p.name}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {p.brand} · {p.model}{' '}
                                {p.isONT ? '· Serializado S/N & MAC' : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-bold text-[13px] text-[#155aa1]">
                                ${saleUsd.toFixed(2)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${
                                  noStock
                                    ? 'bg-[#fee2e2] border-[#dc2626] text-[#b91c1c]'
                                    : 'bg-[#dcfce7] border-[#86efac] text-[#15803d]'
                                }`}
                              >
                                {noStock ? 'SIN EXISTENCIA (0)' : `Stock: ${effStock} ${p.unit}`}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isCustomerConfirmed) {
                  setCustomerStepNotice(
                    'Primero debe identificar o registrar el cliente arriba (Paso 1) antes de abrir el catálogo.'
                  );
                  customerSearchInputRef.current?.focus();
                  return;
                }
                setStockWarning(null);
                setIsCatalogOpen(true);
              }}
              className="tpv-btn-bevel px-3 py-1 rounded-[2px] text-xs font-bold text-[#155aa1] flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Abrir Catálogo Completo ({products.length})</span>
            </button>
          </div>

          {/* 2C. PROMINENT RED STOCK / EXISTENCE WARNING BANNER */}
          {stockWarning && (
            <div
              role="alert"
              className="bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[2px] px-3 py-2 flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <AlertTriangle className="w-4 h-4 text-[#dc2626] shrink-0" />
                <span>{stockWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setStockWarning(null)}
                className="px-1.5 py-0.5 text-xs font-bold text-[#991b1b] hover:bg-[#fecaca] rounded-[2px] cursor-pointer shrink-0"
                title="Cerrar aviso"
              >
                ✕
              </button>
            </div>
          )}

          {/* 3. MAIN SPLIT WORKSPACE: LEFT TICKET TABLE / RIGHT LIQUIDACIÓN DE LA FACTURA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* LEFT PANEL (8 COLS): TABLA DE LÍNEAS DEL TICKET */}
            <div className="lg:col-span-8 tpv-panel flex flex-col justify-between min-h-[470px]">
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#e8e5d8] text-[#1e293b] border-b border-[#c5c2b4] text-[11px] font-bold">
                    <tr>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] w-10 text-center">Ln.</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] w-28">Código</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2]">Denominación</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-center w-24">Cant.</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-right w-24">PVP Unit</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-center w-16">Dto %</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-right w-28">Total</th>
                      <th className="py-1.5 px-2 text-center w-12">Borrar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2d5]">
                    {cartItems.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-20 text-center text-slate-500 text-xs">
                          <ShoppingCart className="w-8 h-8 mx-auto mb-2 text-[#155aa1] opacity-40" />
                          <div className="font-semibold text-slate-700">
                            {isCustomerConfirmed
                              ? 'No hay artículos en el ticket actual'
                              : 'Paso 1: Identifique o registre primero al cliente arriba'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {isCustomerConfirmed
                              ? 'Use el buscador automático de mercancía arriba o "+ Buscar Artículo en Catálogo".'
                              : 'Ingrese la Cédula / RIF del cliente en el buscador superior para verificar si existe o registrarlo.'}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      cartItems.map((item, idx) => {
                        const discPct = itemDiscounts[item.id] || 0;
                        return (
                          <tr key={item.id} className="tpv-row-yellow transition-colors">
                            <td className="py-2 px-2.5 border-r border-[#e5e2d5] text-center font-mono text-slate-600">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5 border-r border-[#e5e2d5] font-mono font-bold text-[#0f172a] whitespace-nowrap">
                              {item.sku}
                            </td>
                            <td className="py-2 px-2.5 border-r border-[#e5e2d5]">
                              <div className="font-semibold text-[#0f172a]">{item.productName}</div>
                              {item.isONT && item.selectedSerials && (
                                <div className="text-[10px] font-mono text-[#155aa1] mt-0.5">
                                  S/N: {item.selectedSerials.map((s) => s.serialNumber).join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 border-r border-[#e5e2d5] text-center">
                              {!item.isONT ? (
                                <div className="inline-flex items-center border border-[#a8a496] bg-white rounded-[2px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQtyDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                      });
                                      handleUpdateItemQty(item.id, item.quantity - 1);
                                    }}
                                    className="px-1 py-0.5 hover:bg-[#ece9d8] text-slate-700 cursor-pointer"
                                  >
                                    <Minus className="w-2.5 h-2.5" />
                                  </button>
                                  <input
                                    ref={(el) => {
                                      qtyInputRefs.current[item.id] = el;
                                    }}
                                    type="number"
                                    min="1"
                                    title="Escriba la cantidad y presione <Enter> para buscar otro producto"
                                    value={
                                      qtyDrafts[item.id] !== undefined
                                        ? qtyDrafts[item.id]
                                        : String(item.quantity)
                                    }
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => {
                                      const rawVal = e.target.value;
                                      setQtyDrafts((prev) => ({ ...prev, [item.id]: rawVal }));
                                      if (rawVal.trim() === '') return;
                                      const parsed = parseInt(rawVal, 10);
                                      if (!isNaN(parsed) && parsed > 0) {
                                        const prod = products.find((p) => p.id === item.productId);
                                        if (prod && parsed > prod.stock) {
                                          const msg = `ADVERTENCIA: Stock máximo disponible para "${item.productName}": ${prod.stock} ${prod.unit}.`;
                                          setStockWarning(msg);
                                          setFormError(msg);
                                        } else {
                                          handleUpdateItemQty(item.id, parsed);
                                        }
                                      }
                                    }}
                                    onBlur={() => {
                                      const rawVal = qtyDrafts[item.id];
                                      if (rawVal !== undefined) {
                                        const parsed = parseInt(rawVal, 10);
                                        const prod = products.find((p) => p.id === item.productId);
                                        if (
                                          !isNaN(parsed) &&
                                          parsed > 0 &&
                                          (!prod || parsed <= prod.stock)
                                        ) {
                                          handleUpdateItemQty(item.id, parsed);
                                        }
                                        setQtyDrafts((prev) => {
                                          const next = { ...prev };
                                          delete next[item.id];
                                          return next;
                                        });
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const rawVal =
                                          qtyDrafts[item.id] !== undefined
                                            ? qtyDrafts[item.id]
                                            : String(item.quantity);
                                        const parsed = parseInt(rawVal, 10);
                                        const prod = products.find((p) => p.id === item.productId);

                                        if (isNaN(parsed) || parsed <= 0) {
                                          handleUpdateItemQty(item.id, 1);
                                        } else if (prod && parsed > prod.stock) {
                                          const msg = `ADVERTENCIA: Stock máximo disponible para "${item.productName}": ${prod.stock} ${prod.unit}. Corrija la cantidad antes de continuar.`;
                                          setStockWarning(msg);
                                          setFormError(msg);
                                          e.currentTarget.select();
                                          return;
                                        } else {
                                          handleUpdateItemQty(item.id, parsed);
                                        }

                                        setQtyDrafts((prev) => {
                                          const next = { ...prev };
                                          delete next[item.id];
                                          return next;
                                        });
                                        setStockWarning(null);
                                        setFormError(null);
                                        setMerchSearch('');
                                        setHighlightedMerchIdx(0);
                                        setIsMerchDropdownOpen(false);
                                        setTimeout(() => {
                                          merchSearchInputRef.current?.focus();
                                        }, 20);
                                      }
                                    }}
                                    className="w-12 text-center font-mono font-bold text-xs py-0.5 bg-white focus:bg-[#fef08a] focus:outline-hidden"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQtyDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                      });
                                      handleUpdateItemQty(item.id, item.quantity + 1);
                                    }}
                                    className="px-1 py-0.5 hover:bg-[#ece9d8] text-slate-700 cursor-pointer"
                                  >
                                    <Plus className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono font-bold text-slate-900">
                                  {item.quantity}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 border-r border-[#e5e2d5] text-right">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={item.unitPriceUSD}
                                onChange={(e) =>
                                  handleUpdateItemPrice(item.id, parseFloat(e.target.value) || 0)
                                }
                                className="w-20 bg-white border border-[#b4b0a0] rounded-[2px] px-1.5 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                              />
                            </td>
                            <td className="py-2 px-2 border-r border-[#e5e2d5] text-center">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={discPct}
                                onChange={(e) =>
                                  handleUpdateItemDiscount(item.id, parseFloat(e.target.value) || 0)
                                }
                                className="w-12 bg-white border border-[#b4b0a0] rounded-[2px] px-1 py-0.5 text-center font-mono text-xs focus:outline-hidden focus:border-[#155aa1]"
                              />
                            </td>
                            <td className="py-2 px-2.5 border-r border-[#e5e2d5] text-right font-mono tabular-nums">
                              <div className="font-bold text-[#0f172a]">
                                ${item.subtotalUSD.toFixed(2)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Bs. {(item.subtotalUSD * effectiveBcvRate).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setCartItems((prev) => prev.filter((i) => i.id !== item.id))
                                }
                                title="Quitar línea del ticket"
                                className="text-[#dc2626] hover:text-[#991b1b] font-bold p-1 cursor-pointer"
                              >
                                <X className="w-4 h-4 stroke-[2.8]" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Left Footer Action Bar (Exact Screenshot 1) */}
              <div className="p-2.5 bg-[#f8f7f2] border-t border-[#d4d0c2] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!isCustomerConfirmed) {
                      setCustomerStepNotice(
                        'Primero debe identificar o registrar el cliente arriba (Paso 1) antes de agregar mercancía.'
                      );
                      customerSearchInputRef.current?.focus();
                      return;
                    }
                    setStockWarning(null);
                    setIsCatalogOpen(true);
                  }}
                  className="tpv-btn-bevel px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#15803d] stroke-[3]" />
                  <span>Buscar Artículo en Catálogo</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearTicket}
                  className="tpv-btn-bevel px-3 py-1.5 rounded-[2px] text-xs font-bold text-[#b91c1c] flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar Ticket</span>
                </button>
              </div>
            </div>

            {/* RIGHT PANEL (4 COLS): LIQUIDACIÓN DE LA FACTURA + COBRO FRACCIONADO */}
            <form
              onSubmit={handleProcessSale}
              className="lg:col-span-4 tpv-panel p-3.5 space-y-3"
            >
              <div className="border-b border-[#c5c2b4] pb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-black text-[#0f172a] uppercase tracking-wide">
                  LIQUIDACIÓN DE LA FACTURA
                </h3>
                <span className="text-[10px] font-mono text-slate-500">
                  FAC-{new Date().getFullYear()}-{String(sales.length + 1).padStart(4, '0')}
                </span>
              </div>

              {/* Breakdown Lines */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between items-center text-slate-700">
                  <span>Subtotal Bruto:</span>
                  <span className="font-mono font-semibold tabular-nums">
                    ${grossSubtotalUSD.toFixed(2)} USD
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>Descuento Comercial:</span>
                  <span className="font-mono font-bold text-[#b91c1c] tabular-nums">
                    -${totalDiscountUSD.toFixed(2)} USD
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>Base Imponible (Sin IVA):</span>
                  <span className="font-mono font-semibold tabular-nums">
                    ${subtotalUSD.toFixed(2)} USD
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>IVA (16% desglosado):</span>
                  <span className="font-mono font-bold text-[#0f172a] tabular-nums">
                    ${taxUSD.toFixed(2)} USD{' '}
                    <span className="text-[10px] text-slate-500">
                      (Bs. {taxBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
                    </span>
                  </span>
                </div>
              </div>

              {/* SOLID DEEP NAVY TOTAL BOX WITH GOLD NUMBERS (Exact Screenshot 1) */}
              <div className="tpv-total-navy rounded-[2px] p-3 text-center space-y-1 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-widest text-sky-200">
                  TOTAL A COBRAR (IVA INCL.)
                </div>
                <div className="text-2xl font-black font-mono text-[#facc15] tabular-nums tracking-tight">
                  ${totalUSD.toFixed(2)} USD
                </div>
                <div className="text-xs font-mono font-bold text-white tabular-nums">
                  Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </div>
              </div>

              {/* Tasa BCV del Día */}
              <div className="bg-[#f8f7f2] border border-[#c5c2b4] rounded-[2px] p-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#15803d]" />
                  <span className="font-bold text-[#0f2d6b] text-[11px]">Tasa BCV:</span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.01"
                    value={customBcvRate}
                    onChange={(e) => setCustomBcvRate(e.target.value)}
                    className="tpv-input-yellow w-20 rounded-[2px] px-1.5 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden"
                  />
                  <span className="text-[10px] font-mono text-slate-600">Bs/$</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const rate = await fetchLiveBCVRate();
                      if (rate) setCustomBcvRate(rate.toFixed(2));
                    }}
                    disabled={isFetchingBCV}
                    title="Actualizar tasa oficial BCV en vivo"
                    className="tpv-btn-bevel p-1 rounded-[2px] cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 text-[#155aa1] ${isFetchingBCV ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {/* Pago Fraccionado Multimoneda */}
              <div className="border border-[#c5c2b4] bg-[#f8f7f2] rounded-[2px] p-2.5 space-y-2">
                <div className="flex items-center justify-between border-b border-[#d4d0c2] pb-1">
                  <span className="text-[11px] font-bold text-[#0f2d6b] flex items-center gap-1">
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Pago Fraccionado / Mixto</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFillAllUsdCash}
                      className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer"
                    >
                      100% $
                    </button>
                    <button
                      type="button"
                      onClick={handleFillAllBsPos}
                      className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer"
                    >
                      POS
                    </button>
                    <button
                      type="button"
                      onClick={handleFillAllBsTransfer}
                      className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer"
                    >
                      P.Móvil
                    </button>
                  </div>
                </div>

                {/* Split fields */}
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 font-medium text-slate-700">
                      <Wallet className="w-3 h-3 text-[#15803d]" />
                      Dólares Efectivo ($):
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={usdCash}
                      onChange={(e) => setUsdCash(e.target.value)}
                      placeholder="0.00"
                      className="w-28 bg-white border border-[#a8a496] rounded-[2px] px-2 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Send className="w-3 h-3 text-purple-700" />
                        Dólares Zelle ($):
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={usdZelle}
                        onChange={(e) => setUsdZelle(e.target.value)}
                        placeholder="0.00"
                        className="w-28 bg-white border border-[#a8a496] rounded-[2px] px-2 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                      />
                    </div>
                    {numUsdZelle > 0 && (
                      <input
                        type="text"
                        value={zelleRef}
                        onChange={(e) => setZelleRef(e.target.value)}
                        placeholder="Ref. Zelle..."
                        className="w-full bg-white border border-[#c5c2b4] rounded-[2px] px-2 py-0.5 text-[10px] font-mono"
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 font-medium text-slate-700">
                      <Wallet className="w-3 h-3 text-[#155aa1]" />
                      Bolívares Efectivo (Bs.):
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={bsCash}
                      onChange={(e) => setBsCash(e.target.value)}
                      placeholder="0.00"
                      className="w-28 bg-white border border-[#a8a496] rounded-[2px] px-2 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Send className="w-3 h-3 text-[#155aa1]" />
                        Pago Móvil / Transf (Bs.):
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={bsTransfer}
                        onChange={(e) => setBsTransfer(e.target.value)}
                        placeholder="0.00"
                        className="w-28 bg-white border border-[#a8a496] rounded-[2px] px-2 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                      />
                    </div>
                    {numBsTransfer > 0 && (
                      <input
                        type="text"
                        value={transferRef}
                        onChange={(e) => setTransferRef(e.target.value)}
                        placeholder="N° Referencia bancaria..."
                        className="w-full bg-white border border-[#c5c2b4] rounded-[2px] px-2 py-0.5 text-[10px] font-mono"
                      />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <CreditCard className="w-3 h-3 text-indigo-700" />
                        Punto de Venta POS (Bs.):
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={bsPos}
                        onChange={(e) => setBsPos(e.target.value)}
                        placeholder="0.00"
                        className="w-28 bg-white border border-[#a8a496] rounded-[2px] px-2 py-0.5 text-right font-mono font-bold text-xs focus:outline-hidden focus:border-[#155aa1]"
                      />
                    </div>
                    {numBsPos > 0 && (
                      <input
                        type="text"
                        value={posRef}
                        onChange={(e) => setPosRef(e.target.value)}
                        placeholder="Lote / N° Aprobación POS..."
                        className="w-full bg-white border border-[#c5c2b4] rounded-[2px] px-2 py-0.5 text-[10px] font-mono"
                      />
                    )}
                  </div>
                </div>

                {/* Live Split Summary */}
                <div className="pt-1.5 border-t border-[#d4d0c2] text-[11px] space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Abonado Equiv.:</span>
                    <strong className="font-mono">
                      ${totalPaidUSD.toFixed(2)} USD / Bs. {totalPaidBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>

                  {isPaymentExceeded && (
                    <div className="p-2 bg-[#fee2e2] border border-[#fca5a5] text-[#b91c1c] rounded-[2px] text-[11px] font-semibold flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Exceso de ${excessUSD.toFixed(2)} USD no permitido. Los pagos no deben superar el total.
                      </span>
                    </div>
                  )}

                  {remainingUSD > 0 && !isPaymentExceeded && (
                    <div className="p-1.5 bg-[#fef3c7] border border-[#fcd34d] text-[#92400e] rounded-[2px] flex items-center justify-between gap-2">
                      <span>
                        Falta: <strong className="font-mono">${remainingUSD.toFixed(2)}</strong>
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={handleFillRemainingUsd}
                          className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer"
                        >
                          +$
                        </button>
                        <button
                          type="button"
                          onClick={handleFillRemainingBs}
                          className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] cursor-pointer"
                        >
                          +Bs.
                        </button>
                      </div>
                    </div>
                  )}

                  {isPaymentComplete && (
                    <div className="p-1.5 bg-[#dcfce7] border border-[#86efac] text-[#15803d] rounded-[2px] flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Pago Exacto Cubierto
                      </span>
                      <span className="font-mono">100%</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Observaciones del ticket */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  Observaciones del ticket:
                </label>
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder="Despacho rápido / Nota para recibo..."
                  className="w-full bg-white border border-[#a8a496] rounded-[2px] px-2.5 py-1 text-xs focus:outline-hidden focus:border-[#155aa1]"
                />
              </div>

              {formError && (
                <div className="p-2 bg-[#fee2e2] border border-[#fca5a5] text-[#b91c1c] rounded-[2px] text-[11px] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Classic Raised Desktop Action Buttons (Exact Screenshot 1 Bottom Right) */}
              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="tpv-btn-bevel w-full py-2 px-3 rounded-[2px] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5 text-[#155aa1]" />
                  <span>Formas de Pagos / Cancelar Factura</span>
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setUsdCash('');
                      setUsdZelle('');
                      setZelleRef('');
                      setBsCash('');
                      setBsTransfer('');
                      setTransferRef('');
                      setBsPos('');
                      setPosRef('');
                      setFormError(null);
                    }}
                    className="tpv-btn-bevel py-2 px-2 rounded-[2px] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Limpiar pagos e ir atrás para corregir ticket o cliente"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                    <span>Ir Atrás / Corregir</span>
                  </button>

                  <button
                    type="submit"
                    disabled={
                      !isCustomerConfirmed ||
                      !isPaymentComplete ||
                      isPaymentExceeded ||
                      cartItems.length === 0
                    }
                    className="tpv-btn-primary disabled:opacity-45 disabled:cursor-not-allowed py-2 px-2 rounded-[2px] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Avanzar: Emitir Recibo</span>
                  </button>
                </div>

                {lastSale && (
                  <button
                    type="button"
                    onClick={() => setPrintedSale(lastSale)}
                    className="tpv-btn-bevel w-full py-2 px-3 rounded-[2px] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-700" />
                    <span>Reimprimir Último Ticket ({lastSale.invoiceNumber})</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </>
      )}

      {/* VIEW 2: LIBRO DE VENTAS / HISTORIAL */}
      {activeSubTab === 'history' && (
        <div className="tpv-panel p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#d4d0c2] pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-[#0f172a] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#155aa1]" />
                <span>Libro de Ventas, Facturas Generadas &amp; Salidas</span>
              </h3>
              <p className="text-xs text-slate-500">
                Filtra por nombre de cliente, C.I./RIF, teléfono, N° factura, artículo o serial S/N
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              {isCustomerConfirmed && customer.name && !historySearch.trim() && (
                <button
                  type="button"
                  onClick={() => setHistorySearch(customer.idDoc || customer.name)}
                  className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0f2d6b] rounded-[2px] cursor-pointer whitespace-nowrap"
                  title="Filtrar historial por el cliente seleccionado en el TPV"
                >
                  Filtrar: {customer.name}
                </button>
              )}

              <div className="relative w-full sm:w-80">
                <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Buscar Cliente, C.I./RIF, Factura, Artículo, Serial..."
                  className="w-full bg-white border border-[#a8a496] rounded-[2px] pl-8 pr-7 py-1 text-xs font-mono focus:outline-hidden focus:border-[#155aa1]"
                />
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch('')}
                    className="absolute right-2 top-1 text-slate-500 hover:text-slate-900 text-xs font-bold cursor-pointer"
                    title="Limpiar filtro"
                  >
                    ✕
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveSubTab('replacements')}
                className="tpv-btn-bevel px-2.5 py-1 rounded-[2px] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 text-[#0f2d6b]"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#b45309]" />
                <span>Reemplazos ({warrantyReturns.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('pos')}
                className="tpv-btn-bevel px-2.5 py-1 rounded-[2px] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#155aa1]" />
                <span>Volver al TPV</span>
              </button>
            </div>
          </div>

          {/* Resumen del Filtro Activo */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-1.5 rounded-[2px]">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Facturas Filtradas
              </span>
              <strong className="font-mono text-sm text-[#0f2d6b]">
                {historySummary.invoicesCount}
              </strong>
            </div>
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-1.5 rounded-[2px]">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Artículos Facturados
              </span>
              <strong className="font-mono text-sm text-slate-900">
                {historySummary.totalUnits} unid.
              </strong>
            </div>
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-1.5 rounded-[2px]">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Total Facturado
              </span>
              <strong className="font-mono text-sm text-[#15803d]">
                ${historySummary.totalUSD.toFixed(2)} USD
              </strong>
              <span className="block text-[10px] font-mono text-[#0f2d6b]">
                Bs. {historySummary.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-white border border-[#c5c2b4] px-2.5 py-1.5 rounded-[2px]">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Salidas de Almacén
              </span>
              <strong className="font-mono text-sm text-[#155aa1]">
                {historySummary.exitsCount} mov.
              </strong>
            </div>
          </div>

          {/* Tabla 1: Facturas Generadas */}
          <div className="border border-[#c5c2b4] overflow-x-auto bg-white">
            <div className="bg-[#ece9d8] border-b border-[#c5c2b4] px-3 py-1.5 flex items-center justify-between text-xs font-bold text-[#0f2d6b]">
              <span>Facturas Generadas ({filteredSales.length})</span>
              {historySearch.trim() && (
                <span className="font-mono text-[11px] text-slate-600">
                  Filtro activo: &ldquo;{historySearch.trim()}&rdquo;
                </span>
              )}
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#e8e5d8] text-[#1e293b] font-bold text-[11px] uppercase border-b border-[#c5c2b4]">
                <tr>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">N° Factura</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Fecha / Hora</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Cliente</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Mercancía &amp; Seriales</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2] text-right">Total $</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2] text-right">Total Bs.</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Pagos</th>
                  <th className="py-2 px-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2d5]">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No hay facturas emitidas que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((sale) => (
                    <tr key={sale.id} className="tpv-row-yellow transition-colors">
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono font-bold text-[#0f2d6b] whitespace-nowrap">
                        <div>{sale.invoiceNumber}</div>
                        {sale.status === 'ANULADA' && (
                          <span className="inline-block text-[9px] px-1 bg-red-100 text-red-700 border border-red-300 rounded">
                            ANULADA
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {new Date(sale.date).toLocaleDateString('es-VE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5]">
                        <div className="font-bold text-slate-900">{sale.customer?.name || '—'}</div>
                        <div className="text-[10px] font-mono text-slate-600">
                          {sale.customer?.idDoc || '—'}
                          {sale.customer?.phone ? ` · ${sale.customer.phone}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] max-w-xs">
                        {(sale.items || []).map((it, idx) => (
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
                      <td className="py-2 px-3 border-r border-[#e5e2d5] text-right font-mono font-bold text-[#15803d] tabular-nums">
                        ${(sale.totalUSD || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] text-right font-mono font-bold text-[#0f2d6b] tabular-nums">
                        Bs. {(sale.totalBs || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] text-[10px] font-mono">
                        {(sale.splitPayment?.usdCash || 0) > 0 && (
                          <div>Efec $: ${sale.splitPayment.usdCash.toFixed(2)}</div>
                        )}
                        {(sale.splitPayment?.usdZelle || 0) > 0 && (
                          <div>Zelle: ${sale.splitPayment.usdZelle.toFixed(2)}</div>
                        )}
                        {(sale.splitPayment?.bsCash || 0) > 0 && (
                          <div>Efec Bs: {sale.splitPayment.bsCash.toLocaleString('es-VE')}</div>
                        )}
                        {(sale.splitPayment?.bsTransfer || 0) > 0 && (
                          <div>P.Móvil: {sale.splitPayment.bsTransfer.toLocaleString('es-VE')}</div>
                        )}
                        {(sale.splitPayment?.bsPos || 0) > 0 && (
                          <div>POS: {sale.splitPayment.bsPos.toLocaleString('es-VE')}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPrintedSale(sale)}
                            className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3 text-[#155aa1]" />
                            <span>Ticket</span>
                          </button>
                          {sale.status !== 'ANULADA' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPreselectedInvoiceForReturn(sale.id);
                                setActiveSubTab('replacements');
                              }}
                              title="Registrar reemplazo o devolución sobre esta factura"
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold rounded-[2px] inline-flex items-center gap-1 cursor-pointer text-[#92400e]"
                            >
                              <RotateCcw className="w-3 h-3 text-[#b45309]" />
                              <span>Reemplazar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Tabla 2: Salidas de Mercancía / Despachos por Ventas */}
          <div className="border border-[#c5c2b4] overflow-x-auto bg-white">
            <div className="bg-[#ece9d8] border-b border-[#c5c2b4] px-3 py-1.5 flex items-center justify-between text-xs font-bold text-[#0f2d6b]">
              <span>Salidas de Mercancía &amp; Despachos por Ventas ({filteredSalesExits.length})</span>
              <span className="text-[11px] font-normal text-slate-600">
                Solo mercancía facturada o reemplazada mediante factura en Ventas y Facturación
              </span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#e8e5d8] text-[#1e293b] font-bold text-[11px] uppercase border-b border-[#c5c2b4]">
                <tr>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Doc. / Factura</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Fecha / Hora</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Cliente / Receptor</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Artículo Despachado</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2] text-right">Cantidad</th>
                  <th className="py-2 px-3 border-r border-[#d4d0c2]">Seriales S/N</th>
                  <th className="py-2 px-3">Destino / Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2d5]">
                {filteredSalesExits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No hay salidas de mercancía que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredSalesExits.map((mov) => (
                    <tr key={mov.id} className="tpv-row-yellow transition-colors">
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono font-bold text-[#0f2d6b] whitespace-nowrap">
                        {mov.invoiceOrDoc || mov.id}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {new Date(mov.date).toLocaleDateString('es-VE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-semibold text-slate-900">
                        {mov.recipientName || '—'}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5]">
                        <div className="font-bold text-slate-900">{mov.productName}</div>
                        <div className="text-[10px] font-mono text-slate-500">{mov.productSku}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] text-right font-mono font-bold tabular-nums">
                        {mov.quantity} <span className="text-[10px] font-normal text-slate-500">{mov.unit}</span>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e2d5] font-mono text-[10px] text-slate-600 max-w-xs">
                        {mov.selectedSerials && mov.selectedSerials.length > 0
                          ? mov.selectedSerials.map((sn) => sn.serialNumber).join(', ')
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-600">
                        {mov.workOrderOrDestination || mov.notes || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: MÓDULO DE REEMPLAZO & DEVOLUCIÓN */}
      {activeSubTab === 'replacements' && (
        <WarrantyReplacementPanel
          preselectedInvoiceId={preselectedInvoiceForReturn}
          onClearPreselectedInvoice={() => setPreselectedInvoiceForReturn(null)}
          onBackToPos={() => setActiveSubTab('pos')}
        />
      )}

      {/* MODAL: BUSCAR ARTÍCULO EN CATÁLOGO */}
      {isCatalogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0d427c] rounded-[2px] w-full max-w-4xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                <span>Catálogo de Artículos Disponibles para Venta</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCatalogOpen(false)}
                className="w-5 h-4 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3 space-y-2.5">
              {stockWarning && (
                <div
                  role="alert"
                  className="bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[2px] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#dc2626] shrink-0" />
                    <span>{stockWarning}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStockWarning(null)}
                    className="px-1.5 py-0.5 hover:bg-[#fecaca] rounded-[2px] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Buscar por denominación, SKU o marca..."
                    className="w-full bg-white border border-[#a8a496] rounded-[2px] pl-8 pr-2.5 py-1 text-xs focus:outline-hidden focus:border-[#155aa1]"
                  />
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="bg-white border border-[#a8a496] rounded-[2px] px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="ALL">Todas las Categorías</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name.split('&')[0]}
                      </option>
                    ))}
                  </select>
                  {!isAddingSalesCat ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNewSalesCatName('');
                        setIsAddingSalesCat(true);
                      }}
                      title="Crear nueva categoría"
                      className="tpv-btn-bevel px-2 py-1 text-xs font-bold text-[#0b3c75] flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Nueva</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1 bg-white border border-[#0b3c75] px-1.5 py-0.5 rounded-[2px]">
                      <input
                        type="text"
                        value={newSalesCatName}
                        onChange={(e) => setNewSalesCatName(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newSalesCatName.trim().length >= 2) {
                              const created = await addCategory(newSalesCatName);
                              setSelectedCategory(created.id);
                              setIsAddingSalesCat(false);
                              setNewSalesCatName('');
                            }
                          } else if (e.key === 'Escape') {
                            setIsAddingSalesCat(false);
                          }
                        }}
                        placeholder="Nueva categoría..."
                        autoFocus
                        className="w-32 bg-[#fefce8] border border-[#cbd5e1] px-1.5 py-0.5 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (newSalesCatName.trim().length < 2) return;
                          const created = await addCategory(newSalesCatName);
                          setSelectedCategory(created.id);
                          setIsAddingSalesCat(false);
                          setNewSalesCatName('');
                        }}
                        className="tpv-btn-primary px-2 py-0.5 text-[11px] font-bold cursor-pointer"
                      >
                        Crear
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingSalesCat(false)}
                        className="text-slate-500 hover:text-red-600 px-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#c5c2b4] max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#e8e5d8] text-[#1e293b] font-bold text-[11px] border-b border-[#c5c2b4] sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2]">Código SKU</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2]">Denominación</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-right">Existencia</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-right">PVP USD</th>
                      <th className="py-1.5 px-2.5 border-r border-[#d4d0c2] text-right">PVP Bs.</th>
                      <th className="py-1.5 px-2.5 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2d5]">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                          No se encontraron artículos que coincidan con la búsqueda.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((prod) => {
                        const saleUsd =
                          prod.salePriceUSD || Number((prod.costUnitUSD * 1.35).toFixed(2)) || 10;
                        const saleBs = saleUsd * effectiveBcvRate;
                        const effStock = getEffectiveStock(prod);
                        const outOfStock = effStock <= 0;

                        return (
                          <tr
                            key={prod.id}
                            onClick={() => handleSelectMerchandise(prod, 1, true)}
                            className={`cursor-pointer transition-colors ${
                              outOfStock
                                ? 'bg-[#fef2f2] hover:bg-[#fee2e2]'
                                : 'tpv-row-yellow'
                            }`}
                          >
                            <td className="py-1.5 px-2.5 border-r border-[#e5e2d5] font-mono font-bold">
                              {prod.sku}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-[#e5e2d5]">
                              <div className="font-semibold text-slate-900">{prod.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {prod.brand} · {prod.model}{' '}
                                {prod.isONT ? '· Control S/N & MAC' : ''}
                              </div>
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-[#e5e2d5] text-right font-mono font-bold">
                              <span
                                className={`px-1.5 py-0.5 rounded-[2px] border text-[10px] ${
                                  outOfStock
                                    ? 'bg-[#fee2e2] border-[#dc2626] text-[#b91c1c]'
                                    : 'bg-[#dcfce7] border-[#86efac] text-[#15803d]'
                                }`}
                              >
                                {outOfStock ? 'SIN EXISTENCIA (0)' : `${effStock} ${prod.unit}`}
                              </span>
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-[#e5e2d5] text-right font-mono font-bold text-[#155aa1]">
                              ${saleUsd.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-[#e5e2d5] text-right font-mono text-slate-600">
                              {saleBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                            </td>
                            <td
                              className="py-1.5 px-2.5 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectMerchandise(prod, 1, true)}
                                className={`px-2.5 py-1 rounded-[2px] text-[11px] font-bold cursor-pointer ${
                                  outOfStock
                                    ? 'bg-[#fee2e2] hover:bg-[#fecaca] border border-[#dc2626] text-[#b91c1c]'
                                    : 'tpv-btn-bevel text-[#155aa1]'
                                }`}
                              >
                                {outOfStock
                                  ? 'Sin Stock'
                                  : prod.isONT
                                  ? 'Elegir S/N'
                                  : '+ Agregar'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsCatalogOpen(false)}
                  className="tpv-btn-bevel px-4 py-1 text-xs font-bold rounded-[2px] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ONT SERIAL PICKER */}
      {ontPickerProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0d427c] rounded-[2px] w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-amber-300" />
                <span>Seleccionar Seriales ONT — {ontPickerProduct.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setOntPickerProduct(null)}
                className="w-5 h-4 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs bg-white border border-[#c5c2b4] px-3 py-1.5">
                <span>
                  Seleccionados: <strong className="font-mono text-[#155aa1]">{selectedONTSerials.length}</strong> ONTs
                </span>
                <span>
                  Disponibles: <strong className="font-mono text-[#15803d]">{availableONTUnitsForPicker.length}</strong>
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-1 bg-white border border-[#c5c2b4] p-2">
                {availableONTUnitsForPicker.map((unit) => {
                  const isSelected = selectedONTSerials.some((s) => s.unitId === unit.id);
                  return (
                    <div
                      key={unit.id}
                      onClick={() => handleToggleONTSerial(unit)}
                      className={`p-2 border rounded-[2px] cursor-pointer flex items-center justify-between text-xs font-mono ${
                        isSelected
                          ? 'bg-[#fef9c3] border-[#155aa1] font-bold'
                          : 'bg-[#fefdf0] border-[#d4d0c2] hover:bg-[#fef9c3]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input type="checkbox" checked={isSelected} readOnly />
                        <div>
                          <div className="text-[#0f2d6b]">S/N: {unit.serialNumber}</div>
                          <div className="text-[10px] text-slate-600">MAC: {unit.macAddress}</div>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500">Doc: {unit.entryDocument}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOntPickerProduct(null)}
                  className="tpv-btn-bevel px-3 py-1.5 text-xs font-bold rounded-[2px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddONTs}
                  disabled={selectedONTSerials.length === 0}
                  className="tpv-btn-primary disabled:opacity-40 px-4 py-1.5 text-xs font-bold rounded-[2px] cursor-pointer"
                >
                  Confirmar ({selectedONTSerials.length}) al Ticket
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CUENTAS POR COBRAR / FORMAS DE PAGOS */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0d427c] rounded-[2px] w-full max-w-4xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Cuentas por Cobrar &amp; Liquidación de Pagos — Red Suramerica, C.A. (REDSURCA)</span>
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className="w-5 h-4 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7 bg-white border border-[#c5c2b4] p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="w-24 font-bold text-slate-700">CI / RIF:</label>
                    <input
                      type="text"
                      value={customer.idDoc}
                      onChange={(e) => setCustomer({ ...customer, idDoc: e.target.value })}
                      className="tpv-input-yellow px-2 py-0.5 font-mono uppercase rounded-[2px] w-40"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="w-24 font-bold text-slate-700">Razón Social:</label>
                    <input
                      type="text"
                      value={customer.name}
                      onChange={(e) =>
                        setCustomer({ ...customer, name: e.target.value.toUpperCase() })
                      }
                      className="tpv-input-yellow px-2 py-0.5 rounded-[2px] flex-1 uppercase"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="w-24 font-bold text-slate-700">Teléfono:</label>
                    <input
                      type="text"
                      value={customer.phone}
                      onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                      className="bg-white border border-[#a8a496] px-2 py-0.5 rounded-[2px] font-mono flex-1"
                    />
                  </div>
                </div>

                <div className="md:col-span-5 tpv-total-navy p-3 rounded-[2px] flex flex-col justify-between">
                  <div className="flex justify-between items-baseline">
                    <span className="text-sky-200 font-bold uppercase text-[10px]">
                      Total Factura (con IVA 16%):
                    </span>
                    <span className="font-mono font-black text-lg text-[#facc15]">
                      ${totalUSD.toFixed(2)} USD
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-sky-200 text-[10px]">Equivalente Bolívares:</span>
                    <span className="font-mono font-bold text-white">
                      Bs. {totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline border-t border-sky-300/30 pt-1.5">
                    <span className="text-sky-200 text-[10px]">Tasa BCV Vigente:</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {effectiveBcvRate.toFixed(2)} Bs/$
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#c5c2b4] p-3 space-y-2">
                <div className="flex justify-between font-bold text-[#0f2d6b] border-b border-[#d4d0c2] pb-1">
                  <span>Resumen de Documento a Cancelar</span>
                  <span>
                    Abonado: ${totalPaidUSD.toFixed(2)} USD (Bs.{' '}
                    {totalPaidBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="p-2 bg-[#f8f7f2] border border-[#d4d0c2]">
                    <span className="text-[10px] font-bold text-slate-600 block">
                      Saldo Factura ($ USD):
                    </span>
                    <strong className="font-mono text-sm text-[#0f172a]">${totalUSD.toFixed(2)}</strong>
                  </div>
                  <div className="p-2 bg-[#f8f7f2] border border-[#d4d0c2]">
                    <span className="text-[10px] font-bold text-slate-600 block">
                      Total Pagado ($ USD):
                    </span>
                    <strong className="font-mono text-sm text-[#15803d]">
                      ${totalPaidUSD.toFixed(2)}
                    </strong>
                  </div>
                  <div className="p-2 bg-[#f8f7f2] border border-[#d4d0c2]">
                    <span className="text-[10px] font-bold text-slate-600 block">
                      Restante / Exceso:
                    </span>
                    <strong
                      className={`font-mono text-sm ${
                        isPaymentExceeded
                          ? 'text-[#b91c1c]'
                          : remainingUSD > 0
                          ? 'text-[#b45309]'
                          : 'text-[#15803d]'
                      }`}
                    >
                      {isPaymentExceeded
                        ? `Exceso +$${excessUSD.toFixed(2)}`
                        : remainingUSD > 0
                        ? `Falta $${remainingUSD.toFixed(2)}`
                        : '100% Cubierto'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="tpv-btn-bevel px-3.5 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>← Cancelar / Ir Atrás para Corregir</span>
                </button>

                <button
                  type="button"
                  disabled={!isPaymentComplete || isPaymentExceeded || cartItems.length === 0}
                  onClick={(e) => {
                    setIsPaymentModalOpen(false);
                    handleProcessSale(e);
                  }}
                  className="tpv-btn-primary disabled:opacity-45 disabled:cursor-not-allowed px-4 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Avanzar: Emitir y Ver Recibo →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: FACTURA TICKET TÉRMICO 80MM IMPRIMIBLE (ESTRICTAMENTE 2 COPIAS) */}
      {printedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 overflow-y-auto print:static print:inset-auto print:block print:bg-white print:p-0 print:overflow-visible">
          <div className="bg-[#ece9d8] border-2 border-[#0d427c] rounded-[2px] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden print:border-0 print:shadow-none print:bg-white print:max-h-none print:block print:overflow-visible">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between gap-4 print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Printer className="w-4 h-4 shrink-0" />
                <div className="flex flex-col leading-tight">
                  <span>Factura Ticket 80mm — {printedSale.invoiceNumber}</span>
                  <span className="text-[10px] text-sky-200 font-normal">
                    Imprime exactamente 2 copias: Original + Cliente
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPrintedSale(null);
                  setActiveSubTab('pos');
                }}
                className="w-5 h-5 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
                title="Cerrar"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto flex justify-center print:p-0 print:block print:overflow-visible">
              {/* LOTE DE IMPRESIÓN 80MM: EXACTAMENTE 2 COPIAS (1. ORIGINAL, 2. CLIENTE) */}
              <div className="thermal-ticket-80mm-batch flex flex-col items-center gap-4 print:block print:gap-0">
                {(
                  [
                    {
                      id: 'original',
                      copyClass: 'thermal-ticket-80mm-copy-1',
                      footerLabel: 'ORIGINAL',
                      screenHint: 'Original',
                    },
                    {
                      id: 'cliente',
                      copyClass: 'thermal-ticket-80mm-copy-2',
                      footerLabel: 'CLIENTE',
                      screenHint: 'Cliente',
                    },
                  ] as const
                ).map((copy, copyIdx) => (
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
                        {/* ENCABEZADO */}
                        <div className="text-center border-b border-dashed border-black pb-2 space-y-0.5">
                          <p className="text-[14px] tracking-wide uppercase">
                            RED SURAMERICA, C.A.
                          </p>
                          <p className="text-[11px]">(REDSURCA)</p>
                          <p className="text-[10px]">RIF: J-50212692-9</p>
                        </div>

                        {/* DATOS DE LA FACTURA */}
                        <div className="text-[11px] space-y-0.5 border-b border-dashed border-black pb-2">
                          <div className="flex justify-between gap-2">
                            <span>FACTURA N°:</span>
                            <span>{printedSale.invoiceNumber}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>FECHA:</span>
                            <span>{new Date(printedSale.date).toLocaleString('es-VE')}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>CAJERO:</span>
                            <span className="uppercase">{printedSale.sellerName}</span>
                          </div>
                        </div>

                        {/* DATOS DEL CLIENTE */}
                        <div className="text-[11px] space-y-0.5 border-b border-dashed border-black pb-2">
                          <div>
                            <span>CLIENTE: </span>
                            <span className="uppercase break-words">
                              {printedSale.customer.name}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>C.I. / RIF:</span>
                            <span className="uppercase">{printedSale.customer.idDoc}</span>
                          </div>
                          {printedSale.customer.phone && (
                            <div className="flex justify-between gap-2">
                              <span>TELEFONO:</span>
                              <span>{printedSale.customer.phone}</span>
                            </div>
                          )}
                        </div>

                        {/* ARTÍCULOS FACTURADOS (SOLO BOLÍVARES) */}
                        <div className="space-y-1.5 border-b border-dashed border-black pb-2">
                          <div className="text-[10px] uppercase flex justify-between border-b border-dotted border-black pb-1">
                            <span>CANT. DESCRIPCION</span>
                            <span>TOTAL Bs.</span>
                          </div>
                          {printedSale.items.map((it, idx) => {
                            const itemTotalBs = it.subtotalUSD * printedSale.bcvRate;
                            return (
                              <div key={idx} className="space-y-0.5 text-[11px]">
                                <div className="flex justify-between gap-2">
                                  <span className="uppercase break-words">
                                    {it.quantity}X {it.productName}
                                  </span>
                                  <span className="shrink-0">
                                    Bs.{' '}
                                    {itemTotalBs.toLocaleString('es-VE', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                                {it.selectedSerials && it.selectedSerials.length > 0 && (
                                  <div className="text-[10px] pl-1.5 space-y-0.5">
                                    {it.selectedSerials.map((s, sIdx) => (
                                      <div key={sIdx} className="break-all uppercase">
                                        S/N: {s.serialNumber}
                                        {s.macAddress ? ` | MAC: ${s.macAddress}` : ''}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* DESGLOSE FISCAL Y TOTALES (SOLO BOLÍVARES) */}
                        {(() => {
                          const totalBs = printedSale.totalBs;
                          const baseBs =
                            printedSale.taxUSD > 0
                              ? Math.round(printedSale.subtotalUSD * printedSale.bcvRate * 100) / 100
                              : totalBs;
                          const ivaBs =
                            printedSale.taxUSD > 0
                              ? Math.max(0, Math.round((totalBs - baseBs) * 100) / 100)
                              : 0;
                          return (
                            <div className="space-y-0.5 border-b border-dashed border-black pb-2 text-[11px]">
                              <div className="flex justify-between gap-2">
                                <span>BASE IMPONIBLE:</span>
                                <span>
                                  Bs.{' '}
                                  {baseBs.toLocaleString('es-VE', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                              <div className="flex justify-between gap-2">
                                <span>IVA (16.00%):</span>
                                <span>
                                  Bs.{' '}
                                  {ivaBs.toLocaleString('es-VE', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                              <div className="pt-1 border-t border-dotted border-black flex justify-between text-[13px]">
                                <span>TOTAL FACTURA:</span>
                                <span>
                                  Bs.{' '}
                                  {totalBs.toLocaleString('es-VE', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                            </div>
                          );
                        })()}

                        {/* FORMAS DE PAGO (EN BOLÍVARES) */}
                        <div className="space-y-0.5 border-b border-dashed border-black pb-2 text-[10px]">
                          <div className="uppercase">FORMAS DE PAGO:</div>
                          {printedSale.splitPayment.usdCash > 0 && (
                            <div className="flex justify-between gap-2">
                              <span>EFECTIVO (DIVISAS):</span>
                              <span>
                                Bs.{' '}
                                {(printedSale.splitPayment.usdCash * printedSale.bcvRate).toLocaleString(
                                  'es-VE',
                                  {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  }
                                )}
                              </span>
                            </div>
                          )}
                          {printedSale.splitPayment.usdZelle > 0 && (
                            <div className="flex justify-between gap-2">
                              <span>ZELLE:</span>
                              <span>
                                Bs.{' '}
                                {(printedSale.splitPayment.usdZelle * printedSale.bcvRate).toLocaleString(
                                  'es-VE',
                                  {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  }
                                )}
                              </span>
                            </div>
                          )}
                          {printedSale.splitPayment.bsCash > 0 && (
                            <div className="flex justify-between gap-2">
                              <span>BOLIVARES EFECTIVO:</span>
                              <span>
                                Bs.{' '}
                                {printedSale.splitPayment.bsCash.toLocaleString('es-VE', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            </div>
                          )}
                          {printedSale.splitPayment.bsTransfer > 0 && (
                            <div className="flex justify-between gap-2">
                              <span>PAGO MOVIL / TRANSF:</span>
                              <span>
                                Bs.{' '}
                                {printedSale.splitPayment.bsTransfer.toLocaleString('es-VE', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            </div>
                          )}
                          {printedSale.splitPayment.bsPos > 0 && (
                            <div className="flex justify-between gap-2">
                              <span>PUNTO DE VENTA POS:</span>
                              <span>
                                Bs.{' '}
                                {printedSale.splitPayment.bsPos.toLocaleString('es-VE', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* PIE + DESTINO DE COPIA + REF TASA BCV AL FINAL */}
                        <div className="text-center space-y-1 pt-0.5">
                          <p className="text-[11px]">*** GRACIAS POR SU COMPRA ***</p>
                          <p className="text-[11px] uppercase">{copy.footerLabel}</p>
                          <p className="text-[11px] pt-1 border-t border-dashed border-black">
                            REF. TASA BCV:{' '}
                            {printedSale.bcvRate.toLocaleString('es-VE', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            Bs.
                          </p>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="p-3 bg-[#ece9d8] border-t border-[#c5c2b4] flex items-center justify-between gap-2 print:hidden">
              <button
                type="button"
                onClick={() => {
                  setPrintedSale(null);
                  setActiveSubTab('pos');
                }}
                className="tpv-btn-bevel px-3 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Regresar a Facturación</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="tpv-btn-primary px-4 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir 2 Copias (80mm)</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: REGISTRAR O EDITAR CLIENTE */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0d427c] rounded-[2px] w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                <span>
                  {customerModalMode === 'create'
                    ? 'Registrar Nuevo Cliente en el Sistema'
                    : 'Actualizar Datos del Cliente'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="w-5 h-4 bg-[#e0522b] hover:bg-[#c83e19] border border-[#962d11] rounded-[1px] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomerModal} className="p-4 space-y-3 text-xs">
              {customerModalError && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] rounded-[2px] font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{customerModalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                    Cédula / RIF *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus={!customerForm.idDoc}
                    value={customerForm.idDoc}
                    onChange={(e) =>
                      setCustomerForm({ ...customerForm, idDoc: e.target.value.toUpperCase() })
                    }
                    placeholder="Ej. V-14587450 o J-50192834-1"
                    className="tpv-input-yellow w-full rounded-[2px] px-2.5 py-1.5 text-xs font-mono uppercase focus:outline-hidden focus:border-[#155aa1]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                    placeholder="0412-0000000"
                    className="w-full bg-white border border-[#a8a496] rounded-[2px] px-2.5 py-1.5 text-xs font-mono focus:outline-hidden focus:border-[#155aa1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                  Nombre Completo / Razón Social *
                </label>
                <input
                  type="text"
                  required
                  autoFocus={Boolean(customerForm.idDoc)}
                  value={customerForm.name}
                  onChange={(e) =>
                    setCustomerForm({ ...customerForm, name: e.target.value.toUpperCase() })
                  }
                  placeholder="EJ. CARLOS MENDOZA / INVERSIONES RED C.A."
                  className="tpv-input-yellow w-full rounded-[2px] px-2.5 py-1.5 text-xs font-semibold uppercase focus:outline-hidden focus:border-[#155aa1]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                  Dirección
                </label>
                <input
                  type="text"
                  value={customerForm.address || ''}
                  onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })}
                  placeholder="Sector, Calle, Ciudad..."
                  className="w-full bg-white border border-[#a8a496] rounded-[2px] px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-[#155aa1]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                  Correo Electrónico (Opcional)
                </label>
                <input
                  type="email"
                  value={customerForm.email || ''}
                  onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                  placeholder="cliente@correo.com"
                  className="w-full bg-white border border-[#a8a496] rounded-[2px] px-2.5 py-1.5 text-xs font-mono focus:outline-hidden focus:border-[#155aa1]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#c5c2b4]">
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(false)}
                  className="tpv-btn-bevel px-3.5 py-1.5 rounded-[2px] text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustomer}
                  className="tpv-btn-primary disabled:opacity-50 px-4 py-1.5 rounded-[2px] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {isSavingCustomer
                      ? 'Guardando...'
                      : customerModalMode === 'create'
                      ? 'Guardar y Seleccionar Cliente'
                      : 'Actualizar Datos'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
