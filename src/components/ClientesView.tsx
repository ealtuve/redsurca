import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  FileText,
  Handshake,
  Mail,
  MapPin,
  Network,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  computeDefaultCutoffDate,
  DEFAULT_INTERNET_PLAN,
  useInventory,
} from '../context/InventoryContext';
import { CustomerContract, CustomerRecord } from '../types/inventory';
import { AgreementControlModal } from './AgreementControlModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface ContractFormItem {
  id: string;
  contractNumber: string;
  ip: string;
  mac: string;
  address: string;
}

const createEmptyContract = (index: number, defaultAddress: string = ''): ContractFormItem => ({
  id: `CTR-${index}-${Date.now().toString(36)}`,
  contractNumber: '',
  ip: '',
  mac: '',
  address: defaultAddress,
});

const normalizeIdDocKey = (doc: string): string =>
  (doc || '').replace(/[\s.-]/g, '').toUpperCase();

const normalizeAddressKey = (addr: string): string =>
  (addr || '').trim().toLowerCase().replace(/\s+/g, ' ');

const findCustomerByIdDoc = (
  list: CustomerRecord[],
  rawInput: string,
  excludeId?: string | null
): CustomerRecord | undefined => {
  const key = normalizeIdDocKey(rawInput);
  if (key.length < 4) return undefined;
  return list.find((c) => {
    if (excludeId && c.id === excludeId) return false;
    const cKey = normalizeIdDocKey(c.idDoc || '');
    if (!cKey) return false;
    if (cKey === key) return true;
    if (/^\d{6,}$/.test(key) && cKey.replace(/^[VEJGP]/, '') === key) return true;
    if (/^\d{6,}$/.test(cKey) && key.replace(/^[VEJGP]/, '') === cKey) return true;
    return false;
  });
};

const getCustomerContractsList = (cust: CustomerRecord): CustomerContract[] => {
  if (cust.contracts && cust.contracts.length > 0) {
    return cust.contracts;
  }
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

export const ClientesView: React.FC = () => {
  const {
    customers,
    internetPayments,
    saveCustomer,
    getCustomerMovementsSummary,
    deleteCustomer,
    internetPlans,
    evaluateCustomerServiceStatus,
    globalSearchQuery,
    globalSearchIntent,
  } = useInventory();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const availablePlans = useMemo(
    () => (internetPlans.length > 0 ? internetPlans : [DEFAULT_INTERNET_PLAN]),
    [internetPlans]
  );
  const defaultPlan = useMemo(
    () => availablePlans.find((p) => p.isDefault) || availablePlans[0] || DEFAULT_INTERNET_PLAN,
    [availablePlans]
  );

  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (globalSearchIntent?.customerId) {
      const target = customers.find((c) => c.id === globalSearchIntent.customerId);
      if (target) {
        setSearchQuery(target.name || target.idDoc || '');
        return;
      }
    }
    if (globalSearchQuery.trim()) {
      setSearchQuery(globalSearchQuery);
    }
  }, [globalSearchQuery, globalSearchIntent, customers]);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [addingContractForCustomer, setAddingContractForCustomer] =
    useState<CustomerRecord | null>(null);
  const [dismissedMatchCustomerId, setDismissedMatchCustomerId] = useState<string | null>(null);
  const [newContractDraft, setNewContractDraft] = useState<ContractFormItem>(() =>
    createEmptyContract(2)
  );
  const newContractSectionRef = useRef<HTMLDivElement | null>(null);

  // Main client fields
  const [idDocInput, setIdDocInput] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [addressInput, setAddressInput] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [emailInput, setEmailInput] = useState<string>('');

  // Internet subscription & cutoff fields (default day 10 at midnight)
  const [registrationDateInput, setRegistrationDateInput] = useState<string>(todayStr);
  const [cutoffDayInput, setCutoffDayInput] = useState<string>('10');
  const [internetPlanIdInput, setInternetPlanIdInput] = useState<string>(defaultPlan.id);

  // Cliente por Convenio / Canje (Sin factura de cobro — Rebaja contra gastos)
  const [isAgreementInput, setIsAgreementInput] = useState<boolean>(false);
  const [agreementMonthlyUSDInput, setAgreementMonthlyUSDInput] = useState<string>('20.00');
  const [agreementNotesInput, setAgreementNotesInput] = useState<string>('');

  // Directory filter & Convenio control modal
  const [filterMode, setFilterMode] = useState<'all' | 'agreement'>('all');
  const [agreementModalCustomer, setAgreementModalCustomer] = useState<CustomerRecord | null>(null);

  // Contract #1 (Primary)
  const [primaryContract, setPrimaryContract] = useState<ContractFormItem>(() =>
    createEmptyContract(1)
  );

  // Additional contracts ("¿Tiene más contratos? Sí / No")
  const [hasMoreContracts, setHasMoreContracts] = useState<boolean>(false);
  const [extraContracts, setExtraContracts] = useState<ContractFormItem[]>([]);

  // Feedback & modals
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<CustomerRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const matchedExistingCustomer = useMemo(() => {
    if (!isFormOpen || editingCustomerId || addingContractForCustomer) return undefined;
    return findCustomerByIdDoc(customers, idDocInput);
  }, [isFormOpen, editingCustomerId, addingContractForCustomer, customers, idDocInput]);

  const resetForm = () => {
    setEditingCustomerId(null);
    setAddingContractForCustomer(null);
    setDismissedMatchCustomerId(null);
    setNewContractDraft(createEmptyContract(2));
    setIdDocInput('');
    setNameInput('');
    setAddressInput('');
    setPhoneInput('');
    setEmailInput('');
    setRegistrationDateInput(todayStr);
    setCutoffDayInput('10');
    setInternetPlanIdInput(defaultPlan.id);
    setIsAgreementInput(false);
    setAgreementMonthlyUSDInput('20.00');
    setAgreementNotesInput('');
    setPrimaryContract(createEmptyContract(1));
    setHasMoreContracts(false);
    setExtraContracts([]);
    setFormError(null);
  };

  const handleOpenCreateForm = () => {
    resetForm();
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const handleAcceptAddContractToExisting = (cust: CustomerRecord) => {
    setFormError(null);
    setSuccessMessage(null);
    setAddingContractForCustomer(cust);
    setEditingCustomerId(cust.id);
    setDismissedMatchCustomerId(null);

    // Traer TODOS los datos del cliente EXCEPTO la dirección del nuevo contrato (debe ser diferente)
    setIdDocInput(cust.idDoc || '');
    setNameInput((cust.name || '').toUpperCase());
    setPhoneInput(cust.phone || '');
    setEmailInput(cust.email || '');
    setAddressInput(''); // Dirección en blanco para el nuevo contrato
    setRegistrationDateInput(
      cust.registrationDate || (cust.createdAt ? cust.createdAt.slice(0, 10) : todayStr)
    );
    setCutoffDayInput(String(cust.cutoffDay || 10));
    setInternetPlanIdInput(cust.internetPlanId || defaultPlan.id);
    setIsAgreementInput(Boolean(cust.isAgreement));
    setAgreementMonthlyUSDInput(
      cust.agreementMonthlyUSD !== undefined ? String(cust.agreementMonthlyUSD) : '20.00'
    );
    setAgreementNotesInput(cust.agreementNotes || '');

    const existingList = getCustomerContractsList(cust);
    setNewContractDraft(createEmptyContract(existingList.length + 1, ''));

    setTimeout(() => {
      newContractSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleOpenEditForm = (cust: CustomerRecord) => {
    setFormError(null);
    setSuccessMessage(null);
    setAddingContractForCustomer(null);
    setDismissedMatchCustomerId(null);
    setEditingCustomerId(cust.id);
    setIdDocInput(cust.idDoc || '');
    setNameInput((cust.name || '').toUpperCase());
    setAddressInput(cust.address || '');
    setPhoneInput(cust.phone || '');
    setEmailInput(cust.email || '');
    setRegistrationDateInput(cust.registrationDate || (cust.createdAt ? cust.createdAt.slice(0, 10) : todayStr));
    setCutoffDayInput(String(cust.cutoffDay || 10));
    setInternetPlanIdInput(cust.internetPlanId || defaultPlan.id);
    setIsAgreementInput(Boolean(cust.isAgreement));
    setAgreementMonthlyUSDInput(
      cust.agreementMonthlyUSD !== undefined ? String(cust.agreementMonthlyUSD) : '20.00'
    );
    setAgreementNotesInput(cust.agreementNotes || '');

    const savedContracts = cust.contracts && cust.contracts.length > 0 ? cust.contracts : [];
    const firstContract: ContractFormItem =
      savedContracts.length > 0
        ? {
            id: savedContracts[0].id || 'CTR-1',
            contractNumber: savedContracts[0].contractNumber || cust.contractNumber || '',
            ip: savedContracts[0].ip || cust.ip || '',
            mac: savedContracts[0].mac || cust.mac || '',
            address: savedContracts[0].address || cust.address || '',
          }
        : {
            id: 'CTR-1',
            contractNumber: cust.contractNumber || '',
            ip: cust.ip || '',
            mac: cust.mac || '',
            address: cust.address || '',
          };

    setPrimaryContract(firstContract);

    const additional = savedContracts.slice(1).map((c, idx) => ({
      id: c.id || `CTR-${idx + 2}`,
      contractNumber: c.contractNumber || '',
      ip: c.ip || '',
      mac: c.mac || '',
      address: c.address || '',
    }));

    const hasMore = Boolean(cust.hasMoreContracts || additional.length > 0);
    setHasMoreContracts(hasMore);
    setExtraContracts(
      hasMore ? (additional.length > 0 ? additional : [createEmptyContract(2)]) : []
    );

    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleHasMoreContracts = (answer: boolean) => {
    setHasMoreContracts(answer);
    if (answer) {
      setExtraContracts((prev) => (prev.length > 0 ? prev : [createEmptyContract(2)]));
    }
  };

  const handleAddExtraContract = () => {
    setExtraContracts((prev) => [...prev, createEmptyContract(prev.length + 2)]);
  };

  const handleRemoveExtraContract = (index: number) => {
    setExtraContracts((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length === 0) {
        setHasMoreContracts(false);
      }
      return next;
    });
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);
    setSuccessMessage(null);

    const cleanIdDoc = idDocInput.trim().toUpperCase();
    const cleanName = nameInput.trim().toUpperCase();
    const cleanAddress = addressInput.trim();
    const cleanPhone = phoneInput.trim();
    const cleanEmail = emailInput.trim();

    if (cleanIdDoc.length < 3) {
      setFormError('Debe ingresar la Cédula o RIF del cliente (mínimo 3 caracteres).');
      return;
    }
    if (cleanName.length < 2) {
      setFormError('Debe ingresar el Nombre Completo o Razón Social.');
      return;
    }

    const cutoffNum = Math.min(28, Math.max(1, parseInt(cutoffDayInput, 10) || 10));
    const finalRegDate = registrationDateInput || todayStr;
    const chosenPlan =
      availablePlans.find((p) => p.id === internetPlanIdInput) || defaultPlan;

    // MODO: CREAR OTRO CONTRATO PARA UN CLIENTE EXISTENTE
    if (addingContractForCustomer) {
      const existingContracts = getCustomerContractsList(addingContractForCustomer);
      const cleanNewContractNum = newContractDraft.contractNumber.trim();
      const cleanNewAddress = newContractDraft.address.trim();

      if (!cleanNewContractNum) {
        setFormError('Debe ingresar el Número de Contrato para el nuevo contrato.');
        return;
      }

      const dupContract = existingContracts.find(
        (ct) => ct.contractNumber.trim().toUpperCase() === cleanNewContractNum.toUpperCase()
      );
      if (dupContract) {
        setFormError(
          `El número de contrato "${cleanNewContractNum}" ya está registrado para este cliente. Ingrese un número diferente.`
        );
        return;
      }

      if (cleanNewAddress.length < 3) {
        setFormError(
          'Debe ingresar la Dirección del nuevo contrato (debe ser diferente a la dirección ya registrada).'
        );
        return;
      }

      const existingAddresses = [
        addingContractForCustomer.address || '',
        ...existingContracts.map((ct) => ct.address || ''),
      ]
        .map(normalizeAddressKey)
        .filter(Boolean);

      if (existingAddresses.includes(normalizeAddressKey(cleanNewAddress))) {
        setFormError(
          'La dirección del nuevo contrato debe ser diferente a la dirección ya registrada en los contratos existentes de este cliente.'
        );
        return;
      }

      const newContractRecord: CustomerContract = {
        id: `CTR-${existingContracts.length + 1}-${Date.now().toString(36)}`,
        contractNumber: cleanNewContractNum,
        ip: newContractDraft.ip.trim(),
        mac: newContractDraft.mac.trim().toUpperCase(),
        address: cleanNewAddress,
      };

      const allContracts: CustomerContract[] = [...existingContracts, newContractRecord];
      const primaryRef = allContracts[0];

      setIsSaving(true);
      try {
        await saveCustomer(
          {
            idDoc: addingContractForCustomer.idDoc,
            name: cleanName,
            address: addingContractForCustomer.address || primaryRef?.address || cleanNewAddress,
            phone: cleanPhone,
            email: cleanEmail,
            contractNumber: primaryRef?.contractNumber || cleanNewContractNum,
            ip: primaryRef?.ip || '',
            mac: primaryRef?.mac || '',
            hasMoreContracts: allContracts.length > 1,
            contracts: allContracts,
            registrationDate: finalRegDate,
            cutoffDay: cutoffNum,
            cutoffDate: computeDefaultCutoffDate(finalRegDate, cutoffNum),
            internetPlanId: chosenPlan.id,
            internetPlanName: chosenPlan.name,
            isAgreement: isAgreementInput,
            ...(isAgreementInput
              ? {
                  agreementMonthlyUSD: Math.max(
                    0,
                    Math.round((parseFloat(agreementMonthlyUSDInput.replace(',', '.')) || 0) * 100) /
                      100
                  ),
                  agreementNotes: agreementNotesInput.trim().slice(0, 300),
                }
              : {}),
            internetServiceStatus: evaluateCustomerServiceStatus({
              ...addingContractForCustomer,
              registrationDate: finalRegDate,
              cutoffDay: cutoffNum,
            }),
            ...(addingContractForCustomer.lastPaidMonth
              ? { lastPaidMonth: addingContractForCustomer.lastPaidMonth }
              : {}),
          },
          addingContractForCustomer.id
        );

        setSuccessMessage(
          `Nuevo contrato "${cleanNewContractNum}" agregado correctamente al cliente "${cleanName}" (${addingContractForCustomer.idDoc}). Total contratos: ${allContracts.length}.`
        );
        resetForm();
        setIsFormOpen(false);
      } catch (err: any) {
        setFormError(
          `No se pudo agregar el nuevo contrato en la nube: ${err?.message || String(err)}`
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // MODO NORMAL: REGISTRO DE CLIENTE NUEVO O EDICIÓN COMPLETA
    const dup = findCustomerByIdDoc(customers, cleanIdDoc, editingCustomerId);
    if (dup) {
      setDismissedMatchCustomerId(null);
      setFormError(
        `Este cliente ya existe: "${dup.name}" (${dup.idDoc}). Si desea crearle otro contrato, haga clic en "Sí, crear otro contrato" arriba.`
      );
      return;
    }

    const cleanPrimary: CustomerContract = {
      id: primaryContract.id || 'CTR-1',
      contractNumber: primaryContract.contractNumber.trim(),
      ip: primaryContract.ip.trim(),
      mac: primaryContract.mac.trim().toUpperCase(),
      address: primaryContract.address.trim() || cleanAddress,
    };

    if (!cleanPrimary.contractNumber) {
      setFormError('Debe ingresar el Número de Contrato del cliente.');
      return;
    }

    const activeExtras: CustomerContract[] = hasMoreContracts
      ? extraContracts
          .map((ct, idx) => ({
            id: ct.id || `CTR-${idx + 2}`,
            contractNumber: ct.contractNumber.trim(),
            ip: ct.ip.trim(),
            mac: ct.mac.trim().toUpperCase(),
            address: ct.address.trim(),
          }))
          .filter((ct) => ct.contractNumber || ct.ip || ct.mac || ct.address)
      : [];

    if (hasMoreContracts && activeExtras.length === 0) {
      setFormError(
        'Seleccionó que tiene más contratos: complete al menos el Contrato #2 (Número de Contrato, IP, MAC y Dirección) o cambie a "No".'
      );
      return;
    }

    const incompleteExtraIndex = activeExtras.findIndex((ct) => !ct.contractNumber);
    if (incompleteExtraIndex !== -1) {
      setFormError(
        `Debe ingresar el Número de Contrato para el Contrato #${incompleteExtraIndex + 2}.`
      );
      return;
    }

    const allContracts: CustomerContract[] = [cleanPrimary, ...activeExtras];
    const existingCustomer = editingCustomerId
      ? customers.find((c) => c.id === editingCustomerId)
      : undefined;

    setIsSaving(true);
    try {
      await saveCustomer(
        {
          idDoc: cleanIdDoc,
          name: cleanName,
          address: cleanAddress,
          phone: cleanPhone,
          email: cleanEmail,
          contractNumber: cleanPrimary.contractNumber,
          ip: cleanPrimary.ip,
          mac: cleanPrimary.mac,
          hasMoreContracts: activeExtras.length > 0,
          contracts: allContracts,
          registrationDate: finalRegDate,
          cutoffDay: cutoffNum,
          cutoffDate: computeDefaultCutoffDate(finalRegDate, cutoffNum),
          internetPlanId: chosenPlan.id,
          internetPlanName: chosenPlan.name,
          isAgreement: isAgreementInput,
          ...(isAgreementInput
            ? {
                agreementMonthlyUSD: Math.max(
                  0,
                  Math.round((parseFloat(agreementMonthlyUSDInput.replace(',', '.')) || 0) * 100) /
                    100
                ),
                agreementNotes: agreementNotesInput.trim().slice(0, 300),
              }
            : {}),
          internetServiceStatus: existingCustomer
            ? evaluateCustomerServiceStatus({
                ...existingCustomer,
                registrationDate: finalRegDate,
                cutoffDay: cutoffNum,
              })
            : 'PENDIENTE',
          ...(existingCustomer?.lastPaidMonth
            ? { lastPaidMonth: existingCustomer.lastPaidMonth }
            : {}),
        },
        editingCustomerId || undefined
      );

      setSuccessMessage(
        editingCustomerId
          ? `Cliente "${cleanName}" (${cleanIdDoc}) actualizado correctamente.`
          : `Cliente "${cleanName}" (${cleanIdDoc}) registrado correctamente.`
      );
      resetForm();
      setIsFormOpen(false);
    } catch (err: any) {
      setFormError(
        `No se pudo guardar el cliente en la nube: ${err?.message || String(err)}`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!customerToDelete || isDeleting) return;
    const movSummary = getCustomerMovementsSummary(customerToDelete);
    if (!movSummary.canDelete) {
      setFormError(movSummary.reason);
      setCustomerToDelete(null);
      return;
    }
    setIsDeleting(true);
    setFormError(null);
    try {
      const deletedName = customerToDelete.name;
      const deletedDoc = customerToDelete.idDoc;
      await deleteCustomer(customerToDelete.id);
      setCustomerToDelete(null);
      if (editingCustomerId === customerToDelete.id) {
        resetForm();
        setIsFormOpen(false);
      }
      setSuccessMessage(`Cliente "${deletedName}" (${deletedDoc}) eliminado del registro.`);
    } catch (err: any) {
      setFormError(
        `No se pudo eliminar el cliente: ${err?.message || String(err)}`
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const agreementCount = useMemo(
    () => customers.filter((c) => Boolean(c.isAgreement)).length,
    [customers]
  );

  const agreementStatsByCustomer = useMemo(() => {
    const map = new Map<string, { count: number; totalUSD: number; lastMonth: string }>();
    for (const p of internetPayments) {
      if (!p.isAgreementOffset) continue;
      const keys = [p.customerId, (p.customerIdDoc || '').trim().toUpperCase()].filter(Boolean);
      const valUSD = Number(p.agreementOffsetUSD ?? p.totalDueUSD ?? 0);
      for (const k of keys) {
        const prev = map.get(k) || { count: 0, totalUSD: 0, lastMonth: '' };
        prev.count += 1;
        prev.totalUSD = Math.round((prev.totalUSD + valUSD) * 100) / 100;
        if (p.billingMonth && (!prev.lastMonth || p.billingMonth > prev.lastMonth)) {
          prev.lastMonth = p.billingMonth;
        }
        map.set(k, prev);
      }
    }
    return map;
  }, [internetPayments]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...customers].sort((a, b) =>
      (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
    );
    const byMode =
      filterMode === 'agreement' ? sorted.filter((c) => Boolean(c.isAgreement)) : sorted;
    if (!q) return byMode;

    return byMode.filter((c) => {
      const contractsText = getCustomerContractsList(c)
        .map((ct) => `${ct.contractNumber} ${ct.ip} ${ct.mac} ${ct.address}`)
        .join(' ')
        .toLowerCase();

      return (
        (c.idDoc || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.agreementNotes || '').toLowerCase().includes(q) ||
        contractsText.includes(q)
      );
    });
  }, [customers, searchQuery, filterMode]);

  return (
    <div className="space-y-3 font-sans text-slate-900">
      {/* 1. BARRA SUPERIOR DE CONTROL */}
      <div className="bg-[#ece9d8] border border-[#c8c3b4] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-[#0b3c75]" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900">
                Registro &amp; Directorio de Clientes
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#fefce8] text-[#0b3c75] border border-[#94a3b8]">
                {customers.length} Registrados
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Cédula/RIF, Razón Social, Dirección, Teléfono, Correo, Contratos, IP, MAC y Dirección por contrato.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs w-full lg:w-auto lg:flex-1 lg:justify-end">
          <div className="relative flex-1 min-w-[240px] sm:max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por Cédula, Nombre, Contrato, IP o MAC..."
              className="w-full bg-white border border-[#94a3b8] pl-8 pr-7 py-1.5 text-xs text-slate-900 rounded-xs outline-none focus:border-[#0b3c75]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
                title="Limpiar búsqueda"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenCreateForm}
            className="tpv-btn-primary flex items-center gap-1.5 px-3 py-1.5 font-bold cursor-pointer shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Registrar Nuevo Cliente</span>
          </button>
        </div>
      </div>

      {/* MENSAJE DE ÉXITO */}
      {successMessage && (
        <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center justify-between text-xs text-[#166534]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* MENSAJE DE ERROR */}
      {formError && !isFormOpen && (
        <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] flex items-center justify-between text-xs text-[#991b1b]">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. FORMULARIO DE REGISTRO / EDICIÓN DE CLIENTE */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveClient}
          className="bg-[#ece9d8] border-2 border-[#0b3c75] p-3.5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#c8c3b4]">
            <div className="flex items-center gap-2">
              {addingContractForCustomer ? (
                <Plus className="w-4 h-4 text-[#15803d]" />
              ) : editingCustomerId ? (
                <Edit3 className="w-4 h-4 text-[#0b3c75]" />
              ) : (
                <UserPlus className="w-4 h-4 text-[#0b3c75]" />
              )}
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {addingContractForCustomer
                    ? `Agregar Nuevo Contrato a Cliente Existente — ${addingContractForCustomer.name}`
                    : editingCustomerId
                    ? 'Modificar Información del Cliente'
                    : 'Registrar Nuevo Cliente'}
                </h2>
                <p className="text-[11px] text-slate-600">
                  {addingContractForCustomer
                    ? 'Se cargaron los datos del cliente. Ingrese el nuevo contrato con una dirección diferente.'
                    : 'Complete los datos del cliente y la información técnica de sus contratos.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#b91c1c] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cerrar</span>
            </button>
          </div>

          {formError && (
            <div className="p-2 bg-[#fee2e2] border border-[#dc2626] flex items-center gap-2 text-xs text-[#991b1b] font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* ALERTA EN VIVO: CLIENTE YA EXISTE AL INTRODUCIR LA CÉDULA */}
          {matchedExistingCustomer &&
            matchedExistingCustomer.id !== dismissedMatchCustomerId && (
              <div className="p-3 bg-[#fef9c3] border-2 border-[#ca8a04] space-y-2 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#854d0e] text-sm">
                      <AlertCircle className="w-4 h-4 text-[#ca8a04] shrink-0" />
                      <span>
                        Este cliente ya existe: {matchedExistingCustomer.name} (Cédula / RIF:{' '}
                        <span className="font-mono">{matchedExistingCustomer.idDoc}</span>)
                      </span>
                    </div>
                    <p className="text-[12px] font-bold text-slate-900">
                      ¿Desea crearle otro contrato? Se traerán todos los datos del cliente excepto la
                      dirección, ya que debe ser diferente.
                    </p>
                    <div className="text-[11px] text-slate-700 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        Contratos actuales:{' '}
                        <strong>{getCustomerContractsList(matchedExistingCustomer).length}</strong>
                      </span>
                      {matchedExistingCustomer.phone && (
                        <span>
                          Tel: <strong className="font-mono">{matchedExistingCustomer.phone}</strong>
                        </span>
                      )}
                      {matchedExistingCustomer.address && (
                        <span>
                          Dir. registrada: <strong>{matchedExistingCustomer.address}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAcceptAddContractToExisting(matchedExistingCustomer)}
                      className="tpv-btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Sí, crear otro contrato</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedMatchCustomerId(matchedExistingCustomer.id)}
                      className="tpv-btn-bevel px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                </div>
              </div>
            )}

          {/* AVISO DE MODO "CREAR OTRO CONTRATO" ACTIVO */}
          {addingContractForCustomer && (
            <div className="p-2.5 bg-[#e0f2fe] border border-[#0284c7] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#0c4a6e]">
                <span className="font-bold">
                  Modo Nuevo Contrato activo para {addingContractForCustomer.name} ({addingContractForCustomer.idDoc}).
                </span>{' '}
                <span>
                  Todos los datos fueron cargados automáticamente; complete abajo el nuevo contrato con una{' '}
                  <strong>dirección diferente</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-semibold text-slate-800 cursor-pointer"
              >
                Registrar otro cliente diferente
              </button>
            </div>
          )}

          {/* DATOS DEL CLIENTE */}
          <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
            <span className="tpv-groupbox-title">Datos Generales del Cliente</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Cédula / RIF <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  readOnly={Boolean(addingContractForCustomer)}
                  value={idDocInput}
                  onChange={(e) => {
                    setIdDocInput(e.target.value.toUpperCase());
                    setDismissedMatchCustomerId(null);
                  }}
                  placeholder="Ej. V-18456789 o J-40123456-7"
                  maxLength={40}
                  className={`w-full border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-slate-900 uppercase ${
                    addingContractForCustomer ? 'bg-[#f1f0ea] cursor-not-allowed' : 'bg-[#fefce8]'
                  }`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Nombre Completo / Razón Social <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value.toUpperCase())}
                  placeholder="EJ. JUAN CARLOS PÉREZ / INVERSIONES REDSURCA C.A."
                  maxLength={160}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-semibold text-slate-900 uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Ej. 0414-1234567"
                  maxLength={40}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Ej. cliente@correo.com"
                  maxLength={120}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs text-slate-900"
                />
              </div>

              {!addingContractForCustomer ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                    Dirección Principal
                  </label>
                  <input
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="Ej. Av. Bolívar, Sector Centro, Casa #12"
                    maxLength={250}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs text-slate-900"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Dirección del Nuevo Contrato
                  </label>
                  <div className="w-full bg-[#f1f0ea] border border-[#cbd5e1] px-2.5 py-1 text-[11px] text-[#0369a1] font-semibold">
                    Se ingresa abajo (debe ser diferente a las existentes)
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Plan de Internet Suscrito
                </label>
                <select
                  value={internetPlanIdInput}
                  onChange={(e) => setInternetPlanIdInput(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-semibold text-slate-900"
                >
                  {availablePlans.map((pl) => {
                    const tot = Math.round(pl.priceUSD * (1 + (pl.taxRate ?? 0.16)) * 100) / 100;
                    return (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} (${pl.priceUSD.toFixed(2)} + IVA = ${tot.toFixed(2)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Fecha de Inscripción
                </label>
                <input
                  type="date"
                  value={registrationDateInput}
                  onChange={(e) => setRegistrationDateInput(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Día de Corte (Por defecto día 10 a las 00:00)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={cutoffDayInput}
                    onChange={(e) => setCutoffDayInput(e.target.value)}
                    className="w-20 bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-[#0b3c75]"
                  />
                  <span className="text-[11px] text-slate-600 font-mono">
                    Próx. Corte:{' '}
                    <strong>
                      {computeDefaultCutoffDate(
                        registrationDateInput,
                        parseInt(cutoffDayInput, 10) || 10
                      )}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* CONVENIO / CANJE SIN FACTURA DE COBRO */}
            <div
              className={`mt-2.5 p-2.5 border transition-colors ${
                isAgreementInput
                  ? 'bg-[#eef2ff] border-[#4338ca]'
                  : 'bg-[#f8fafc] border-[#cbd5e1]'
              }`}
            >
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAgreementInput}
                  onChange={(e) => setIsAgreementInput(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#4338ca] cursor-pointer"
                />
                <div className="text-xs">
                  <div className="font-bold text-[#312e81] flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-[#4338ca]" />
                    <span>
                      Cliente por Convenio / Canje (Sin factura de cobro — Rebaja contra gastos)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Activa esta opción para clientes a los que no se les genera factura de cobro,
                    pero necesitas llevar el control mensual de la deuda para rebajarla contra
                    gastos que tienes con ellos.
                  </p>
                </div>
              </label>

              {isAgreementInput && (
                <div className="mt-2.5 pt-2.5 border-t border-[#c7d2fe] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-[#312e81] mb-0.5">
                      Valor Mensual del Convenio ($ USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={agreementMonthlyUSDInput}
                      onChange={(e) => setAgreementMonthlyUSDInput(e.target.value)}
                      placeholder="20.00"
                      className="w-full bg-white border border-[#6366f1] px-2.5 py-1 text-xs font-mono font-bold text-[#312e81]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#312e81] mb-0.5">
                      Concepto / Detalle del Convenio (Gasto a rebajar)
                    </label>
                    <input
                      type="text"
                      value={agreementNotesInput}
                      onChange={(e) => setAgreementNotesInput(e.target.value)}
                      placeholder="Ej. Alquiler de torre / espacio en techo, mantenimiento eléctrico, suministros..."
                      maxLength={300}
                      className="w-full bg-white border border-[#6366f1] px-2.5 py-1 text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECCIÓN DEDICADA CUANDO SE ESTÁ CREANDO OTRO CONTRATO PARA UN CLIENTE EXISTENTE */}
          {addingContractForCustomer ? (
            <div ref={newContractSectionRef} className="space-y-3">
              {/* Contratos existentes del cliente (solo lectura para referencia) */}
              <div className="tpv-groupbox pt-3 pb-2.5 px-3 bg-[#f8fafc] space-y-1.5">
                <span className="tpv-groupbox-title">
                  Contratos Existentes del Cliente ({getCustomerContractsList(addingContractForCustomer).length} — se conservan intactos)
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {getCustomerContractsList(addingContractForCustomer).map((ct, idx) => (
                    <div
                      key={ct.id || idx}
                      className="p-2 bg-white border border-[#cbd5e1] text-[11px] space-y-0.5"
                    >
                      <div className="font-mono font-bold text-[#0b3c75]">
                        Contrato #{idx + 1}: {ct.contractNumber || '—'}
                      </div>
                      <div className="text-slate-700 flex items-start gap-1">
                        <MapPin className="w-3 h-3 text-slate-500 shrink-0 mt-0.5" />
                        <span>
                          <strong>Dirección registrada:</strong>{' '}
                          {ct.address || addingContractForCustomer.address || 'Sin dirección'}
                        </span>
                      </div>
                      {(ct.ip || ct.mac) && (
                        <div className="text-[10px] font-mono text-slate-500">
                          {ct.ip ? `IP: ${ct.ip}` : ''} {ct.mac ? `· MAC: ${ct.mac}` : ''}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Formulario del Nuevo Contrato */}
              <div className="tpv-groupbox pt-3 pb-3 px-3 bg-[#f0f9ff] border-[#0284c7] space-y-2.5">
                <span className="tpv-groupbox-title text-[#0369a1]">
                  Nuevo Contrato #{getCustomerContractsList(addingContractForCustomer).length + 1} (Dirección Diferente Obligatoria)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-900 mb-0.5">
                      N° de Nuevo Contrato <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newContractDraft.contractNumber}
                      onChange={(e) =>
                        setNewContractDraft((prev) => ({
                          ...prev,
                          contractNumber: e.target.value,
                        }))
                      }
                      placeholder={`Ej. CTR-00${getCustomerContractsList(addingContractForCustomer).length + 1}00`}
                      maxLength={64}
                      className="w-full bg-[#e0f2fe] border-2 border-[#0284c7] px-2.5 py-1 text-xs font-mono font-bold text-[#0b3c75]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-900 mb-0.5">
                      Dirección IP
                    </label>
                    <input
                      type="text"
                      value={newContractDraft.ip}
                      onChange={(e) =>
                        setNewContractDraft((prev) => ({ ...prev, ip: e.target.value }))
                      }
                      placeholder="Ej. 192.168.20.110"
                      maxLength={64}
                      className="w-full bg-[#e0f2fe] border-2 border-[#0284c7] px-2.5 py-1 text-xs font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-900 mb-0.5">
                      Dirección MAC
                    </label>
                    <input
                      type="text"
                      value={newContractDraft.mac}
                      onChange={(e) =>
                        setNewContractDraft((prev) => ({
                          ...prev,
                          mac: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="Ej. AA:BB:CC:11:22:33"
                      maxLength={64}
                      className="w-full bg-[#e0f2fe] border-2 border-[#0284c7] px-2.5 py-1 text-xs font-mono uppercase text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#0c4a6e] mb-0.5">
                      Dirección del Nuevo Contrato <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newContractDraft.address}
                      onChange={(e) =>
                        setNewContractDraft((prev) => ({
                          ...prev,
                          address: e.target.value,
                        }))
                      }
                      placeholder="Ingrese una dirección diferente..."
                      maxLength={250}
                      className="w-full bg-[#e0f2fe] border-2 border-[#0284c7] px-2.5 py-1 text-xs font-semibold text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
          {/* CONTRATO PRINCIPAL (#1) */}
          <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5">
            <span className="tpv-groupbox-title">Contrato Principal (#1)</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  N° de Contrato <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={primaryContract.contractNumber}
                  onChange={(e) =>
                    setPrimaryContract((prev) => ({
                      ...prev,
                      contractNumber: e.target.value,
                    }))
                  }
                  placeholder="Ej. CTR-00145"
                  maxLength={64}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono font-bold text-[#0b3c75]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Dirección IP
                </label>
                <input
                  type="text"
                  value={primaryContract.ip}
                  onChange={(e) =>
                    setPrimaryContract((prev) => ({ ...prev, ip: e.target.value }))
                  }
                  placeholder="Ej. 192.168.20.105"
                  maxLength={64}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                  Dirección MAC
                </label>
                <input
                  type="text"
                  value={primaryContract.mac}
                  onChange={(e) =>
                    setPrimaryContract((prev) => ({
                      ...prev,
                      mac: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Ej. AA:BB:CC:11:22:33"
                  maxLength={64}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs font-mono uppercase text-slate-900"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <label className="text-[11px] font-bold text-slate-800">
                    Dirección del Contrato #1
                  </label>
                  {addressInput.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setPrimaryContract((prev) => ({
                          ...prev,
                          address: addressInput.trim(),
                        }))
                      }
                      className="text-[10px] text-[#0b3c75] underline cursor-pointer"
                    >
                      Usar principal
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={primaryContract.address}
                  onChange={(e) =>
                    setPrimaryContract((prev) => ({
                      ...prev,
                      address: e.target.value,
                    }))
                  }
                  placeholder="Dirección exacta de este contrato"
                  maxLength={250}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1 text-xs text-slate-900"
                />
              </div>
            </div>

            {/* PREGUNTA: ¿TIENE MÁS CONTRATOS? SÍ / NO */}
            <div className="pt-2 border-t border-[#cbd5e1] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-900">
                  ¿Tiene más contratos?
                </span>
                <div className="inline-flex border border-[#94a3b8] bg-white">
                  <button
                    type="button"
                    onClick={() => handleToggleHasMoreContracts(false)}
                    className={`px-3 py-1 text-xs font-bold cursor-pointer ${
                      !hasMoreContracts
                        ? 'bg-[#0b3c75] text-white'
                        : 'bg-[#f1f0ea] text-slate-700 hover:bg-white'
                    }`}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleHasMoreContracts(true)}
                    className={`px-3 py-1 text-xs font-bold border-l border-[#94a3b8] cursor-pointer ${
                      hasMoreContracts
                        ? 'bg-[#15803d] text-white'
                        : 'bg-[#f1f0ea] text-slate-700 hover:bg-white'
                    }`}
                  >
                    Sí
                  </button>
                </div>
              </div>

              {hasMoreContracts && (
                <button
                  type="button"
                  onClick={handleAddExtraContract}
                  className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#0b3c75] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Otro Contrato</span>
                </button>
              )}
            </div>
          </div>

          {/* CONTRATOS ADICIONALES (SI "¿Tiene más contratos?" = SÍ) */}
          {hasMoreContracts && (
            <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5 bg-[#f8fafc]">
              <span className="tpv-groupbox-title">
                Contratos Adicionales ({extraContracts.length})
              </span>

              <div className="space-y-2.5">
                {extraContracts.map((ct, idx) => (
                  <div
                    key={ct.id}
                    className="p-2.5 bg-white border border-[#94a3b8] space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-1">
                      <span className="text-xs font-bold text-[#0b3c75] flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        Contrato #{idx + 2}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExtraContract(idx)}
                        className="text-[11px] font-semibold text-[#b91c1c] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Quitar</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                          N° de Contrato #{idx + 2} <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={ct.contractNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraContracts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, contractNumber: val } : item
                              )
                            );
                          }}
                          placeholder={`Ej. CTR-00${idx + 2}00`}
                          maxLength={64}
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono font-bold text-[#0b3c75]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                          Dirección IP
                        </label>
                        <input
                          type="text"
                          value={ct.ip}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraContracts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, ip: val } : item
                              )
                            );
                          }}
                          placeholder="Ej. 192.168.20.106"
                          maxLength={64}
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                          Dirección MAC
                        </label>
                        <input
                          type="text"
                          value={ct.mac}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setExtraContracts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, mac: val } : item
                              )
                            );
                          }}
                          placeholder="Ej. 11:22:33:AA:BB:CC"
                          maxLength={64}
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs font-mono uppercase text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                          Dirección del Contrato #{idx + 2}
                        </label>
                        <input
                          type="text"
                          value={ct.address}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExtraContracts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, address: val } : item
                              )
                            );
                          }}
                          placeholder="Dirección exacta de este contrato"
                          maxLength={250}
                          className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1 text-xs text-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
            </>
          )}

          {/* BOTONES DE GUARDADO */}
          <div className="flex items-center justify-end gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="tpv-btn-primary px-5 py-1.5 font-bold cursor-pointer disabled:opacity-60"
            >
              {isSaving
                ? 'Guardando...'
                : addingContractForCustomer
                ? 'Guardar Nuevo Contrato'
                : editingCustomerId
                ? 'Guardar Cambios del Cliente'
                : 'Guardar Cliente'}
            </button>
          </div>
        </form>
      )}

      {/* 3. TABLA DE CLIENTES REGISTRADOS */}
      <div className="bg-white border border-[#94a3b8] overflow-hidden">
        <div className="bg-[#f1f0ea] px-3 py-2 border-b border-[#cbd5e1] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#0b3c75] uppercase">
              Clientes Registrados ({filteredCustomers.length})
            </span>
            <div className="inline-flex border border-[#94a3b8] bg-white text-[11px]">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-0.5 font-bold cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-[#0b3c75] text-white'
                    : 'bg-[#f8fafc] text-slate-700 hover:bg-white'
                }`}
              >
                Todos ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('agreement')}
                className={`px-2.5 py-0.5 font-bold border-l border-[#94a3b8] flex items-center gap-1 cursor-pointer ${
                  filterMode === 'agreement'
                    ? 'bg-[#4338ca] text-white'
                    : 'bg-[#eef2ff] text-[#312e81] hover:bg-white'
                }`}
              >
                <Handshake className="w-3 h-3" />
                <span>Por Convenio ({agreementCount})</span>
              </button>
            </div>
          </div>
          <span className="text-[11px] text-slate-600">
            Usa &quot;Control Meses&quot; en clientes por convenio para registrar rebajas contra gastos sin generar factura.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#ece9d8] text-slate-800 font-semibold border-b border-[#94a3b8]">
                <th className="py-2 px-3 border-r border-[#cbd5e1] font-mono">Cédula / RIF</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Nombre / Razón Social</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Contacto &amp; Dirección</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Contratos (N° / IP / MAC / Dirección)</th>
                <th className="py-2 px-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                    {searchQuery
                      ? 'No se encontraron clientes que coincidan con la búsqueda.'
                      : 'No hay clientes registrados todavía. Presiona "Registrar Nuevo Cliente" para agregar el primero.'}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => {
                  const contractsList = getCustomerContractsList(cust);
                  return (
                    <tr key={cust.id} className="tpv-row-yellow align-top">
                      <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono font-bold text-[#0b3c75] whitespace-nowrap">
                        {cust.idDoc}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb]">
                        <div className="font-bold text-slate-900">{cust.name}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1">
                          {contractsList.length > 1 ? (
                            <span className="inline-block px-1.5 py-0.2 bg-[#dcfce7] text-[#166534] border border-[#86efac] font-bold">
                              {contractsList.length} Contratos
                            </span>
                          ) : (
                            <span>{contractsList.length === 1 ? '1 Contrato' : 'Sin contrato asignado'}</span>
                          )}
                          {(() => {
                            const st = evaluateCustomerServiceStatus(cust);
                            return (
                              <span
                                className={`inline-block px-1.5 py-0.2 font-bold border ${
                                  st === 'ACTIVO'
                                    ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                                    : st === 'CORTADO'
                                    ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                                    : 'bg-[#fef9c3] text-[#854d0e] border-[#fde047]'
                                }`}
                              >
                                {st}
                              </span>
                            );
                          })()}
                          {cust.isAgreement && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 bg-[#eef2ff] text-[#312e81] border border-[#6366f1] font-bold">
                              <Handshake className="w-2.5 h-2.5" />
                              CONVENIO · ${(cust.agreementMonthlyUSD ?? 20).toFixed(2)}/mes
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-0.5 font-mono">
                          Plan: {cust.internetPlanName || defaultPlan.name} · Inscr:{' '}
                          {cust.registrationDate || cust.createdAt.slice(0, 10)} · Corte: Día{' '}
                          {cust.cutoffDay || 10}
                        </div>
                        {cust.isAgreement && (() => {
                          const agStats =
                            agreementStatsByCustomer.get(cust.id) ||
                            agreementStatsByCustomer.get((cust.idDoc || '').trim().toUpperCase());
                          return (
                            <div className="mt-1 p-1.5 bg-[#eef2ff] border border-[#c7d2fe] text-[10px] text-[#312e81] space-y-0.5">
                              <div className="font-semibold">
                                Sin factura de cobro · Rebajados:{' '}
                                <strong>{agStats?.count ?? 0} mes(es)</strong> (
                                <strong className="font-mono">
                                  ${(agStats?.totalUSD ?? 0).toFixed(2)} USD
                                </strong>
                                )
                                {agStats?.lastMonth ? (
                                  <span className="ml-1 font-mono text-[#4338ca]">
                                    · Últ: {agStats.lastMonth}
                                  </span>
                                ) : null}
                              </div>
                              {cust.agreementNotes && (
                                <div className="text-slate-700 truncate max-w-xs" title={cust.agreementNotes}>
                                  Convenio: {cust.agreementNotes}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] space-y-0.5 text-[11px]">
                        {cust.phone && (
                          <div className="flex items-center gap-1 text-slate-800 font-mono">
                            <Phone className="w-3 h-3 text-[#15803d] shrink-0" />
                            <span>{cust.phone}</span>
                          </div>
                        )}
                        {cust.email && (
                          <div className="flex items-center gap-1 text-slate-700">
                            <Mail className="w-3 h-3 text-[#0b3c75] shrink-0" />
                            <span>{cust.email}</span>
                          </div>
                        )}
                        {cust.address && (
                          <div className="flex items-start gap-1 text-slate-600">
                            <MapPin className="w-3 h-3 text-slate-500 shrink-0 mt-0.5" />
                            <span>{cust.address}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 border-r border-[#e5e7eb] space-y-1.5">
                        {contractsList.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">Sin contratos</span>
                        ) : (
                          contractsList.map((ct, idx) => (
                            <div
                              key={ct.id || idx}
                              className="p-1.5 bg-[#f8fafc] border border-[#cbd5e1] text-[11px] space-y-0.5"
                            >
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                <span className="font-mono font-bold text-[#0b3c75]">
                                  Contrato #{idx + 1}: {ct.contractNumber || '—'}
                                </span>
                                {ct.ip && (
                                  <span className="font-mono text-slate-800 flex items-center gap-1">
                                    <Network className="w-3 h-3 text-[#15803d]" />
                                    IP: <strong>{ct.ip}</strong>
                                  </span>
                                )}
                                {ct.mac && (
                                  <span className="font-mono text-slate-800">
                                    MAC: <strong>{ct.mac}</strong>
                                  </span>
                                )}
                              </div>
                              {ct.address && (
                                <div className="text-slate-600 flex items-start gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                                  <span>{ct.address}</span>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </td>
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                          {cust.isAgreement && (
                            <button
                              type="button"
                              onClick={() => setAgreementModalCustomer(cust)}
                              className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#4338ca] text-white border border-[#312e81] hover:bg-[#3730a3] cursor-pointer"
                              title="Llevar control de meses rebajados contra gastos (sin factura)"
                            >
                              <Handshake className="w-3 h-3" />
                              <span>Control Meses</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenEditForm(cust)}
                            className="tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] cursor-pointer"
                            title="Modificar toda la información del cliente"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Modificar</span>
                          </button>
                          {(() => {
                            const movSummary = getCustomerMovementsSummary(cust);
                            return (
                              <button
                                type="button"
                                disabled={!movSummary.canDelete}
                                onClick={() => {
                                  if (movSummary.canDelete) {
                                    setCustomerToDelete(cust);
                                  }
                                }}
                                className={`tpv-btn-bevel flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold ${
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
                                <span>Eliminar</span>
                              </button>
                            );
                          })()}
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

      {/* 4. MODAL DE DOBLE CONFIRMACIÓN DE ELIMINACIÓN */}
      {(() => {
        const deleteSummary = customerToDelete
          ? getCustomerMovementsSummary(customerToDelete)
          : null;
        return (
          <ConfirmDeleteModal
            isOpen={Boolean(customerToDelete)}
            title="Eliminar Cliente"
            warningTitle="Se eliminará este cliente del registro"
            description="Este cliente no tiene movimientos registrados. Esta acción eliminará permanentemente toda la información y contratos asociados."
            secondWarningQuestion={
              customerToDelete
                ? `¿Está seguro de eliminar al cliente "${customerToDelete.name}" (${customerToDelete.idDoc})?`
                : '¿Está seguro de eliminar este cliente?'
            }
            blockedReason={
              deleteSummary && !deleteSummary.canDelete ? deleteSummary.reason : null
            }
            details={
              customerToDelete && deleteSummary ? (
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
                    <strong className={deleteSummary.canDelete ? 'text-[#15803d]' : 'text-[#b91c1c]'}>
                      {deleteSummary.totalCount === 0
                        ? '0 (Apto para eliminar)'
                        : `${deleteSummary.totalCount} movimiento(s)`}
                    </strong>
                  </div>
                </>
              ) : undefined
            }
            isLoading={isDeleting}
            onCancel={() => setCustomerToDelete(null)}
            onConfirm={handleConfirmDelete}
          />
        );
      })()}

      {/* 5. MODAL DE CONTROL DE MESES POR CONVENIO / CANJE */}
      <AgreementControlModal
        customer={agreementModalCustomer}
        onClose={() => setAgreementModalCustomer(null)}
      />
    </div>
  );
};
