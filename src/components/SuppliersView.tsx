import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Eye,
  Package,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { Movement, ProductCategory, Supplier } from '../types/inventory';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

export const SuppliersView: React.FC = () => {
  const {
    suppliers,
    movements,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    deleteMovement,
    clearSupplierMovements,
    categories,
    addCategory,
    getCategoryName,
    globalSearchQuery,
  } = useInventory();

  const [search, setSearch] = useState('');

  useEffect(() => {
    if (globalSearchQuery.trim()) {
      setSearch(globalSearchQuery);
    }
  }, [globalSearchQuery]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [selectedSupplierForMovements, setSelectedSupplierForMovements] = useState<Supplier | null>(null);
  const [supplierToDelete, setSupplierToDelete] = useState<Supplier | null>(null);
  const [confirmClearSupplierMovs, setConfirmClearSupplierMovs] = useState(false);
  const [isClearingSupplierMovs, setIsClearingSupplierMovs] = useState(false);
  const [movementToDelete, setMovementToDelete] = useState<Movement | null>(null);
  const [deletingMovId, setDeletingMovId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedCats, setSelectedCats] = useState<ProductCategory[]>(['ONT_CPE']);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const filteredSuppliers = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return suppliers;

    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.taxId.toLowerCase().includes(term) ||
        s.contactPerson.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term) ||
        s.phone.toLowerCase().includes(term) ||
        s.address.toLowerCase().includes(term) ||
        s.categories.some((cat) => getCategoryName(cat).toLowerCase().includes(term))
    );
  }, [suppliers, search, categories]);

  const kpis = useMemo(() => {
    const entryMovs = movements.filter((m) => m.type === 'ENTRADA');
    const activeSupplierIds = new Set(entryMovs.map((m) => m.supplierId).filter(Boolean));
    const totalUnits = entryMovs.reduce((acc, m) => acc + (m.quantity || 0), 0);
    return {
      totalSuppliers: suppliers.length,
      activeSuppliers: activeSupplierIds.size,
      totalEntries: entryMovs.length,
      totalUnits,
    };
  }, [suppliers, movements]);

  const handleOpenAdd = () => {
    setEditingSupplier(null);
    setName('');
    setTaxId('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setSelectedCats(['ONT_CPE']);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (sup: Supplier) => {
    setEditingSupplier(sup);
    setName(sup.name);
    setTaxId(sup.taxId);
    setContactPerson(sup.contactPerson);
    setPhone(sup.phone);
    setEmail(sup.email);
    setAddress(sup.address);
    setNotes(sup.notes || '');
    setSelectedCats(sup.categories);
    setIsModalOpen(true);
  };

  const toggleCategory = (cat: ProductCategory) => {
    if (selectedCats.includes(cat)) {
      if (selectedCats.length > 1) {
        setSelectedCats(selectedCats.filter((c) => c !== cat));
      }
    } else {
      setSelectedCats([...selectedCats, cat]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingSupplier) {
      updateSupplier({
        ...editingSupplier,
        name: name.trim(),
        taxId: taxId.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
        categories: selectedCats,
      });
    } else {
      addSupplier({
        name: name.trim(),
        taxId: taxId.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
        categories: selectedCats,
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-3 text-slate-900 font-sans">
      {/* CABECERA ESTILO SCREENSHOT 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-[#0b3c75]" />
          <h1 className="text-base font-bold text-slate-900 tracking-tight">
            Directorio de Proveedores & Registro de Compras
          </h1>
          <span className="px-2 py-0.5 text-[11px] font-bold bg-[#f1f0ea] border border-[#94a3b8] text-slate-800">
            {suppliers.length} Proveedores
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="tpv-btn-bevel px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-900 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#15803d]" />
          <span>Registrar Proveedor</span>
        </button>
      </div>

      {/* 4 TARJETAS KPI BLANCAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white border border-[#b6b2a3] px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">Proveedores Registrados</div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{kpis.totalSuppliers}</div>
        </div>
        <div className="bg-white border border-[#b6b2a3] px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">Proveedores con Despachos</div>
          <div className="text-lg font-bold font-mono text-[#15803d] mt-0.5">{kpis.activeSuppliers}</div>
        </div>
        <div className="bg-white border border-[#b6b2a3] px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">Recepciones Registradas</div>
          <div className="text-lg font-bold font-mono text-[#1d4ed8] mt-0.5">{kpis.totalEntries}</div>
        </div>
        <div className="bg-white border border-[#b6b2a3] px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">Unidades Recibidas en Almacén</div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{kpis.totalUnits}</div>
        </div>
      </div>

      {/* BUSCADOR EN FILA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar proveedor por Razón Social, RIF, contacto, correo o línea..."
            className="w-full bg-white border border-[#94a3b8] pl-8 pr-3 py-1 text-xs text-slate-900 rounded-xs"
          />
        </div>
        <div className="text-slate-600 font-mono">
          Mostrando <strong>{filteredSuppliers.length}</strong> de {suppliers.length} proveedores
        </div>
      </div>

      {/* TABLA EN FILAS HACIA ABAJO */}
      <div className="bg-white border border-[#94a3b8] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f1f0ea] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Código</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Proveedor / Razón Social & RIF</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Contacto & Teléfono</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Correo & Dirección</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Líneas Suministradas</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1] text-center">Despachos</th>
                <th className="py-2 px-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No se encontraron proveedores que coincidan con "{search}".
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((sup) => {
                  const supplierMovements = movements.filter((m) => m.supplierId === sup.id);
                  const movementsCount = supplierMovements.length;
                  const totalUnitsSupplied = supplierMovements.reduce((acc, m) => acc + (m.quantity || 0), 0);

                  return (
                    <tr key={sup.id} className="tpv-row-yellow transition-colors">
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75] whitespace-nowrap">
                        {sup.id}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <div className="font-bold text-slate-900">{sup.name}</div>
                        <div className="text-[11px] font-mono text-slate-600">RIF: {sup.taxId}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <div className="font-medium text-slate-800">{sup.contactPerson || 'Sin contacto'}</div>
                        <div className="text-[11px] font-mono text-slate-600 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{sup.phone || '—'}</span>
                        </div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] max-w-xs">
                        <div className="text-[11px] text-slate-700 truncate">{sup.email || 'Sin correo'}</div>
                        <div className="text-[11px] text-slate-500 truncate">{sup.address || 'Almacén Central'}</div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <div className="flex flex-wrap gap-1">
                          {sup.categories.map((c) => (
                            <span
                              key={c}
                              className="text-[10px] px-1.5 py-0.5 bg-white border border-[#cbd5e1] text-slate-700 font-medium"
                            >
                              {getCategoryName(c).split('&')[0]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] text-center font-mono whitespace-nowrap">
                        <span className="font-bold text-[#15803d]">
                          {movementsCount} {movementsCount === 1 ? 'recepción' : 'recepciones'}
                        </span>
                        {movementsCount > 0 && (
                          <div className="text-[10px] text-slate-500">({totalUnitsSupplied} uds.)</div>
                        )}
                      </td>
                      <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedSupplierForMovements(sup)}
                            className="tpv-btn-bevel px-2 py-0.5 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Ver Mercancía</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(sup)}
                            className="tpv-btn-bevel px-2 py-0.5 text-[11px] font-semibold text-slate-800 cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setSupplierToDelete(sup)}
                            className="px-1.5 py-0.5 text-[#b91c1c] hover:bg-red-50 font-bold cursor-pointer"
                            title="Eliminar proveedor"
                          >
                            ✕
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

      {/* MODAL: MERCANCÍA SUMINISTRADA POR EL PROVEEDOR */}
      {selectedSupplierForMovements && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-4xl shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>
                Mercancía & Recepciones — {selectedSupplierForMovements.name} ({selectedSupplierForMovements.taxId})
              </span>
              <button
                type="button"
                onClick={() => setSelectedSupplierForMovements(null)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="bg-white border border-[#94a3b8] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Contacto:</span>
                  <strong>{selectedSupplierForMovements.contactPerson || '—'}</strong> · Tel:{' '}
                  {selectedSupplierForMovements.phone || '—'}
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Dirección:</span>
                  <span>{selectedSupplierForMovements.address || 'Almacén Central'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Despachos:</span>
                    <strong className="font-mono text-[#0b3c75]">
                      {movements.filter((m) => m.supplierId === selectedSupplierForMovements.id).length}
                    </strong>
                  </div>
                  {movements.some((m) => m.supplierId === selectedSupplierForMovements.id) && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearSupplierMovs(true)}
                      className="px-2.5 py-1 text-[11px] font-bold bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-[#991b1b] flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Dejar Recepciones y Seriales en 0</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#94a3b8] max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f1f0ea] border-b border-[#cbd5e1] sticky top-0">
                    <tr>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">Fecha</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">Comprobante</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">Mercancía</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1] text-right">Cantidad</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">Seriales</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">Responsable</th>
                      <th className="py-2 px-3 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    {movements.filter((m) => m.supplierId === selectedSupplierForMovements.id).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No hay recepciones ni seriales registradas para este proveedor.
                        </td>
                      </tr>
                    ) : (
                      movements
                        .filter((m) => m.supplierId === selectedSupplierForMovements.id)
                        .map((m) => (
                          <tr key={m.id} className="tpv-row-yellow">
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb] font-mono text-[11px]">
                              {new Date(m.date).toLocaleDateString('es-VE')}
                            </td>
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75]">
                              {m.invoiceOrDoc}
                            </td>
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb]">
                              <div className="font-bold">{m.productName}</div>
                              <div className="text-[10px] font-mono text-slate-500">{m.productSku}</div>
                            </td>
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb] text-right font-mono font-bold text-[#15803d]">
                              +{m.quantity} {m.unit}
                            </td>
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb] font-mono text-[10px]">
                              {m.selectedSerials && m.selectedSerials.length > 0
                                ? m.selectedSerials.map((s) => s.serialNumber).join(', ')
                                : '—'}
                            </td>
                            <td className="py-1.5 px-3 border-r border-[#e5e7eb] text-[11px]">{m.createdBy}</td>
                            <td className="py-1.5 px-3 text-center">
                              <button
                                type="button"
                                disabled={deletingMovId === m.id}
                                onClick={() => setMovementToDelete(m)}
                                title="Eliminar registro"
                                className="tpv-btn-bevel px-2 py-0.5 text-[10px] text-[#b91c1c] hover:bg-[#fee2e2] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{deletingMovId === m.id ? '...' : 'Eliminar'}</span>
                              </button>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearSupplierMovs(false);
                    setSelectedSupplierForMovements(null);
                  }}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AGREGAR O EDITAR PROVEEDOR */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>{editingSupplier ? 'Editar Proveedor' : 'Registrar Nuevo Proveedor'} - Red Suramerica, C.A. (REDSURCA)</span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Nombre / Razón Social *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">RIF / Identificador *</label>
                  <input
                    type="text"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Persona de Contacto</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">Líneas de Producto / Categorías</label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewCatName('');
                      setIsAddingCat((prev) => !prev);
                    }}
                    className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isAddingCat ? 'Cerrar' : 'Nueva Categoría'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {categories.map((cat) => {
                    const isChecked = selectedCats.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className={`flex items-center gap-2 p-1.5 border cursor-pointer ${
                          isChecked ? 'bg-[#fefce8] border-[#0b3c75] font-bold' : 'bg-white border-[#94a3b8]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCategory(cat.id)}
                        />
                        <span className="truncate">{cat.name.split('&')[0]}</span>
                      </label>
                    );
                  })}
                </div>
                {isAddingCat && (
                  <div className="mt-1.5 flex items-center gap-1.5 bg-[#f8f7f2] border border-[#0b3c75] p-1.5 rounded-xs">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newCatName.trim().length >= 2) {
                            const created = await addCategory(newCatName);
                            setSelectedCats((prev) =>
                              prev.includes(created.id) ? prev : [...prev, created.id]
                            );
                            setIsAddingCat(false);
                            setNewCatName('');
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
                        if (newCatName.trim().length < 2) return;
                        const created = await addCategory(newCatName);
                        setSelectedCats((prev) =>
                          prev.includes(created.id) ? prev : [...prev, created.id]
                        );
                        setIsAddingCat(false);
                        setNewCatName('');
                      }}
                      className="tpv-btn-primary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      Crear
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="block font-bold mb-1">Dirección Comercial</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Observaciones</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  {editingSupplier ? 'Guardar Cambios' : 'Registrar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Doble Confirmación: Eliminar Proveedor */}
      <ConfirmDeleteModal
        isOpen={Boolean(supplierToDelete)}
        title="Eliminar Proveedor"
        warningTitle="Se eliminará este proveedor del directorio"
        description={
          supplierToDelete
            ? `Se eliminará permanentemente el proveedor "${supplierToDelete.name}" (${supplierToDelete.taxId}).`
            : ''
        }
        secondWarningQuestion={
          supplierToDelete
            ? `¿Está seguro de eliminar al proveedor "${supplierToDelete.name}"?`
            : '¿Está seguro de eliminar este proveedor?'
        }
        onCancel={() => setSupplierToDelete(null)}
        onConfirm={() => {
          if (!supplierToDelete) return;
          deleteSupplier(supplierToDelete.id);
          setSupplierToDelete(null);
        }}
      />

      {/* Modal Doble Confirmación: Vaciar Recepciones y Seriales del Proveedor */}
      <ConfirmDeleteModal
        isOpen={Boolean(confirmClearSupplierMovs && selectedSupplierForMovements)}
        title="Vaciar Recepciones del Proveedor"
        warningTitle="Se eliminarán todas las recepciones y seriales de este proveedor"
        description={
          selectedSupplierForMovements ? (
            <>
              Se borrarán todas las recepciones y seriales asociados a{' '}
              <strong>{selectedSupplierForMovements.name}</strong> y quedarán en 0.
            </>
          ) : (
            ''
          )
        }
        secondWarningQuestion={
          selectedSupplierForMovements
            ? `¿Está seguro de eliminar todas las recepciones y seriales de "${selectedSupplierForMovements.name}"?`
            : '¿Está seguro de eliminar todas las recepciones de este proveedor?'
        }
        isLoading={isClearingSupplierMovs}
        loadingLabel="Limpiando..."
        onCancel={() => setConfirmClearSupplierMovs(false)}
        onConfirm={async () => {
          if (!selectedSupplierForMovements) return;
          setIsClearingSupplierMovs(true);
          try {
            await clearSupplierMovements(selectedSupplierForMovements.id);
            setConfirmClearSupplierMovs(false);
          } finally {
            setIsClearingSupplierMovs(false);
          }
        }}
      />

      {/* Modal Doble Confirmación: Eliminar Movimiento Individual */}
      <ConfirmDeleteModal
        isOpen={Boolean(movementToDelete)}
        title="Eliminar Recepción / Movimiento"
        warningTitle="Se eliminará este registro de recepción"
        description={
          movementToDelete ? (
            <>
              Se eliminará el movimiento <strong>{movementToDelete.invoiceOrDoc}</strong> de{' '}
              <strong>{movementToDelete.productName}</strong> (+{movementToDelete.quantity}{' '}
              {movementToDelete.unit}).
            </>
          ) : (
            ''
          )
        }
        secondWarningQuestion={
          movementToDelete
            ? `¿Está seguro de eliminar el movimiento ${movementToDelete.invoiceOrDoc} (${movementToDelete.productName})?`
            : '¿Está seguro de eliminar este movimiento?'
        }
        isLoading={Boolean(movementToDelete && deletingMovId === movementToDelete.id)}
        onCancel={() => setMovementToDelete(null)}
        onConfirm={async () => {
          if (!movementToDelete) return;
          const targetId = movementToDelete.id;
          setDeletingMovId(targetId);
          try {
            await deleteMovement(targetId);
            setMovementToDelete(null);
          } finally {
            setDeletingMovId(null);
          }
        }}
      />
    </div>
  );
};
