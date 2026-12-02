import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Barcode,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  QrCode,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { Product, ProductCategory } from '../types/inventory';

interface InventoryViewProps {
  onOpenEntry: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({ onOpenEntry }) => {
  const {
    products,
    ontUnits,
    movements,
    addProduct,
    updateProduct,
    deleteONTUnit,
    clearProductONTUnitsStock,
    clearAllONTUnitsStock,
    categories,
    addCategory,
    getCategoryName,
    activeTab,
    globalSearchQuery,
    globalSearchIntent,
  } = useInventory();

  const [activeSubTab, setActiveSubTab] = useState<'catalogo' | 'seriales' | 'kardex'>('catalogo');
  const [merchandiseSearch, setMerchandiseSearch] = useState('');

  // Sincronizar búsqueda global desde la barra superior del shell
  useEffect(() => {
    if (activeTab !== 'inventario') return;
    if (globalSearchIntent?.productId) {
      const target = products.find((p) => p.id === globalSearchIntent.productId);
      if (target) {
        setActiveSubTab('catalogo');
        setMerchandiseSearch(target.sku || target.name);
        return;
      }
    }
    if (globalSearchQuery.trim()) {
      setMerchandiseSearch(globalSearchQuery);
    }
  }, [activeTab, globalSearchQuery, globalSearchIntent, products]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ProductCategory | 'ONT_ONLY'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'en_stock' | 'bajo_stock' | 'no_stock'>('ALL');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'ALL' | 'ENTRADA' | 'SALIDA'>('ALL');
  const [selectedOntModelId, setSelectedOntModelId] = useState<string | null>(null);

  // Serial / MAC deletion states
  const [isConfirmClearSerialsOpen, setIsConfirmClearSerialsOpen] = useState(false);
  const [isClearingSerials, setIsClearingSerials] = useState(false);
  const [isConfirmClearModelSerials, setIsConfirmClearModelSerials] = useState(false);
  const [isClearingModelSerials, setIsClearingModelSerials] = useState(false);
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);
  const [deletingUnitId, setDeletingUnitId] = useState<string | null>(null);
  const [serialActionFeedback, setSerialActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Add / Edit Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('ONT_CPE');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [unit, setUnit] = useState<Product['unit']>('unidad');
  const [isONT, setIsONT] = useState(false);
  const [costUnitUSD, setCostUnitUSD] = useState(35);
  const [minStock, setMinStock] = useState(5);
  const [shelfLocation, setShelfLocation] = useState('Estante A-1');
  const [initialStock, setInitialStock] = useState(0);

  // Inline create category states
  const [isAddingCatFilter, setIsAddingCatFilter] = useState(false);
  const [newCatFilterName, setNewCatFilterName] = useState('');
  const [isAddingCatModal, setIsAddingCatModal] = useState(false);
  const [newCatModalName, setNewCatModalName] = useState('');

  const handleClearAllSerials = async () => {
    setIsClearingSerials(true);
    setSerialActionFeedback(null);
    try {
      const removedCount = await clearAllONTUnitsStock();
      setIsConfirmClearSerialsOpen(false);
      setConfirmDeleteUnitId(null);
      setSerialActionFeedback({
        type: 'success',
        text: `Se eliminaron ${removedCount} registros de Seriales (S/N) y MAC. El stock de equipos serializados quedó en 0.`,
      });
    } catch (error) {
      setSerialActionFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? `Error al eliminar seriales: ${error.message}`
            : 'No se pudo completar la eliminación de seriales y MAC en la nube.',
      });
    } finally {
      setIsClearingSerials(false);
    }
  };

  const handleDeleteSingleUnit = async (unitId: string, serialNumber: string) => {
    setDeletingUnitId(unitId);
    setSerialActionFeedback(null);
    try {
      await deleteONTUnit(unitId);
      setConfirmDeleteUnitId(null);
      setSerialActionFeedback({
        type: 'success',
        text: `Serial ${serialNumber} eliminado del almacén y sincronizado en la nube.`,
      });
    } catch (error) {
      setSerialActionFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? `Error al eliminar ${serialNumber}: ${error.message}`
            : `No se pudo eliminar el serial ${serialNumber}.`,
      });
    } finally {
      setDeletingUnitId(null);
    }
  };

  const handleClearModelSerials = async (productId: string, productName: string) => {
    setIsClearingModelSerials(true);
    setSerialActionFeedback(null);
    try {
      const removedCount = await clearProductONTUnitsStock(productId);
      setIsConfirmClearModelSerials(false);
      setConfirmDeleteUnitId(null);
      setSerialActionFeedback({
        type: 'success',
        text: `Se eliminaron ${removedCount} seriales y MAC de "${productName}". Su stock quedó en 0.`,
      });
    } catch (error) {
      setSerialActionFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? `Error al limpiar ${productName}: ${error.message}`
            : `No se pudieron eliminar los seriales de ${productName}.`,
      });
    } finally {
      setIsClearingModelSerials(false);
    }
  };

  const getProductLiveStock = (p: Product) => {
    return p.isONT
      ? ontUnits.filter((u) => u.productId === p.id && u.status === 'disponible').length
      : p.stock;
  };

  const getProductStatus = (p: Product, qty: number): 'en_stock' | 'bajo_stock' | 'no_stock' => {
    if (qty <= 0) return 'no_stock';
    if (qty <= p.minStock) return 'bajo_stock';
    return 'en_stock';
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter === 'ONT_ONLY' && !p.isONT) return false;
      if (
        categoryFilter !== 'ALL' &&
        categoryFilter !== 'ONT_ONLY' &&
        p.category !== categoryFilter
      ) {
        return false;
      }

      const qty = getProductLiveStock(p);
      const st = getProductStatus(p, qty);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;

      const term = merchandiseSearch.toLowerCase().trim();
      if (!term) return true;

      return (
        p.sku.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.model.toLowerCase().includes(term) ||
        getCategoryName(p.category).toLowerCase().includes(term)
      );
    });
  }, [products, ontUnits, categoryFilter, statusFilter, merchandiseSearch, categories]);

  const filteredONTUnits = useMemo(() => {
    const term = merchandiseSearch.toLowerCase().trim();
    return ontUnits.filter((u) => {
      if (!term) return true;
      return (
        u.serialNumber.toLowerCase().includes(term) ||
        u.macAddress.toLowerCase().includes(term) ||
        u.productName.toLowerCase().includes(term) ||
        u.entryDocument.toLowerCase().includes(term) ||
        (u.exitDocument && u.exitDocument.toLowerCase().includes(term)) ||
        (u.recipient && u.recipient.toLowerCase().includes(term))
      );
    });
  }, [ontUnits, merchandiseSearch]);

  const filteredMovements = useMemo(() => {
    const term = merchandiseSearch.toLowerCase().trim();
    return movements.filter((m) => {
      if (movementTypeFilter !== 'ALL' && m.type !== movementTypeFilter) return false;
      if (!term) return true;
      return (
        m.id.toLowerCase().includes(term) ||
        m.invoiceOrDoc.toLowerCase().includes(term) ||
        m.productName.toLowerCase().includes(term) ||
        m.productSku.toLowerCase().includes(term) ||
        (m.supplierName && m.supplierName.toLowerCase().includes(term)) ||
        (m.recipientName && m.recipientName.toLowerCase().includes(term)) ||
        Boolean(
          m.selectedSerials?.some(
            (s) =>
              s.serialNumber.toLowerCase().includes(term) ||
              s.macAddress.toLowerCase().includes(term)
          )
        )
      );
    });
  }, [movements, movementTypeFilter, merchandiseSearch]);

  const inspectedModelONTs = useMemo(() => {
    if (!selectedOntModelId) return [];
    return ontUnits.filter(
      (u) => u.productId === selectedOntModelId && u.status === 'disponible'
    );
  }, [ontUnits, selectedOntModelId]);

  const inspectedProduct = useMemo(
    () => products.find((p) => p.id === selectedOntModelId),
    [products, selectedOntModelId]
  );

  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setSku(prod.sku);
    setName(prod.name);
    setCategory(prod.category);
    setBrand(prod.brand);
    setModel(prod.model);
    setUnit(prod.unit);
    setIsONT(prod.isONT);
    setCostUnitUSD(prod.costUnitUSD);
    setMinStock(prod.minStock);
    setShelfLocation(prod.shelfLocation);
    setInitialStock(prod.stock);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;

    if (editingProduct) {
      updateProduct({
        ...editingProduct,
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        category,
        brand: brand.trim() || 'Genérico',
        model: model.trim() || 'Estándar',
        unit,
        isONT,
        costUnitUSD: Number(costUnitUSD),
        minStock: Number(minStock),
        shelfLocation: shelfLocation.trim() || 'Almacén Central',
        stock: isONT ? editingProduct.stock : Number(initialStock),
      });
    } else {
      addProduct({
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        category,
        brand: brand.trim() || 'Genérico',
        model: model.trim() || 'Estándar',
        unit,
        isONT,
        costUnitUSD: Number(costUnitUSD),
        minStock: Number(minStock),
        shelfLocation: shelfLocation.trim() || 'Almacén Central',
        description: 'Mercancía registrada en almacén',
        initialStock: Number(initialStock),
      });
    }
    setIsProductModalOpen(false);
  };

  return (
    <div className="space-y-3 text-slate-900 font-sans">
      {/* PESTAÑAS INTERNAS & FILTROS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-1">
        {/* Sub-vistas */}
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveSubTab('catalogo')}
            className={`px-3 py-1 font-bold cursor-pointer ${
              activeSubTab === 'catalogo' ? 'tpv-btn-active' : 'tpv-btn-bevel text-slate-700'
            }`}
          >
            Catálogo & Existencias ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('seriales')}
            className={`px-3 py-1 font-bold cursor-pointer ${
              activeSubTab === 'seriales' ? 'tpv-btn-active' : 'tpv-btn-bevel text-slate-700'
            }`}
          >
            Seriales ONT S/N & MAC ({ontUnits.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('kardex')}
            className={`px-3 py-1 font-bold cursor-pointer ${
              activeSubTab === 'kardex' ? 'tpv-btn-active' : 'tpv-btn-bevel text-slate-700'
            }`}
          >
            Kardex Movimientos ({movements.length})
          </button>
        </div>

        {/* Buscador y combos derecha (Screenshot 3) */}
        <div className="flex flex-wrap items-center gap-2 text-xs flex-1 lg:justify-end">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
            <input
              type="text"
              value={merchandiseSearch}
              onChange={(e) => setMerchandiseSearch(e.target.value)}
              placeholder="Buscar por denominación, SKU, marca o serial S/N..."
              className="w-full bg-white border border-[#94a3b8] pl-8 pr-7 py-1 text-xs text-slate-900 rounded-xs"
            />
            {merchandiseSearch && (
              <button
                type="button"
                onClick={() => setMerchandiseSearch('')}
                className="absolute right-2 top-1 text-slate-500 hover:text-slate-900 text-xs font-bold cursor-pointer"
                title="Limpiar búsqueda"
              >
                ✕
              </button>
            )}
          </div>

          {activeSubTab === 'catalogo' && (
            <>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-slate-700 font-semibold">Categoría:</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as any)}
                  className="bg-white border border-[#94a3b8] px-2 py-1 text-xs text-slate-900 rounded-xs"
                >
                  <option value="ALL">Todas</option>
                  <option value="ONT_ONLY">Solo ONTs (S/N)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name.split('&')[0]}
                    </option>
                  ))}
                </select>
                {!isAddingCatFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setNewCatFilterName('');
                      setIsAddingCatFilter(true);
                    }}
                    title="Crear nueva categoría"
                    className="tpv-btn-bevel px-1.5 py-1 text-xs font-bold text-[#0b3c75] flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Nueva</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 bg-white border border-[#0b3c75] px-1.5 py-0.5 rounded-xs">
                    <input
                      type="text"
                      value={newCatFilterName}
                      onChange={(e) => setNewCatFilterName(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newCatFilterName.trim().length >= 2) {
                            const created = await addCategory(newCatFilterName);
                            setCategoryFilter(created.id);
                            setIsAddingCatFilter(false);
                            setNewCatFilterName('');
                          }
                        } else if (e.key === 'Escape') {
                          setIsAddingCatFilter(false);
                        }
                      }}
                      placeholder="Nueva categoría..."
                      autoFocus
                      className="w-32 bg-[#fefce8] border border-[#cbd5e1] px-1.5 py-0.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (newCatFilterName.trim().length < 2) return;
                        const created = await addCategory(newCatFilterName);
                        setCategoryFilter(created.id);
                        setIsAddingCatFilter(false);
                        setNewCatFilterName('');
                      }}
                      className="tpv-btn-primary px-2 py-0.5 text-[11px] font-bold cursor-pointer"
                    >
                      Crear
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingCatFilter(false)}
                      className="text-slate-500 hover:text-red-600 px-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1">
                <span className="text-slate-700 font-semibold">Estado:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="bg-white border border-[#94a3b8] px-2 py-1 text-xs text-slate-900 rounded-xs"
                >
                  <option value="ALL">Todos</option>
                  <option value="en_stock">En stock</option>
                  <option value="bajo_stock">Bajo stock</option>
                  <option value="no_stock">No stock</option>
                </select>
              </div>
            </>
          )}

          {activeSubTab === 'kardex' && (
            <div className="flex items-center gap-1">
              <span className="text-slate-700 font-semibold">Tipo:</span>
              <select
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value as any)}
                className="bg-white border border-[#94a3b8] px-2 py-1 text-xs text-slate-900 rounded-xs"
              >
                <option value="ALL">Entradas y Salidas</option>
                <option value="ENTRADA">Solo Entradas</option>
                <option value="SALIDA">Solo Salidas</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* TABLA 1: CATÁLOGO MAESTRO EN FILAS HACIA ABAJO (EXACTA SCREENSHOT 3) */}
      {activeSubTab === 'catalogo' && (
        <div className="bg-white border border-[#94a3b8] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Código SKU</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Marca / Modelo</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Denominación</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Categoría</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">P. Costo</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">PVP Venta</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">Margen</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">Stock</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">Mínimo</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-center">Estado</th>
                  <th className="py-2 px-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-500">
                      No se encontraron artículos que coincidan con los filtros.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((prod) => {
                    const qty = getProductLiveStock(prod);
                    const status = getProductStatus(prod, qty);
                    const pvp = Number((prod.costUnitUSD * 1.35).toFixed(2));
                    const marginPct = prod.costUnitUSD > 0 ? Math.round(((pvp - prod.costUnitUSD) / prod.costUnitUSD) * 100) : 0;

                    return (
                      <tr key={prod.id} className="tpv-row-yellow transition-colors">
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono font-bold text-slate-900 whitespace-nowrap">
                          {prod.sku}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-[11px] text-slate-600">
                          {prod.brand} · {prod.model}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-semibold text-slate-900">
                          {prod.name}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-slate-700 whitespace-nowrap">
                          {getCategoryName(prod.category).split('&')[0]}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono tabular-nums text-slate-800">
                          ${prod.costUnitUSD.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#1d4ed8] tabular-nums">
                          ${pvp.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#15803d]">
                          +{marginPct}%
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-slate-900 tabular-nums">
                          {qty}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono text-slate-500 tabular-nums">
                          {prod.minStock}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] text-center whitespace-nowrap">
                          {status === 'en_stock' && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-[#dcfce7] border border-[#86efac] text-[#166534] rounded-xs">
                              En stock
                            </span>
                          )}
                          {status === 'bajo_stock' && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-[#fef3c7] border border-[#fcd34d] text-[#92400e] rounded-xs">
                              Bajo stock
                            </span>
                          )}
                          {status === 'no_stock' && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-[#fee2e2] border border-[#fca5a5] text-[#991b1b] rounded-xs">
                              No stock
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={onOpenEntry}
                              className="tpv-btn-bevel px-2 py-0.5 text-[11px] font-bold text-slate-800 cursor-pointer"
                              title="Registrar entrada de stock"
                            >
                              Stock
                            </button>
                            {prod.isONT && (
                              <button
                                type="button"
                                onClick={() => setSelectedOntModelId(prod.id)}
                                className="tpv-btn-bevel px-1.5 py-0.5 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                                title="Ver seriales S/N & MAC"
                              >
                                <Barcode className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(prod)}
                              className="tpv-btn-bevel px-1.5 py-0.5 text-[11px] text-[#1d4ed8] cursor-pointer"
                              title="Editar artículo"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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

      {/* TABLA 2: TRAZABILIDAD DE SERIALES ONT */}
      {activeSubTab === 'seriales' && (
        <div className="space-y-2">
          {/* Barra de Resumen y Eliminación Total de Stock S/N & MAC */}
          <div className="bg-[#f4f3ed] border border-[#94a3b8] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-[#0b3c75]">
                Total Registrados: <span className="font-mono">{ontUnits.length}</span>
              </span>
              <span className="px-2 py-0.5 bg-[#dcfce7] border border-[#86efac] text-[#166534] font-semibold">
                Disponibles:{' '}
                <strong className="font-mono">
                  {ontUnits.filter((u) => u.status === 'disponible').length}
                </strong>
              </span>
              <span className="px-2 py-0.5 bg-[#fef3c7] border border-[#fcd34d] text-[#92400e] font-semibold">
                Facturados:{' '}
                <strong className="font-mono">
                  {ontUnits.filter((u) => u.status === 'instalado_salida').length}
                </strong>
              </span>
              <span className="px-2 py-0.5 bg-[#fee2e2] border border-[#fca5a5] text-[#991b1b] font-semibold">
                Dañados:{' '}
                <strong className="font-mono">
                  {ontUnits.filter((u) => u.status === 'danado_devuelto').length}
                </strong>
              </span>
            </div>

            <button
              type="button"
              disabled={ontUnits.length === 0 || isClearingSerials}
              onClick={() => {
                setSerialActionFeedback(null);
                setIsConfirmClearSerialsOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 border border-[#b91c1c] bg-[#dc2626] hover:bg-[#b91c1c] text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar Todo el Stock de Seriales y MAC</span>
            </button>
          </div>

          {serialActionFeedback && (
            <div
              className={`px-3 py-2 border text-xs font-semibold flex items-center justify-between gap-2 ${
                serialActionFeedback.type === 'success'
                  ? 'bg-[#dcfce7] border-[#86efac] text-[#166534]'
                  : 'bg-[#fee2e2] border-[#fca5a5] text-[#991b1b]'
              }`}
            >
              <div className="flex items-center gap-2">
                {serialActionFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{serialActionFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setSerialActionFeedback(null)}
                className="text-current opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white border border-[#94a3b8] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Serial (S/N)</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Dirección MAC</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Equipo / Modelo</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Estado</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Doc. Entrada</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Doc. Salida</th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1]">Receptor / Cliente</th>
                    <th className="py-2 px-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {filteredONTUnits.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No hay seriales (S/N) ni direcciones MAC registradas en el almacén.
                      </td>
                    </tr>
                  ) : (
                    filteredONTUnits.map((u) => (
                      <tr key={u.id} className="tpv-row-yellow">
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75]">
                          {u.serialNumber}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-slate-700">
                          {u.macAddress}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-semibold">
                          {u.productName}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb]">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold border ${
                              u.status === 'disponible'
                                ? 'bg-[#dcfce7] border-[#86efac] text-[#166534]'
                                : u.status === 'danado_devuelto'
                                ? 'bg-[#fee2e2] border-[#fca5a5] text-[#991b1b]'
                                : 'bg-[#fef3c7] border-[#fcd34d] text-[#92400e]'
                            }`}
                          >
                            {u.status === 'disponible'
                              ? 'Disponible'
                              : u.status === 'danado_devuelto'
                              ? 'Dañado / Devuelto'
                              : 'Facturado / Salida'}
                          </span>
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono">
                          {u.entryDocument}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono">
                          {u.exitDocument || '—'}
                        </td>
                        <td className="py-2 px-3 border-r border-[#e5e7eb]">
                          {u.recipient || '—'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {confirmDeleteUnitId === u.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingUnitId === u.id}
                                onClick={() => handleDeleteSingleUnit(u.id, u.serialNumber)}
                                className="px-2 py-0.5 text-[10px] font-bold bg-[#dc2626] text-white border border-[#991b1b] cursor-pointer disabled:opacity-50"
                              >
                                {deletingUnitId === u.id ? 'Borrando...' : 'Confirmar'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingUnitId === u.id}
                                onClick={() => setConfirmDeleteUnitId(null)}
                                className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUnitId(u.id)}
                              title={`Eliminar S/N ${u.serialNumber}`}
                              className="tpv-btn-bevel px-2 py-0.5 text-[11px] text-[#b91c1c] hover:bg-[#fee2e2] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Eliminar</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TABLA 3: KARDEX DE MOVIMIENTOS */}
      {activeSubTab === 'kardex' && (
        <div className="bg-white border border-[#94a3b8] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Operación</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Fecha / Hora</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Comprobante</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Mercancía</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">Cantidad</th>
                  <th className="py-2 px-3 border-r border-[#cbd5e1]">Proveedor / Receptor</th>
                  <th className="py-2 px-3">Seriales S/N</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {filteredMovements.map((mov) => {
                  const isEntry = mov.type === 'ENTRADA';
                  return (
                    <tr key={mov.id} className="tpv-row-yellow">
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold border ${
                            isEntry
                              ? 'bg-[#dcfce7] border-[#86efac] text-[#166534]'
                              : 'bg-[#dbeafe] border-[#60a5fa] text-[#1d4ed8]'
                          }`}
                        >
                          {isEntry ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                          {mov.type}
                        </span>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-[11px] whitespace-nowrap">
                        {new Date(mov.date).toLocaleDateString('es-VE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75]">
                        {mov.invoiceOrDoc}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <div className="font-semibold">{mov.productName}</div>
                        <div className="text-[10px] font-mono text-slate-500">{mov.productSku}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold">
                        {mov.quantity} {mov.unit}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        {isEntry ? mov.supplierName || 'Proveedor' : mov.recipientName || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono text-[10px]">
                        {mov.selectedSerials && mov.selectedSerials.length > 0
                          ? mov.selectedSerials
                              .map((s) =>
                                s.macAddress && s.macAddress !== 'N/A'
                                  ? `${s.serialNumber} (MAC: ${s.macAddress})`
                                  : s.serialNumber
                              )
                              .join(', ')
                          : 'A granel'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: DETALLE SERIALES DISPONIBLES DE UN MODELO */}
      {selectedOntModelId && inspectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Seriales Disponibles — {inspectedProduct.name} ({inspectedModelONTs.length})</span>
              <button
                type="button"
                onClick={() => {
                  setIsConfirmClearModelSerials(false);
                  setSelectedOntModelId(null);
                }}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Ubicación: <strong>{inspectedProduct.shelfLocation}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {ontUnits.some((u) => u.productId === inspectedProduct.id) &&
                    (!isConfirmClearModelSerials ? (
                      <button
                        type="button"
                        onClick={() => setIsConfirmClearModelSerials(true)}
                        className="px-2.5 py-1 text-[11px] font-bold bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-[#991b1b] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Eliminar Todos los Seriales y MAC de este Equipo</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 bg-[#fef2f2] border border-[#fca5a5] px-2 py-1">
                        <span className="text-[11px] font-bold text-[#991b1b]">
                          ¿Borrar todos ({ontUnits.filter((u) => u.productId === inspectedProduct.id).length})?
                        </span>
                        <button
                          type="button"
                          disabled={isClearingModelSerials}
                          onClick={() =>
                            handleClearModelSerials(inspectedProduct.id, inspectedProduct.name)
                          }
                          className="px-2 py-0.5 text-[10px] font-bold bg-[#dc2626] text-white border border-[#991b1b] cursor-pointer disabled:opacity-50"
                        >
                          {isClearingModelSerials ? 'Borrando...' : 'Sí, Vaciar'}
                        </button>
                        <button
                          type="button"
                          disabled={isClearingModelSerials}
                          onClick={() => setIsConfirmClearModelSerials(false)}
                          className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ))}
                </div>
              </div>
              <div className="bg-white border border-[#94a3b8] divide-y divide-[#e5e7eb] max-h-72 overflow-y-auto">
                {inspectedModelONTs.map((ont) => (
                  <div key={ont.id} className="p-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-[#0b3c75] flex items-center gap-2">
                        <QrCode className="w-3.5 h-3.5" />
                        <span>S/N: {ont.serialNumber}</span>
                        <span className="text-slate-500 font-normal">MAC: {ont.macAddress}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Ingresó: {new Date(ont.entryDate).toLocaleDateString('es-ES')} · Doc: {ont.entryDocument}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-[#dcfce7] border border-[#86efac] text-[#166534]">
                        Disponible
                      </span>
                      <button
                        type="button"
                        disabled={deletingUnitId === ont.id}
                        onClick={() => handleDeleteSingleUnit(ont.id, ont.serialNumber)}
                        title={`Eliminar S/N ${ont.serialNumber}`}
                        className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] text-[#b91c1c] hover:bg-[#fee2e2] cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {inspectedModelONTs.length === 0 && (
                  <div className="p-6 text-center text-slate-500">
                    No hay seriales disponibles para este modelo.
                  </div>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsConfirmClearModelSerials(false);
                    setSelectedOntModelId(null);
                  }}
                  className="tpv-btn-bevel px-4 py-1 font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREAR O EDITAR ARTÍCULO */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>{editingProduct ? 'Editar Artículo' : 'Nuevo Artículo'} - Red Suramerica, C.A. (REDSURCA)</span>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Código SKU *</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Categoría</label>
                    <button
                      type="button"
                      onClick={() => {
                        setNewCatModalName('');
                        setIsAddingCatModal((prev) => !prev);
                      }}
                      className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isAddingCatModal ? 'Cerrar' : 'Nueva Categoría'}</span>
                    </button>
                  </div>
                  <select
                    value={category}
                    onChange={(e) => {
                      const c = e.target.value as ProductCategory;
                      setCategory(c);
                    }}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {isAddingCatModal && (
                    <div className="mt-1.5 flex items-center gap-1.5 bg-[#f8f7f2] border border-[#0b3c75] p-1.5 rounded-xs">
                      <input
                        type="text"
                        value={newCatModalName}
                        onChange={(e) => setNewCatModalName(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newCatModalName.trim().length >= 2) {
                              const created = await addCategory(newCatModalName);
                              setCategory(created.id);
                              setIsAddingCatModal(false);
                              setNewCatModalName('');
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
                          if (newCatModalName.trim().length < 2) return;
                          const created = await addCategory(newCatModalName);
                          setCategory(created.id);
                          setIsAddingCatModal(false);
                          setNewCatModalName('');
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
                <label className="block font-bold mb-1">Denominación Comercial *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Marca</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Modelo</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unidad</label>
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
              <div className="p-2.5 bg-white border border-[#94a3b8] space-y-1.5">
                <div className="font-bold text-[#0b3c75] text-xs">
                  ¿Este producto tiene Serial (S/N) y MAC?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsONT(false)}
                    className={`px-2.5 py-1.5 border text-left text-xs font-bold cursor-pointer flex items-center gap-2 ${
                      !isONT
                        ? 'bg-[#dcfce7] border-[#15803d] text-[#166534]'
                        : 'bg-[#f8fafc] border-[#cbd5e1] text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input type="radio" checked={!isONT} readOnly className="pointer-events-none" />
                    <span>No (Sin Serial ni MAC — por cantidad)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsONT(true)}
                    className={`px-2.5 py-1.5 border text-left text-xs font-bold cursor-pointer flex items-center gap-2 ${
                      isONT
                        ? 'bg-[#dbeafe] border-[#0b3c75] text-[#0b3c75]'
                        : 'bg-[#f8fafc] border-[#cbd5e1] text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input type="radio" checked={isONT} readOnly className="pointer-events-none" />
                    <span>Sí (Solicitar Serial S/N y MAC)</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">P. Costo ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={costUnitUSD}
                    onChange={(e) => setCostUnitUSD(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Stock Mínimo</label>
                  <input
                    type="number"
                    value={minStock}
                    onChange={(e) => setMinStock(parseInt(e.target.value) || 0)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Ubicación</label>
                  <input
                    type="text"
                    value={shelfLocation}
                    onChange={(e) => setShelfLocation(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
              </div>
              {!isONT && (
                <div>
                  <label className="block font-bold mb-1">Stock Físico ({unit})</label>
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
                  onClick={() => setIsProductModalOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  {editingProduct ? 'Guardar Cambios' : 'Registrar Artículo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: CONFIRMAR ELIMINACIÓN TOTAL DE SERIALES Y MAC */}
      {isConfirmClearSerialsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-md shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#fde047]" />
                Confirmar Eliminación de Stock S/N y MAC
              </span>
              <button
                type="button"
                disabled={isClearingSerials}
                onClick={() => setIsConfirmClearSerialsOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-900">
              <div className="bg-[#fef2f2] border border-[#fca5a5] p-3 text-[#7f1d1d] space-y-1.5">
                <p className="font-bold text-sm">
                  ¿Eliminar todo el stock de Seriales (S/N) y Direcciones MAC?
                </p>
                <p>
                  Se eliminarán permanentemente <strong>{ontUnits.length} registros</strong> de
                  unidades serializadas tanto en este equipo como en la nube.
                </p>
                <p>
                  El stock de todos los artículos con control S/N &amp; MAC (ONT / CPE / Equipos)
                  quedará en <strong>0</strong>. Los demás módulos (Ventas, Cuadre de Caja,
                  Proveedores y Catálogo) no se modificarán.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  disabled={isClearingSerials}
                  onClick={() => setIsConfirmClearSerialsOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isClearingSerials}
                  onClick={handleClearAllSerials}
                  className="px-4 py-1.5 font-bold bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-[#991b1b] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isClearingSerials ? 'Eliminando...' : 'Sí, Eliminar Todo el Stock'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
