import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Mail,
  MapPin,
  PackagePlus,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  Truck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { Product, ProductCategory, Supplier } from '../types/inventory';

interface PurchaseLineItem {
  lineId: string;
  product: Product;
  purchaseUnits: number;
  unitCostUSD: number;
  serials: Array<{ serialNumber: string; macAddress: string }>;
}

export const MerchandiseView: React.FC = () => {
  const {
    products,
    suppliers,
    movements,
    ontUnits,
    addProduct,
    addSupplier,
    updateSupplier,
    registerEntry,
    exchangeRate,
    currentUser,
    categories,
    addCategory,
  } = useInventory();

  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentYear = useMemo(() => new Date().getFullYear().toString(), []);

  // Header & GroupBox State
  const [fiscalYear, setFiscalYear] = useState(currentYear);
  const [purchaseNumber, setPurchaseNumber] = useState(() => String(movements.filter((m) => m.type === 'ENTRADA').length + 1));
  const [storeName, setStoreName] = useState('Redsurca S.A.');
  const [purchaseDate, setPurchaseDate] = useState(todayISO);

  // Step 1: Supplier Lookup, Data Display & Registration
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [supplierLookupQuery, setSupplierLookupQuery] = useState('');
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
  const [highlightedSupplierIdx, setHighlightedSupplierIdx] = useState(0);
  const [notFoundSupplierQuery, setNotFoundSupplierQuery] = useState<string | null>(null);
  const [supplierStepNotice, setSupplierStepNotice] = useState<string | null>(null);
  const supplierSearchContainerRef = useRef<HTMLDivElement>(null);
  const supplierSearchInputRef = useRef<HTMLInputElement>(null);
  const registerSupplierPromptBtnRef = useRef<HTMLButtonElement>(null);

  // Supplier Registration / Edit Modal
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [supplierModalMode, setSupplierModalMode] = useState<'create' | 'edit'>('create');
  const [supName, setSupName] = useState('');
  const [supTaxId, setSupTaxId] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supCategories, setSupCategories] = useState<ProductCategory[]>(['ONT_CPE']);
  const [supplierModalError, setSupplierModalError] = useState<string | null>(null);
  const [isAddingSupCat, setIsAddingSupCat] = useState(false);
  const [newSupCatName, setNewSupCatName] = useState('');

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayISO);

  const [purchaseStatus, setPurchaseStatus] = useState<'en_proceso' | 'cerrada'>('en_proceso');

  // Step 2: Product Autocomplete Search, Scanner & Line Items
  const [barcodeInput, setBarcodeInput] = useState('');
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [highlightedProductIdx, setHighlightedProductIdx] = useState(0);
  const [notFoundProductQuery, setNotFoundProductQuery] = useState<string | null>(null);
  const productSearchContainerRef = useRef<HTMLDivElement>(null);
  const productSearchInputRef = useRef<HTMLInputElement>(null);
  const registerProductPromptBtnRef = useRef<HTMLButtonElement>(null);
  const qtyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [pendingFocusLineId, setPendingFocusLineId] = useState<string | null>(null);

  const [lines, setLines] = useState<PurchaseLineItem[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modals
  const [isManualPickerOpen, setIsManualPickerOpen] = useState(false);
  const [manualSearch, setManualSearch] = useState('');
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  const [autoAddProductOnCreate, setAutoAddProductOnCreate] = useState(false);
  const [newProductPurchaseQty, setNewProductPurchaseQty] = useState(1);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isPrintAlbaranOpen, setIsPrintAlbaranOpen] = useState(false);
  const [serialEditorLineId, setSerialEditorLineId] = useState<string | null>(null);
  const [serialEditorText, setSerialEditorText] = useState('');

  // New Catalog Product Form State
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('ONT_CPE');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [unit, setUnit] = useState<Product['unit']>('unidad');
  const [isONT, setIsONT] = useState(true);
  const [costUnitUSD, setCostUnitUSD] = useState(35);
  const [salePriceUSD, setSalePriceUSD] = useState(47);
  const [minStock, setMinStock] = useState(5);
  const [shelfLocation, setShelfLocation] = useState('Estante A-1');
  const [initialStock, setInitialStock] = useState(0);
  const [initialSerialsText, setInitialSerialsText] = useState('');
  const [productModalError, setProductModalError] = useState<string | null>(null);
  const [inspectedOntProductId, setInspectedOntProductId] = useState<string | null>(null);
  const [isAddingProdCat, setIsAddingProdCat] = useState(false);
  const [newProdCatName, setNewProdCatName] = useState('');

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === selectedSupplierId) || null,
    [suppliers, selectedSupplierId]
  );

  const matchingSuppliers = useMemo(() => {
    const raw = supplierLookupQuery.trim().toLowerCase();
    const compact = raw.replace(/[^a-z0-9]/g, '');
    if (!raw) return [];
    return suppliers.filter((s) => {
      const taxLow = (s.taxId || '').toLowerCase();
      const taxCompact = taxLow.replace(/[^a-z0-9]/g, '');
      const nameLow = s.name.toLowerCase();
      const contactLow = (s.contactPerson || '').toLowerCase();
      const phoneLow = (s.phone || '').toLowerCase();
      return (
        taxLow.includes(raw) ||
        (compact.length > 0 && taxCompact.includes(compact)) ||
        nameLow.includes(raw) ||
        contactLow.includes(raw) ||
        phoneLow.includes(raw)
      );
    });
  }, [suppliers, supplierLookupQuery]);

  const matchingSearchProducts = useMemo(() => {
    const raw = barcodeInput.trim().toLowerCase();
    if (!raw) return [];
    return products.filter(
      (p) =>
        p.sku.toLowerCase().includes(raw) ||
        p.name.toLowerCase().includes(raw) ||
        p.brand.toLowerCase().includes(raw) ||
        p.model.toLowerCase().includes(raw) ||
        p.id.toLowerCase().includes(raw)
    );
  }, [products, barcodeInput]);

  const totalUnits = useMemo(
    () => lines.reduce((acc, l) => acc + l.purchaseUnits, 0),
    [lines]
  );

  const totalAmountUSD = useMemo(
    () => lines.reduce((acc, l) => acc + l.purchaseUnits * l.unitCostUSD, 0),
    [lines]
  );

  const totalAmountBs = useMemo(() => totalAmountUSD * exchangeRate, [totalAmountUSD, exchangeRate]);

  const entryMovements = useMemo(
    () => movements.filter((m) => m.type === 'ENTRADA'),
    [movements]
  );

  const filteredPickerProducts = useMemo(() => {
    const term = manualSearch.toLowerCase().trim();
    if (!term) return products;
    return products.filter(
      (p) =>
        p.sku.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.model.toLowerCase().includes(term)
    );
  }, [products, manualSearch]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        supplierSearchContainerRef.current &&
        !supplierSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSupplierDropdownOpen(false);
      }
      if (
        productSearchContainerRef.current &&
        !productSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsProductDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-focus supplier search on mount / new purchase when no supplier is selected
  useEffect(() => {
    if (
      !selectedSupplier &&
      !isSupplierModalOpen &&
      !isNewProductModalOpen &&
      !notFoundSupplierQuery
    ) {
      setTimeout(() => {
        supplierSearchInputRef.current?.focus();
      }, 40);
    }
  }, [selectedSupplier, isSupplierModalOpen, isNewProductModalOpen, notFoundSupplierQuery]);

  // Focus prompt buttons when "not found" confirmation banners appear
  useEffect(() => {
    if (notFoundSupplierQuery) {
      setTimeout(() => registerSupplierPromptBtnRef.current?.focus(), 30);
    }
  }, [notFoundSupplierQuery]);

  useEffect(() => {
    if (notFoundProductQuery) {
      setTimeout(() => registerProductPromptBtnRef.current?.focus(), 30);
    }
  }, [notFoundProductQuery]);

  // Auto-focus quantity input in purchase row when a product is added
  useEffect(() => {
    if (!pendingFocusLineId) return;
    const input = qtyInputRefs.current[pendingFocusLineId];
    if (input) {
      setTimeout(() => {
        input.focus();
        input.select();
      }, 20);
      setPendingFocusLineId(null);
    }
  }, [lines, pendingFocusLineId]);

  // Step 1: Supplier Lookup & Registration Handlers
  const handleSelectSupplier = (sup: Supplier) => {
    setSelectedSupplierId(sup.id);
    setSupplierLookupQuery('');
    setIsSupplierDropdownOpen(false);
    setNotFoundSupplierQuery(null);
    setSupplierStepNotice(null);
    setFeedbackMsg(null);
    setTimeout(() => {
      productSearchInputRef.current?.focus();
    }, 30);
  };

  const openSupplierModal = (mode: 'create' | 'edit', seedQuery?: string) => {
    setSupplierModalMode(mode);
    setSupplierModalError(null);
    if (mode === 'edit' && selectedSupplier) {
      setSupName(selectedSupplier.name);
      setSupTaxId(selectedSupplier.taxId);
      setSupContact(selectedSupplier.contactPerson || '');
      setSupPhone(selectedSupplier.phone || '');
      setSupEmail(selectedSupplier.email || '');
      setSupAddress(selectedSupplier.address || '');
      setSupCategories(selectedSupplier.categories || ['ONT_CPE']);
    } else {
      const q = (seedQuery || '').trim();
      const looksLikeTaxId = /^[JVEGPjvegp]-?\d+/i.test(q) || /^\d{5,12}$/.test(q);
      setSupTaxId(looksLikeTaxId ? q.toUpperCase() : '');
      setSupName(looksLikeTaxId ? '' : q);
      setSupContact('');
      setSupPhone('');
      setSupEmail('');
      setSupAddress('');
      setSupCategories(['ONT_CPE']);
    }
    setIsSupplierModalOpen(true);
    setIsSupplierDropdownOpen(false);
  };

  const handleLookupSupplierSubmit = (rawQuery?: string) => {
    const query = (rawQuery !== undefined ? rawQuery : supplierLookupQuery).trim();
    if (!query) {
      setSupplierStepNotice('Ingrese el RIF o Nombre del proveedor para buscar.');
      supplierSearchInputRef.current?.focus();
      return;
    }

    const qUpper = query.toUpperCase();
    const qCompact = qUpper.replace(/[^A-Z0-9]/g, '');

    const exact = suppliers.find((s) => {
      const tUpper = (s.taxId || '').trim().toUpperCase();
      const tCompact = tUpper.replace(/[^A-Z0-9]/g, '');
      return (
        tUpper === qUpper ||
        (qCompact.length >= 4 && tCompact === qCompact) ||
        s.name.trim().toUpperCase() === qUpper
      );
    });

    if (exact) {
      handleSelectSupplier(exact);
      return;
    }

    if (matchingSuppliers.length === 1) {
      handleSelectSupplier(matchingSuppliers[0]);
      return;
    }

    if (matchingSuppliers.length === 0) {
      setIsSupplierDropdownOpen(false);
      setNotFoundSupplierQuery(query);
      setSupplierStepNotice(null);
      return;
    }

    setIsSupplierDropdownOpen(true);
    setSupplierStepNotice(
      `Se encontraron ${matchingSuppliers.length} proveedores. Seleccione uno de la lista o registre «${query}».`
    );
  };

  const handleSaveSupplierModal = (e: React.FormEvent) => {
    e.preventDefault();
    setSupplierModalError(null);

    if (!supName.trim()) {
      setSupplierModalError('Debe ingresar la Razón Social / Nombre del proveedor.');
      return;
    }
    if (!supTaxId.trim()) {
      setSupplierModalError('Debe ingresar el RIF / Identificación Fiscal del proveedor.');
      return;
    }

    if (supplierModalMode === 'edit' && selectedSupplier) {
      const updated: Supplier = {
        ...selectedSupplier,
        name: supName.trim(),
        taxId: supTaxId.trim().toUpperCase(),
        contactPerson: supContact.trim(),
        phone: supPhone.trim(),
        email: supEmail.trim(),
        address: supAddress.trim(),
        categories: supCategories.length > 0 ? supCategories : ['ONT_CPE'],
      };
      updateSupplier(updated);
      setIsSupplierModalOpen(false);
      setNotFoundSupplierQuery(null);
      handleSelectSupplier(updated);
    } else {
      const dup = suppliers.find(
        (s) => s.taxId.trim().toUpperCase() === supTaxId.trim().toUpperCase()
      );
      if (dup) {
        setSupplierModalError(
          `Ya existe un proveedor con RIF ${dup.taxId} (${dup.name}).`
        );
        return;
      }
      const created = addSupplier({
        name: supName.trim(),
        taxId: supTaxId.trim().toUpperCase(),
        contactPerson: supContact.trim() || 'Contacto Comercial',
        phone: supPhone.trim(),
        email: supEmail.trim(),
        address: supAddress.trim(),
        categories: supCategories.length > 0 ? supCategories : ['ONT_CPE'],
      });
      setIsSupplierModalOpen(false);
      setNotFoundSupplierQuery(null);
      handleSelectSupplier(created);
    }
  };

  const handleToggleSupCategory = (cat: ProductCategory) => {
    setSupCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  // Step 2: Product Lookup & Registration Handlers
  const addProductToPurchase = (prod: Product, qtyToSet?: number) => {
    if (!selectedSupplier) {
      setSupplierStepNotice(
        'Primero debe buscar o registrar el proveedor en el Paso 1 antes de agregar productos.'
      );
      setIsManualPickerOpen(false);
      setIsProductDropdownOpen(false);
      supplierSearchInputRef.current?.focus();
      return;
    }

    if (purchaseStatus === 'cerrada') {
      setFeedbackMsg({
        type: 'err',
        text: 'Esta compra ya está Cerrada. Presiona "Nueva Compra" para iniciar un nuevo ingreso.',
      });
      return;
    }

    const existingLine = lines.find((l) => l.product.id === prod.id);
    if (existingLine) {
      if (qtyToSet !== undefined) {
        setLines((prev) =>
          prev.map((l) =>
            l.product.id === prod.id
              ? { ...l, purchaseUnits: l.purchaseUnits + qtyToSet }
              : l
          )
        );
      }
      setPendingFocusLineId(existingLine.lineId);
      setFeedbackMsg(null);
      setNotFoundProductQuery(null);
      return;
    }

    const newLineId = `LN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setLines((prev) => [
      ...prev,
      {
        lineId: newLineId,
        product: prod,
        purchaseUnits: qtyToSet && qtyToSet > 0 ? qtyToSet : 1,
        unitCostUSD: prod.costUnitUSD || 0,
        serials: [],
      },
    ]);
    setPendingFocusLineId(newLineId);
    setFeedbackMsg(null);
    setNotFoundProductQuery(null);
  };

  const openNewProductModal = (seedQuery?: string, addToCurrentPurchase: boolean = true) => {
    setProductModalError(null);
    const q = (seedQuery || '').trim();
    const looksLikeSku =
      q.length > 0 && !/\s/.test(q) && (/[-_0-9]/.test(q) || q === q.toUpperCase());
    setSku(looksLikeSku ? q.toUpperCase() : '');
    setName(looksLikeSku ? '' : q);
    setCategory('ONT_CPE');
    setBrand('');
    setModel('');
    setUnit('unidad');
    setIsONT(false);
    setCostUnitUSD(10);
    setSalePriceUSD(15);
    setMinStock(5);
    setShelfLocation('Almacén Central');
    setInitialStock(0);
    setInitialSerialsText('');
    setNewProductPurchaseQty(1);
    setAutoAddProductOnCreate(addToCurrentPurchase);
    setIsNewProductModalOpen(true);
    setIsProductDropdownOpen(false);
  };

  const handleBarcodeSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedSupplier) {
      setSupplierStepNotice(
        'Primero debe buscar o registrar el proveedor en el Paso 1 antes de buscar productos.'
      );
      supplierSearchInputRef.current?.focus();
      return;
    }

    const raw = barcodeInput.trim();
    const code = raw.toLowerCase();
    if (!code) {
      setIsProductDropdownOpen(true);
      return;
    }

    const exact = products.find(
      (p) =>
        p.sku.toLowerCase() === code ||
        p.id.toLowerCase() === code ||
        p.name.toLowerCase() === code
    );

    if (exact) {
      addProductToPurchase(exact);
      setBarcodeInput('');
      setIsProductDropdownOpen(false);
      return;
    }

    if (matchingSearchProducts.length === 1) {
      addProductToPurchase(matchingSearchProducts[0]);
      setBarcodeInput('');
      setIsProductDropdownOpen(false);
      return;
    }

    if (matchingSearchProducts.length === 0) {
      setIsProductDropdownOpen(false);
      setNotFoundProductQuery(raw);
      setFeedbackMsg(null);
      return;
    }

    setIsProductDropdownOpen(true);
  };

  const handleUpdateLine = (lineId: string, field: 'purchaseUnits' | 'unitCostUSD', value: number) => {
    if (purchaseStatus === 'cerrada') return;
    setLines((prev) =>
      prev.map((l) =>
        l.lineId === lineId ? { ...l, [field]: Math.max(0, value) } : l
      )
    );
  };

  const handleRemoveLine = (lineId: string) => {
    if (purchaseStatus === 'cerrada') return;
    setLines((prev) => prev.filter((l) => l.lineId !== lineId));
  };

  const handleOpenSerialEditor = (line: PurchaseLineItem) => {
    setSerialEditorLineId(line.lineId);
    setSerialEditorText(
      line.serials.map((s) => (s.macAddress ? `${s.serialNumber}, ${s.macAddress}` : s.serialNumber)).join('\n')
    );
  };

  const handleSaveSerialEditor = () => {
    if (!serialEditorLineId) return;
    const parsed = serialEditorText
      .split('\n')
      .map((row) => row.trim())
      .filter(Boolean)
      .map((row) => {
        const parts = row.split(/[,;\t]+/);
        return {
          serialNumber: (parts[0] || '').trim().toUpperCase(),
          macAddress: (parts[1] || 'N/A').trim().toUpperCase(),
        };
      })
      .filter((s) => s.serialNumber.length > 0);

    setLines((prev) =>
      prev.map((l) =>
        l.lineId === serialEditorLineId
          ? {
              ...l,
              serials: parsed,
              purchaseUnits: parsed.length > 0 ? parsed.length : l.purchaseUnits,
            }
          : l
      )
    );
    setSerialEditorLineId(null);
  };

  const handleClosePurchase = () => {
    if (purchaseStatus === 'cerrada') return;
    if (!selectedSupplier) {
      setSupplierStepNotice('Primero debe buscar o registrar el proveedor antes de cerrar la compra.');
      supplierSearchInputRef.current?.focus();
      return;
    }
    if (lines.length === 0) {
      setFeedbackMsg({
        type: 'err',
        text: 'Agrega al menos un artículo antes de cerrar e ingresar la compra al almacén.',
      });
      return;
    }

    // Validate ONT serials
    const missingOntSerials = lines.find(
      (l) => l.product.isONT && l.serials.length < l.purchaseUnits
    );
    if (missingOntSerials) {
      setFeedbackMsg({
        type: 'err',
        text: `El equipo ONT "${missingOntSerials.product.name}" requiere ${missingOntSerials.purchaseUnits} serial(es) S/N registrados. Haz clic en "S/N (X)" en la fila para cargarlos.`,
      });
      return;
    }

    const docRef = invoiceNumber.trim()
      ? `COMP-${purchaseNumber} / FAC-${invoiceNumber.trim()}`
      : `COMP-${purchaseNumber}`;

    lines.forEach((line) => {
      if (line.purchaseUnits <= 0) return;
      registerEntry({
        productId: line.product.id,
        supplierId: selectedSupplierId || undefined,
        invoiceOrDoc: docRef,
        quantity: line.purchaseUnits,
        serials: line.product.isONT ? line.serials : undefined,
        notes: `Compra cerrada #${purchaseNumber} (${storeName})`,
      });
    });

    setPurchaseStatus('cerrada');
    setFeedbackMsg({
      type: 'ok',
      text: `Compra #${purchaseNumber} cerrada y sincronizada en almacén (${totalUnits} unidades ingresadas).`,
    });
  };

  const handleNewPurchase = () => {
    setPurchaseStatus('en_proceso');
    setPurchaseNumber(String(entryMovements.length + 1));
    setSelectedSupplierId('');
    setSupplierLookupQuery('');
    setNotFoundSupplierQuery(null);
    setSupplierStepNotice(null);
    setBarcodeInput('');
    setNotFoundProductQuery(null);
    setInvoiceNumber('');
    setLines([]);
    setFeedbackMsg(null);
  };

  const handleSaveNewCatalogProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setProductModalError(null);
    if (!sku.trim() || !name.trim()) {
      setProductModalError('Debe ingresar el Código SKU y la Denominación del producto.');
      return;
    }

    const dupSku = products.find(
      (p) => p.sku.trim().toUpperCase() === sku.trim().toUpperCase()
    );
    if (dupSku) {
      setProductModalError(
        `Ya existe un producto con el SKU "${dupSku.sku}" (${dupSku.name}).`
      );
      return;
    }

    const parsedSerials: Array<{ serialNumber: string; macAddress: string }> = [];
    if (!autoAddProductOnCreate && isONT && initialSerialsText.trim()) {
      initialSerialsText
        .split('\n')
        .filter(Boolean)
        .forEach((l) => {
          const parts = l.split(/[,;\t]+/);
          const sn = parts[0]?.trim().toUpperCase() || '';
          const mac = parts[1]?.trim().toUpperCase() || '';
          if (sn) parsedSerials.push({ serialNumber: sn, macAddress: mac });
        });
    }

    const createdProd = addProduct({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      category,
      brand: brand.trim() || 'Genérico',
      model: model.trim() || 'Estándar',
      unit,
      isONT,
      minStock: Number(minStock),
      costUnitUSD: Number(costUnitUSD),
      salePriceUSD: Number(salePriceUSD) || Number((costUnitUSD * 1.35).toFixed(2)),
      shelfLocation: shelfLocation.trim() || 'Almacén Central',
      description: 'Mercancía de telecomunicaciones registrada en almacén',
      initialStock: autoAddProductOnCreate ? 0 : Number(initialStock),
      initialSerials: autoAddProductOnCreate ? [] : parsedSerials,
    });

    setIsNewProductModalOpen(false);
    setNotFoundProductQuery(null);
    setBarcodeInput('');

    if (autoAddProductOnCreate && selectedSupplier) {
      addProductToPurchase(createdProd, Math.max(1, newProductPurchaseQty));
    }

    setSku('');
    setName('');
    setBrand('');
    setModel('');
    setInitialStock(0);
    setInitialSerialsText('');
  };

  const getStockBadge = (prod: Product) => {
    const liveProd = products.find((p) => p.id === prod.id) || prod;
    if (liveProd.stock <= 0) {
      return (
        <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#fee2e2] border border-[#fca5a5] text-[#991b1b] rounded-xs">
          No stock
        </span>
      );
    }
    if (liveProd.stock <= liveProd.minStock) {
      return (
        <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#fef3c7] border border-[#fcd34d] text-[#92400e] rounded-xs">
          Bajo stock
        </span>
      );
    }
    return (
      <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#dcfce7] border border-[#86efac] text-[#166534] rounded-xs">
        En stock
      </span>
    );
  };

  const editingLine = useMemo(
    () => lines.find((l) => l.lineId === serialEditorLineId) || null,
    [lines, serialEditorLineId]
  );

  const inspectedProduct = useMemo(
    () => products.find((p) => p.id === inspectedOntProductId),
    [products, inspectedOntProductId]
  );

  const inspectedSerials = useMemo(() => {
    if (!inspectedOntProductId) return [];
    return ontUnits.filter((u) => u.productId === inspectedOntProductId);
  }, [ontUnits, inspectedOntProductId]);

  return (
    <div className="space-y-2.5 text-slate-900 font-sans">
      {/* FILA SUPERIOR DE CABECERA DE COMPRA (EXACTA SCREENSHOT 4) */}
      <div className="bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label className="text-slate-700 font-semibold">Ejercicio</label>
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              className="bg-white border border-[#94a3b8] px-2 py-1 text-xs font-mono font-bold text-slate-900 rounded-xs"
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-slate-700 font-semibold">N° compra</label>
            <input
              type="text"
              value={purchaseNumber}
              onChange={(e) => setPurchaseNumber(e.target.value)}
              className="w-16 bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono font-bold text-right text-slate-900 rounded-xs"
            />
          </div>

          <div className="flex items-center gap-1">
            <label className="text-slate-700 font-semibold mr-0.5">Tienda</label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-60 sm:w-72 bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-semibold text-slate-900 rounded-xs"
            />
            <button
              type="button"
              onClick={() => setStoreName('Redsurca S.A.')}
              title="Restablecer tienda"
              className="tpv-btn-bevel px-1.5 py-1 text-[#b91c1c] font-bold"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <label className="text-slate-700 font-semibold">Fecha de compra</label>
          <input
            type="date"
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
            className="bg-white border border-[#94a3b8] px-2 py-1 text-xs font-mono text-slate-900 rounded-xs"
          />
        </div>
      </div>

      {/* PASO 1: PROVEEDOR & DATOS DE LA FACTURA */}
      <div className="tpv-groupbox pt-3 pb-2.5 px-3 relative z-30">
        <span className="tpv-groupbox-title">1. Proveedor &amp; Datos de la factura</span>
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <label className="text-slate-800 font-bold shrink-0">Proveedor</label>

            {!selectedSupplier ? (
              <div
                ref={supplierSearchContainerRef}
                className="flex items-center gap-1 flex-1 relative min-w-0"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1.5 pointer-events-none" />
                  <input
                    ref={supplierSearchInputRef}
                    type="text"
                    value={supplierLookupQuery}
                    onFocus={() => {
                      if (supplierLookupQuery.trim()) {
                        setIsSupplierDropdownOpen(true);
                        setHighlightedSupplierIdx(0);
                      }
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSupplierLookupQuery(val);
                      setIsSupplierDropdownOpen(Boolean(val.trim()));
                      setHighlightedSupplierIdx(0);
                      setNotFoundSupplierQuery(null);
                      setSupplierStepNotice(null);
                    }}
                    onKeyDown={(e) => {
                      const totalOptions =
                        matchingSuppliers.length + (supplierLookupQuery.trim() ? 1 : 0);
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (supplierLookupQuery.trim()) {
                          setIsSupplierDropdownOpen(true);
                          if (totalOptions > 0) {
                            setHighlightedSupplierIdx((prev) => (prev + 1) % totalOptions);
                          }
                        }
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (supplierLookupQuery.trim()) {
                          setIsSupplierDropdownOpen(true);
                          if (totalOptions > 0) {
                            setHighlightedSupplierIdx(
                              (prev) => (prev - 1 + totalOptions) % totalOptions
                            );
                          }
                        }
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (
                          isSupplierDropdownOpen &&
                          highlightedSupplierIdx < matchingSuppliers.length &&
                          matchingSuppliers[highlightedSupplierIdx]
                        ) {
                          handleSelectSupplier(matchingSuppliers[highlightedSupplierIdx]);
                        } else if (
                          isSupplierDropdownOpen &&
                          supplierLookupQuery.trim() &&
                          highlightedSupplierIdx === matchingSuppliers.length
                        ) {
                          setIsSupplierDropdownOpen(false);
                          setNotFoundSupplierQuery(supplierLookupQuery.trim());
                        } else {
                          handleLookupSupplierSubmit();
                        }
                      } else if (e.key === 'Escape') {
                        setIsSupplierDropdownOpen(false);
                      }
                    }}
                    placeholder="Buscar proveedor por RIF o nombre..."
                    className="tpv-input-yellow w-full pl-7 pr-6 py-1 text-xs font-bold text-slate-900 rounded-xs focus:outline-hidden focus:border-[#0b3c75]"
                  />
                  {supplierLookupQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSupplierLookupQuery('');
                        setNotFoundSupplierQuery(null);
                        setSupplierStepNotice(null);
                        setIsSupplierDropdownOpen(false);
                        supplierSearchInputRef.current?.focus();
                      }}
                      className="absolute right-1.5 top-1 text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  )}

                  {/* Supplier Autocomplete Dropdown */}
                  {isSupplierDropdownOpen && supplierLookupQuery.trim().length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border-2 border-[#0b3c75] rounded-xs shadow-xl max-h-60 overflow-y-auto z-50">
                      {matchingSuppliers.length === 0 ? (
                        <div className="p-2.5 text-xs text-slate-600 text-center">
                          No se encontró proveedor con &ldquo;{supplierLookupQuery}&rdquo;.
                        </div>
                      ) : (
                        matchingSuppliers.map((s, idx) => {
                          const isHighlighted = idx === highlightedSupplierIdx;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onMouseEnter={() => setHighlightedSupplierIdx(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectSupplier(s);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 border-b border-[#e5e7eb] flex items-center justify-between gap-2 text-xs cursor-pointer ${
                                isHighlighted
                                  ? 'bg-[#fef08a]'
                                  : 'bg-[#fefdf0] hover:bg-[#fef9c3]'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-bold text-[#0b3c75] mr-1.5">
                                  {s.taxId}
                                </span>
                                <span className="font-semibold text-slate-900">{s.name}</span>
                                {s.contactPerson && (
                                  <span className="block text-[10px] text-slate-500">
                                    Contacto: {s.contactPerson}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-mono text-slate-600 shrink-0">
                                {s.phone || 'Sin telf.'}
                              </span>
                            </button>
                          );
                        })
                      )}

                      {supplierLookupQuery.trim() && (
                        <button
                          type="button"
                          onMouseEnter={() =>
                            setHighlightedSupplierIdx(matchingSuppliers.length)
                          }
                          onMouseDown={(e) => {
                            e.preventDefault();
                            openSupplierModal('create', supplierLookupQuery.trim());
                          }}
                          className={`w-full text-left px-2.5 py-2 border-t border-[#cbd5e1] flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                            highlightedSupplierIdx === matchingSuppliers.length
                              ? 'bg-[#dbeafe] text-[#0b3c75]'
                              : 'bg-[#eff6ff] text-[#155aa1] hover:bg-[#dbeafe]'
                          }`}
                        >
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Registrar nuevo proveedor: &ldquo;{supplierLookupQuery.trim()}&rdquo;
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleLookupSupplierSubmit()}
                  className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Buscar
                </button>
                <button
                  type="button"
                  onClick={() => openSupplierModal('create', supplierLookupQuery.trim())}
                  className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer shrink-0"
                  title="Registrar nuevo proveedor"
                >
                  + Nuevo
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <div className="tpv-input-yellow px-2 py-1 rounded-xs flex-1 min-w-0 flex items-center gap-1.5 font-bold truncate">
                  <UserCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                  <span className="font-mono text-[#0b3c75] shrink-0">{selectedSupplier.taxId}</span>
                  <span className="truncate text-slate-900">— {selectedSupplier.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openSupplierModal('edit')}
                  title="Editar datos del proveedor"
                  className="tpv-btn-bevel px-1.5 py-1 text-[#0b3c75] font-semibold cursor-pointer shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSupplierId('');
                    setSupplierLookupQuery('');
                    setNotFoundSupplierQuery(null);
                    setTimeout(() => supplierSearchInputRef.current?.focus(), 30);
                  }}
                  title="Cambiar proveedor"
                  className="tpv-btn-bevel px-2 py-1 text-[11px] text-[#b91c1c] font-bold cursor-pointer shrink-0"
                >
                  Cambiar
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <label className="text-slate-700 font-semibold shrink-0">N° Factura</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="Ej. 1502"
                className="w-28 bg-white border border-[#94a3b8] px-2 py-1 text-xs font-mono text-slate-900 rounded-xs"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-slate-700 font-semibold shrink-0">Fecha</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="bg-white border border-[#94a3b8] px-1.5 py-1 text-xs font-mono text-slate-900 rounded-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* PROMPT BANNER: PROVEEDOR NO EXISTE -> ¿DESEA REGISTRARLO? */}
      {!selectedSupplier && notFoundSupplierQuery && (
        <div
          role="alertdialog"
          aria-label="Proveedor no encontrado"
          className="bg-[#fef3c7] border-2 border-[#d97706] rounded-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5 text-xs text-[#78350f]">
            <AlertTriangle className="w-5 h-5 text-[#d97706] shrink-0" />
            <div>
              <span className="font-black uppercase mr-1.5">Proveedor no registrado:</span>
              <span>
                El proveedor <strong>&ldquo;{notFoundSupplierQuery}&rdquo;</strong> no existe en el
                sistema. <strong>¿Desea registrarlo?</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              ref={registerSupplierPromptBtnRef}
              type="button"
              onClick={() => openSupplierModal('create', notFoundSupplierQuery)}
              className="tpv-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Sí, Registrar Proveedor</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNotFoundSupplierQuery(null);
                setSupplierLookupQuery('');
                setTimeout(() => supplierSearchInputRef.current?.focus(), 20);
              }}
              className="tpv-btn-bevel px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              No, Buscar Otro
            </button>
          </div>
        </div>
      )}

      {/* SUPPLIER STEP VALIDATION NOTICE */}
      {supplierStepNotice && (
        <div
          role="alert"
          className="bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] rounded-xs px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#dc2626] shrink-0" />
            <span>{supplierStepNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSupplierStepNotice(null)}
            className="px-1.5 py-0.5 hover:bg-[#fecaca] cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* FICHA DE DATOS DEL PROVEEDOR (SI EXISTE -> COLOCAR LOS DATOS) */}
      {selectedSupplier && (
        <div className="bg-white border border-[#0b3c75] rounded-xs px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 bg-[#dcfce7] border border-[#86efac] text-[#15803d] rounded-xs text-[10px] font-black uppercase">
                Datos del Proveedor
              </span>
              <span className="font-mono font-black text-[#0b3c75]">{selectedSupplier.taxId}</span>
            </div>

            <div className="flex items-center gap-1 text-slate-900">
              <Truck className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Razón Social:</span>
              <strong>{selectedSupplier.name}</strong>
            </div>

            <div className="flex items-center gap-1 text-slate-800">
              <User className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Contacto:</span>
              <strong>{selectedSupplier.contactPerson || 'No registrado'}</strong>
            </div>

            <div className="flex items-center gap-1 text-slate-800">
              <Phone className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Teléfono:</span>
              <strong className="font-mono">{selectedSupplier.phone || 'No registrado'}</strong>
            </div>

            <div className="flex items-center gap-1 text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-[#155aa1]" />
              <span className="text-slate-500 font-semibold">Dirección:</span>
              <strong>{selectedSupplier.address || 'No registrada'}</strong>
            </div>

            {selectedSupplier.email && (
              <div className="flex items-center gap-1 text-slate-800">
                <Mail className="w-3.5 h-3.5 text-[#155aa1]" />
                <span className="text-slate-500 font-semibold">Correo:</span>
                <strong className="font-mono">{selectedSupplier.email}</strong>
              </div>
            )}
          </div>

          <div className="text-[11px] font-semibold text-[#15803d] flex items-center gap-1 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Proveedor asignado</span>
          </div>
        </div>
      )}

      {/* PASO 2: BARRA DE BÚSQUEDA AUTOMÁTICA DE PRODUCTOS & TOTALES */}
      <div
        className={`bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3 relative z-20 ${
          !selectedSupplier ? 'opacity-80' : ''
        }`}
      >
        {/* Totales izquierda */}
        <div className="space-y-0.5 shrink-0 min-w-[165px]">
          <div className="text-xs font-bold text-slate-900">
            Total unidades:{' '}
            <span className="font-mono text-[#1d4ed8]">{totalUnits.toFixed(2)}</span>
          </div>
          <div className="text-xs font-bold text-slate-900">
            Total importe:{' '}
            <span className="font-mono text-[#b91c1c]">${totalAmountUSD.toFixed(2)}</span>
          </div>
          <div className="text-[10px] font-mono text-slate-600">
            Bs. {totalAmountBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })} (BCV {exchangeRate.toFixed(2)})
          </div>
        </div>

        {/* Centro/Derecha: Buscador Automático de Productos (Paso 2) */}
        <div
          ref={productSearchContainerRef}
          className="flex-1 flex flex-wrap items-center gap-2 relative"
        >
          <span className="text-xs font-bold text-[#0b3c75] flex items-center gap-1 shrink-0">
            <PackagePlus className="w-4 h-4 text-[#155aa1]" />
            <span>2. Buscar Producto (SKU / Nombre):</span>
          </span>

          <form onSubmit={handleBarcodeSubmit} className="flex-1 flex items-center gap-1.5 min-w-[260px] relative">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-600 absolute left-2.5 top-2 pointer-events-none" />
              <input
                ref={productSearchInputRef}
                type="text"
                value={barcodeInput}
                onFocus={() => {
                  if (!selectedSupplier) {
                    setSupplierStepNotice(
                      'Primero debe buscar o registrar el proveedor en el Paso 1 arriba.'
                    );
                    supplierSearchInputRef.current?.focus();
                    return;
                  }
                  if (barcodeInput.trim()) {
                    setIsProductDropdownOpen(true);
                    setHighlightedProductIdx(0);
                  }
                }}
                onChange={(e) => {
                  if (!selectedSupplier) {
                    setSupplierStepNotice(
                      'Primero debe buscar o registrar el proveedor en el Paso 1 arriba.'
                    );
                    supplierSearchInputRef.current?.focus();
                    return;
                  }
                  const val = e.target.value;
                  setBarcodeInput(val);
                  setIsProductDropdownOpen(Boolean(val.trim()));
                  setHighlightedProductIdx(0);
                  setNotFoundProductQuery(null);
                  setFeedbackMsg(null);
                }}
                onKeyDown={(e) => {
                  if (!selectedSupplier) {
                    e.preventDefault();
                    setSupplierStepNotice(
                      'Primero debe buscar o registrar el proveedor en el Paso 1 arriba.'
                    );
                    supplierSearchInputRef.current?.focus();
                    return;
                  }
                  const totalOpts =
                    matchingSearchProducts.length + (barcodeInput.trim() ? 1 : 0);
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (barcodeInput.trim()) {
                      setIsProductDropdownOpen(true);
                      if (totalOpts > 0) {
                        setHighlightedProductIdx((prev) => (prev + 1) % totalOpts);
                      }
                    }
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (barcodeInput.trim()) {
                      setIsProductDropdownOpen(true);
                      if (totalOpts > 0) {
                        setHighlightedProductIdx(
                          (prev) => (prev - 1 + totalOpts) % totalOpts
                        );
                      }
                    }
                  } else if (e.key === 'Enter') {
                    if (
                      isProductDropdownOpen &&
                      highlightedProductIdx < matchingSearchProducts.length &&
                      matchingSearchProducts[highlightedProductIdx]
                    ) {
                      e.preventDefault();
                      addProductToPurchase(matchingSearchProducts[highlightedProductIdx]);
                      setBarcodeInput('');
                      setIsProductDropdownOpen(false);
                    } else if (
                      isProductDropdownOpen &&
                      barcodeInput.trim() &&
                      highlightedProductIdx === matchingSearchProducts.length
                    ) {
                      e.preventDefault();
                      setIsProductDropdownOpen(false);
                      setNotFoundProductQuery(barcodeInput.trim());
                    }
                  } else if (e.key === 'Escape') {
                    setIsProductDropdownOpen(false);
                  }
                }}
                placeholder={
                  selectedSupplier
                    ? 'Escriba SKU, código de barras, nombre o marca y presione <Enter>...'
                    : 'Primero identifique o registre el proveedor en el Paso 1 arriba...'
                }
                className="tpv-input-yellow w-full pl-8 pr-7 py-1.5 text-xs font-bold text-slate-900 rounded-xs focus:outline-hidden focus:border-[#0b3c75]"
              />
              {barcodeInput && (
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeInput('');
                    setNotFoundProductQuery(null);
                    setIsProductDropdownOpen(false);
                    productSearchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1.5 text-slate-500 hover:text-slate-900 font-bold text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}

              {/* Live Product Search Dropdown */}
              {isProductDropdownOpen && selectedSupplier && barcodeInput.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border-2 border-[#0b3c75] rounded-xs shadow-xl max-h-64 overflow-y-auto z-50">
                  {matchingSearchProducts.length === 0 ? (
                    <div className="p-2.5 text-xs text-slate-600 text-center">
                      No existe ningún producto que coincida con &ldquo;{barcodeInput}&rdquo;.
                    </div>
                  ) : (
                    matchingSearchProducts.map((p, idx) => {
                      const isHighlighted = idx === highlightedProductIdx;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => setHighlightedProductIdx(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            addProductToPurchase(p);
                            setBarcodeInput('');
                            setIsProductDropdownOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 border-b border-[#e5e7eb] flex items-center justify-between gap-2 text-xs cursor-pointer ${
                            isHighlighted
                              ? 'bg-[#fef08a]'
                              : 'bg-[#fefdf0] hover:bg-[#fef9c3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-[#0b3c75] mr-1.5">
                              {p.sku}
                            </span>
                            <span className="font-semibold text-slate-900">{p.name}</span>
                            <span className="block text-[10px] text-slate-500">
                              {p.brand} · {p.model}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                            <span className="text-slate-600">
                              Stock: <strong>{p.stock}</strong>
                            </span>
                            <span className="font-bold text-[#15803d]">
                              Costo: ${p.costUnitUSD.toFixed(2)}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}

                  {barcodeInput.trim() && (
                    <button
                      type="button"
                      onMouseEnter={() =>
                        setHighlightedProductIdx(matchingSearchProducts.length)
                      }
                      onMouseDown={(e) => {
                        e.preventDefault();
                        openNewProductModal(barcodeInput.trim(), true);
                      }}
                      className={`w-full text-left px-2.5 py-2 border-t border-[#cbd5e1] flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                        highlightedProductIdx === matchingSearchProducts.length
                          ? 'bg-[#dbeafe] text-[#0b3c75]'
                          : 'bg-[#eff6ff] text-[#155aa1] hover:bg-[#dbeafe]'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Registrar nuevo producto: &ldquo;{barcodeInput.trim()}&rdquo;
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="tpv-btn-primary px-3 py-1.5 text-xs font-bold cursor-pointer shrink-0"
              title="Buscar / Agregar producto"
            >
              Buscar
            </button>
          </form>

          <div className="bg-[#fbbf24] border border-[#d97706] px-2.5 py-1 flex items-center gap-1.5 text-slate-900 rounded-xs shrink-0">
            <ScanBarcode className="w-4 h-4" />
            <span className="text-[10px] font-bold">lector ON</span>
          </div>
        </div>
      </div>

      {/* PROMPT BANNER: PRODUCTO NO EXISTE -> ¿DESEA REGISTRARLO? */}
      {selectedSupplier && notFoundProductQuery && (
        <div
          role="alertdialog"
          aria-label="Producto no encontrado"
          className="bg-[#fef3c7] border-2 border-[#d97706] rounded-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5 text-xs text-[#78350f]">
            <AlertTriangle className="w-5 h-5 text-[#d97706] shrink-0" />
            <div>
              <span className="font-black uppercase mr-1.5">Producto no registrado:</span>
              <span>
                El producto <strong>&ldquo;{notFoundProductQuery}&rdquo;</strong> no existe en el
                catálogo. <strong>¿Desea registrarlo?</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              ref={registerProductPromptBtnRef}
              type="button"
              onClick={() => openNewProductModal(notFoundProductQuery, true)}
              className="tpv-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Sí, Registrar Producto</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNotFoundProductQuery(null);
                setBarcodeInput('');
                setTimeout(() => productSearchInputRef.current?.focus(), 20);
              }}
              className="tpv-btn-bevel px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              No, Buscar Otro
            </button>
          </div>
        </div>
      )}

      {/* Mensajes de estado */}
      {feedbackMsg && (
        <div
          className={`px-3 py-2 border text-xs font-semibold flex items-center justify-between ${
            feedbackMsg.type === 'ok'
              ? 'bg-[#dcfce7] border-[#86efac] text-[#166534]'
              : 'bg-[#fee2e2] border-[#fca5a5] text-[#991b1b]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMsg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
          <button type="button" onClick={() => setFeedbackMsg(null)} className="font-bold px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* TABLA DE LÍNEAS DE COMPRA EN FILAS HACIA ABAJO */}
      <div className="bg-white border border-[#94a3b8] overflow-hidden">
        <div className="overflow-x-auto min-h-[260px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] w-10 text-center">Ln.</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] w-28">Artículo</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Denominación</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] text-right w-28">Unidades</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] text-right w-28">Precio</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] text-right w-24">Total</th>
                <th className="py-2 px-2.5 border-r border-[#cbd5e1] text-center w-28">Estado</th>
                <th className="py-2 px-2.5 text-center w-24">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-500 text-xs">
                    {!selectedSupplier ? (
                      <>
                        <strong>Paso 1:</strong> Busca o registra primero el <strong>Proveedor</strong> arriba para comenzar la compra.
                      </>
                    ) : (
                      <>
                        <strong>Paso 2:</strong> Busca un producto por SKU/nombre arriba o presiona{' '}
                        <strong>+ Agregar artículo manual</strong> para cargar mercancía en esta compra.
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                lines.map((line, index) => {
                  const rowTotal = line.purchaseUnits * line.unitCostUSD;
                  return (
                    <tr key={line.lineId} className="tpv-row-yellow transition-colors">
                      <td className="py-2 px-2.5 border-r border-[#e5e7eb] text-center font-mono text-slate-600">
                        {index + 1}
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#e5e7eb] font-mono font-bold text-slate-900">
                        {line.product.sku}
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#e5e7eb]">
                        <div className="font-semibold text-slate-900">{line.product.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {line.product.brand} · {line.product.model}
                          {line.product.isONT && (
                            <span className="ml-2 text-[#1d4ed8] font-mono font-bold">
                              [ONT S/N cargados: {line.serials.length}/{line.purchaseUnits}]
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] text-right">
                        <input
                          ref={(el) => {
                            qtyInputRefs.current[line.lineId] = el;
                          }}
                          type="number"
                          min="1"
                          disabled={purchaseStatus === 'cerrada'}
                          value={line.purchaseUnits}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            handleUpdateLine(line.lineId, 'purchaseUnits', parseInt(e.target.value) || 0)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setBarcodeInput('');
                              setIsProductDropdownOpen(false);
                              setTimeout(() => productSearchInputRef.current?.focus(), 20);
                            }
                          }}
                          title="Indique la cantidad y presione <Enter> para buscar otro producto"
                          className="w-20 bg-white border border-[#64748b] px-2 py-1 text-right font-mono font-bold text-slate-900 rounded-xs focus:bg-[#fef08a] focus:outline-hidden"
                        />
                      </td>
                      <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] text-right">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={purchaseStatus === 'cerrada'}
                            value={line.unitCostUSD}
                            onChange={(e) =>
                              handleUpdateLine(line.lineId, 'unitCostUSD', parseFloat(e.target.value) || 0)
                            }
                            className="w-20 bg-white border border-[#64748b] px-2 py-1 text-right font-mono text-slate-900 rounded-xs"
                          />
                          <span className="text-slate-600 font-mono">$</span>
                        </div>
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#e5e7eb] text-right font-mono font-bold text-slate-900">
                        ${rowTotal.toFixed(2)}
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#e5e7eb] text-center">
                        {getStockBadge(line.product)}
                      </td>
                      <td className="py-2 px-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {line.product.isONT && (
                            <button
                              type="button"
                              onClick={() => handleOpenSerialEditor(line)}
                              className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#0b3c75] cursor-pointer"
                              title="Cargar Seriales S/N y MAC"
                            >
                              S/N ({line.serials.length})
                            </button>
                          )}
                          {purchaseStatus !== 'cerrada' && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(line.lineId)}
                              className="text-[#b91c1c] hover:bg-red-50 px-1.5 py-0.5 font-bold cursor-pointer"
                              title="Quitar línea"
                            >
                              ✕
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
      </div>

      {/* BARRA INFERIOR DE BOTONES BEVEL (EXACTA SCREENSHOT 4) */}
      <div className="bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!selectedSupplier) {
                setSupplierStepNotice(
                  'Primero debe buscar o registrar el proveedor en el Paso 1 arriba.'
                );
                supplierSearchInputRef.current?.focus();
                return;
              }
              setIsManualPickerOpen(true);
            }}
            className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 font-bold text-slate-900 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#15803d]" />
            <span>Agregar artículo manual</span>
          </button>

          <button
            type="button"
            onClick={handleNewPurchase}
            className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-700" />
            <span>Nueva Compra</span>
          </button>

          <button
            type="button"
            onClick={() => openNewProductModal('', Boolean(selectedSupplier))}
            className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 font-semibold text-[#0b3c75] cursor-pointer"
          >
            <Boxes className="w-3.5 h-3.5 text-[#0b3c75]" />
            <span>Crear Artículo en Catálogo</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClosePurchase}
            disabled={purchaseStatus === 'cerrada'}
            className={`tpv-btn-primary px-3.5 py-1.5 flex items-center gap-1.5 font-bold ${
              purchaseStatus === 'cerrada'
                ? 'opacity-60 cursor-not-allowed'
                : 'cursor-pointer'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {purchaseStatus === 'cerrada' ? 'Compra Cerrada' : 'Cerrar y Guardar Compra'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsPrintAlbaranOpen(true)}
            className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-700" />
            <span>Imprimir Albarán</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHistoryModalOpen(true)}
            className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 font-semibold text-[#0b3c75] cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#0b3c75]" />
            <span>Historial de Compras ({entryMovements.length})</span>
          </button>
        </div>
      </div>

      {/* MODAL: BUSCAR Y AGREGAR ARTÍCULO MANUAL */}
      {isManualPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-3xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Seleccionar Artículo del Catálogo - Redsurca S.A.</span>
              <button
                type="button"
                onClick={() => setIsManualPickerOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={manualSearch}
                  onChange={(e) => setManualSearch(e.target.value)}
                  placeholder="Buscar por SKU, nombre, marca o modelo..."
                  className="w-full bg-white border border-[#94a3b8] pl-8 pr-3 py-1.5 text-xs text-slate-900"
                />
              </div>

              <div className="bg-white border border-[#94a3b8] max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f1f0ea] border-b border-[#cbd5e1] sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5 border-r border-[#cbd5e1]">SKU</th>
                      <th className="py-1.5 px-2.5 border-r border-[#cbd5e1]">Denominación</th>
                      <th className="py-1.5 px-2.5 border-r border-[#cbd5e1] text-right">Stock</th>
                      <th className="py-1.5 px-2.5 border-r border-[#cbd5e1] text-right">P. Costo</th>
                      <th className="py-1.5 px-2.5 text-center">Agregar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    {filteredPickerProducts.map((p) => (
                      <tr key={p.id} className="tpv-row-yellow">
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75]">
                          {p.sku}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb]">
                          <div className="font-semibold">{p.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {p.brand} · {p.model}
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] text-right font-mono">
                          {p.stock} {p.unit}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] text-right font-mono font-bold">
                          ${p.costUnitUSD.toFixed(2)}
                        </td>
                        <td className="py-1.5 px-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              addProductToPurchase(p);
                              setIsManualPickerOpen(false);
                            }}
                            className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            + Incluir
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsManualPickerOpen(false)}
                  className="tpv-btn-bevel px-4 py-1 text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CARGAR SERIALES S/N & MAC PARA LÍNEA ONT */}
      {editingLine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Seriales S/N & MAC — {editingLine.product.name}</span>
              <button
                type="button"
                onClick={() => setSerialEditorLineId(null)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-700">
                Pega o escanea un equipo por línea en formato <code className="font-mono font-bold">SERIAL, MAC</code>:
              </p>
              <textarea
                rows={6}
                value={serialEditorText}
                onChange={(e) => setSerialEditorText(e.target.value)}
                placeholder={'HWTC4857B201, 74:B5:7E:11:B2:01\nHWTC4857B202, 74:B5:7E:11:B2:02'}
                className="w-full bg-white border border-[#94a3b8] p-2.5 font-mono text-xs text-slate-900"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSerialEditorLineId(null)}
                  className="tpv-btn-bevel px-3 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveSerialEditor}
                  className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer"
                >
                  Guardar Seriales
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: HISTORIAL DE COMPRAS & ENTRADAS REGISTRADAS */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-5xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Historial de Compras & Recepciones en Almacén ({entryMovements.length})</span>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-3 space-y-3">
              <div className="bg-white border border-[#94a3b8] max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f1f0ea] border-b border-[#cbd5e1] sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Fecha</th>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Documento / Factura</th>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Proveedor</th>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Artículo</th>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1] text-right">Cantidad</th>
                      <th className="py-2 px-2.5 border-r border-[#cbd5e1]">Seriales</th>
                      <th className="py-2 px-2.5">Responsable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    {entryMovements.map((m) => (
                      <tr key={m.id} className="tpv-row-yellow">
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] font-mono text-[11px] whitespace-nowrap">
                          {new Date(m.date).toLocaleDateString('es-VE')}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75]">
                          {m.invoiceOrDoc}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb]">
                          {m.supplierName || 'Almacén Central'}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb]">
                          <div className="font-semibold">{m.productName}</div>
                          <div className="text-[10px] font-mono text-slate-500">{m.productSku}</div>
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#15803d]">
                          +{m.quantity} {m.unit}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[#e5e7eb] font-mono text-[10px]">
                          {m.selectedSerials && m.selectedSerials.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setInspectedOntProductId(m.productId)}
                              className="text-[#1d4ed8] hover:underline cursor-pointer font-bold"
                            >
                              {m.selectedSerials.length} S/N registrados
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px]">{m.createdBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: IMPRIMIR ALBARÁN DE COMPRA */}
      {isPrintAlbaranOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="bg-white border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden print:border-none print:shadow-none">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold print:hidden">
              <span>Albarán de Compra #{purchaseNumber} - Vista Previa</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="tpv-btn-bevel px-3 py-0.5 text-slate-900 font-bold cursor-pointer"
                >
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintAlbaranOpen(false)}
                  className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4 text-xs text-slate-900">
              <div className="flex justify-between border-b-2 border-slate-900 pb-3">
                <div>
                  <h2 className="text-lg font-black">{storeName.toUpperCase()}</h2>
                  <p className="text-slate-600">Albarán de Recepción de Mercancía / Compra</p>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold">N° COMPRA: {purchaseNumber}</div>
                  <div>FECHA: {purchaseDate}</div>
                  <div>ESTADO: {purchaseStatus === 'cerrada' ? 'CERRADA' : 'EN PROCESO'}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 border border-slate-300">
                <div>
                  <span className="font-bold block text-slate-600">PROVEEDOR:</span>
                  <span className="font-bold">{selectedSupplier?.name || 'No especificado'}</span>
                </div>
                <div>
                  <span className="font-bold block text-slate-600">FACTURA PROVEEDOR:</span>
                  <span className="font-mono font-bold">{invoiceNumber || 'S/N'}</span>
                </div>
              </div>
              <table className="w-full text-left border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-2 border border-slate-300">SKU</th>
                    <th className="p-2 border border-slate-300">Artículo</th>
                    <th className="p-2 border border-slate-300 text-right">Cant.</th>
                    <th className="p-2 border border-slate-300 text-right">Costo $</th>
                    <th className="p-2 border border-slate-300 text-right">Subtotal $</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.lineId}>
                      <td className="p-2 border border-slate-300 font-mono">{l.product.sku}</td>
                      <td className="p-2 border border-slate-300">{l.product.name}</td>
                      <td className="p-2 border border-slate-300 text-right font-mono">{l.purchaseUnits}</td>
                      <td className="p-2 border border-slate-300 text-right font-mono">${l.unitCostUSD.toFixed(2)}</td>
                      <td className="p-2 border border-slate-300 text-right font-mono font-bold">
                        ${(l.purchaseUnits * l.unitCostUSD).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between items-center pt-2 font-mono font-bold text-sm">
                <span>OPERADOR: {currentUser?.name || 'Administrador'}</span>
                <span>TOTAL COMPRA: ${totalAmountUSD.toFixed(2)} USD</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NUEVO ARTÍCULO EN CATÁLOGO */}
      {isNewProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Registrar Nuevo Artículo en Catálogo - Redsurca S.A.</span>
              <button
                type="button"
                onClick={() => setIsNewProductModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveNewCatalogProduct} className="p-4 space-y-3 text-xs">
              {productModalError && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{productModalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Código SKU *</label>
                  <input
                    type="text"
                    autoFocus={!sku}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Ej. ONT-ZTE-F670L"
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-800">Categoría</label>
                    <button
                      type="button"
                      onClick={() => {
                        setNewProdCatName('');
                        setIsAddingProdCat((prev) => !prev);
                      }}
                      className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAddingProdCat ? 'Cerrar' : 'Nueva Categoría'}</span>
                    </button>
                  </div>
                  <select
                    value={category}
                    onChange={(e) => {
                      const c = e.target.value as ProductCategory;
                      setCategory(c);
                      setIsONT(c === 'ONT_CPE');
                    }}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {isAddingProdCat && (
                    <div className="mt-1.5 flex items-center gap-1.5 bg-[#f8f7f2] border border-[#0b3c75] p-1.5 rounded-xs">
                      <input
                        type="text"
                        value={newProdCatName}
                        onChange={(e) => setNewProdCatName(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newProdCatName.trim().length >= 2) {
                              const created = await addCategory(newProdCatName);
                              setCategory(created.id);
                              setIsONT(created.id === 'ONT_CPE');
                              setIsAddingProdCat(false);
                              setNewProdCatName('');
                            }
                          }
                        }}
                        placeholder="Nombre de nueva categoría..."
                        autoFocus
                        className="flex-1 bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (newProdCatName.trim().length < 2) return;
                          const created = await addCategory(newProdCatName);
                          setCategory(created.id);
                          setIsONT(created.id === 'ONT_CPE');
                          setIsAddingProdCat(false);
                          setNewProdCatName('');
                        }}
                        className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Crear
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-800 mb-1">Denominación / Nombre Comercial *</label>
                <input
                  type="text"
                  autoFocus={Boolean(sku)}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. ONT Huawei EG8145X6 Wi-Fi 6 GPON"
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Marca</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Huawei / ZTE / Genérico"
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Modelo</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Estándar"
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unidad</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as Product['unit'])}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  >
                    <option value="unidad">unidad</option>
                    <option value="bobina_1000m">bobina 1000m</option>
                    <option value="bobina_2000m">bobina 2000m</option>
                    <option value="metro">metro</option>
                    <option value="caja">caja</option>
                    <option value="rollo">rollo</option>
                    <option value="kit">kit</option>
                  </select>
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#94a3b8]">
                <label className="flex items-center gap-2 font-bold text-[#0b3c75] cursor-pointer">
                  <input type="checkbox" checked={isONT} onChange={(e) => setIsONT(e.target.checked)} />
                  <span>Controlar por Número de Serie (S/N) y MAC</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Precio Costo ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costUnitUSD}
                    onChange={(e) => setCostUnitUSD(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PVP Venta ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salePriceUSD}
                    onChange={(e) => setSalePriceUSD(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stock Mínimo</label>
                  <input
                    type="number"
                    min="0"
                    value={minStock}
                    onChange={(e) => setMinStock(parseInt(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ubicación</label>
                  <input
                    type="text"
                    value={shelfLocation}
                    onChange={(e) => setShelfLocation(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
              </div>
              {autoAddProductOnCreate && selectedSupplier ? (
                <div className="p-2.5 bg-[#fefdf0] border border-[#cbd5e1] flex items-center justify-between gap-3">
                  <span className="text-slate-700 font-semibold">
                    Al guardar, el artículo se agregará automáticamente a la compra actual:
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="font-bold text-slate-800">Cantidad Compra:</label>
                    <input
                      type="number"
                      min="1"
                      value={newProductPurchaseQty}
                      onChange={(e) => setNewProductPurchaseQty(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-20 bg-[#fefce8] border border-[#64748b] px-2 py-1 text-right font-mono font-bold"
                    />
                  </div>
                </div>
              ) : isONT ? (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Seriales Iniciales (SERIAL,MAC opcional)</label>
                  <textarea
                    rows={3}
                    value={initialSerialsText}
                    onChange={(e) => setInitialSerialsText(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] p-2 font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    min="0"
                    value={initialStock}
                    onChange={(e) => setInitialStock(parseInt(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setIsNewProductModalOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  {autoAddProductOnCreate && selectedSupplier
                    ? 'Guardar e Incluir en Compra'
                    : 'Guardar Artículo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR O EDITAR PROVEEDOR */}
      {isSupplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4" />
                <span>
                  {supplierModalMode === 'create'
                    ? 'Registrar Nuevo Proveedor en el Sistema'
                    : 'Actualizar Datos del Proveedor'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsSupplierModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSupplierModal} className="p-4 space-y-3 text-xs">
              {supplierModalError && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{supplierModalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-800 mb-0.5 uppercase">
                    RIF / Tax ID *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus={!supTaxId}
                    value={supTaxId}
                    onChange={(e) => setSupTaxId(e.target.value.toUpperCase())}
                    placeholder="Ej. J-40519820-3"
                    className="tpv-input-yellow w-full px-2.5 py-1.5 font-mono uppercase rounded-xs focus:outline-hidden focus:border-[#0b3c75]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-800 mb-0.5 uppercase">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="0414-0000000"
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono rounded-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-800 mb-0.5 uppercase">
                  Razón Social / Nombre del Proveedor *
                </label>
                <input
                  type="text"
                  required
                  autoFocus={Boolean(supTaxId)}
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Ej. Distribuidora Fibra Norte C.A."
                  className="tpv-input-yellow w-full px-2.5 py-1.5 font-semibold rounded-xs focus:outline-hidden focus:border-[#0b3c75]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                    Persona de Contacto
                  </label>
                  <input
                    type="text"
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    placeholder="Nombre del vendedor / ejecutivo"
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="ventas@proveedor.com"
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono rounded-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-0.5 uppercase">
                  Dirección Fiscal / Almacén
                </label>
                <input
                  type="text"
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  placeholder="Zona industrial, avenida, ciudad..."
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 rounded-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-700 uppercase">
                    Rubros / Categorías que suministra
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSupCatName('');
                      setIsAddingSupCat((prev) => !prev);
                    }}
                    className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isAddingSupCat ? 'Cerrar' : 'Nueva Categoría'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = supCategories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleToggleSupCategory(cat.id)}
                        className={`px-2 py-1 border text-[11px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-[#0b3c75] text-white border-[#0b3c75]'
                            : 'bg-white text-slate-700 border-[#94a3b8]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
                {isAddingSupCat && (
                  <div className="mt-1.5 flex items-center gap-1.5 bg-[#f8f7f2] border border-[#0b3c75] p-1.5 rounded-xs">
                    <input
                      type="text"
                      value={newSupCatName}
                      onChange={(e) => setNewSupCatName(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newSupCatName.trim().length >= 2) {
                            const created = await addCategory(newSupCatName);
                            setSupCategories((prev) =>
                              prev.includes(created.id) ? prev : [...prev, created.id]
                            );
                            setIsAddingSupCat(false);
                            setNewSupCatName('');
                          }
                        }
                      }}
                      placeholder="Nombre de nueva categoría..."
                      autoFocus
                      className="flex-1 bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (newSupCatName.trim().length < 2) return;
                        const created = await addCategory(newSupCatName);
                        setSupCategories((prev) =>
                          prev.includes(created.id) ? prev : [...prev, created.id]
                        );
                        setIsAddingSupCat(false);
                        setNewSupCatName('');
                      }}
                      className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      Crear
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  {supplierModalMode === 'create'
                    ? 'Guardar y Seleccionar Proveedor'
                    : 'Actualizar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AUDITORÍA DE SERIALES ONT */}
      {inspectedOntProductId && inspectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Seriales S/N & MAC — {inspectedProduct.name}</span>
              <button
                type="button"
                onClick={() => setInspectedOntProductId(null)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-3 space-y-2.5 text-xs">
              <div className="bg-white border border-[#94a3b8] max-h-72 overflow-y-auto divide-y divide-[#e5e7eb]">
                {inspectedSerials.map((s) => (
                  <div key={s.id} className="p-2 flex items-center justify-between">
                    <div>
                      <div className="font-mono font-bold text-slate-900">
                        S/N: {s.serialNumber} <span className="font-normal text-slate-500">MAC: {s.macAddress}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Doc Entrada: {s.entryDocument} {s.exitDocument ? `· Salida: ${s.exitDocument}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold border ${
                          s.status === 'disponible'
                            ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                            : s.status === 'danado_devuelto'
                            ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                            : 'bg-[#fef3c7] text-[#92400e] border-[#fcd34d]'
                        }`}
                      >
                        {s.status === 'disponible'
                          ? 'Disponible'
                          : s.status === 'danado_devuelto'
                          ? 'Dañado / Devuelto'
                          : 'Facturado'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectedOntProductId(null)}
                  className="tpv-btn-bevel px-4 py-1 font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
