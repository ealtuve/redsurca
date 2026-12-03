import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  Handshake,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { CustomerContract, CustomerRecord, InternetPayment } from '../types/inventory';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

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

const formatMonthEs = (ym: string): string => {
  const parts = (ym || '').split('-');
  if (parts.length !== 2) return ym || '—';
  const mo = parseInt(parts[1], 10);
  if (!Number.isFinite(mo) || mo < 1 || mo > 12) return ym;
  return `${MONTH_NAMES_ES[mo - 1]} ${parts[0]}`;
};

const getContractsList = (cust: CustomerRecord): CustomerContract[] => {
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

interface AgreementControlModalProps {
  customer: CustomerRecord | null;
  onClose: () => void;
}

export const AgreementControlModal: React.FC<AgreementControlModalProps> = ({
  customer,
  onClose,
}) => {
  const {
    internetPayments,
    registerInternetPayment,
    deleteInternetPayment,
    exchangeRate,
    currentUser,
  } = useInventory();

  const currentMonthStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const contracts = useMemo(() => (customer ? getContractsList(customer) : []), [customer]);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [selectedContract, setSelectedContract] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [expenseConcept, setExpenseConcept] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<InternetPayment | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const effectiveContract =
    selectedContract || contracts[0]?.contractNumber || customer?.contractNumber || 'CONVENIO';
  const defaultMonthly = customer?.agreementMonthlyUSD ?? 20;
  const effectiveAmountStr = amountInput !== '' ? amountInput : defaultMonthly.toFixed(2);
  const effectiveConcept =
    expenseConcept !== '' ? expenseConcept : customer?.agreementNotes || '';

  const customerRecords = useMemo(() => {
    if (!customer) return [];
    const normDoc = (customer.idDoc || '').trim().toUpperCase();
    return internetPayments
      .filter(
        (p) =>
          p.customerId === customer.id ||
          (normDoc && (p.customerIdDoc || '').trim().toUpperCase() === normDoc)
      )
      .sort((a, b) => (b.billingMonth || '').localeCompare(a.billingMonth || ''));
  }, [customer, internetPayments]);

  const agreementRecords = useMemo(
    () => customerRecords.filter((p) => Boolean(p.isAgreementOffset) || p.status === 'PAGADO'),
    [customerRecords]
  );

  const totalOffsetUSD = useMemo(() => {
    return (
      Math.round(
        agreementRecords.reduce(
          (sum, p) =>
            sum +
            (p.isAgreementOffset
              ? p.agreementOffsetUSD ?? p.totalDueUSD ?? 0
              : p.paidUSD ?? 0),
          0
        ) * 100
      ) / 100
    );
  }, [agreementRecords]);

  if (!customer) return null;

  const isMonthAlreadyCovered = agreementRecords.some(
    (p) =>
      p.billingMonth === selectedMonth &&
      ((p.contractNumber || '').trim().toUpperCase() === effectiveContract.trim().toUpperCase() ||
        contracts.length <= 1)
  );

  const handleRegisterMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const monthVal = selectedMonth.trim();
    if (!/^\d{4}-\d{2}$/.test(monthVal)) {
      setErrorMsg('Seleccione un mes válido (Año-Mes).');
      return;
    }

    if (isMonthAlreadyCovered) {
      setErrorMsg(
        `El mes ${formatMonthEs(monthVal)} ya está registrado para el contrato ${effectiveContract}.`
      );
      return;
    }

    const parsedAmount = Math.max(
      0,
      Math.round((parseFloat(effectiveAmountStr.replace(',', '.')) || 0) * 100) / 100
    );
    const cleanConcept = (effectiveConcept || 'Rebaja mensual contra gastos por convenio')
      .trim()
      .slice(0, 300);

    const rate = exchangeRate > 0 ? Math.round(exchangeRate * 100) / 100 : 1;
    const totalDueBs = Math.round(parsedAmount * rate * 100) / 100;

    setIsSaving(true);
    try {
      await registerInternetPayment({
        date: new Date().toISOString(),
        billingMonth: monthVal,
        customerId: customer.id,
        customerIdDoc: customer.idDoc,
        customerName: customer.name,
        customerPhone: customer.phone || '',
        contractNumber: effectiveContract,
        planId: customer.internetPlanId,
        planName: `CONVENIO · ${customer.internetPlanName || 'Internet'}`,
        baseAmountUSD: parsedAmount,
        taxRate: 0,
        taxUSD: 0,
        totalDueUSD: parsedAmount,
        bcvRate: rate,
        totalDueBs,
        splitPayment: {
          usdCash: 0,
          usdZelle: 0,
          usdUsdt: 0,
          bsCash: 0,
          bsTransfer: 0,
          bsPos: 0,
          totalPaidUSD: 0,
          totalPaidBs: 0,
        },
        paidUSD: 0,
        paidBs: 0,
        remainingUSD: 0,
        remainingBs: 0,
        status: 'PAGADO',
        isCredit: false,
        isAdvancePayment: monthVal > currentMonthStr,
        isAgreementOffset: true,
        agreementOffsetUSD: parsedAmount,
        agreementExpenseConcept: cleanConcept,
        notes: `[CONVENIO SIN FACTURA] Rebajado contra gastos: ${cleanConcept}`,
        operatorName: currentUser?.name || 'Administrador',
        operatorUsername: currentUser?.username || 'admin',
      });

      setSuccessMsg(
        `Mes ${formatMonthEs(monthVal)} registrado por convenio ($${parsedAmount.toFixed(
          2
        )} rebajados contra gastos — sin factura de cobro).`
      );
      // Avanzar sugerencia al mes siguiente para facilitar carga rápida de varios meses
      const [yStr, mStr] = monthVal.split('-');
      let ny = parseInt(yStr, 10);
      let nm = parseInt(mStr, 10) + 1;
      if (nm > 12) {
        nm = 1;
        ny += 1;
      }
      setSelectedMonth(`${ny}-${String(nm).padStart(2, '0')}`);
    } catch (err: any) {
      setErrorMsg(`No se pudo registrar el mes de convenio: ${err?.message || String(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: string) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const headers = [
      'Código Control',
      'Cliente',
      'Cédula / RIF',
      'Contrato',
      'Mes Compensado',
      'Fecha Registro',
      'Valor Rebajado USD',
      'Concepto del Gasto Rebajado',
      'Registrado Por',
    ];
    const rows = agreementRecords.map((p) => [
      p.receiptNumber,
      p.customerName,
      p.customerIdDoc,
      p.contractNumber || '',
      formatMonthEs(p.billingMonth),
      (p.date || p.createdAt || '').slice(0, 10),
      (p.isAgreementOffset ? p.agreementOffsetUSD ?? p.totalDueUSD ?? 0 : p.paidUSD ?? 0).toFixed(2),
      p.agreementExpenseConcept || p.notes || '',
      p.operatorName || '',
    ]);
    const content = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join(
      '\n'
    );
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute(
      'download',
      `control_convenio_${(customer.idDoc || customer.name).replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`
    );
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4 overflow-y-auto">
        <div className="bg-[#ece9d8] border-2 border-[#4338ca] w-full max-w-3xl shadow-2xl overflow-hidden my-4">
          {/* BARRA DE TÍTULO */}
          <div className="bg-[#3730a3] text-white px-3.5 py-2 flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-2">
              <Handshake className="w-4 h-4 shrink-0" />
              <span>
                Control de Meses por Convenio — {customer.name} ({customer.idDoc})
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              title="Cerrar"
            >
              ✕
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs text-slate-900 max-h-[82vh] overflow-y-auto">
            {/* AVISO DE MODALIDAD CONVENIO (SIN FACTURA) */}
            <div className="p-3 bg-[#eef2ff] border border-[#a5b4fc] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-extrabold text-[#312e81] flex items-center gap-1.5">
                  <Handshake className="w-4 h-4" />
                  <span>Cliente por Convenio — Sin Factura de Cobro (Rebaja contra Gastos)</span>
                </div>
                <p className="text-[11px] text-[#3730a3]">
                  Los meses registrados aquí llevan el control del servicio y la rebaja de deuda/gastos sin generar factura ni sumar efectivo a caja.
                </p>
                {customer.agreementNotes && (
                  <p className="text-[11px] text-slate-700">
                    <strong>Convenio acordado:</strong> {customer.agreementNotes}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 bg-white border border-[#c7d2fe] px-3 py-1.5 font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block">Meses Controlados</span>
                  <strong className="text-sm text-[#312e81]">{agreementRecords.length}</strong>
                </div>
                <div className="h-7 w-px bg-[#c7d2fe]" />
                <div>
                  <span className="text-[10px] text-slate-500 block">Total Rebajado</span>
                  <strong className="text-sm text-[#15803d]">${totalOffsetUSD.toFixed(2)}</strong>
                </div>
              </div>
            </div>

            {successMsg && (
              <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] text-[#166534] flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSuccessMsg(null)}
                  className="font-bold px-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="font-bold px-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* FORMULARIO PARA REGISTRAR MES REBAJADO CONTRA GASTOS */}
            <form
              onSubmit={handleRegisterMonth}
              className="bg-white border border-[#94a3b8] p-3 space-y-2.5"
            >
              <div className="font-bold text-[#312e81] flex items-center gap-1.5 border-b border-[#e2e8f0] pb-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Registrar Mes Compensado / Rebajado contra Gastos</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Mes a Controlar <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="month"
                    required
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1.5 font-mono font-bold text-xs text-slate-900"
                  />
                </div>

                {contracts.length > 1 && (
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Contrato
                    </label>
                    <select
                      value={effectiveContract}
                      onChange={(e) => setSelectedContract(e.target.value)}
                      className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1.5 font-mono font-bold text-xs text-slate-900"
                    >
                      {contracts.map((ct, idx) => (
                        <option key={ct.id || idx} value={ct.contractNumber}>
                          {ct.contractNumber || `Contrato #${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={contracts.length > 1 ? 'sm:col-span-2' : 'sm:col-span-3'}>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Valor Rebajado ($ USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={effectiveAmountStr}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full bg-[#fefce8] border border-[#94a3b8] px-2 py-1.5 font-mono font-bold text-xs text-[#15803d]"
                  />
                </div>

                <div className={contracts.length > 1 ? 'sm:col-span-4' : 'sm:col-span-6'}>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Gasto / Deuda contra el que se rebaja
                  </label>
                  <input
                    type="text"
                    value={effectiveConcept}
                    onChange={(e) => setExpenseConcept(e.target.value)}
                    placeholder="Ej. Descontado de alquiler / gastos de luz / mantenimiento..."
                    maxLength={300}
                    className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-600">
                  {isMonthAlreadyCovered ? (
                    <span className="text-[#b45309] font-bold">
                      El mes {formatMonthEs(selectedMonth)} ya fue registrado. Elija otro mes.
                    </span>
                  ) : (
                    <span>
                      Se guardará como control interno (código <strong>CONV-</strong>) sin generar factura ni ingreso en caja.
                    </span>
                  )}
                </span>
                <button
                  type="submit"
                  disabled={isSaving || isMonthAlreadyCovered}
                  className="px-3.5 py-1.5 bg-[#4338ca] hover:bg-[#3730a3] text-white border border-[#312e81] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isSaving ? 'Registrando...' : 'Registrar Mes por Convenio (Sin Factura)'}
                  </span>
                </button>
              </div>
            </form>

            {/* HISTORIAL DE MESES CONTROLADOS */}
            <div className="bg-white border border-[#94a3b8] overflow-hidden">
              <div className="px-3 py-2 bg-[#eef2ff] border-b border-[#c7d2fe] flex items-center justify-between">
                <span className="font-bold text-[#312e81]">
                  Historial de Meses Rebajados ({agreementRecords.length})
                </span>
                {agreementRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="tpv-btn-bevel px-2.5 py-1 text-[11px] font-bold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Exportar CSV</span>
                  </button>
                )}
              </div>

              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f1f0ea] border-b border-[#cbd5e1] text-[11px] text-slate-700">
                      <th className="p-2 font-bold">Control</th>
                      <th className="p-2 font-bold">Mes</th>
                      <th className="p-2 font-bold">Contrato</th>
                      <th className="p-2 font-bold">Gasto / Concepto Rebajado</th>
                      <th className="p-2 font-bold text-right">Rebajado ($)</th>
                      <th className="p-2 font-bold text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {agreementRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-5 text-center text-slate-500">
                          Aún no hay meses registrados para este cliente por convenio. Registre el primer mes arriba.
                        </td>
                      </tr>
                    ) : (
                      agreementRecords.map((rec) => {
                        const valUSD = rec.isAgreementOffset
                          ? rec.agreementOffsetUSD ?? rec.totalDueUSD ?? 0
                          : rec.paidUSD ?? 0;
                        return (
                          <tr key={rec.id} className="hover:bg-[#f8fafc]">
                            <td className="p-2 font-mono whitespace-nowrap">
                              <div className="font-bold text-[#3730a3]">{rec.receiptNumber}</div>
                              <div className="text-[10px] text-slate-500">
                                {(rec.date || rec.createdAt || '').slice(0, 10)}
                              </div>
                            </td>
                            <td className="p-2 whitespace-nowrap">
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-[#eef2ff] text-[#312e81] border border-[#c7d2fe] font-mono">
                                {formatMonthEs(rec.billingMonth)}
                              </span>
                            </td>
                            <td className="p-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                              {rec.contractNumber || '—'}
                            </td>
                            <td className="p-2 text-[11px] text-slate-700">
                              {rec.agreementExpenseConcept || rec.notes || 'Compensación por convenio'}
                            </td>
                            <td className="p-2 text-right font-mono font-bold text-[#15803d] whitespace-nowrap">
                              ${valUSD.toFixed(2)}
                            </td>
                            <td className="p-2 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEntryToDelete(rec)}
                                className="tpv-btn-bevel px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] inline-flex items-center gap-1 cursor-pointer"
                                title="Eliminar mes registrado"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Eliminar</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="tpv-btn-bevel px-4 py-1.5 font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DOBLE ADVERTENCIA AL ELIMINAR UN MES DE CONVENIO */}
      <ConfirmDeleteModal
        isOpen={Boolean(entryToDelete)}
        title="Eliminar Mes de Convenio"
        warningTitle="Se eliminará este registro mensual del convenio"
        description={
          entryToDelete
            ? `Se eliminará el registro ${entryToDelete.receiptNumber} correspondiente a ${formatMonthEs(
                entryToDelete.billingMonth
              )}.`
            : ''
        }
        secondWarningQuestion={
          entryToDelete
            ? `¿Está seguro de eliminar el control del mes ${formatMonthEs(
                entryToDelete.billingMonth
              )} (${entryToDelete.receiptNumber})?`
            : '¿Está seguro de eliminar este mes?'
        }
        isLoading={isDeleting}
        onCancel={() => setEntryToDelete(null)}
        onConfirm={async () => {
          if (!entryToDelete || isDeleting) return;
          setIsDeleting(true);
          try {
            await deleteInternetPayment(entryToDelete.id);
            setSuccessMsg(
              `Mes ${formatMonthEs(entryToDelete.billingMonth)} eliminado del control de convenio.`
            );
            setEntryToDelete(null);
          } catch (err: any) {
            setErrorMsg(`Error al eliminar: ${err?.message || String(err)}`);
            setEntryToDelete(null);
          } finally {
            setIsDeleting(false);
          }
        }}
      />
    </>
  );
};
