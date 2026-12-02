import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  Gauge,
  Globe,
  HardDrive,
  LogOut,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Thermometer,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  InstallationOrder,
  InstallationOrderItem,
  InstallationOrderStatus,
} from '../types/inventory';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

type MobileFilterTab = 'PENDIENTES' | 'INSTALADAS' | 'TODAS';

interface FieldDraft {
  assignedIp: string;
  opticalPowerDbi: string;
  temperatureC: string;
  napBoxNumber: string;
  fieldObservation: string;
}

interface ResolvedClientInfo {
  clientKey: string;
  name: string;
  idDoc: string;
  phone: string;
  address: string;
}

interface ClientInstallationGroup {
  groupId: string;
  client: ResolvedClientInfo;
  orders: InstallationOrder[];
  primaryOrder: InstallationOrder;
  orderNumbers: string[];
  scheduledDate: string;
  status: InstallationOrderStatus;
  isInstalled: boolean;
  items: InstallationOrderItem[];
  notesList: string[];
  assignedIp: string;
  opticalPowerDbi: string;
  temperatureC: string;
  napBoxNumber: string;
  fieldObservation: string;
  installedAt?: string;
}

const STATUS_META: Record<
  InstallationOrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PROGRAMADA: {
    label: 'Programada',
    badgeClass: 'bg-[#636be8]/20 text-[#b4b9ff] border-[#636be8]/40',
    dotClass: 'bg-[#636be8]',
  },
  EN_CAMPO: {
    label: 'En Campo',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    dotClass: 'bg-amber-400',
  },
  REPROGRAMADA: {
    label: 'Reprogramada',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    dotClass: 'bg-orange-400',
  },
  INSTALADA: {
    label: 'Instalada',
    badgeClass: 'bg-[#8cd965]/20 text-[#9de678] border-[#8cd965]/40',
    dotClass: 'bg-[#8cd965]',
  },
  ANULADA: {
    label: 'Anulada',
    badgeClass: 'bg-[#eb6767]/20 text-[#f59393] border-[#eb6767]/40',
    dotClass: 'bg-[#eb6767]',
  },
};

const toUpperES = (value?: string): string =>
  (value || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('es-VE');

const normalizeDocKey = (doc?: string): string => {
  const clean = toUpperES(doc).replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const withoutPrefix = clean.replace(/^[VEJGP]+/, '');
  return withoutPrefix.length >= 5 ? withoutPrefix : clean;
};

const normalizeNameKey = (name?: string): string =>
  toUpperES(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const normalizeSearchText = (value?: string): string =>
  (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const normalizeCompactSearch = (value?: string): string =>
  normalizeSearchText(value).replace(/[^a-z0-9]/g, '');

/**
 * Combines equipment items across merged orders for the same client without
 * duplicating identical items or identical serial/MAC entries.
 */
function mergeUniqueItems(orders: InstallationOrder[]): InstallationOrderItem[] {
  const seenItemKeys = new Set<string>();
  const result: InstallationOrderItem[] = [];

  for (const ord of orders) {
    for (const item of ord.items || []) {
      const serials = (item.selectedSerials || []).map((s) => ({
        serialNumber: toUpperES(s.serialNumber),
        macAddress: toUpperES(s.macAddress),
        ...(s.unitId ? { unitId: s.unitId } : {}),
      }));

      const serialsSig = serials
        .map((s) => `${s.serialNumber}|${s.macAddress}`)
        .sort()
        .join(',');

      // Deduplicate by invoice + saleItemId or exact product + serials signature
      const itemKey = serialsSig
        ? `SER::${item.productId}::${serialsSig}`
        : `ITEM::${ord.invoiceId}::${item.saleItemId || item.productId}::${item.quantity}`;

      if (seenItemKeys.has(itemKey)) continue;
      seenItemKeys.add(itemKey);

      result.push({
        ...item,
        selectedSerials: serials.length > 0 ? serials : undefined,
      });
    }
  }

  return result;
}

export const InstalacionCampoMobileView: React.FC = () => {
  const {
    currentUser,
    logout,
    installationOrders,
    customers,
    updateInstallationOrder,
    refreshFromCloud,
    isSyncing,
  } = useInventory();

  const [filterTab, setFilterTab] = useState<MobileFilterTab>('PENDIENTES');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, FieldDraft>>({});
  const [editingGroupIds, setEditingGroupIds] = useState<Record<string, boolean>>({});
  const [savingGroupId, setSavingGroupId] = useState<string | null>(null);
  const [feedbackByGroup, setFeedbackByGroup] = useState<
    Record<string, { type: 'success' | 'error'; text: string }>
  >({});
  const [confirmReopenGroupId, setConfirmReopenGroupId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Enrich customer data (address/phone/idDoc) from directory if missing in order snapshot
  const customerLookup = useMemo(() => {
    const byDoc = new Map<string, { address?: string; phone?: string; name?: string; idDoc?: string }>();
    const byName = new Map<string, { address?: string; phone?: string; name?: string; idDoc?: string }>();
    customers.forEach((c) => {
      const docKey = normalizeDocKey(c.idDoc);
      const nameKey = normalizeNameKey(c.name);
      const info = {
        address: toUpperES(c.address),
        phone: toUpperES(c.phone),
        name: toUpperES(c.name),
        idDoc: toUpperES(c.idDoc),
      };
      if (docKey) byDoc.set(docKey, info);
      if (nameKey) byName.set(nameKey, info);
    });
    return { byDoc, byName };
  }, [customers]);

  const resolveCustomerData = (ord: InstallationOrder): ResolvedClientInfo => {
    const rawDocKey = normalizeDocKey(ord.customer?.idDoc);
    const rawNameKey = normalizeNameKey(ord.customer?.name);
    const match =
      (rawDocKey ? customerLookup.byDoc.get(rawDocKey) : undefined) ||
      (rawNameKey ? customerLookup.byName.get(rawNameKey) : undefined);

    const name = toUpperES(ord.customer?.name) || match?.name || 'CLIENTE SIN NOMBRE';
    const idDoc = toUpperES(ord.customer?.idDoc) || match?.idDoc || '';
    const phone = toUpperES(ord.customer?.phone) || match?.phone || '';
    const address = toUpperES(ord.customer?.address) || match?.address || '';

    const canonicalDoc = normalizeDocKey(idDoc);
    const canonicalName = normalizeNameKey(name);
    const clientKey = canonicalDoc ? `DOC:${canonicalDoc}` : `NAME:${canonicalName}`;

    return {
      clientKey,
      name,
      idDoc,
      phone,
      address,
    };
  };

  // Deduplicate raw installationOrders by id and ignore cancelled orders
  const uniqueActiveOrders = useMemo(() => {
    const byId = new Map<string, InstallationOrder>();
    for (const ord of installationOrders) {
      if (!ord || ord.status === 'ANULADA') continue;
      const prev = byId.get(ord.id);
      if (!prev || (ord.updatedAt || '') >= (prev.updatedAt || '')) {
        byId.set(ord.id, ord);
      }
    }
    return Array.from(byId.values());
  }, [installationOrders]);

  // Helper to group a list of orders by unique client so a client is NEVER duplicated
  const buildClientGroups = (ordersList: InstallationOrder[]): ClientInstallationGroup[] => {
    const groupedMap = new Map<string, { client: ResolvedClientInfo; orders: InstallationOrder[] }>();
    const nameToKey = new Map<string, string>();

    for (const ord of ordersList) {
      const client = resolveCustomerData(ord);
      const nameKey = normalizeNameKey(client.name);
      const matchedKey =
        (groupedMap.has(client.clientKey) ? client.clientKey : undefined) ||
        (nameKey ? nameToKey.get(nameKey) : undefined) ||
        client.clientKey;

      const existing = groupedMap.get(matchedKey);
      if (!existing) {
        groupedMap.set(matchedKey, { client: { ...client, clientKey: matchedKey }, orders: [ord] });
        if (nameKey) nameToKey.set(nameKey, matchedKey);
      } else {
        // Fill any missing client fields from later orders
        if (!existing.client.address && client.address) existing.client.address = client.address;
        if (!existing.client.phone && client.phone) existing.client.phone = client.phone;
        if (!existing.client.idDoc && client.idDoc) existing.client.idDoc = client.idDoc;
        existing.orders.push(ord);
      }
    }

    const groups: ClientInstallationGroup[] = [];
    for (const [clientKey, { client, orders }] of groupedMap.entries()) {
      // Sort orders inside the group: most recently updated first for telemetry lookup
      const sortedByUpdated = [...orders].sort((a, b) =>
        (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
      );
      const primaryOrder = sortedByUpdated[0];
      const allInstalled = orders.every((o) => o.status === 'INSTALADA');
      const status: InstallationOrderStatus = allInstalled
        ? 'INSTALADA'
        : orders.find((o) => o.status === 'EN_CAMPO')?.status ||
          orders.find((o) => o.status === 'REPROGRAMADA')?.status ||
          orders.find((o) => o.status === 'PROGRAMADA')?.status ||
          primaryOrder.status;

      const orderNumbers = Array.from(
        new Set(orders.map((o) => toUpperES(o.orderNumber)).filter(Boolean))
      );

      const scheduledDates = orders
        .map((o) => o.scheduledDate)
        .filter(Boolean)
        .sort();
      const scheduledDate = scheduledDates[0] || primaryOrder.scheduledDate || '';

      const notesList = Array.from(
        new Set(orders.map((o) => toUpperES(o.notes)).filter(Boolean))
      );

      const assignedIp =
        sortedByUpdated.find((o) => o.assignedIp?.trim())?.assignedIp?.trim() || '';
      const opticalPowerDbi =
        sortedByUpdated.find((o) => o.opticalPowerDbi?.trim())?.opticalPowerDbi?.trim() || '';
      const temperatureC =
        sortedByUpdated.find((o) => o.temperatureC?.trim())?.temperatureC?.trim() || '';
      const napBoxNumber =
        sortedByUpdated.find((o) => o.napBoxNumber?.trim())?.napBoxNumber?.trim() || '';
      const fieldObservation =
        sortedByUpdated.find((o) => o.fieldObservation?.trim())?.fieldObservation?.trim() || '';
      const installedAt = sortedByUpdated.find((o) => o.installedAt)?.installedAt;

      groups.push({
        groupId: clientKey,
        client,
        orders,
        primaryOrder,
        orderNumbers,
        scheduledDate,
        status,
        isInstalled: allInstalled,
        items: mergeUniqueItems(orders),
        notesList,
        assignedIp,
        opticalPowerDbi,
        temperatureC,
        napBoxNumber,
        fieldObservation,
        installedAt,
      });
    }

    return groups.sort((a, b) => {
      const aInst = a.isInstalled ? 1 : 0;
      const bInst = b.isInstalled ? 1 : 0;
      if (aInst !== bInst) return aInst - bInst;
      if (!aInst) {
        return (a.scheduledDate || '').localeCompare(b.scheduledDate || '');
      }
      return (b.installedAt || b.primaryOrder.updatedAt || '').localeCompare(
        a.installedAt || a.primaryOrder.updatedAt || ''
      );
    });
  };

  const pendingGroups = useMemo(
    () => buildClientGroups(uniqueActiveOrders.filter((o) => o.status !== 'INSTALADA')),
    [uniqueActiveOrders, customerLookup]
  );

  const installedGroups = useMemo(
    () => buildClientGroups(uniqueActiveOrders.filter((o) => o.status === 'INSTALADA')),
    [uniqueActiveOrders, customerLookup]
  );

  const allGroups = useMemo(
    () => buildClientGroups(uniqueActiveOrders),
    [uniqueActiveOrders, customerLookup]
  );

  const counts = useMemo(
    () => ({
      pending: pendingGroups.length,
      installed: installedGroups.length,
      total: allGroups.length,
    }),
    [pendingGroups.length, installedGroups.length, allGroups.length]
  );

  // Automatic live search across ALL installation orders (accent-, punctuation- & multi-word-insensitive)
  const searchMatches = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    if (!normalizedQuery) return [];

    const tokens = normalizedQuery.split(' ').filter(Boolean);
    const compactTokens = tokens.map((t) => t.replace(/[^a-z0-9]/g, '')).filter(Boolean);

    return allGroups.filter((group) => {
      const { client } = group;
      const itemsBag = group.items
        .map((it) => {
          const serialsText = (it.selectedSerials || [])
            .map((s) => `${s.serialNumber} ${s.macAddress}`)
            .join(' ');
          return `${it.productName} ${it.brand || ''} ${it.model || ''} ${it.sku || ''} ${serialsText}`;
        })
        .join(' ');

      const fullHaystack = normalizeSearchText(
        [
          client.name,
          client.idDoc,
          client.phone,
          client.address,
          group.orderNumbers.join(' '),
          group.assignedIp,
          group.napBoxNumber,
          group.notesList.join(' '),
          group.fieldObservation,
          itemsBag,
        ].join(' ')
      );
      const compactHaystack = normalizeCompactSearch(fullHaystack);

      return tokens.every((token, idx) => {
        if (fullHaystack.includes(token)) return true;
        const compactTok = compactTokens[idx];
        return compactTok ? compactHaystack.includes(compactTok) : false;
      });
    });
  }, [allGroups, searchQuery]);

  const filteredGroups = useMemo(() => {
    if (selectedGroupId) {
      const picked = allGroups.find((g) => g.groupId === selectedGroupId);
      if (picked) return [picked];
    }

    if (searchQuery.trim().length > 0) {
      return searchMatches;
    }

    return filterTab === 'PENDIENTES'
      ? pendingGroups
      : filterTab === 'INSTALADAS'
      ? installedGroups
      : allGroups;
  }, [
    selectedGroupId,
    filterTab,
    pendingGroups,
    installedGroups,
    allGroups,
    searchQuery,
    searchMatches,
  ]);

  const getDraft = (group: ClientInstallationGroup): FieldDraft => {
    const existing = drafts[group.groupId];
    if (existing) return existing;
    return {
      assignedIp: group.assignedIp || '',
      opticalPowerDbi: group.opticalPowerDbi || '',
      temperatureC: group.temperatureC || '',
      napBoxNumber: group.napBoxNumber || '',
      fieldObservation: group.fieldObservation || '',
    };
  };

  const updateDraftField = (
    group: ClientInstallationGroup,
    field: keyof FieldDraft,
    value: string
  ) => {
    setDrafts((prev) => {
      const base = prev[group.groupId] || {
        assignedIp: group.assignedIp || '',
        opticalPowerDbi: group.opticalPowerDbi || '',
        temperatureC: group.temperatureC || '',
        napBoxNumber: group.napBoxNumber || '',
        fieldObservation: group.fieldObservation || '',
      };
      return {
        ...prev,
        [group.groupId]: {
          ...base,
          [field]: value,
        },
      };
    });
  };

  const clearFeedbackSoon = (groupId: string) => {
    window.setTimeout(() => {
      setFeedbackByGroup((prev) => {
        if (!prev[groupId]) return prev;
        const next = { ...prev };
        delete next[groupId];
        return next;
      });
    }, 3500);
  };

  const handleOpenModify = (group: ClientInstallationGroup) => {
    setDrafts((prev) => ({
      ...prev,
      [group.groupId]: {
        assignedIp: group.assignedIp || '',
        opticalPowerDbi: group.opticalPowerDbi || '',
        temperatureC: group.temperatureC || '',
        napBoxNumber: group.napBoxNumber || '',
        fieldObservation: group.fieldObservation || '',
      },
    }));
    setEditingGroupIds((prev) => ({ ...prev, [group.groupId]: true }));
    setConfirmReopenGroupId(null);
  };

  const handleCancelModify = (groupId: string) => {
    setEditingGroupIds((prev) => {
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
    setConfirmReopenGroupId(null);
  };

  const handleMarkInstalled = async (group: ClientInstallationGroup) => {
    const draft = getDraft(group);
    setSavingGroupId(group.groupId);
    setConfirmReopenGroupId(null);
    const nowIso = new Date().toISOString();
    try {
      await Promise.all(
        group.orders.map((ord) =>
          updateInstallationOrder(ord.id, {
            status: 'INSTALADA',
            assignedIp: draft.assignedIp.trim(),
            opticalPowerDbi: draft.opticalPowerDbi.trim(),
            temperatureC: draft.temperatureC.trim(),
            napBoxNumber: draft.napBoxNumber.trim().toLocaleUpperCase('es-VE'),
            fieldObservation: draft.fieldObservation.trim(),
            installedAt: ord.installedAt || nowIso,
            installedBy: currentUser?.name || 'Técnico de Campo',
          })
        )
      );
      setEditingGroupIds((prev) => {
        const next = { ...prev };
        delete next[group.groupId];
        return next;
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[group.groupId];
        return next;
      });
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'success',
          text: group.isInstalled
            ? 'Datos técnicos actualizados correctamente.'
            : 'Instalación marcada como INSTALADA.',
        },
      }));
      clearFeedbackSoon(group.groupId);
    } catch (err) {
      console.error('Error guardando instalación:', err);
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'error',
          text: 'No se pudo guardar en la nube. Verifica tu conexión e intenta de nuevo.',
        },
      }));
    } finally {
      setSavingGroupId(null);
    }
  };

  const handleSaveProgressOnly = async (group: ClientInstallationGroup) => {
    const draft = getDraft(group);
    setSavingGroupId(group.groupId);
    try {
      await Promise.all(
        group.orders.map((ord) =>
          updateInstallationOrder(ord.id, {
            status: ord.status === 'PROGRAMADA' ? 'EN_CAMPO' : ord.status,
            assignedIp: draft.assignedIp.trim(),
            opticalPowerDbi: draft.opticalPowerDbi.trim(),
            temperatureC: draft.temperatureC.trim(),
            napBoxNumber: draft.napBoxNumber.trim().toLocaleUpperCase('es-VE'),
            fieldObservation: draft.fieldObservation.trim(),
          })
        )
      );
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'success',
          text: 'Avance guardado sin cerrar la orden.',
        },
      }));
      clearFeedbackSoon(group.groupId);
    } catch (err) {
      console.error('Error guardando avance:', err);
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'error',
          text: 'No se pudo guardar el avance. Revisa tu conexión.',
        },
      }));
    } finally {
      setSavingGroupId(null);
    }
  };

  const handleReopenPending = async (group: ClientInstallationGroup) => {
    const draft = getDraft(group);
    setSavingGroupId(group.groupId);
    setConfirmReopenGroupId(null);
    try {
      await Promise.all(
        group.orders.map((ord) =>
          updateInstallationOrder(ord.id, {
            status: 'EN_CAMPO',
            assignedIp: draft.assignedIp.trim(),
            opticalPowerDbi: draft.opticalPowerDbi.trim(),
            temperatureC: draft.temperatureC.trim(),
            napBoxNumber: draft.napBoxNumber.trim().toLocaleUpperCase('es-VE'),
            fieldObservation: draft.fieldObservation.trim(),
          })
        )
      );
      setEditingGroupIds((prev) => {
        const next = { ...prev };
        delete next[group.groupId];
        return next;
      });
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'success',
          text: 'Orden reabierta como pendiente (En Campo).',
        },
      }));
      clearFeedbackSoon(group.groupId);
    } catch (err) {
      console.error('Error reabriendo orden:', err);
      setFeedbackByGroup((prev) => ({
        ...prev,
        [group.groupId]: {
          type: 'error',
          text: 'No se pudo reabrir la orden. Intenta nuevamente.',
        },
      }));
    } finally {
      setSavingGroupId(null);
    }
  };

  const handleCopyText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const formatInstalledTime = (iso?: string) => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="min-h-screen bg-[#181920] text-[#f3f4f8] flex flex-col selection:bg-[#636be8]/40">
      {/* Compact Sticky Top Header (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 bg-[#1e202a]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#636be8] flex items-center justify-center shrink-0 shadow-md shadow-[#636be8]/30">
            <Wrench className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-bold tracking-tight text-white truncate">
              REDSURCA <span className="text-[#8d94f5] font-semibold">· Campo</span>
            </div>
            <div className="text-[11px] text-[#9ea3b5] truncate">
              {currentUser?.name || 'Técnico de Campo'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton variant="compact" alwaysShowManualFallback />

          <button
            type="button"
            onClick={() => refreshFromCloud()}
            disabled={isSyncing}
            title="Actualizar órdenes"
            aria-label="Actualizar órdenes"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#2b2e3b] border border-white/10 text-[#d5d8e5] hover:bg-[#353949] active:scale-95 transition flex items-center justify-center cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4.5 h-4.5 ${isSyncing ? 'animate-spin text-[#8d94f5]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={logout}
            className="min-h-[44px] px-3 rounded-xl bg-[#2b2e3b] border border-white/10 text-[#f59393] hover:bg-[#eb6767]/15 active:scale-95 transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Main Mobile-First Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 py-4 pb-10 space-y-4">
        {/* Filter Segmented Bar + Search */}
        <section className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5 bg-[#222430] p-1.5 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => {
                setFilterTab('PENDIENTES');
                setSelectedGroupId(null);
                setSearchQuery('');
              }}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filterTab === 'PENDIENTES' && !searchQuery.trim() && !selectedGroupId
                  ? 'bg-[#636be8] text-white shadow-md shadow-[#636be8]/25'
                  : 'text-[#a8adbf] hover:text-white'
              }`}
            >
              <span>Pendientes</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono ${
                  filterTab === 'PENDIENTES' && !searchQuery.trim() && !selectedGroupId
                    ? 'bg-white/20 text-white'
                    : 'bg-white/10 text-[#cbd0df]'
                }`}
              >
                {counts.pending}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterTab('INSTALADAS');
                setSelectedGroupId(null);
                setSearchQuery('');
              }}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filterTab === 'INSTALADAS' && !searchQuery.trim() && !selectedGroupId
                  ? 'bg-[#2f4928] text-[#a7f084] border border-[#8cd965]/40'
                  : 'text-[#a8adbf] hover:text-white'
              }`}
            >
              <span>Instaladas</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono ${
                  filterTab === 'INSTALADAS' && !searchQuery.trim() && !selectedGroupId
                    ? 'bg-[#8cd965]/20 text-[#b7f599]'
                    : 'bg-white/10 text-[#cbd0df]'
                }`}
              >
                {counts.installed}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterTab('TODAS');
                setSelectedGroupId(null);
                setSearchQuery('');
              }}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filterTab === 'TODAS' && !searchQuery.trim() && !selectedGroupId
                  ? 'bg-[#363a4c] text-white'
                  : 'text-[#a8adbf] hover:text-white'
              }`}
            >
              <span>Todas</span>
              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono bg-white/10 text-[#cbd0df]">
                {counts.total}
              </span>
            </button>
          </div>

          <div className="relative z-20">
            <Search className="w-4.5 h-4.5 text-[#8f95ab] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => {
                window.setTimeout(() => setIsSearchFocused(false), 160);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedGroupId(null);
                setIsSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchMatches.length > 0) {
                  e.preventDefault();
                  const first = searchMatches[0];
                  setSelectedGroupId(first.groupId);
                  setSearchQuery(first.client.name);
                  setIsSearchFocused(false);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setIsSearchFocused(false);
                }
              }}
              placeholder="Buscar cliente, cédula, dirección, teléfono, S/N, MAC o IP..."
              className="w-full min-h-[46px] pl-10 pr-10 rounded-xl bg-[#242733] border border-white/10 text-[16px] text-white placeholder:text-[#7e849a] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25 transition"
            />
            {(searchQuery || selectedGroupId) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGroupId(null);
                  setIsSearchFocused(false);
                }}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#9ea3b5] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Desplegable automático de sugerencias al escribir */}
            {isSearchFocused && searchQuery.trim().length > 0 && !selectedGroupId && (
              <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-[#1e212d] border border-[#636be8]/45 shadow-2xl shadow-black/50 max-h-72 overflow-y-auto divide-y divide-white/10 z-40">
                {searchMatches.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#9ea3b5]">
                    Sin coincidencias para &ldquo;{searchQuery.trim()}&rdquo;
                  </div>
                ) : (
                  searchMatches.slice(0, 12).map((group) => {
                    const meta = STATUS_META[group.status] || STATUS_META.PROGRAMADA;
                    const unitCount = group.items.reduce((s, it) => s + (it.quantity || 1), 0);
                    return (
                      <button
                        key={`sug-${group.groupId}`}
                        type="button"
                        onClick={() => {
                          setSelectedGroupId(group.groupId);
                          setSearchQuery(group.client.name);
                          setIsSearchFocused(false);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#2c3044] active:bg-[#353a54] transition flex items-center justify-between gap-2.5 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-white truncate uppercase">
                            {group.client.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#a6acc0] truncate">
                            {[
                              group.client.idDoc,
                              group.client.phone,
                              `${unitCount} ${unitCount === 1 ? 'equipo' : 'equipos'}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {(searchQuery.trim().length > 0 || selectedGroupId) && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#636be8]/15 border border-[#636be8]/35 text-xs">
              <span className="text-[#d6daff] font-semibold">
                {selectedGroupId
                  ? 'Mostrando cliente seleccionado'
                  : `Búsqueda automática en todas las órdenes: ${filteredGroups.length} ${
                      filteredGroups.length === 1 ? 'resultado' : 'resultados'
                    }`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGroupId(null);
                  setIsSearchFocused(false);
                }}
                className="text-xs font-bold text-white bg-[#636be8] hover:bg-[#535bd8] px-2.5 py-1 rounded-lg cursor-pointer shrink-0"
              >
                Ver lista
              </button>
            </div>
          )}
        </section>

        {/* Empty State */}
        {filteredGroups.length === 0 ? (
          <div className="rounded-2xl bg-[#242733] border border-white/10 p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#636be8]/15 border border-[#636be8]/30 mx-auto flex items-center justify-center">
              <ClipboardCheck className="w-6 h-6 text-[#8d94f5]" />
            </div>
            <div className="text-base font-bold text-white">
              {searchQuery
                ? 'No se encontraron órdenes con esa búsqueda'
                : filterTab === 'PENDIENTES'
                ? 'No hay instalaciones pendientes'
                : filterTab === 'INSTALADAS'
                ? 'Aún no hay instalaciones completadas'
                : 'No hay órdenes de instalación registradas'}
            </div>
            <p className="text-xs text-[#9ea3b5] max-w-sm mx-auto">
              Cuando oficina registre una nueva orden de instalación, aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {filteredGroups.map((group) => {
              const { client } = group;
              const meta = STATUS_META[group.status] || STATUS_META.PROGRAMADA;
              const isInstalled = group.isInstalled;
              const isEditing = !isInstalled || Boolean(editingGroupIds[group.groupId]);
              const isSaving = savingGroupId === group.groupId;
              const draft = getDraft(group);
              const feedback = feedbackByGroup[group.groupId];
              const totalUnits = group.items.reduce((sum, it) => sum + (it.quantity || 1), 0);
              const cleanTelHref = client.phone.replace(/[^+\d]/g, '');

              return (
                <article
                  key={group.groupId}
                  className={`rounded-2xl bg-[#262936] border overflow-hidden shadow-lg shadow-black/25 transition ${
                    isInstalled && !editingGroupIds[group.groupId]
                      ? 'border-[#8cd965]/30'
                      : 'border-white/10'
                  }`}
                >
                  {/* Order Top Header Strip */}
                  <div className="px-4 py-3 bg-[#1f222d] border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                      <span className="font-mono text-sm font-bold text-white tracking-tight uppercase">
                        {group.orderNumbers.join(' · ')}
                      </span>
                      {group.scheduledDate && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#a6acc0]">
                          <Calendar className="w-3 h-3 text-[#8d94f5]" />
                          {group.scheduledDate}
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${meta.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                  </div>

                  <div className="p-4 space-y-4">
                    {/* Feedback Toast Inside Card */}
                    {feedback && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 border ${
                          feedback.type === 'success'
                            ? 'bg-[#8cd965]/15 border-[#8cd965]/40 text-[#b4f395]'
                            : 'bg-[#eb6767]/15 border-[#eb6767]/40 text-[#ffb0b0]'
                        }`}
                      >
                        {feedback.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{feedback.text}</span>
                      </div>
                    )}

                    {/* 1. CLIENT DATA BLOCK (ALL UPPERCASE) */}
                    <div className="rounded-xl bg-[#1e202b] border border-white/8 p-3.5 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <User className="w-4 h-4 text-[#8d94f5] mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] uppercase tracking-wider font-semibold text-[#8c92a8]">
                            CLIENTE
                          </div>
                          <div className="text-[15px] font-bold text-white leading-snug break-words uppercase">
                            {client.name}
                          </div>
                          {client.idDoc && (
                            <div className="text-xs font-mono text-[#9ea3b5] mt-0.5 uppercase">
                              {client.idDoc}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 pt-2 border-t border-white/5">
                        <MapPin className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] uppercase tracking-wider font-semibold text-[#8c92a8]">
                            DIRECCIÓN
                          </div>
                          <div className="text-sm text-[#e3e6f0] leading-snug break-words uppercase">
                            {client.address || (
                              <span className="italic text-[#858b9f]">SIN DIRECCIÓN REGISTRADA</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Phone className="w-4 h-4 text-[#8cd965] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] uppercase tracking-wider font-semibold text-[#8c92a8]">
                              TELÉFONO
                            </div>
                            <div className="text-sm font-mono font-semibold text-white uppercase">
                              {client.phone || (
                                <span className="font-sans italic font-normal text-[#858b9f]">
                                  SIN TELÉFONO
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {cleanTelHref && (
                          <a
                            href={`tel:${cleanTelHref}`}
                            className="min-h-[44px] px-3.5 rounded-xl bg-[#8cd965]/15 border border-[#8cd965]/35 text-[#a9ee87] hover:bg-[#8cd965]/25 active:scale-95 transition inline-flex items-center gap-1.5 text-xs font-bold shrink-0"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Llamar</span>
                          </a>
                        )}
                      </div>

                      {group.notesList.length > 0 && (
                        <div className="pt-2 border-t border-white/5 text-xs text-amber-200/90 bg-amber-500/10 rounded-lg px-2.5 py-2 border border-amber-400/20 uppercase">
                          <span className="font-bold text-amber-300">NOTA DE OFICINA: </span>
                          {group.notesList.join(' · ')}
                        </div>
                      )}
                    </div>

                    {/* 2. EQUIPMENT TO INSTALL (1, 2 or more items + S/N and/or MAC) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#b4b9ff]">
                          <HardDrive className="w-3.5 h-3.5" />
                          <span>
                            {totalUnits === 1
                              ? 'Equipo a Instalar (1 unidad)'
                              : `Equipos a Instalar (${totalUnits} unidades)`}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {group.items.map((item, idx) => {
                          const serials = item.selectedSerials || [];
                          return (
                            <div
                              key={`${group.groupId}-item-${idx}`}
                              className="rounded-xl bg-[#1e202b] border border-white/8 p-3 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-white leading-snug uppercase">
                                    <span className="inline-flex items-center justify-center px-1.5 py-0.5 mr-1.5 rounded-md bg-[#636be8]/25 text-[#bfc3ff] font-mono text-xs">
                                      {item.quantity}X
                                    </span>
                                    {toUpperES(item.productName)}
                                  </div>
                                  {(item.brand || item.model) && (
                                    <div className="text-xs text-[#9ea3b5] mt-0.5 uppercase">
                                      {[toUpperES(item.brand), toUpperES(item.model)]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {serials.length > 0 ? (
                                <div className="space-y-1.5 pt-1">
                                  {serials.map((sn, sIdx) => {
                                    const hasSerial = Boolean(sn.serialNumber?.trim());
                                    const hasMac = Boolean(sn.macAddress?.trim());
                                    const serialCopyId = `${group.groupId}-${idx}-${sIdx}-sn`;
                                    const macCopyId = `${group.groupId}-${idx}-${sIdx}-mac`;

                                    return (
                                      <div
                                        key={sIdx}
                                        className="rounded-lg bg-[#161822] border border-white/8 px-2.5 py-2 space-y-1.5"
                                      >
                                        {serials.length > 1 && (
                                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#8d94f5]">
                                            Equipo #{sIdx + 1}
                                          </div>
                                        )}
                                        <div className="flex flex-col gap-1.5">
                                          {hasSerial && (
                                            <div className="flex items-center justify-between gap-2">
                                              <div className="text-xs font-mono text-[#e8ebf5] break-all uppercase">
                                                <span className="text-[#8e95ad] font-sans font-semibold mr-1.5">
                                                  S/N:
                                                </span>
                                                <span className="font-bold">{sn.serialNumber}</span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleCopyText(serialCopyId, sn.serialNumber)
                                                }
                                                className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-[#adb3c7] flex items-center justify-center shrink-0 cursor-pointer"
                                                title="Copiar Serial"
                                              >
                                                {copiedKey === serialCopyId ? (
                                                  <Check className="w-3.5 h-3.5 text-[#8cd965]" />
                                                ) : (
                                                  <Copy className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            </div>
                                          )}

                                          {hasMac && (
                                            <div className="flex items-center justify-between gap-2">
                                              <div className="text-xs font-mono text-[#e8ebf5] break-all uppercase">
                                                <span className="text-[#8e95ad] font-sans font-semibold mr-1.5">
                                                  MAC:
                                                </span>
                                                <span className="font-bold">{sn.macAddress}</span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleCopyText(macCopyId, sn.macAddress)
                                                }
                                                className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-[#adb3c7] flex items-center justify-center shrink-0 cursor-pointer"
                                                title="Copiar MAC"
                                              >
                                                {copiedKey === macCopyId ? (
                                                  <Check className="w-3.5 h-3.5 text-[#8cd965]" />
                                                ) : (
                                                  <Copy className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="text-[11px] font-mono text-[#9aa0b4] bg-[#161822] rounded-lg px-2.5 py-1.5 border border-white/5 uppercase">
                                  SKU: {toUpperES(item.sku) || 'N/A'} · SIN SERIAL/MAC INDIVIDUAL ASIGNADO
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. TECHNICAL FIELD DATA (EDITABLE FORM OR INSTALLED SUMMARY) */}
                    {isEditing ? (
                      <div className="rounded-xl bg-[#1d1f2a] border border-[#636be8]/30 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#b4b9ff]">
                            {isInstalled
                              ? 'Modificar Datos de Instalación'
                              : 'Datos Técnicos de Instalación'}
                          </span>
                          {isInstalled && (
                            <button
                              type="button"
                              onClick={() => handleCancelModify(group.groupId)}
                              className="text-xs font-semibold text-[#a5abc0] hover:text-white px-2 py-1 rounded-lg bg-white/5 cursor-pointer"
                            >
                              Cancelar
                            </button>
                          )}
                        </div>

                        {/* IP Field */}
                        <div>
                          <label
                            htmlFor={`ip-${group.groupId}`}
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#cfd4e3] mb-1.5"
                          >
                            <Globe className="w-3.5 h-3.5 text-[#8d94f5]" />
                            <span>Dirección IP</span>
                          </label>
                          <input
                            id={`ip-${group.groupId}`}
                            type="text"
                            inputMode="decimal"
                            maxLength={64}
                            value={draft.assignedIp}
                            onChange={(e) => updateDraftField(group, 'assignedIp', e.target.value)}
                            placeholder="Ej. 192.168.100.25"
                            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#151720] border border-white/15 text-[16px] font-mono text-white placeholder:text-[#6c7288] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25"
                          />
                        </div>

                        {/* Potencia dBi & Temperatura °C */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor={`power-${group.groupId}`}
                              className="flex items-center gap-1.5 text-xs font-semibold text-[#cfd4e3] mb-1.5"
                            >
                              <Gauge className="w-3.5 h-3.5 text-[#8cd965]" />
                              <span>Potencia (dBi)</span>
                            </label>
                            <input
                              id={`power-${group.groupId}`}
                              type="text"
                              maxLength={32}
                              value={draft.opticalPowerDbi}
                              onChange={(e) =>
                                updateDraftField(group, 'opticalPowerDbi', e.target.value)
                              }
                              placeholder="Ej. -18.5"
                              className="w-full min-h-[46px] px-3 rounded-xl bg-[#151720] border border-white/15 text-[16px] font-mono text-white placeholder:text-[#6c7288] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`temp-${group.groupId}`}
                              className="flex items-center gap-1.5 text-xs font-semibold text-[#cfd4e3] mb-1.5"
                            >
                              <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                              <span>Temperatura (°C)</span>
                            </label>
                            <input
                              id={`temp-${group.groupId}`}
                              type="text"
                              inputMode="decimal"
                              maxLength={32}
                              value={draft.temperatureC}
                              onChange={(e) =>
                                updateDraftField(group, 'temperatureC', e.target.value)
                              }
                              placeholder="Ej. 42"
                              className="w-full min-h-[46px] px-3 rounded-xl bg-[#151720] border border-white/15 text-[16px] font-mono text-white placeholder:text-[#6c7288] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25"
                            />
                          </div>
                        </div>

                        {/* Número de Caja NAP (después de Potencia y Temperatura) */}
                        <div>
                          <label
                            htmlFor={`nap-${group.groupId}`}
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#cfd4e3] mb-1.5"
                          >
                            <Box className="w-3.5 h-3.5 text-sky-400" />
                            <span>Número de Caja NAP</span>
                          </label>
                          <input
                            id={`nap-${group.groupId}`}
                            type="text"
                            maxLength={64}
                            value={draft.napBoxNumber}
                            onChange={(e) =>
                              updateDraftField(
                                group,
                                'napBoxNumber',
                                e.target.value.toLocaleUpperCase('es-VE')
                              )
                            }
                            placeholder="Ej. NAP-04 / PUERTO 2"
                            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#151720] border border-white/15 text-[16px] font-mono uppercase text-white placeholder:text-[#6c7288] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25"
                          />
                        </div>

                        {/* Observación */}
                        <div>
                          <label
                            htmlFor={`obs-${group.groupId}`}
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#cfd4e3] mb-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#8d94f5]" />
                            <span>Observación</span>
                          </label>
                          <textarea
                            id={`obs-${group.groupId}`}
                            rows={3}
                            maxLength={500}
                            value={draft.fieldObservation}
                            onChange={(e) =>
                              updateDraftField(group, 'fieldObservation', e.target.value)
                            }
                            placeholder="Detalles de la instalación, puerto NAP, metraje de fibra, observaciones..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#151720] border border-white/15 text-[16px] text-white placeholder:text-[#6c7288] focus:outline-none focus:border-[#636be8] focus:ring-2 focus:ring-[#636be8]/25 resize-y"
                          />
                        </div>

                        {/* Action Buttons */}
                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleMarkInstalled(group)}
                            className="w-full min-h-[50px] px-4 rounded-xl bg-[#2f7d32] hover:bg-[#388e3c] active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                          >
                            {isSaving ? (
                              <RefreshCw className="w-4.5 h-4.5 animate-spin" />
                            ) : isInstalled ? (
                              <Save className="w-4.5 h-4.5" />
                            ) : (
                              <CheckCircle2 className="w-5 h-5" />
                            )}
                            <span>
                              {isSaving
                                ? 'Guardando...'
                                : isInstalled
                                ? 'Guardar Modificación'
                                : 'INSTALADO'}
                            </span>
                          </button>

                          {!isInstalled ? (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleSaveProgressOnly(group)}
                              className="w-full min-h-[44px] px-4 rounded-xl bg-[#2b2f40] hover:bg-[#34394d] border border-white/10 text-[#d6daea] font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                            >
                              <Save className="w-4 h-4 text-[#8d94f5]" />
                              <span>Guardar borrador (mantener pendiente)</span>
                            </button>
                          ) : confirmReopenGroupId === group.groupId ? (
                            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3 space-y-2">
                              <div className="text-xs text-amber-200 font-semibold">
                                ¿Marcar esta orden nuevamente como Pendiente (En Campo)?
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmReopenGroupId(null)}
                                  className="min-h-[44px] rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                                >
                                  No, cancelar
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleReopenPending(group)}
                                  className="min-h-[44px] rounded-xl bg-amber-500 text-[#181920] text-xs font-bold cursor-pointer"
                                >
                                  Sí, reabrir
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => setConfirmReopenGroupId(group.groupId)}
                              className="w-full min-h-[44px] px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 text-amber-300 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>Me equivoqué · Volver a Pendiente</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* INSTALLED READ-ONLY SUMMARY + MODIFY BUTTON */
                      <div className="rounded-xl bg-[#1c2420] border border-[#8cd965]/30 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#9de678]">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Instalación Completada</span>
                          </div>
                          {group.installedAt && (
                            <span className="text-[11px] font-mono text-[#9bb39b]">
                              {formatInstalledTime(group.installedAt)}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="rounded-lg bg-[#141a17] border border-white/8 p-2">
                            <div className="text-[10px] text-[#8fa396] uppercase font-semibold">
                              IP
                            </div>
                            <div className="text-xs font-mono font-bold text-white break-all mt-0.5">
                              {group.assignedIp || '—'}
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#141a17] border border-white/8 p-2">
                            <div className="text-[10px] text-[#8fa396] uppercase font-semibold">
                              Potencia
                            </div>
                            <div className="text-xs font-mono font-bold text-[#9de678] mt-0.5">
                              {group.opticalPowerDbi
                                ? `${group.opticalPowerDbi}${
                                    group.opticalPowerDbi.toLowerCase().includes('db') ? '' : ' dBi'
                                  }`
                                : '—'}
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#141a17] border border-white/8 p-2">
                            <div className="text-[10px] text-[#8fa396] uppercase font-semibold">
                              Temp.
                            </div>
                            <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">
                              {group.temperatureC
                                ? `${group.temperatureC}${
                                    group.temperatureC.includes('°') ? '' : ' °C'
                                  }`
                                : '—'}
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#141a17] border border-white/8 p-2">
                            <div className="text-[10px] text-[#8fa396] uppercase font-semibold">
                              Caja NAP
                            </div>
                            <div className="text-xs font-mono font-bold text-sky-300 break-all mt-0.5 uppercase">
                              {group.napBoxNumber || '—'}
                            </div>
                          </div>
                        </div>

                        {group.fieldObservation && (
                          <div className="rounded-lg bg-[#141a17] border border-white/8 p-2.5 text-xs text-[#d6e0d8]">
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8fa396] block mb-0.5">
                              Observación
                            </span>
                            {group.fieldObservation}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenModify(group)}
                          className="w-full min-h-[46px] px-4 rounded-xl bg-[#2b2f40] hover:bg-[#353a4f] border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.99]"
                        >
                          <Edit3 className="w-4 h-4 text-[#8d94f5]" />
                          <span>Modificar Datos / Estado</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
      <OfflineIndicator />
    </div>
  );
};
