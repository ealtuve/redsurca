import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  MapPin,
  Phone,
  Plus,
  Printer,
  Router,
  Search,
  Share2,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { getFieldPortalDirectUrl } from '../hooks/usePWAInstall';
import {
  InstallationOrder,
  InstallationOrderItem,
  InstallationOrderStatus,
  SaleInvoice,
  Technician,
} from '../types/inventory';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

const STATUS_BADGES: Record<
  InstallationOrderStatus,
  { label: string; className: string }
> = {
  PROGRAMADA: {
    label: 'PROGRAMADA',
    className: 'bg-[#e8eef7] text-[#0b3c75] border-[#93c5fd]',
  },
  EN_CAMPO: {
    label: 'EN CAMPO (SALIDA)',
    className: 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]',
  },
  REPROGRAMADA: {
    label: 'REPROGRAMADA',
    className: 'bg-[#ffedd5] text-[#9a3412] border-[#fdba74]',
  },
  INSTALADA: {
    label: 'INSTALADA',
    className: 'bg-[#dcfce7] text-[#166534] border-[#86efac]',
  },
  ANULADA: {
    label: 'ANULADA',
    className: 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]',
  },
};

export const InstalacionesView: React.FC = () => {
  const {
    sales,
    customers,
    operatorUsers,
    installationOrders,
    createInstallationOrder,
    updateInstallationOrder,
    deleteInstallationOrder,
    technicians,
    saveTechnician,
    deleteTechnician,
    setActiveTab,
    currentUser,
    activeTab,
    globalSearchQuery,
    globalSearchIntent,
  } = useInventory();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Consulta de Cliente / Factura
  const [lookupQuery, setLookupQuery] = useState<string>('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  // Datos de la nueva orden de instalación
  const [technicianName, setTechnicianName] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(todayStr);
  const [initialStatus, setInitialStatus] = useState<'PROGRAMADA' | 'EN_CAMPO'>('EN_CAMPO');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Feedback
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Historial y filtros
  const [ordersFilterStatus, setOrdersFilterStatus] = useState<'TODAS' | InstallationOrderStatus>('TODAS');
  const [ordersSearch, setOrdersSearch] = useState<string>('');

  // Sincronizar búsqueda global desde la barra superior del shell
  useEffect(() => {
    if (activeTab !== 'instalaciones') return;
    if (globalSearchIntent?.customerId) {
      const target = customers.find((c) => c.id === globalSearchIntent.customerId);
      if (target) {
        const q = target.name || target.idDoc || '';
        setLookupQuery(q);
        setOrdersSearch(q);
        return;
      }
    }
    if (globalSearchQuery.trim()) {
      setLookupQuery(globalSearchQuery);
      setOrdersSearch(globalSearchQuery);
    }
  }, [activeTab, globalSearchQuery, globalSearchIntent, customers]);

  // Modales (Editar / Reprogramar, Imprimir, Anular/Eliminar)
  const [editingOrder, setEditingOrder] = useState<InstallationOrder | null>(null);
  const [editTechName, setEditTechName] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editStatus, setEditStatus] = useState<InstallationOrderStatus>('PROGRAMADA');
  const [editNotes, setEditNotes] = useState<string>('');
  const [isUpdatingOrder, setIsUpdatingOrder] = useState<boolean>(false);

  const [printOrder, setPrintOrder] = useState<InstallationOrder | null>(null);
  const [orderToCancelOrDelete, setOrderToCancelOrDelete] = useState<InstallationOrder | null>(null);
  const [orderToDeleteFinal, setOrderToDeleteFinal] = useState<InstallationOrder | null>(null);
  const [showFieldAppLinkModal, setShowFieldAppLinkModal] = useState<boolean>(false);
  const [copiedFieldUrl, setCopiedFieldUrl] = useState<boolean>(false);
  const fieldDirectUrl = useMemo(() => getFieldPortalDirectUrl(), []);
  const [isProcessingDelete, setIsProcessingDelete] = useState<boolean>(false);

  // Gestión / Registro de Técnicos Instaladores
  const [isTechManagerOpen, setIsTechManagerOpen] = useState<boolean>(false);
  const [techReturnTarget, setTechReturnTarget] = useState<'new' | 'edit' | null>(null);
  const [editingTech, setEditingTech] = useState<Technician | null>(null);
  const [techFormName, setTechFormName] = useState<string>('');
  const [techFormIdDoc, setTechFormIdDoc] = useState<string>('');
  const [techFormPhone, setTechFormPhone] = useState<string>('');
  const [techFormSpecialty, setTechFormSpecialty] = useState<string>('');
  const [techFormActive, setTechFormActive] = useState<boolean>(true);
  const [techFormError, setTechFormError] = useState<string | null>(null);
  const [isSavingTech, setIsSavingTech] = useState<boolean>(false);
  const [techToDelete, setTechToDelete] = useState<Technician | null>(null);

  // Lista combinada de Técnicos Instaladores activos (Directorio de Técnicos + Operadores con rol 'tecnico')
  const registeredTechnicians = useMemo(() => {
    const activeEntries: Array<{ id: string; name: string; subtitle?: string }> = [];
    const seenNames = new Set<string>();

    for (const t of technicians) {
      if (!t.active) continue;
      const key = t.name.trim().toLowerCase();
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      activeEntries.push({
        id: t.id,
        name: t.name,
        subtitle: [t.specialty, t.phone].filter(Boolean).join(' · ') || undefined,
      });
    }

    for (const op of operatorUsers) {
      if (op.role !== 'tecnico') continue;
      const key = op.name.trim().toLowerCase();
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      activeEntries.push({
        id: `OP-${op.id}`,
        name: op.name,
        subtitle: 'Usuario Técnico',
      });
    }

    return activeEntries.sort((a, b) => a.name.localeCompare(b.name));
  }, [technicians, operatorUsers]);

  // Facturas activas (PAGADA) únicamente
  const activeInvoices = useMemo(
    () => sales.filter((s) => s.status !== 'ANULADA'),
    [sales]
  );

  // Mapa rápido de ítems de factura ya despachados en una orden NO ANULADA
  const dispatchedItemMap = useMemo(() => {
    const map = new Map<string, InstallationOrder>();
    for (const ord of installationOrders) {
      if (ord.status === 'ANULADA') continue;
      for (const it of ord.items) {
        map.set(`${ord.invoiceId}::${it.saleItemId}`, ord);
      }
    }
    return map;
  }, [installationOrders]);

  // Helper de búsqueda normalizada (ignora tildes, guiones, puntos y soporta varias palabras)
  const matchesQueryTokens = (rawQuery: string, fields: (string | undefined)[]): boolean => {
    const normQuery = rawQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    if (!normQuery) return true;

    const tokens = normQuery.split(' ').filter(Boolean);
    const haystack = fields
      .filter(Boolean)
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const compactHaystack = haystack.replace(/[^a-z0-9]/g, '');

    return tokens.every((tok) => {
      if (haystack.includes(tok)) return true;
      const compactTok = tok.replace(/[^a-z0-9]/g, '');
      return compactTok ? compactHaystack.includes(compactTok) : false;
    });
  };

  // Facturas filtradas por búsqueda de cliente (nombre, cédula, teléfono, contrato) o N° de factura
  const matchingInvoices = useMemo(() => {
    const q = lookupQuery.trim();
    if (!q) return activeInvoices.slice(0, 20);
    return activeInvoices.filter((inv) => {
      const itemsTxt = (inv.items || [])
        .map(
          (it) =>
            `${it.productName} ${it.sku} ${it.brand} ${it.model} ${(it.selectedSerials || [])
              .map((s) => `${s.serialNumber} ${s.macAddress}`)
              .join(' ')}`
        )
        .join(' ');

      return matchesQueryTokens(q, [
        inv.customer?.name,
        inv.customer?.idDoc,
        inv.customer?.phone,
        inv.customer?.contractNumber,
        inv.customer?.address,
        inv.invoiceNumber,
        itemsTxt,
      ]);
    });
  }, [activeInvoices, lookupQuery]);

  // Detecta si la búsqueda coincide con un cliente registrado pero NO tiene facturas activas
  const unbilledMatchedCustomer = useMemo(() => {
    const q = lookupQuery.trim();
    if (!q || matchingInvoices.length > 0) return null;
    return (
      customers.find((c) =>
        matchesQueryTokens(q, [c.name, c.idDoc, c.phone, c.contractNumber, c.address])
      ) || null
    );
  }, [customers, lookupQuery, matchingInvoices.length]);

  const selectedInvoice = useMemo(
    () => activeInvoices.find((inv) => inv.id === selectedInvoiceId) || null,
    [activeInvoices, selectedInvoiceId]
  );

  const handleSelectInvoice = (inv: SaleInvoice) => {
    setSelectedInvoiceId(inv.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    // Pre-select billed items that haven't been dispatched yet
    const availableIds = (inv.items || [])
      .filter((it) => !dispatchedItemMap.has(`${inv.id}::${it.id}`))
      .map((it) => it.id);
    setSelectedItemIds(availableIds);

    if (inv.customer?.address) {
      setOrderNotes(`Dirección de instalación: ${inv.customer.address}`);
    } else {
      setOrderNotes('');
    }
  };

  const toggleItemSelection = (saleItemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(saleItemId)
        ? prev.filter((id) => id !== saleItemId)
        : [...prev, saleItemId]
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedInvoice) {
      setErrorMsg(
        'Debe consultar y seleccionar una factura activa con equipos facturados para emitir la orden de instalación.'
      );
      return;
    }

    const itemsToDispatch: InstallationOrderItem[] = (selectedInvoice.items || [])
      .filter(
        (it) =>
          selectedItemIds.includes(it.id) &&
          !dispatchedItemMap.has(`${selectedInvoice.id}::${it.id}`)
      )
      .map((it) => ({
        saleItemId: it.id,
        productId: it.productId,
        productName: it.productName,
        sku: it.sku,
        brand: it.brand,
        model: it.model,
        isONT: it.isONT,
        quantity: it.quantity,
        unit: it.unit,
        ...(it.selectedSerials && it.selectedSerials.length > 0
          ? { selectedSerials: it.selectedSerials }
          : {}),
      }));

    if (itemsToDispatch.length === 0) {
      setErrorMsg(
        'Seleccione al menos un equipo facturado disponible para darle salida al técnico.'
      );
      return;
    }

    if (technicianName.trim().length < 2) {
      setErrorMsg('Debe seleccionar un técnico instalador de la lista (o registrar uno nuevo).');
      return;
    }

    if (!scheduledDate) {
      setErrorMsg('Debe seleccionar la fecha de instalación.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createInstallationOrder({
        invoice: selectedInvoice,
        items: itemsToDispatch,
        technicianName: technicianName.trim(),
        scheduledDate,
        status: initialStatus,
        notes: orderNotes.trim() || undefined,
      });

      setSuccessMsg(
        `Orden de Instalación ${created.orderNumber} emitida para ${created.customer.name} (Factura ${created.invoiceNumber}) — Técnico: ${created.technicianName}, Fecha: ${created.scheduledDate}.`
      );
      setPrintOrder(created);
      setSelectedItemIds([]);
      setTechnicianName('');
      setOrderNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- MODIFICAR / REPROGRAMAR ORDEN ---
  const handleOpenEditOrder = (ord: InstallationOrder) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingOrder(ord);
    setEditTechName(ord.technicianName);
    setEditDate(ord.scheduledDate);
    setEditStatus(ord.status);
    setEditNotes(ord.notes || '');
  };

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || isUpdatingOrder) return;
    setErrorMsg(null);

    if (editTechName.trim().length < 2) {
      setErrorMsg('Ingrese un nombre de técnico válido.');
      return;
    }
    if (!editDate) {
      setErrorMsg('Seleccione la nueva fecha de instalación.');
      return;
    }

    const dateWasChanged = editDate !== editingOrder.scheduledDate;
    const nextStatus =
      dateWasChanged && editStatus === editingOrder.status && editingOrder.status !== 'INSTALADA'
        ? 'REPROGRAMADA'
        : editStatus;

    setIsUpdatingOrder(true);
    try {
      const updated = await updateInstallationOrder(editingOrder.id, {
        technicianName: editTechName.trim(),
        scheduledDate: editDate,
        status: nextStatus,
        notes: editNotes,
      });
      setEditingOrder(null);
      setSuccessMsg(
        `Orden ${updated.orderNumber} actualizada: Técnico "${updated.technicianName}" · Fecha de instalación: ${updated.scheduledDate} (${updated.status}).`
      );
    } catch (err: any) {
      setErrorMsg(`No se pudo actualizar la orden: ${err?.message || String(err)}`);
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  const handleMarkInstalled = async (ord: InstallationOrder) => {
    setErrorMsg(null);
    try {
      const updated = await updateInstallationOrder(ord.id, {
        status: 'INSTALADA',
      });
      setSuccessMsg(`Orden ${updated.orderNumber} marcada como INSTALADA.`);
    } catch (err: any) {
      setErrorMsg(`Error al actualizar estado: ${err?.message || String(err)}`);
    }
  };

  const handleConfirmCancelOrder = async (
    mode: 'annul' | 'delete',
    overrideOrder?: InstallationOrder
  ) => {
    const targetOrder = overrideOrder || orderToCancelOrDelete;
    if (!targetOrder || isProcessingDelete) return;
    setIsProcessingDelete(true);
    setErrorMsg(null);
    try {
      if (mode === 'annul') {
        await updateInstallationOrder(targetOrder.id, {
          status: 'ANULADA',
        });
        setSuccessMsg(
          `Orden ${targetOrder.orderNumber} anulada. Los equipos facturados vuelven a estar disponibles para nueva orden.`
        );
      } else {
        await deleteInstallationOrder(targetOrder.id);
        setSuccessMsg(`Orden ${targetOrder.orderNumber} eliminada del historial.`);
      }
      setOrderToCancelOrDelete(null);
      setOrderToDeleteFinal(null);
    } catch (err: any) {
      setErrorMsg(`No se pudo completar la acción: ${err?.message || String(err)}`);
    } finally {
      setIsProcessingDelete(false);
    }
  };

  // --- GESTIÓN DE TÉCNICOS INSTALADORES ---
  const openTechManager = (returnTo: 'new' | 'edit' | null = null) => {
    setTechReturnTarget(returnTo);
    setEditingTech(null);
    setTechFormName('');
    setTechFormIdDoc('');
    setTechFormPhone('');
    setTechFormSpecialty('');
    setTechFormActive(true);
    setTechFormError(null);
    setTechToDelete(null);
    setIsTechManagerOpen(true);
  };

  const handleEditTechnicianRow = (tech: Technician) => {
    setEditingTech(tech);
    setTechFormName(tech.name);
    setTechFormIdDoc(tech.idDoc || '');
    setTechFormPhone(tech.phone || '');
    setTechFormSpecialty(tech.specialty || '');
    setTechFormActive(tech.active);
    setTechFormError(null);
    setTechToDelete(null);
  };

  const handleSaveTechnicianForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingTech) return;
    setTechFormError(null);

    if (techFormName.trim().length < 2) {
      setTechFormError('Debe ingresar el nombre completo del técnico (mínimo 2 caracteres).');
      return;
    }

    setIsSavingTech(true);
    try {
      const saved = await saveTechnician(
        {
          name: techFormName.trim(),
          idDoc: techFormIdDoc.trim(),
          phone: techFormPhone.trim(),
          specialty: techFormSpecialty.trim(),
          active: techFormActive,
        },
        editingTech?.id
      );

      if (techReturnTarget === 'new' && saved.active) {
        setTechnicianName(saved.name);
        setIsTechManagerOpen(false);
        setTechReturnTarget(null);
      } else if (techReturnTarget === 'edit' && saved.active) {
        setEditTechName(saved.name);
        setIsTechManagerOpen(false);
        setTechReturnTarget(null);
      } else {
        setEditingTech(null);
        setTechFormName('');
        setTechFormIdDoc('');
        setTechFormPhone('');
        setTechFormSpecialty('');
        setTechFormActive(true);
      }

      setSuccessMsg(
        editingTech
          ? `Técnico "${saved.name}" actualizado correctamente.`
          : `Técnico "${saved.name}" registrado en la lista de instaladores.`
      );
    } catch (err: any) {
      setTechFormError(err?.message || String(err));
    } finally {
      setIsSavingTech(false);
    }
  };

  const handleToggleTechnicianActive = async (tech: Technician) => {
    setTechFormError(null);
    try {
      await saveTechnician(
        {
          name: tech.name,
          idDoc: tech.idDoc,
          phone: tech.phone,
          specialty: tech.specialty,
          active: !tech.active,
        },
        tech.id
      );
    } catch (err: any) {
      setTechFormError(err?.message || String(err));
    }
  };

  const handleConfirmDeleteTechnician = async (tech: Technician) => {
    try {
      await deleteTechnician(tech.id);
      if (editingTech?.id === tech.id) {
        setEditingTech(null);
        setTechFormName('');
        setTechFormIdDoc('');
        setTechFormPhone('');
        setTechFormSpecialty('');
        setTechFormActive(true);
      }
      setTechToDelete(null);
    } catch (err: any) {
      setTechFormError(err?.message || String(err));
    }
  };

  // --- HISTORIAL FILTRADO ---
  const filteredOrders = useMemo(() => {
    const q = ordersSearch.trim();
    return installationOrders.filter((ord) => {
      if (ordersFilterStatus !== 'TODAS' && ord.status !== ordersFilterStatus) {
        return false;
      }
      if (!q) return true;
      const itemsText = ord.items
        .map(
          (it) =>
            `${it.productName} ${it.sku} ${(it.selectedSerials || [])
              .map((s) => `${s.serialNumber} ${s.macAddress}`)
              .join(' ')}`
        )
        .join(' ');
      return matchesQueryTokens(q, [
        ord.orderNumber,
        ord.invoiceNumber,
        ord.customer?.name,
        ord.customer?.idDoc,
        ord.customer?.phone,
        ord.customer?.address,
        ord.technicianName,
        ord.scheduledDate,
        ord.assignedIp,
        ord.napBoxNumber,
        itemsText,
      ]);
    });
  }, [installationOrders, ordersFilterStatus, ordersSearch]);

  const kpiCounts = useMemo(() => {
    let activeCount = 0;
    let rescheduledCount = 0;
    let installedCount = 0;
    for (const o of installationOrders) {
      if (o.status === 'PROGRAMADA' || o.status === 'EN_CAMPO') activeCount++;
      else if (o.status === 'REPROGRAMADA') rescheduledCount++;
      else if (o.status === 'INSTALADA') installedCount++;
    }
    const invoicesPendingDispatch = activeInvoices.filter((inv) =>
      (inv.items || []).some((it) => !dispatchedItemMap.has(`${inv.id}::${it.id}`))
    ).length;

    return {
      activeCount,
      rescheduledCount,
      installedCount,
      invoicesPendingDispatch,
    };
  }, [installationOrders, activeInvoices, dispatchedItemMap]);

  const handleExportCSV = () => {
    const esc = (v: string) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const headers = [
      'N° Orden',
      'N° Factura',
      'Cliente',
      'Cédula/RIF',
      'Teléfono',
      'Técnico',
      'Fecha Instalación',
      'Fecha Original',
      'Estado',
      'Equipos y Seriales',
      'Observaciones',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.invoiceNumber,
      o.customer?.name || '',
      o.customer?.idDoc || '',
      o.customer?.phone || '',
      o.technicianName,
      o.scheduledDate,
      o.originalScheduledDate || o.scheduledDate,
      o.status,
      o.items
        .map(
          (it) =>
            `${it.quantity}x ${it.productName}${
              it.selectedSerials && it.selectedSerials.length > 0
                ? ` [${it.selectedSerials.map((s) => s.serialNumber).join(', ')}]`
                : ''
            }`
        )
        .join(' | '),
      o.notes || '',
    ]);
    const content = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `ordenes_instalacion_${todayStr}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const canGoToSales =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'cajero' ||
    currentUser?.role === 'almacen';

  return (
    <div className="space-y-3 font-sans text-slate-900">
      {/* 1. CABECERA DEL MÓDULO */}
      <div className="bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="w-5 h-5 text-[#0b3c75]" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900">
                Órdenes de Instalación &amp; Salida de Equipos Facturados (ONT / ONU / Router)
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#fefce8] text-[#0b3c75] border border-[#94a3b8]">
                Requisito Obligatorio: Equipo Facturado
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Consulte el cliente y seleccione su factura pagada para dar salida al equipo con el técnico y fecha de instalación (modificable si se reprograma para otro día).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <button
            type="button"
            onClick={() => setShowFieldAppLinkModal(true)}
            className="tpv-btn-bevel px-3 py-1 font-sans font-bold text-[#0b3c75] flex items-center gap-1.5 cursor-pointer"
            title="Obtener enlace directo para instalar el módulo de técnico en el teléfono"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#15803d]" />
            <span>Enlace App Técnico</span>
          </button>
          <button
            type="button"
            onClick={() => openTechManager(null)}
            className="tpv-btn-primary px-3 py-1 font-sans font-bold flex items-center gap-1.5 cursor-pointer"
            title="Registrar, modificar o ver técnicos instaladores"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Técnicos Instaladores ({registeredTechnicians.length})</span>
          </button>
          <span className="px-2 py-1 bg-white border border-[#94a3b8]">
            Por Despachar: <strong className="text-[#0b3c75]">{kpiCounts.invoicesPendingDispatch} fact.</strong>
          </span>
          <span className="px-2 py-1 bg-[#fef9c3] border border-[#fde047] text-[#854d0e]">
            En Ruta / Prog.: <strong>{kpiCounts.activeCount}</strong>
          </span>
          <span className="px-2 py-1 bg-[#ffedd5] border border-[#fdba74] text-[#9a3412]">
            Reprogramadas: <strong>{kpiCounts.rescheduledCount}</strong>
          </span>
          <span className="px-2 py-1 bg-[#dcfce7] border border-[#86efac] text-[#166534]">
            Instaladas: <strong>{kpiCounts.installedCount}</strong>
          </span>
        </div>
      </div>

      {/* MODAL ENLACE DIRECTO APP MÓVIL TÉCNICO DE CAMPO */}
      {showFieldAppLinkModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#ece9d8] border-2 border-[#0b3c75] shadow-2xl overflow-hidden text-slate-900">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>Enlace Directo · App Móvil Técnico en Campo (REDSURCA)</span>
              </span>
              <button
                type="button"
                onClick={() => setShowFieldAppLinkModal(false)}
                className="px-1.5 py-0.5 hover:bg-white/20 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Envía este enlace directo al teléfono del técnico. Al abrirlo, podrá{' '}
                <strong>instalar la app en su pantalla de inicio</strong> y entrar directamente al
                módulo exclusivo de <strong>Instalaciones en Campo</strong>.
              </p>

              <div className="bg-white border border-[#94a3b8] p-2.5 space-y-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Enlace directo para instalar en el teléfono:
                </div>
                <div className="font-mono text-[11px] font-bold text-[#0b3c75] break-all select-all bg-[#f8fafc] p-2 border border-[#cbd5e1]">
                  {fieldDirectUrl}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(fieldDirectUrl).catch(() => {});
                      setCopiedFieldUrl(true);
                      window.setTimeout(() => setCopiedFieldUrl(false), 2500);
                    }}
                    className="tpv-btn-primary px-3 py-1.5 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedFieldUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>¡Enlace Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Enlace</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `REDSURCA - App Técnico de Campo\n\nAbre este enlace en tu teléfono e instala la app en tu pantalla de inicio:\n${fieldDirectUrl}\n\nUsuario: tecnico\nClave: tecnico123`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 font-bold bg-[#16a34a] text-white border border-[#15803d] hover:bg-[#15803d] flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Enviar por WhatsApp</span>
                  </a>

                  <a
                    href={fieldDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tpv-btn-bevel px-3 py-1.5 font-bold text-slate-800 flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Probar Enlace</span>
                  </a>
                </div>
              </div>

              <div className="bg-[#fefce8] border border-[#eab308] p-2.5 text-[11px] text-slate-800 space-y-1">
                <div className="font-bold text-[#854d0e]">
                  Credenciales del Técnico en Campo:
                </div>
                <div className="font-mono">
                  Usuario: <strong>tecnico</strong> · Contraseña: <strong>tecnico123</strong>
                </div>
                <div className="text-slate-600 pt-1">
                  • <strong>Android (Chrome):</strong> Abrir enlace → tocar el botón «Instalar» o menú ⋮ → <em>Instalar aplicación</em>.<br />
                  • <strong>iPhone (Safari):</strong> Abrir enlace → botón <em>Compartir</em> → <em>Añadir a pantalla de inicio</em>.
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowFieldAppLinkModal(false)}
                  className="tpv-btn-bevel px-4 py-1.5 font-bold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK */}
      {successMsg && (
        <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between text-xs text-[#166534]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="font-bold px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {errorMsg && !editingOrder && (
        <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] flex items-center justify-between text-xs text-[#991b1b]">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* 2. FLUJO DE CONSULTA DE CLIENTE Y EMISIÓN DE ORDEN DE INSTALACIÓN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* PANEL IZQUIERDO: CONSULTA DE CLIENTE Y FACTURAS PAGADAS */}
        <div className="lg:col-span-5 bg-[#ece9d8] border border-[#94a3b8] p-3 space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#c8c3b4] pb-1.5">
            <span className="text-xs font-bold text-[#0b3c75] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              1. Consultar Cliente &amp; Facturas Pagadas
            </span>
            <span className="text-[10px] font-mono text-slate-600">
              {activeInvoices.length} Facturas Activas
            </span>
          </div>

          <div className="relative flex items-center bg-white border border-[#94a3b8] px-2 py-1.5">
            <Search className="w-3.5 h-3.5 text-slate-500 mr-1.5 shrink-0" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Buscar cliente (Nombre, Cédula, Teléfono), Factura FAC o Serial..."
              className="w-full text-xs text-slate-900 outline-none bg-transparent"
            />
            {lookupQuery && (
              <button
                type="button"
                onClick={() => setLookupQuery('')}
                className="text-slate-400 hover:text-slate-700 ml-1 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* ALERTA ESTRICTA SI EL CLIENTE NO TIENE EQUIPOS FACTURADOS */}
          {unbilledMatchedCustomer && (
            <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] text-xs text-[#991b1b] space-y-1.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    El cliente {unbilledMatchedCustomer.name} ({unbilledMatchedCustomer.idDoc}) NO tiene facturas pagadas registradas.
                  </p>
                  <p className="text-[11px]">
                    Solo se puede crear una Orden de Instalación si el equipo (ONT / ONU / Router) ha sido previamente facturado.
                  </p>
                </div>
              </div>
              {canGoToSales && (
                <button
                  type="button"
                  onClick={() => setActiveTab('ventas')}
                  className="tpv-btn-primary px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  Ir a Facturar Equipo en Ventas (F2)
                </button>
              )}
            </div>
          )}

          {!unbilledMatchedCustomer && lookupQuery.trim() && matchingInvoices.length === 0 && (
            <div className="p-2.5 bg-[#fef9c3] border border-[#ca8a04] text-xs text-[#854d0e]">
              <p className="font-bold">No se encontraron facturas activas que coincidan con &ldquo;{lookupQuery.trim()}&rdquo;.</p>
              <p className="text-[11px]">
                Verifique que el equipo (ONT / ONU / Router) ya esté facturado en Ventas (TPV).
              </p>
            </div>
          )}

          {/* LISTA DE FACTURAS ENCONTRADAS PARA SELECCIONAR */}
          <div className="bg-white border border-[#94a3b8] max-h-[380px] overflow-y-auto divide-y divide-[#e5e7eb]">
            {matchingInvoices.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                No hay facturas pagadas registradas todavía. Facture primero el equipo (ONT / ONU / Router) en el módulo de Ventas.
              </div>
            ) : (
              matchingInvoices.map((inv) => {
                const isSel = selectedInvoice?.id === inv.id;
                const totalItems = (inv.items || []).length;
                const dispatchedCount = (inv.items || []).filter((it) =>
                  dispatchedItemMap.has(`${inv.id}::${it.id}`)
                ).length;
                const allDispatched = totalItems > 0 && dispatchedCount === totalItems;

                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => handleSelectInvoice(inv)}
                    className={`w-full text-left px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                      isSel ? 'bg-[#dbeafe] border-l-4 border-[#0b3c75]' : 'hover:bg-[#fefce8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0b3c75]">
                        {inv.invoiceNumber}
                      </span>
                      {allDispatched ? (
                        <span className="px-1.5 py-0.2 text-[10px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac]">
                          Despachada
                        </span>
                      ) : dispatchedCount > 0 ? (
                        <span className="px-1.5 py-0.2 text-[10px] font-bold bg-[#fef9c3] text-[#854d0e] border border-[#fde047]">
                          Parcial ({dispatchedCount}/{totalItems})
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 text-[10px] font-bold bg-[#e8eef7] text-[#0b3c75] border border-[#93c5fd]">
                          Lista para Salida
                        </span>
                      )}
                    </div>

                    <div className="font-bold text-slate-900 mt-0.5 truncate">
                      {inv.customer?.name || 'Cliente'}
                    </div>
                    <div className="flex flex-wrap gap-x-2 text-[10px] text-slate-600 font-mono">
                      <span>{inv.customer?.idDoc}</span>
                      {inv.customer?.phone && <span>· {inv.customer.phone}</span>}
                      <span>· {inv.date.slice(0, 10)}</span>
                    </div>
                    <div className="text-[11px] text-slate-700 mt-1 truncate">
                      Equipos: {(inv.items || []).map((it) => `${it.quantity}x ${it.productName}`).join(', ')}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* PANEL DERECHO: SELECCIONAR EQUIPO FACTURADO + TÉCNICO + FECHA DE INSTALACIÓN */}
        <form
          onSubmit={handleCreateOrder}
          className="lg:col-span-7 bg-[#ece9d8] border border-[#94a3b8] p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#c8c3b4] pb-1.5">
            <div>
              <h2 className="text-sm font-bold text-[#0b3c75] flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4" />
                2. Seleccionar Equipos Facturados &amp; Asignar Técnico / Fecha
              </h2>
              <p className="text-[11px] text-slate-600">
                Solo los equipos contenidos en la factura seleccionada pueden recibir salida para instalación.
              </p>
            </div>
            {selectedInvoice && (
              <span className="px-2 py-0.5 bg-[#fefce8] border border-[#0b3c75] font-mono text-xs font-bold text-[#0b3c75]">
                Factura: {selectedInvoice.invoiceNumber}
              </span>
            )}
          </div>

          {!selectedInvoice ? (
            <div className="p-8 bg-white border border-[#94a3b8] text-center space-y-2 text-xs text-slate-600">
              <FileText className="w-7 h-7 text-[#0b3c75] mx-auto opacity-75" />
              <p className="font-bold text-slate-800">
                Consulte y seleccione una factura del cliente en el panel izquierdo
              </p>
              <p>
                Una vez seleccionada la factura, aquí aparecerán los equipos ONT / ONU / Router facturados listos para asignarles técnico y fecha de instalación.
              </p>
            </div>
          ) : (
            <>
              {/* DATOS DEL CLIENTE DE LA FACTURA */}
              <div className="p-2.5 bg-white border border-[#94a3b8] grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#0b3c75] shrink-0" />
                  <span>
                    <strong>Cliente:</strong> {selectedInvoice.customer.name} ({selectedInvoice.customer.idDoc})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                  <span>
                    <strong>Tel:</strong> {selectedInvoice.customer.phone || '—'}
                  </span>
                </div>
                <div className="sm:col-span-2 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>Dirección:</strong> {selectedInvoice.customer.address || 'Sin dirección en factura'}
                  </span>
                </div>
              </div>

              {/* EQUIPOS FACTURADOS PARA DAR SALIDA */}
              <div className="tpv-groupbox pt-3 pb-2.5 px-3 space-y-2">
                <span className="tpv-groupbox-title">
                  Equipos Facturados en {selectedInvoice.invoiceNumber}
                </span>

                <div className="space-y-1.5">
                  {(selectedInvoice.items || []).map((item) => {
                    const existingOrder = dispatchedItemMap.get(
                      `${selectedInvoice.id}::${item.id}`
                    );
                    const isChecked = selectedItemIds.includes(item.id);
                    const isDisabled = Boolean(existingOrder);

                    return (
                      <label
                        key={item.id}
                        className={`flex items-start justify-between gap-2 p-2 border text-xs ${
                          isDisabled
                            ? 'bg-[#f1f5f9] border-[#cbd5e1] opacity-80 cursor-not-allowed'
                            : isChecked
                            ? 'bg-[#eff6ff] border-[#0b3c75] cursor-pointer'
                            : 'bg-white border-[#94a3b8] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            disabled={isDisabled}
                            checked={!isDisabled && isChecked}
                            onChange={() => toggleItemSelection(item.id)}
                            className="mt-0.5 w-4 h-4 accent-[#0b3c75]"
                          />
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <Router className="w-3.5 h-3.5 text-[#0b3c75]" />
                              <span>
                                {item.quantity} {item.unit} · {item.productName}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-600">
                              SKU: {item.sku} · {item.brand} {item.model}
                            </div>
                            {item.selectedSerials && item.selectedSerials.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {item.selectedSerials.map((sn, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 bg-[#fefce8] border border-[#cbd5e1] font-mono text-[10px]"
                                  >
                                    S/N: <strong>{sn.serialNumber}</strong> · MAC: {sn.macAddress}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {existingOrder ? (
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac]">
                              Ya en {existingOrder.orderNumber}
                            </span>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Téc: {existingOrder.technicianName}
                            </div>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-[#e8eef7] text-[#0b3c75] border border-[#93c5fd] shrink-0">
                            Facturado / Listo
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* DATOS DE INSTALACIÓN: TÉCNICO Y FECHA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[11px] font-bold text-slate-800">
                      Técnico que Instala <span className="text-red-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => openTechManager('new')}
                      className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Registrar Técnico</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      required
                      value={technicianName}
                      onChange={(e) => setTechnicianName(e.target.value)}
                      className="flex-1 bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                    >
                      <option value="">— Seleccione un Técnico de la lista —</option>
                      {registeredTechnicians.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name}{t.subtitle ? ` (${t.subtitle})` : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openTechManager('new')}
                      title="Registrar nuevo técnico o administrar lista"
                      className="tpv-btn-bevel px-2.5 py-1.5 text-xs font-bold text-[#0b3c75] shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Nuevo</span>
                    </button>
                  </div>
                  {registeredTechnicians.length === 0 && (
                    <p className="text-[11px] text-[#9a3412] font-semibold mt-1">
                      No hay técnicos registrados todavía. Haz clic en{' '}
                      <button
                        type="button"
                        onClick={() => openTechManager('new')}
                        className="underline font-bold text-[#0b3c75] cursor-pointer"
                      >
                        Registrar Técnico
                      </button>{' '}
                      para agregarlos a la lista.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                    Fecha de Instalación <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 text-xs font-mono font-bold text-[#0b3c75]"
                  />
                  <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                    <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                      <input
                        type="radio"
                        name="initStatus"
                        checked={initialStatus === 'EN_CAMPO'}
                        onChange={() => setInitialStatus('EN_CAMPO')}
                        className="accent-[#0b3c75]"
                      />
                      <span>En Campo (Salida Inmediata)</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                      <input
                        type="radio"
                        name="initStatus"
                        checked={initialStatus === 'PROGRAMADA'}
                        onChange={() => setInitialStatus('PROGRAMADA')}
                        className="accent-[#0b3c75]"
                      />
                      <span>Programada</span>
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                    Dirección exacta / Observaciones de Instalación
                  </label>
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Sector, punto de referencia, caja NAP asignada o notas técnicas..."
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || selectedItemIds.length === 0}
                  className="tpv-btn-primary px-5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>
                    {isSubmitting
                      ? 'Emitiendo Orden...'
                      : 'Emitir Orden de Instalación y Dar Salida'}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* 3. LISTADO DE ÓRDENES DE INSTALACIÓN (CON MODIFICACIÓN DE TÉCNICO Y FECHA) */}
      <div className="bg-white border border-[#94a3b8] overflow-hidden">
        <div className="bg-[#f1f0ea] px-3 py-2 border-b border-[#cbd5e1] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#0b3c75] uppercase">
              Órdenes de Instalación Emitidas ({filteredOrders.length})
            </span>

            <select
              value={ordersFilterStatus}
              onChange={(e) => setOrdersFilterStatus(e.target.value as any)}
              className="bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-semibold"
            >
              <option value="TODAS">Todos los Estados</option>
              <option value="EN_CAMPO">En Campo (Salida)</option>
              <option value="PROGRAMADA">Programadas</option>
              <option value="REPROGRAMADA">Reprogramadas</option>
              <option value="INSTALADA">Instaladas</option>
              <option value="ANULADA">Anuladas</option>
            </select>

            <input
              type="text"
              value={ordersSearch}
              onChange={(e) => setOrdersSearch(e.target.value)}
              placeholder="Filtrar por orden, factura, cliente, técnico o serial..."
              className="bg-white border border-[#94a3b8] px-2.5 py-1 text-xs min-w-[230px]"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredOrders.length === 0}
            className="tpv-btn-bevel px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#15803d]" />
            <span>Exportar CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#ece9d8] border-b border-[#94a3b8]">
                <th className="py-2 px-3">Orden / Factura</th>
                <th className="py-2 px-3">Cliente &amp; Contacto</th>
                <th className="py-2 px-3">Equipos Facturados (ONT / ONU / Router)</th>
                <th className="py-2 px-3">Técnico Asignado</th>
                <th className="py-2 px-3">Fecha Instalación</th>
                <th className="py-2 px-3">Estado</th>
                <th className="py-2 px-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No hay órdenes de instalación registradas con este filtro.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const badge = STATUS_BADGES[ord.status] || STATUS_BADGES.PROGRAMADA;
                  return (
                    <tr key={ord.id} className="tpv-row-yellow align-top">
                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        <div className="font-bold text-[#0b3c75]">{ord.orderNumber}</div>
                        <div className="text-[11px] text-slate-600">Fact: {ord.invoiceNumber}</div>
                      </td>

                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900">{ord.customer?.name}</div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {ord.customer?.idDoc} {ord.customer?.phone ? `· ${ord.customer.phone}` : ''}
                        </div>
                        {ord.notes && (
                          <div className="text-[11px] text-slate-600 mt-0.5 italic">
                            {ord.notes}
                          </div>
                        )}
                        {(ord.assignedIp ||
                          ord.opticalPowerDbi ||
                          ord.temperatureC ||
                          ord.napBoxNumber ||
                          ord.fieldObservation) && (
                          <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-mono">
                            {ord.assignedIp && (
                              <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                                IP: {ord.assignedIp}
                              </span>
                            )}
                            {ord.opticalPowerDbi && (
                              <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                                Pot: {ord.opticalPowerDbi}
                                {ord.opticalPowerDbi.toLowerCase().includes('db') ? '' : ' dBi'}
                              </span>
                            )}
                            {ord.temperatureC && (
                              <span className="px-1.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                                Temp: {ord.temperatureC}
                                {ord.temperatureC.includes('°') ? '' : ' °C'}
                              </span>
                            )}
                            {ord.napBoxNumber && (
                              <span className="px-1.5 py-0.5 bg-[#e0f2fe] text-[#0369a1] border border-[#93c5fd] font-bold">
                                NAP: {ord.napBoxNumber}
                              </span>
                            )}
                            {ord.fieldObservation && (
                              <div className="w-full font-sans text-[11px] text-slate-700 mt-0.5">
                                <strong>Obs. campo:</strong> {ord.fieldObservation}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-2 px-3 space-y-1">
                        {ord.items.map((it, i) => (
                          <div key={i} className="text-[11px]">
                            <div className="font-semibold text-slate-900">
                              {it.quantity}x {it.productName}
                            </div>
                            {it.selectedSerials && it.selectedSerials.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {it.selectedSerials.map((sn, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1 py-0.2 bg-[#f8fafc] border border-[#cbd5e1] font-mono text-[10px]"
                                  >
                                    S/N: {sn.serialNumber} · MAC: {sn.macAddress}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </td>

                      <td className="py-2 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {ord.technicianName}
                      </td>

                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        <div className="font-bold text-[#0b3c75] flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>{ord.scheduledDate}</span>
                        </div>
                        {ord.originalScheduledDate &&
                          ord.originalScheduledDate !== ord.scheduledDate && (
                            <div className="text-[10px] text-[#9a3412]">
                              Original: {ord.originalScheduledDate}
                            </div>
                          )}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] font-bold border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1">
                          {ord.status !== 'ANULADA' && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditOrder(ord)}
                              title="Modificar técnico, fecha de instalación o estado"
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Modificar Fecha / Téc.</span>
                            </button>
                          )}

                          {(ord.status === 'PROGRAMADA' ||
                            ord.status === 'EN_CAMPO' ||
                            ord.status === 'REPROGRAMADA') && (
                            <button
                              type="button"
                              onClick={() => handleMarkInstalled(ord)}
                              title="Marcar instalación completada"
                              className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-[#15803d] cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3 inline mr-0.5" />
                              Instalada
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setPrintOrder(ord)}
                            title="Imprimir orden de instalación"
                            className="tpv-btn-bevel px-2 py-1 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setOrderToCancelOrDelete(ord)}
                            title="Anular o eliminar orden"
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

      {/* MODAL: MODIFICAR TÉCNICO Y/O FECHA DE INSTALACIÓN (REPROGRAMAR) */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <form
            onSubmit={handleSaveEditOrder}
            className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-lg shadow-2xl overflow-hidden"
          >
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold text-white">
              <span>
                Modificar / Reprogramar Instalación — {editingOrder.orderNumber}
              </span>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="p-2 bg-white border border-[#94a3b8] text-[11px] space-y-0.5">
                <p>
                  <strong>Cliente:</strong> {editingOrder.customer.name} ({editingOrder.customer.idDoc})
                </p>
                <p>
                  <strong>Factura:</strong> {editingOrder.invoiceNumber} ·{' '}
                  <strong>Fecha previa:</strong> {editingOrder.scheduledDate}
                </p>
              </div>

              {errorMsg && (
                <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold">
                  {errorMsg}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <label className="text-[11px] font-bold">
                    Técnico Asignado <span className="text-red-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => openTechManager('edit')}
                    className="text-[11px] font-bold text-[#0b3c75] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Registrar Técnico</span>
                  </button>
                </div>
                <select
                  required
                  value={editTechName}
                  onChange={(e) => setEditTechName(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-semibold text-slate-900"
                >
                  <option value="">— Seleccione un Técnico —</option>
                  {editTechName &&
                    !registeredTechnicians.some(
                      (t) => t.name.toLowerCase() === editTechName.trim().toLowerCase()
                    ) && (
                      <option value={editTechName}>
                        {editTechName} (Asignado actualmente)
                      </option>
                    )}
                  {registeredTechnicians.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}{t.subtitle ? ` (${t.subtitle})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Nueva Fecha de Instalación <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono font-bold text-[#0b3c75]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-0.5">
                    Estado de la Orden
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as InstallationOrderStatus)
                    }
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1.5 font-semibold"
                  >
                    <option value="PROGRAMADA">PROGRAMADA</option>
                    <option value="EN_CAMPO">EN CAMPO (SALIDA)</option>
                    <option value="REPROGRAMADA">REPROGRAMADA (OTRO DÍA)</option>
                    <option value="INSTALADA">INSTALADA</option>
                    <option value="ANULADA">ANULADA</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-0.5">
                  Motivo del cambio / Observaciones
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ej. Reprogramada por lluvia / cliente ausente / corrección de técnico..."
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingOrder}
                  className="tpv-btn-primary px-5 py-1.5 font-bold cursor-pointer"
                >
                  {isUpdatingOrder ? 'Guardando...' : 'Guardar Modificación'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: IMPRESIÓN DE ORDEN DE INSTALACIÓN */}
      {printOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 print:bg-white print:p-0">
          <div className="bg-white border-2 border-[#0b3c75] w-full max-w-2xl shadow-2xl print:border-0 print:shadow-none">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs text-white print:hidden">
              <span className="font-bold">
                Orden de Salida e Instalación — {printOrder.orderNumber}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-2.5 py-1 bg-[#1d6ec2] border border-sky-300/60 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintOrder(null)}
                  className="w-6 h-5 bg-[#e0522b] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-900">
              <div className="border-b border-slate-300 pb-2.5 flex justify-between items-start">
                <div>
                  <p className="font-bold text-sm">RED SURAMERICA, C.A. (REDSURCA)</p>
                  <p className="text-[11px] text-slate-600">
                    Orden de Despacho de Equipo Facturado &amp; Instalación Técnica
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-sm text-[#0b3c75]">{printOrder.orderNumber}</p>
                  <p className="text-[11px]">Factura Ref: {printOrder.invoiceNumber}</p>
                  <p className="text-[11px]">Estado: {printOrder.status}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border border-slate-300 p-2.5 text-[11px]">
                <div>
                  <p><strong>Cliente:</strong> {printOrder.customer.name}</p>
                  <p><strong>Cédula / RIF:</strong> {printOrder.customer.idDoc}</p>
                  <p><strong>Teléfono:</strong> {printOrder.customer.phone || '—'}</p>
                  <p><strong>Dirección:</strong> {printOrder.customer.address || '—'}</p>
                </div>
                <div className="font-mono">
                  <p><strong>Técnico:</strong> {printOrder.technicianName}</p>
                  <p><strong>Fecha Instalación:</strong> {printOrder.scheduledDate}</p>
                  {printOrder.originalScheduledDate && (
                    <p><strong>Fecha Original:</strong> {printOrder.originalScheduledDate}</p>
                  )}
                  <p><strong>Emitida por:</strong> {printOrder.createdBy}</p>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1 text-left">Cant.</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Equipo / Producto</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Serial (S/N) &amp; MAC</th>
                  </tr>
                </thead>
                <tbody>
                  {printOrder.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="border border-slate-300 px-2 py-1 font-mono">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 font-bold">
                        {it.productName} ({it.sku})
                      </td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">
                        {it.selectedSerials && it.selectedSerials.length > 0
                          ? it.selectedSerials
                              .map((s) => `S/N: ${s.serialNumber} / MAC: ${s.macAddress}`)
                              .join(' | ')
                          : 'Equipo sin serial individual'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {printOrder.notes && (
                <p className="text-[11px] bg-slate-50 border border-slate-200 p-2">
                  <strong>Observaciones:</strong> {printOrder.notes}
                </p>
              )}

              <div className="grid grid-cols-3 gap-4 pt-6 text-center text-[10px]">
                <div className="border-t border-slate-400 pt-1">Entregado por (Almacén)</div>
                <div className="border-t border-slate-400 pt-1">
                  Recibido por Técnico ({printOrder.technicianName})
                </div>
                <div className="border-t border-slate-400 pt-1">Conforme Cliente</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ANULAR O ELIMINAR ORDEN */}
      {orderToCancelOrDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-md p-4 space-y-3 text-xs">
            <div className="flex items-start gap-2 text-[#991b1b]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold text-sm">
                  ¿Desea anular o eliminar la orden {orderToCancelOrDelete.orderNumber}?
                </p>
                <p className="text-[11px] text-slate-700 mt-1">
                  Si selecciona <strong>Anular Orden</strong>, se conserva en el historial pero los equipos de la factura {orderToCancelOrDelete.invoiceNumber} quedan libres para emitir una nueva orden.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isProcessingDelete}
                onClick={() => setOrderToCancelOrDelete(null)}
                className="tpv-btn-bevel px-3 py-1.5 font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              {orderToCancelOrDelete.status !== 'ANULADA' && (
                <button
                  type="button"
                  disabled={isProcessingDelete}
                  onClick={() => handleConfirmCancelOrder('annul')}
                  className="tpv-btn-primary px-3 py-1.5 font-bold cursor-pointer"
                >
                  Anular Orden
                </button>
              )}
              <button
                type="button"
                disabled={isProcessingDelete}
                onClick={() => {
                  const target = orderToCancelOrDelete;
                  setOrderToCancelOrDelete(null);
                  setOrderToDeleteFinal(target);
                }}
                className="px-3 py-1.5 bg-[#dc2626] text-white font-bold cursor-pointer"
              >
                Eliminar Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRO Y GESTIÓN DE TÉCNICOS INSTALADORES */}
      {isTechManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 overflow-y-auto">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-3xl shadow-2xl overflow-hidden my-4">
            <div className="tpv-titlebar px-3 py-2 flex items-center justify-between text-xs font-bold text-white">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>Registro y Lista de Técnicos Instaladores</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsTechManagerOpen(false);
                  setTechReturnTarget(null);
                }}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <form
                onSubmit={handleSaveTechnicianForm}
                className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5 bg-[#f8f7f2]"
              >
                <span className="tpv-groupbox-title">
                  {editingTech
                    ? `Modificar Técnico: ${editingTech.name}`
                    : 'Registrar Nuevo Técnico Instalador'}
                </span>

                {techFormError && (
                  <div className="p-2 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{techFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                      Nombre Completo del Técnico <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      autoFocus
                      value={techFormName}
                      onChange={(e) => setTechFormName(e.target.value)}
                      placeholder="Ej. Carlos Mendoza"
                      className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                      Cédula / ID
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={techFormIdDoc}
                      onChange={(e) => setTechFormIdDoc(e.target.value.toUpperCase())}
                      placeholder="V-00000000"
                      className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                      Teléfono
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={techFormPhone}
                      onChange={(e) => setTechFormPhone(e.target.value)}
                      placeholder="0414-0000000"
                      className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                      Especialidad / Cuadrilla
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={techFormSpecialty}
                      onChange={(e) => setTechFormSpecialty(e.target.value)}
                      placeholder="Ej. Fibra Óptica FTTH / Cuadrilla 1 / Radioenlace"
                      className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={techFormActive}
                        onChange={(e) => setTechFormActive(e.target.checked)}
                        className="accent-[#0b3c75]"
                      />
                      <span>Técnico Activo para Instalaciones</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      {editingTech && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTech(null);
                            setTechFormName('');
                            setTechFormIdDoc('');
                            setTechFormPhone('');
                            setTechFormSpecialty('');
                            setTechFormActive(true);
                            setTechFormError(null);
                          }}
                          className="tpv-btn-bevel px-3 py-1.5 font-semibold cursor-pointer"
                        >
                          Cancelar Edición
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={isSavingTech}
                        className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isSavingTech
                          ? 'Guardando...'
                          : editingTech
                          ? 'Guardar Cambios'
                          : techReturnTarget
                          ? 'Guardar y Seleccionar'
                          : 'Registrar Técnico'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* TABLA DE TÉCNICOS REGISTRADOS */}
              <div className="bg-white border border-[#94a3b8] overflow-hidden">
                <div className="bg-[#f1f0ea] px-3 py-1.5 border-b border-[#cbd5e1] flex items-center justify-between">
                  <span className="font-bold text-[#0b3c75]">
                    Técnicos Registrados en el Sistema ({technicians.length})
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Todos los técnicos activos aparecen automáticamente en la lista al asignar una instalación.
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#ece9d8] border-b border-[#94a3b8] sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2.5">Nombre Completo</th>
                        <th className="py-1.5 px-2.5">Cédula</th>
                        <th className="py-1.5 px-2.5">Teléfono</th>
                        <th className="py-1.5 px-2.5">Especialidad / Cuadrilla</th>
                        <th className="py-1.5 px-2.5 text-center">Estado</th>
                        <th className="py-1.5 px-2.5 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {technicians.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500">
                            No hay técnicos registrados todavía. Completa el formulario superior para agregar el primero.
                          </td>
                        </tr>
                      ) : (
                        technicians.map((tech) => (
                          <tr key={tech.id} className="tpv-row-yellow">
                            <td className="py-1.5 px-2.5 font-bold text-slate-900">
                              {tech.name}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-700">
                              {tech.idDoc || '—'}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-700">
                              {tech.phone || '—'}
                            </td>
                            <td className="py-1.5 px-2.5 text-slate-700">
                              {tech.specialty || 'Instalador General'}
                            </td>
                            <td className="py-1.5 px-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleTechnicianActive(tech)}
                                className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                                  tech.active
                                    ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}
                                title="Clic para activar o desactivar"
                              >
                                {tech.active ? 'ACTIVO' : 'INACTIVO'}
                              </button>
                            </td>
                            <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {techReturnTarget && tech.active && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (techReturnTarget === 'new') {
                                        setTechnicianName(tech.name);
                                      } else {
                                        setEditTechName(tech.name);
                                      }
                                      setIsTechManagerOpen(false);
                                      setTechReturnTarget(null);
                                    }}
                                    className="tpv-btn-primary px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                                  >
                                    Seleccionar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleEditTechnicianRow(tech)}
                                  className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#0b3c75] cursor-pointer"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTechToDelete(tech)}
                                  className="tpv-btn-bevel px-1.5 py-0.5 text-[10px] font-bold text-[#b91c1c] cursor-pointer"
                                  title="Eliminar técnico"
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

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsTechManagerOpen(false);
                    setTechReturnTarget(null);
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

      {/* Modal Doble Confirmación: Eliminar Orden Definitivamente */}
      <ConfirmDeleteModal
        isOpen={Boolean(orderToDeleteFinal)}
        title="Eliminar Orden de Instalación"
        warningTitle="Se eliminará permanentemente esta orden del historial"
        description={
          orderToDeleteFinal ? (
            <>
              Se eliminará de forma permanente la orden{' '}
              <strong className="font-mono">{orderToDeleteFinal.orderNumber}</strong> (Factura{' '}
              <strong className="font-mono">{orderToDeleteFinal.invoiceNumber}</strong>).
            </>
          ) : (
            ''
          )
        }
        secondWarningQuestion={
          orderToDeleteFinal
            ? `¿Está seguro de eliminar definitivamente la orden ${orderToDeleteFinal.orderNumber}?`
            : '¿Está seguro de eliminar esta orden?'
        }
        finalConfirmLabel="Sí, Estoy Seguro — Eliminar Orden"
        isLoading={isProcessingDelete}
        onCancel={() => setOrderToDeleteFinal(null)}
        onConfirm={async () => {
          if (!orderToDeleteFinal) return;
          await handleConfirmCancelOrder('delete', orderToDeleteFinal);
        }}
      />

      {/* Modal Doble Confirmación: Eliminar Técnico */}
      <ConfirmDeleteModal
        isOpen={Boolean(techToDelete)}
        title="Eliminar Técnico Instalador"
        warningTitle="Se eliminará este técnico del directorio"
        description={
          techToDelete
            ? `Se eliminará permanentemente al técnico "${techToDelete.name}" del registro de instaladores.`
            : ''
        }
        secondWarningQuestion={
          techToDelete
            ? `¿Está seguro de eliminar al técnico "${techToDelete.name}"?`
            : '¿Está seguro de eliminar este técnico?'
        }
        onCancel={() => setTechToDelete(null)}
        onConfirm={async () => {
          if (!techToDelete) return;
          await handleConfirmDeleteTechnician(techToDelete);
        }}
      />
    </div>
  );
};
