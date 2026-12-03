export type ProductCategory = string;

export interface CategoryInfo {
  id: string;
  name: string;
  description: string;
  createdAt?: string;
}

export const CATEGORIES: Record<string, CategoryInfo> = {
  ONT_CPE: {
    id: 'ONT_CPE',
    name: 'ONTs & Equipos de Abonado',
    description: 'ONTs GPON, Routers Wi-Fi 6, Módems ópticos, Extensores',
  },
  FIBRA_OPTICA: {
    id: 'FIBRA_OPTICA',
    name: 'Fibra Óptica & Cables',
    description: 'Bobinas drop plano, cable troncal ADSS, patch cords',
  },
  PASIVOS_NAP: {
    id: 'PASIVOS_NAP',
    name: 'Elementos Pasivos & NAPs',
    description: 'Cajas NAP, splitters ópticos 1x8 / 1x16, conectores rápidos SC/APC',
  },
  NETWORKING: {
    id: 'NETWORKING',
    name: 'Redes & Tecnología',
    description: 'Switches, módulos SFP+, routers de borde, OLT cards',
  },
  HERRAMIENTAS: {
    id: 'HERRAMIENTAS',
    name: 'Herramientas & Medición',
    description: 'Fusionadoras de fibra, OTDR, medidores de potencia PON, cortadoras',
  },
};

export interface Supplier {
  id: string;
  name: string;
  taxId: string; // RIF / RUT / CIF
  contactPerson: string;
  phone: string;
  email: string;
  categories: ProductCategory[];
  address: string;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  brand: string;
  model: string;
  unit: 'unidad' | 'bobina_1000m' | 'bobina_2000m' | 'metro' | 'caja' | 'rollo' | 'kit';
  isONT: boolean; // Si es true, su stock se calcula exactamente a partir de los seriales disponibles
  stock: number;
  minStock: number;
  costUnitUSD: number;
  salePriceUSD?: number; // Precio sugerido de venta al cliente en USD
  shelfLocation: string; // Ej. Estante A-1, Pasillo 3
  description: string;
}

export interface ONTUnit {
  id: string;
  productId: string;
  productName: string;
  model: string;
  brand: string;
  serialNumber: string; // S/N de la ONT
  macAddress: string;   // MAC Address de la ONT
  status: 'disponible' | 'instalado_salida' | 'danado_devuelto';
  entryDate: string;
  entryDocument: string;
  supplierName?: string;
  exitDate?: string;
  exitDocument?: string;
  recipient?: string; // Técnico, Cuadrilla o Cliente
  notes?: string;
}

export type MovementType = 'ENTRADA' | 'SALIDA';

export interface Movement {
  id: string; // e.g. MOV-1001
  type: MovementType;
  date: string;
  productId: string;
  productName: string;
  productSku: string;
  isONT: boolean;
  quantity: number;
  unit: string;
  // If Entrada
  supplierId?: string;
  supplierName?: string;
  invoiceOrDoc: string; // N° Factura / Guía / Remisión / Vale
  // If Salida
  recipientName?: string; // Técnico, Cliente o Proyecto
  workOrderOrDestination?: string;
  saleInvoiceId?: string; // Factura asociada en Ventas y Facturación
  // For ONTs: explicit list of serials/MACs included
  selectedSerials?: Array<{
    serialNumber: string;
    macAddress: string;
  }>;
  notes: string;
  createdBy: string;
}

export type PaymentConcept =
  | 'MENSUALIDAD_INTERNET'
  | 'ANTENA'
  | 'ROUTER_WIFI'
  | 'MINI_UPS'
  | 'RELOJ_ACCESORIOS'
  | 'ONU_WIFI'
  | 'PRODUCTOS_VARIOS';

export const PAYMENT_CONCEPTS: Record<PaymentConcept, { label: string; defaultUsd?: number }> = {
  MENSUALIDAD_INTERNET: { label: 'Mensualidad de Internet', defaultUsd: 20 },
  ANTENA: { label: 'Antena / Instalación', defaultUsd: 45 },
  ROUTER_WIFI: { label: 'Router Wi-Fi', defaultUsd: 30 },
  MINI_UPS: { label: 'Mini UPS (Respaldo)', defaultUsd: 25 },
  RELOJ_ACCESORIOS: { label: 'Reloj / Accesorios', defaultUsd: 15 },
  ONU_WIFI: { label: 'ONU / ONT Wi-Fi', defaultUsd: 40 },
  PRODUCTOS_VARIOS: { label: 'Productos Varios / Otro' },
};

export type PaymentMethod =
  | 'USD_EFECTIVO'
  | 'USD_ZELLE'
  | 'BS_EFECTIVO'
  | 'BS_TRANSFERENCIA'
  | 'BS_PUNTO_VENTA';

export const PAYMENT_METHODS: Record<
  PaymentMethod,
  { label: string; currency: 'USD' | 'BS'; shortLabel: string }
> = {
  USD_EFECTIVO: { label: 'Dólares Efectivo ($)', currency: 'USD', shortLabel: '$ Efectivo' },
  USD_ZELLE: { label: 'Dólares por Zelle ($)', currency: 'USD', shortLabel: '$ Zelle' },
  BS_EFECTIVO: { label: 'Bolívares Efectivo (Bs.)', currency: 'BS', shortLabel: 'Bs. Efectivo' },
  BS_TRANSFERENCIA: {
    label: 'Bolívares Transferencia / Pago Móvil (Bs.)',
    currency: 'BS',
    shortLabel: 'Bs. Transferencia',
  },
  BS_PUNTO_VENTA: {
    label: 'Bolívares Punto de Venta (Bs.)',
    currency: 'BS',
    shortLabel: 'Bs. Punto Venta',
  },
};

export interface QuickCashEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  time: string;
  concept: PaymentConcept;
  conceptCustom?: string;
  paymentMethod: PaymentMethod;
  currency: 'USD' | 'BS';
  amount: number;
  reference?: string;
}

export interface DailyCashRecord {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  exchangeRate: number; // Tasa Bs/$
  
  // Dólares
  usdCash: number;   // Dólares Efectivo
  usdZelle: number;  // Dólares Zelle
  
  // Bolívares
  bsCash: number;     // Bolívares Efectivo
  bsTransfer: number; // Bolívares Transferencia / Pago Móvil
  bsPos: number;      // Bolívares Punto de Venta

  // Desglose por concepto / producto (cantidades emitidas y montos)
  conceptTotals: Record<PaymentConcept, { usd: number; bs: number; qty?: number }>;

  entries: QuickCashEntry[];
  notes?: string;
  updatedAt: string;
}

export type UserRole = 'admin' | 'cajero' | 'almacen' | 'tecnico';

export interface OperatorUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  passwordHash: string; // Contraseña o hash de acceso
  createdAt: string;
  lastLogin?: string;
}

export const USER_ROLES: Record<UserRole, { label: string; description: string; badgeClass: string }> = {
  admin: {
    label: 'Administrador General',
    description: 'Acceso total a Almacén, ONTs, Cuadre de Caja y Gestión de Operadores',
    badgeClass: 'bg-purple-950/80 text-purple-300 border-purple-800/80',
  },
  cajero: {
    label: 'Cajero / Cobranzas',
    description: 'Acceso exclusivo al Cuadre de Caja Diario y Arqueos en $ y Bs.',
    badgeClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80',
  },
  almacen: {
    label: 'Almacén / Logística',
    description: 'Control de inventario, registro de proveedores, entradas y salidas de ONTs',
    badgeClass: 'bg-cyan-950/80 text-cyan-300 border-cyan-800/80',
  },
  tecnico: {
    label: 'Técnico Instalador',
    description: 'Módulo móvil exclusivo de Instalaciones en Campo (IP, potencia dBi, temperatura y estado)',
    badgeClass: 'bg-amber-950/80 text-amber-300 border-amber-800/80',
  },
};

export type ThemeMode = 'dark' | 'soft' | 'light';
export type UiMode = 'modern' | 'classic';

export const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: string; description: string }> = [
  {
    id: 'dark',
    label: 'Oscuro',
    icon: 'Moon',
    description: 'Nocturno de alta definición (Slate)',
  },
  {
    id: 'soft',
    label: 'Suave',
    icon: 'Eye',
    description: 'Descanso visual cálido, atenúa la fatiga',
  },
  {
    id: 'light',
    label: 'Blanco',
    icon: 'Sun',
    description: 'Modo claro luminoso y limpio',
  },
];

export interface SplitPayment {
  usdCash: number;
  usdZelle: number;
  zelleReference?: string;
  bsCash: number;
  bsTransfer: number;
  transferReference?: string;
  bsPos: number;
  posReference?: string;
  totalPaidUSD: number;
  totalPaidBs: number;
  remainingUSD: number;
  changeUSD: number;
  changeBs: number;
}

export interface SaleItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  brand: string;
  model: string;
  isONT: boolean;
  unit: string;
  quantity: number;
  unitPriceUSD: number;
  subtotalUSD: number;
  subtotalBs: number;
  selectedSerials?: Array<{
    serialNumber: string;
    macAddress: string;
    unitId?: string;
  }>;
}

export interface CustomerContract {
  id: string;
  contractNumber: string;
  ip: string;
  mac: string;
  address: string;
}

export type InternetServiceStatus = 'ACTIVO' | 'CORTADO' | 'PENDIENTE';

export interface InternetPlan {
  id: string;
  name: string;
  speedMbps?: string;
  priceUSD: number; // Base sin IVA (por defecto 21.55)
  taxRate: number; // 0.16 (16% IVA)
  description?: string;
  isDefault?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InternetSplitPayment {
  usdCash: number;
  usdZelle: number;
  zelleReference?: string;
  usdUsdt: number;
  usdtReference?: string;
  bsCash: number;
  bsTransfer: number;
  transferReference?: string;
  bsPos: number;
  posReference?: string;
  totalPaidUSD: number;
  totalPaidBs: number;
}

export type InternetPaymentStatus = 'PAGADO' | 'ABONO_CREDITO';

export interface InternetPayment {
  id: string;
  receiptNumber: string;
  date: string; // ISO
  billingMonth: string; // YYYY-MM
  customerId: string;
  customerIdDoc: string;
  customerName: string;
  customerPhone: string;
  contractNumber: string;
  planId?: string;
  planName: string;
  baseAmountUSD: number; // Por defecto 21.55
  taxRate: number; // 0.16
  taxUSD: number; // 3.45 -> total 25.00
  totalDueUSD: number; // Monto total del plan con IVA
  bcvRate: number;
  totalDueBs: number;
  splitPayment: InternetSplitPayment;
  paidUSD: number;
  paidBs: number;
  remainingUSD: number;
  remainingBs: number;
  status: InternetPaymentStatus;
  isCredit: boolean;
  creditDueDate?: string; // Fecha compromiso de pago del resto (YYYY-MM-DD)
  isAdvancePayment?: boolean; // Pago por adelantado de mes o meses futuros (solo Divisas $)
  advanceMonths?: string[]; // Meses cubiertos en el adelanto (YYYY-MM)
  advanceGroupId?: string; // Identificador de grupo si se adelantaron múltiples meses juntos
  isAgreementOffset?: boolean; // Control mensual de cliente por convenio (sin factura de cobro; rebajado contra gastos)
  agreementOffsetUSD?: number; // Valor en USD rebajado contra gastos/deuda del convenio
  agreementExpenseConcept?: string; // Concepto del gasto contra el cual se rebajó el mes
  notes?: string;
  operatorName: string;
  operatorUsername: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerInfo {
  name: string;
  idDoc: string; // C.I. / RIF
  phone: string;
  email?: string;
  address?: string;
  contractNumber?: string;
  ip?: string;
  mac?: string;
  hasMoreContracts?: boolean;
  contracts?: CustomerContract[];
  registrationDate?: string; // YYYY-MM-DD
  cutoffDay?: number; // Por defecto 10 (corte a medianoche día 10 de cada mes)
  cutoffDate?: string; // YYYY-MM-DD (próxima fecha de corte)
  internetPlanId?: string;
  internetPlanName?: string;
  internetServiceStatus?: InternetServiceStatus;
  lastPaidMonth?: string; // YYYY-MM
  isAgreement?: boolean; // Cliente por convenio (sin factura de cobro; se rebaja contra gastos)
  agreementMonthlyUSD?: number; // Valor mensual del convenio en USD para rebajar contra gastos
  agreementNotes?: string; // Concepto / detalle del convenio (ej. alquiler, servicios, gastos)
}

export interface CustomerRecord extends CustomerInfo {
  id: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SaleInvoice {
  id: string; // FAC-2026-0001
  invoiceNumber: string;
  date: string; // ISO
  customer: CustomerInfo;
  items: SaleItem[];
  subtotalUSD: number;
  subtotalBs?: number;
  taxRate?: number; // 0.16 (16% IVA)
  taxUSD: number;
  taxBs?: number;
  totalUSD: number;
  bcvRate: number;
  totalBs: number;
  splitPayment: SplitPayment;
  concept: PaymentConcept;
  status: 'PAGADA' | 'ANULADA';
  sellerName: string;
  sellerUsername: string;
  notes?: string;
  createdAt: string;
}

export type DefectCategory = string;

export interface DefectCategoryInfo {
  id: string;
  label: string;
  description: string;
  createdAt?: string;
}

export const DEFECT_CATEGORIES: Record<
  string,
  { label: string; description: string }
> = {
  NO_ENCIENDE: {
    label: 'No enciende / Sin energía',
    description: 'El equipo no da corriente o ningún LED enciende al conectarlo',
  },
  SIN_SENAL_OPTICA_LOS: {
    label: 'Sin señal óptica / LED LOS rojo',
    description: 'Falla en transceptor óptico GPON o puerto SC/APC sin recepción',
  },
  FALLA_WIFI: {
    label: 'Falla de Wi-Fi / Desconexiones',
    description: 'No emite red inalámbrica, pierde señal o falla banda 2.4/5GHz',
  },
  PUERTO_DANADO: {
    label: 'Puerto LAN / PON dañado',
    description: 'Puertos Ethernet o fibra no detectan enlace físico',
  },
  FUENTE_PODER_QUEMADA: {
    label: 'Fuente de poder quemada / Voltaje',
    description: 'Adaptador o etapa de alimentación dañada por fluctuación eléctrica',
  },
  RECALENTAMIENTO_BLOQUEO: {
    label: 'Recalentamiento / Se congela',
    description: 'Se reinicia solo, se cuelga o alcanza temperatura excesiva',
  },
  FISICO_GOLPE: {
    label: 'Daño físico / Golpe o humedad',
    description: 'Carcasa fracturada, antena rota, humedad o sulfatación',
  },
  DESCONFIGURACION_FIRMWARE: {
    label: 'Falla de Firmware / Desconfiguración',
    description: 'Error de sistema, reset de fábrica o bloqueo lógico',
  },
  OTRO: {
    label: 'Otro defecto / Falla general',
    description: 'Otro tipo de avería descrita en la nota técnica',
  },
};

export type WarrantyActionType = 'REEMPLAZO' | 'DEVOLUCION';

export interface WarrantyReturn {
  id: string;
  code: string; // Ej. REEMP-2026-0001 o DEV-2026-0001
  date: string; // ISO
  type: WarrantyActionType;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  customer: CustomerInfo;
  returnedProductId: string;
  returnedProductName: string;
  returnedSku: string;
  returnedIsONT: boolean;
  returnedQuantity: number;
  returnedUnit: string;
  returnedSerials?: Array<{
    serialNumber: string;
    macAddress: string;
    unitId?: string;
  }>;
  defectCategory: DefectCategory;
  damageNote: string;
  replacementProductId?: string;
  replacementProductName?: string;
  replacementSku?: string;
  replacementIsONT?: boolean;
  replacementQuantity?: number;
  replacementUnit?: string;
  replacementSerials?: Array<{
    serialNumber: string;
    macAddress: string;
    unitId?: string;
  }>;
  operatorName: string;
  operatorUsername: string;
  createdAt: string;
}

export type InstallationOrderStatus =
  | 'PROGRAMADA'
  | 'EN_CAMPO'
  | 'REPROGRAMADA'
  | 'INSTALADA'
  | 'ANULADA';

export interface InstallationOrderItem {
  saleItemId: string;
  productId: string;
  productName: string;
  sku: string;
  brand: string;
  model: string;
  isONT: boolean;
  quantity: number;
  unit: string;
  selectedSerials?: Array<{
    serialNumber: string;
    macAddress: string;
    unitId?: string;
  }>;
}

export interface InstallationOrder {
  id: string;
  orderNumber: string; // INST-2026-0001
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  customer: CustomerInfo;
  items: InstallationOrderItem[];
  technicianName: string;
  scheduledDate: string; // YYYY-MM-DD
  originalScheduledDate?: string; // Guardado si se reprograma por cambio de día
  status: InstallationOrderStatus;
  notes?: string;
  assignedIp?: string;
  opticalPowerDbi?: string;
  temperatureC?: string;
  napBoxNumber?: string;
  fieldObservation?: string;
  installedAt?: string;
  installedBy?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface Technician {
  id: string;
  name: string;
  idDoc?: string;
  phone?: string;
  specialty?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

