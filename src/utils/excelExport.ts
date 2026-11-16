import {
  DailyCashRecord,
  Movement,
  ONTUnit,
  Product,
  Supplier,
} from '../types/inventory';

// Helper to trigger CSV/Excel download
function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csvContent = rows
    .map((row) =>
      row
        .map((cell) => {
          const str = cell === null || cell === undefined ? '' : String(cell);
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return `"${str}"`;
        })
        .join(',')
    )
    .join('\n');

  // Add UTF-8 BOM so Excel opens accents and special characters without encoding glitches
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 1. Exportar Inventario Completo y Stock a Excel/CSV
export function exportInventoryToExcel(products: Product[], ontUnits: ONTUnit[]) {
  const headers = [
    'SKU',
    'Nombre del Producto',
    'Categoría',
    'Marca',
    'Modelo',
    'Unidad',
    'Es ONT (Serial/MAC)',
    'Stock Actual',
    'Stock Mínimo',
    'Costo Unitario ($ USD)',
    'Valor Total Stock ($ USD)',
    'Ubicación Almacén',
    'Descripción',
  ];

  const rows = products.map((p) => {
    const stockActual = p.isONT
      ? ontUnits.filter((u) => u.productId === p.id && u.status === 'disponible').length
      : p.stock;
    const valorTotal = stockActual * (p.costUnitUSD || 0);

    return [
      p.sku,
      p.name,
      p.category,
      p.brand,
      p.model,
      p.unit,
      p.isONT ? 'SÍ' : 'NO',
      stockActual,
      p.minStock,
      p.costUnitUSD.toFixed(2),
      valorTotal.toFixed(2),
      p.shelfLocation,
      p.description,
    ];
  });

  const dateStr = new Date().toISOString().slice(0, 10);
  downloadCSV(`inventario_stock_isp_${dateStr}.csv`, [headers, ...rows]);
}

// 2. Exportar Trazabilidad de Seriales y MAC de ONTs a Excel/CSV
export function exportOntUnitsToExcel(ontUnits: ONTUnit[]) {
  const headers = [
    'ID Unidad',
    'Modelo ONT',
    'Marca',
    'Número de Serie (S/N)',
    'Dirección MAC',
    'Estado',
    'Fecha de Ingreso',
    'Documento Ingreso',
    'Proveedor',
    'Fecha de Salida',
    'Documento Salida',
    'Receptor / Técnico / Cuadrilla',
    'Observaciones',
  ];

  const rows = ontUnits.map((u) => [
    u.id,
    u.productName,
    u.brand,
    u.serialNumber,
    u.macAddress,
    u.status === 'disponible' ? 'DISPONIBLE PARA INSTALAR' : 'INSTALADO / SALIDA',
    u.entryDate,
    u.entryDocument,
    u.supplierName || 'N/A',
    u.exitDate || 'N/A',
    u.exitDocument || 'N/A',
    u.recipient || 'N/A',
    u.notes || '',
  ]);

  const dateStr = new Date().toISOString().slice(0, 10);
  downloadCSV(`trazabilidad_ont_seriales_mac_${dateStr}.csv`, [headers, ...rows]);
}

// 3. Exportar Historial de Cuadres de Caja Diarios a Excel/CSV
export function exportDailyCashHistoryToExcel(records: DailyCashRecord[]) {
  const headers = [
    'Fecha',
    'Tasa BCV (Bs/$)',
    'Dólares Efectivo ($)',
    'Dólares Zelle ($)',
    'TOTAL DÓLARES ($)',
    'Clientes en Dólares (÷ 20$)',
    'Bolívares Efectivo (Bs.)',
    'Bolívares Transferencia / Pago Móvil (Bs.)',
    'Bolívares Punto de Venta (Bs.)',
    'TOTAL BOLÍVARES (Bs.)',
    'Total Bs. en Dólares (÷ Tasa BCV)',
    'Clientes en Bolívares (÷ 25$)',
    'TOTAL CLIENTES PAGADOS EL DÍA',
    'Total Valorizado en Caja ($ USD)',
    'Notas del Arqueo',
    'Última Actualización',
  ];

  const rows = records.map((r) => {
    const totalUsd = r.usdCash + r.usdZelle;
    const clientsUsd = totalUsd / 20;
    const totalBs = r.bsCash + r.bsTransfer + r.bsPos;
    const rate = r.exchangeRate || 1;
    const totalBsInUsd = totalBs / rate;
    const clientsBs = totalBsInUsd / 25;
    const totalClients = clientsUsd + clientsBs;
    const totalCaja = totalUsd + totalBsInUsd;

    return [
      r.date,
      rate.toFixed(2),
      r.usdCash.toFixed(2),
      r.usdZelle.toFixed(2),
      totalUsd.toFixed(2),
      clientsUsd.toFixed(1),
      r.bsCash.toFixed(2),
      r.bsTransfer.toFixed(2),
      r.bsPos.toFixed(2),
      totalBs.toFixed(2),
      totalBsInUsd.toFixed(2),
      clientsBs.toFixed(1),
      totalClients.toFixed(1),
      totalCaja.toFixed(2),
      r.notes || '',
      r.updatedAt || '',
    ];
  });

  const dateStr = new Date().toISOString().slice(0, 10);
  downloadCSV(`cuadre_caja_historial_isp_${dateStr}.csv`, [headers, ...rows]);
}

// 4. Exportar Movimientos de Almacén (Kardex) a Excel/CSV
export function exportMovementsToExcel(movements: Movement[]) {
  const headers = [
    'ID Movimiento',
    'Tipo (ENTRADA / SALIDA)',
    'Fecha y Hora',
    'Producto',
    'SKU',
    'Cantidad',
    'Unidad',
    'N° Factura / Vale',
    'Proveedor / Técnico Receptor',
    'Destino / OT',
    'Seriales y MACs Relacionados',
    'Registrado Por',
    'Notas',
  ];

  const rows = movements.map((m) => {
    const seriales = m.selectedSerials
      ? m.selectedSerials.map((s) => `${s.serialNumber} (${s.macAddress})`).join('; ')
      : 'N/A';

    return [
      m.id,
      m.type,
      m.date,
      m.productName,
      m.productSku,
      m.quantity,
      m.unit,
      m.invoiceOrDoc,
      m.type === 'ENTRADA' ? m.supplierName || 'N/A' : m.recipientName || 'N/A',
      m.workOrderOrDestination || 'N/A',
      seriales,
      m.createdBy,
      m.notes,
    ];
  });

  const dateStr = new Date().toISOString().slice(0, 10);
  downloadCSV(`kardex_movimientos_almacen_${dateStr}.csv`, [headers, ...rows]);
}
