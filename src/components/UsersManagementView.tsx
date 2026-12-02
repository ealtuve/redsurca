import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  FileSpreadsheet,
  KeyRound,
  RotateCcw,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { OperatorUser, USER_ROLES, UserRole } from '../types/inventory';
import {
  exportDailyCashHistoryToExcel,
  exportInventoryToExcel,
  exportMovementsToExcel,
  exportOntUnitsToExcel,
} from '../utils/excelExport';

export const UsersManagementView: React.FC = () => {
  const {
    currentUser,
    operatorUsers,
    addOperatorUser,
    deleteOperatorUser,
    updateOperatorPassword,
    syncAllToCloud,
    clearAllDataToZero,
    products,
    ontUnits,
    dailyCashRecords,
    movements,
  } = useInventory();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditPassModalOpen, setIsEditPassModalOpen] = useState(false);
  const [selectedUserForPass, setSelectedUserForPass] = useState<OperatorUser | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('almacen');
  const [newPassword, setNewPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [updatedPass, setUpdatedPass] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);
  const [isWipeModalOpen, setIsWipeModalOpen] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [wipeSuccess, setWipeSuccess] = useState(false);

  const handleOpenAddModal = () => {
    setNewUsername('');
    setNewName('');
    setNewRole('almacen');
    setNewPassword('');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanUser = newUsername.trim().toLowerCase();
    if (!cleanUser || !newName.trim() || !newPassword.trim()) {
      setFormError('Todos los campos son obligatorios.');
      return;
    }

    if (operatorUsers.some((u) => u.username.toLowerCase() === cleanUser)) {
      setFormError(`El nombre de usuario "${cleanUser}" ya existe en el sistema.`);
      return;
    }

    addOperatorUser({
      username: cleanUser,
      name: newName.trim(),
      role: newRole,
      passwordHash: newPassword.trim(),
    });

    setIsAddModalOpen(false);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForPass || !updatedPass.trim()) return;

    updateOperatorPassword(selectedUserForPass.id, updatedPass.trim());
    setIsEditPassModalOpen(false);
  };

  const handleSyncCloud = async () => {
    setIsSyncing(true);
    setSyncSuccess(false);
    try {
      await syncAllToCloud();
      setSyncSuccess(true);
      setTimeout(() => setSyncSuccess(false), 3500);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmWipeAll = async () => {
    setIsWiping(true);
    setWipeSuccess(false);
    try {
      await clearAllDataToZero();
      setIsWipeModalOpen(false);
      setWipeSuccess(true);
      setTimeout(() => setWipeSuccess(false), 5000);
    } finally {
      setIsWiping(false);
    }
  };

  return (
    <div className="space-y-3 text-slate-900 font-sans">
      {/* Cabecera estilo Screenshot 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-[#0b3c75]" />
          <h1 className="text-base font-bold text-slate-900">
            Gestión de Operadores, Roles & Respaldos en la Nube
          </h1>
          <span className="px-2 py-0.5 text-[11px] font-bold bg-[#f1f0ea] border border-[#94a3b8] text-slate-800">
            {operatorUsers.length} Cuentas
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setIsWipeModalOpen(true)}
            className="tpv-btn-bevel flex items-center gap-1.5 px-3 py-1.5 font-bold text-[#b91c1c] border-[#fca5a5] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Vaciar Módulos (Desde Cero)</span>
          </button>

          <button
            type="button"
            onClick={handleSyncCloud}
            disabled={isSyncing}
            className="tpv-btn-bevel flex items-center gap-1.5 px-3 py-1.5 font-bold text-[#15803d] cursor-pointer disabled:opacity-50"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar a la Nube'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="tpv-btn-primary flex items-center gap-1.5 px-3.5 py-1.5 font-bold cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Nuevo Operador</span>
          </button>
        </div>
      </div>

      {syncSuccess && (
        <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center gap-2 text-xs text-[#166534] font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>¡Todos los datos (inventario, ONTs, movimientos, cuadres y usuarios) sincronizados con Firestore!</span>
        </div>
      )}

      {wipeSuccess && (
        <div className="p-2.5 bg-[#dcfce7] border border-[#86efac] flex items-center gap-2 text-xs text-[#166534] font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>¡Todos los módulos fueron vaciados en la nube y localmente! El sistema está en limpio para empezar desde cero.</span>
        </div>
      )}

      {/* Tabla de Operadores */}
      <div className="bg-white border border-[#94a3b8] overflow-hidden">
        <div className="px-3 py-2 bg-[#f1f0ea] border-b border-[#cbd5e1] flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#0b3c75] uppercase flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Operadores Habilitados</span>
          </h2>
          <span className="text-xs text-slate-600 font-mono">{operatorUsers.length} cuentas registradas</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f8f7f2] text-slate-800 font-semibold border-b border-[#cbd5e1]">
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Usuario</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Nombre Completo</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1]">Rol & Permisos</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1] font-mono">Contraseña</th>
                <th className="py-2 px-3 border-r border-[#cbd5e1] font-mono">Fecha Creación</th>
                <th className="py-2 px-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {operatorUsers.map((user) => {
                const roleInfo = USER_ROLES[user.role];
                const isCurrent = currentUser?.id === user.id;

                return (
                  <tr key={user.id} className="tpv-row-yellow transition-colors">
                    <td className="py-2 px-3 border-r border-[#e5e7eb]">
                      <div className="font-mono font-bold text-slate-900 flex items-center gap-1.5">
                        <span>@{user.username}</span>
                        {isCurrent && (
                          <span className="text-[10px] bg-[#dbeafe] text-[#0b3c75] border border-[#60a5fa] px-1.5 font-bold">
                            Tú
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e7eb] font-semibold text-slate-900">
                      {user.name}
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e7eb]">
                      <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-white border border-[#94a3b8] text-slate-800">
                        {roleInfo.label}
                      </span>
                    </td>
                    <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-slate-500">••••••</td>
                    <td className="py-2 px-3 border-r border-[#e5e7eb] font-mono text-slate-600 text-[11px]">
                      {user.createdAt?.slice(0, 10)}
                    </td>
                    <td className="py-1.5 px-3 text-center whitespace-nowrap">
                      {confirmDeleteUserId === user.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              deleteOperatorUser(user.id);
                              setConfirmDeleteUserId(null);
                            }}
                            className="px-2 py-0.5 text-[10px] font-bold bg-[#b91c1c] text-white cursor-pointer"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(null)}
                            className="tpv-btn-bevel px-2 py-0.5 text-[10px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserForPass(user);
                              setUpdatedPass('');
                              setIsEditPassModalOpen(true);
                            }}
                            className="tpv-btn-bevel px-2 py-0.5 text-[11px] font-semibold text-[#0b3c75] flex items-center gap-1 cursor-pointer"
                            title="Cambiar Contraseña"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Clave</span>
                          </button>

                          {user.username !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(user.id)}
                              className="px-1.5 py-0.5 text-[#b91c1c] hover:bg-red-50 font-bold cursor-pointer"
                              title="Eliminar Operador"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECCIÓN DE DESCARGA EN EXCEL */}
      <div className="tpv-groupbox pt-3 pb-3 px-3 space-y-2.5 bg-[#ece9d8]">
        <span className="tpv-groupbox-title">Respaldos & Exportación en Excel / CSV</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => exportInventoryToExcel(products, ontUnits)}
            className="bg-white hover:bg-[#fefce8] border border-[#94a3b8] p-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#15803d]">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Exportar Inventario & Stock</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Catálogo completo, existencias y valorización en USD.
            </p>
          </button>

          <button
            type="button"
            onClick={() => exportOntUnitsToExcel(ontUnits)}
            className="bg-white hover:bg-[#fefce8] border border-[#94a3b8] p-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#0b3c75]">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Trazabilidad Seriales / MAC</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Listado de ONTs disponibles e instaladas con MAC y serial.
            </p>
          </button>

          <button
            type="button"
            onClick={() => exportDailyCashHistoryToExcel(dailyCashRecords)}
            className="bg-white hover:bg-[#fefce8] border border-[#94a3b8] p-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#1d4ed8]">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Historial Cuadres de Caja</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Arqueos diarios, tasas BCV, cobros en $ y Bs.
            </p>
          </button>

          <button
            type="button"
            onClick={() => exportMovementsToExcel(movements)}
            className="bg-white hover:bg-[#fefce8] border border-[#94a3b8] p-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400e]">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Kardex Entradas & Salidas</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Auditoría completa de despachos y recepciones de almacén.
            </p>
          </button>
        </div>
      </div>

      {/* Modal: Agregar Operador */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-md shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Registrar Nuevo Operador - Red Suramerica, C.A. (REDSURCA)</span>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-4 space-y-3 text-xs">
              {formError && (
                <div className="p-2 bg-[#fee2e2] border border-[#fca5a5] text-[#991b1b] font-semibold">
                  {formError}
                </div>
              )}
              <div>
                <label className="block font-bold mb-1">Nombre de Usuario (Login) *</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="ej. carlos_caja"
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  required
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Nombre Completo *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                  required
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Rol y Permisos</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5"
                >
                  <option value="admin">Administrador General (Acceso Total)</option>
                  <option value="cajero">Cajero / Cobranzas (Ventas y Caja)</option>
                  <option value="almacen">Almacén / Logística (Entradas, Salidas y ONTs)</option>
                  <option value="tecnico">Técnico Instalador (Consulta de ONTs)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Contraseña de Acceso *</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-white border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="tpv-btn-bevel px-3.5 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  Crear Cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Cambiar Contraseña */}
      {isEditPassModalOpen && selectedUserForPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#0b3c75] w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="tpv-titlebar px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>Cambiar Contraseña — @{selectedUserForPass.username}</span>
              <button
                type="button"
                onClick={() => setIsEditPassModalOpen(false)}
                className="w-5 h-5 bg-[#e0522b] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSavePassword} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Nueva Contraseña *</label>
                <input
                  type="password"
                  value={updatedPass}
                  onChange={(e) => setUpdatedPass(e.target.value)}
                  className="w-full bg-[#fefce8] border border-[#94a3b8] px-2.5 py-1.5 font-mono"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  onClick={() => setIsEditPassModalOpen(false)}
                  className="tpv-btn-bevel px-3.5 py-1.5 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="tpv-btn-primary px-4 py-1.5 font-bold cursor-pointer">
                  Actualizar Clave
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal: Confirmar Vaciar Todos los Módulos */}
      {isWipeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-[#ece9d8] border-2 border-[#b91c1c] w-full max-w-md shadow-2xl overflow-hidden">
            <div className="bg-[#b91c1c] text-white px-3 py-1.5 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Confirmar Limpieza Total del Sistema</span>
              </span>
              <button
                type="button"
                onClick={() => !isWiping && setIsWipeModalOpen(false)}
                className="w-5 h-5 bg-[#7f1d1d] text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-900">
              <p className="font-semibold text-[#991b1b]">
                Esta acción eliminará permanentemente todos los registros en Firestore y en el navegador:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                <li>Almacén, productos, seriales ONT y movimientos</li>
                <li>Proveedores, clientes, facturas de venta y cuadres de caja</li>
                <li>Devoluciones, reemplazos y categorías personalizadas</li>
                <li>Operadores adicionales (se conservará únicamente tu usuario Administrador)</li>
              </ul>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#c8c3b4]">
                <button
                  type="button"
                  disabled={isWiping}
                  onClick={() => setIsWipeModalOpen(false)}
                  className="tpv-btn-bevel px-3.5 py-1.5 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isWiping}
                  onClick={handleConfirmWipeAll}
                  className="px-4 py-1.5 font-bold bg-[#b91c1c] hover:bg-[#991b1b] text-white cursor-pointer disabled:opacity-50"
                >
                  {isWiping ? 'Borrando todo...' : 'Sí, Borrar Todo y Empezar de Cero'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
