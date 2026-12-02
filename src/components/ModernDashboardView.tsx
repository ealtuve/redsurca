import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

const SPANISH_MONTHS_SHORT = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
];

const fmtUSD = (val: number) =>
  `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtBs = (val: number) =>
  `Bs. ${val.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const ModernDashboardView: React.FC = () => {
  const {
    internetPayments,
    sales,
    customers,
    products,
    installationOrders,
    exchangeRate,
    evaluateCustomerServiceStatus,
    setActiveTab,
    currentUser,
  } = useInventory();

  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);
  const [chartScope, setChartScope] = useState<'all' | 'month'>('all');

  const role = currentUser?.role || 'admin';
  const usernameLower = (currentUser?.username || '').toLowerCase();
  const canAccessCaja =
    role === 'admin' || role === 'cajero' || usernameLower === 'caja' || usernameLower === 'caka';
  const canAccessVentas = role === 'admin' || role === 'cajero' || role === 'almacen';
  const canAccessPagos =
    role === 'admin' ||
    role === 'cajero' ||
    role === 'almacen' ||
    usernameLower === 'caja' ||
    usernameLower === 'caka';
  const canAccessAlmacen = role === 'admin' || role === 'almacen' || role === 'tecnico';
  const canAccessInstalaciones =
    role === 'admin' || role === 'cajero' || role === 'almacen' || role === 'tecnico';

  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  // Helper to get real USD equivalent for an internet payment
  const getPaymentTotalUSD = (p: (typeof internetPayments)[number]) => {
    const rate = p.bcvRate > 0 ? p.bcvRate : exchangeRate || 1;
    const sp = p.splitPayment;
    if (sp) {
      const usdPart = (sp.usdCash || 0) + (sp.usdZelle || 0) + (sp.usdUsdt || 0);
      const bsPart = (sp.bsCash || 0) + (sp.bsTransfer || 0) + (sp.bsPos || 0);
      const combined = usdPart + (rate > 0 ? bsPart / rate : 0);
      if (combined > 0) return combined;
    }
    return p.paidUSD || (rate > 0 ? (p.paidBs || 0) / rate : 0);
  };

  // Core KPI Calculations (100% real data)
  const kpis = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'ANULADA');

    const currentMonthPayments = internetPayments.filter(
      (p) => (p.date || '').slice(0, 7) === currentYm || p.billingMonth === currentYm
    );
    const prevMonthPayments = internetPayments.filter(
      (p) => (p.date || '').slice(0, 7) === prevYm
    );

    const monthInternetUSD = currentMonthPayments.reduce(
      (acc, p) => acc + getPaymentTotalUSD(p),
      0
    );
    const prevMonthInternetUSD = prevMonthPayments.reduce(
      (acc, p) => acc + getPaymentTotalUSD(p),
      0
    );

    const monthGrowthPct =
      prevMonthInternetUSD > 0
        ? ((monthInternetUSD - prevMonthInternetUSD) / prevMonthInternetUSD) * 100
        : monthInternetUSD > 0
        ? 100
        : 0;

    const totalInternetUSD = internetPayments.reduce(
      (acc, p) => acc + getPaymentTotalUSD(p),
      0
    );
    const totalSalesUSD = validSales.reduce((acc, s) => acc + (s.totalUSD || 0), 0);
    const grandTotalUSD = totalInternetUSD + totalSalesUSD;

    const monthSales = validSales.filter((s) => (s.date || '').slice(0, 7) === currentYm);
    const monthSalesUSD = monthSales.reduce((acc, s) => acc + (s.totalUSD || 0), 0);

    // Customer statuses
    let activeCustomers = 0;
    let cutCustomers = 0;
    let pendingCustomers = 0;
    customers.forEach((c) => {
      const st = evaluateCustomerServiceStatus(c, now);
      if (st === 'ACTIVO') activeCustomers++;
      else if (st === 'CORTADO') cutCustomers++;
      else pendingCustomers++;
    });

    const activeRatePct =
      customers.length > 0 ? (activeCustomers / customers.length) * 100 : 0;

    const advancePaymentsCount = internetPayments.filter((p) => p.isAdvancePayment).length;
    const pendingInstallations = installationOrders.filter(
      (o) => o.status === 'PROGRAMADA' || o.status === 'EN_CAMPO' || o.status === 'REPROGRAMADA'
    ).length;
    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;

    return {
      monthInternetUSD,
      monthInternetCount: currentMonthPayments.length,
      monthGrowthPct,
      totalCustomers: customers.length,
      activeCustomers,
      cutCustomers,
      pendingCustomers,
      activeRatePct,
      totalSalesCount: validSales.length,
      monthSalesUSD,
      totalSalesUSD,
      grandTotalUSD,
      totalInternetUSD,
      advancePaymentsCount,
      pendingInstallations,
      lowStockCount,
    };
  }, [
    internetPayments,
    sales,
    customers,
    products,
    installationOrders,
    currentYm,
    prevYm,
    exchangeRate,
    evaluateCustomerServiceStatus,
  ]);

  // Last 5 months grouped bar chart data (Cobros Internet vs Ventas TPV)
  const monthlySeries = useMemo(() => {
    const months: Array<{
      ym: string;
      label: string;
      internetUSD: number;
      salesUSD: number;
      internetCount: number;
      salesCount: number;
    }> = [];

    for (let i = 4; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = SPANISH_MONTHS_SHORT[d.getMonth()];

      const mPayments = internetPayments.filter((p) => (p.date || '').slice(0, 7) === ym);
      const mSales = sales.filter(
        (s) => s.status !== 'ANULADA' && (s.date || '').slice(0, 7) === ym
      );

      const internetUSD = mPayments.reduce((acc, p) => acc + getPaymentTotalUSD(p), 0);
      const salesUSD = mSales.reduce((acc, s) => acc + (s.totalUSD || 0), 0);

      months.push({
        ym,
        label,
        internetUSD,
        salesUSD,
        internetCount: mPayments.length,
        salesCount: mSales.length,
      });
    }
    return months;
  }, [internetPayments, sales, exchangeRate]);

  const maxBarValue = useMemo(() => {
    const rawMax = Math.max(
      ...monthlySeries.flatMap((m) => [m.internetUSD, m.salesUSD]),
      100
    );
    return Math.ceil(rawMax / 50) * 50;
  }, [monthlySeries]);

  // Payment method distribution for Donut Chart
  const methodDistribution = useMemo(() => {
    const filterYm = chartScope === 'month' ? currentYm : null;
    const filteredPayments = filterYm
      ? internetPayments.filter((p) => (p.date || '').slice(0, 7) === filterYm)
      : internetPayments;
    const filteredSales = sales.filter(
      (s) => s.status !== 'ANULADA' && (!filterYm || (s.date || '').slice(0, 7) === filterYm)
    );

    let usdCash = 0;
    let usdZelle = 0;
    let bsTransfer = 0;
    let bsPosAndCash = 0;

    filteredPayments.forEach((p) => {
      const rate = p.bcvRate > 0 ? p.bcvRate : exchangeRate || 1;
      const sp = p.splitPayment;
      if (sp) {
        usdCash += (sp.usdCash || 0) + (sp.usdUsdt || 0);
        usdZelle += sp.usdZelle || 0;
        bsTransfer += rate > 0 ? (sp.bsTransfer || 0) / rate : 0;
        bsPosAndCash += rate > 0 ? ((sp.bsPos || 0) + (sp.bsCash || 0)) / rate : 0;
      } else {
        usdCash += p.paidUSD || 0;
      }
    });

    filteredSales.forEach((s) => {
      const rate = s.bcvRate > 0 ? s.bcvRate : exchangeRate || 1;
      const sp = s.splitPayment;
      if (sp) {
        usdCash += sp.usdCash || 0;
        usdZelle += sp.usdZelle || 0;
        bsTransfer += rate > 0 ? (sp.bsTransfer || 0) / rate : 0;
        bsPosAndCash += rate > 0 ? ((sp.bsPos || 0) + (sp.bsCash || 0)) / rate : 0;
      }
    });

    const total = usdCash + usdZelle + bsTransfer + bsPosAndCash;
    const items = [
      {
        id: 'usd_cash',
        label: 'Divisas Efectivo',
        value: usdCash,
        color: '#8cd965',
        pillBg: 'bg-[#8cd965]/20 text-[#9ce876]',
      },
      {
        id: 'bs_transfer',
        label: 'Bs. Pago Móvil / Transf.',
        value: bsTransfer,
        color: '#636be8',
        pillBg: 'bg-[#636be8]/25 text-[#9ca3ff]',
      },
      {
        id: 'bs_pos',
        label: 'Bs. Punto / Efectivo',
        value: bsPosAndCash,
        color: '#a9b0f7',
        pillBg: 'bg-[#a9b0f7]/20 text-[#c5cafc]',
      },
      {
        id: 'usd_zelle',
        label: 'Zelle ($)',
        value: usdZelle,
        color: '#eb6767',
        pillBg: 'bg-[#eb6767]/20 text-[#ff8a8a]',
      },
    ];

    return {
      total,
      items: items.map((it) => ({
        ...it,
        pct: total > 0 ? (it.value / total) * 100 : 0,
      })),
    };
  }, [internetPayments, sales, chartScope, currentYm, exchangeRate]);

  // Recent combined operations table (matches "Top Products" table in screenshot)
  const recentOperations = useMemo(() => {
    const payOps = internetPayments.map((p) => ({
      id: `pay-${p.id}`,
      name: p.customerName || 'Cliente ISP',
      category: p.isAdvancePayment ? 'Adelanto' : 'Mensualidad',
      amount: getPaymentTotalUSD(p),
      status: p.status === 'PAGADO' ? 'Pagado' : 'Abono',
      isPositive: p.status === 'PAGADO',
      dateRaw: p.date || p.createdAt || '',
      targetTab: 'pagos_internet' as const,
    }));

    const saleOps = sales
      .filter((s) => s.status !== 'ANULADA')
      .map((s) => ({
        id: `sale-${s.id}`,
        name: s.customer?.name || s.invoiceNumber || 'Venta TPV',
        category: 'Venta TPV',
        amount: s.totalUSD || 0,
        status: 'Facturada',
        isPositive: true,
        dateRaw: s.date || s.createdAt || '',
        targetTab: 'ventas' as const,
      }));

    return [...payOps, ...saleOps]
      .sort((a, b) => (b.dateRaw || '').localeCompare(a.dateRaw || ''))
      .slice(0, 6);
  }, [internetPayments, sales, exchangeRate]);

  // Compute SVG Donut arcs
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedPct = 0;

  return (
    <div className="space-y-4 text-slate-100">
      {/* ROW 1: 4 KPI CARDS (Exact match to screenshot top 4 stat blocks) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Featured with Indigo Accent Border */}
        <button
          type="button"
          onClick={() => canAccessPagos && setActiveTab('pagos_internet')}
          className="text-left bg-[#2b2e3b] border border-[#636be8] hover:bg-[#313545] rounded-[18px] p-4 sm:p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[13px] font-medium text-[#b8bfd4]">
              Cobros del Mes
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums ${
                kpis.monthGrowthPct >= 0
                  ? 'bg-[#8cd965]/20 text-[#9ce876]'
                  : 'bg-[#eb6767]/20 text-[#ff8585]'
              }`}
            >
              {kpis.monthGrowthPct >= 0 ? '+' : ''}
              {kpis.monthGrowthPct.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-[26px] font-bold tracking-tight text-white font-mono tabular-nums">
              {fmtUSD(kpis.monthInternetUSD)}
            </span>
            <span className="text-[11px] font-semibold text-[#8cd965] font-mono tabular-nums">
              ({kpis.monthInternetCount} rec.)
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#8d95ae] font-mono tabular-nums truncate">
            {fmtBs(kpis.monthInternetUSD * exchangeRate)}
          </p>
        </button>

        {/* KPI 2: Clientes */}
        <button
          type="button"
          onClick={() => canAccessPagos && setActiveTab('pagos_internet')}
          className="text-left bg-[#2b2e3b] border border-[#363a4b] hover:border-[#4b5169] rounded-[18px] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[13px] font-medium text-[#b8bfd4]">
              Clientes Red
            </span>
            <span className="text-[11px] font-mono text-[#8d95ae] tabular-nums">
              {kpis.activeRatePct.toFixed(0)}% activos
            </span>
          </div>
          <div className="text-[26px] font-bold tracking-tight text-white font-mono tabular-nums">
            {kpis.totalCustomers.toLocaleString('es-VE')}
          </div>
          <p className="mt-1.5 text-[11px] text-[#8d95ae] tabular-nums">
            <span className="text-[#8cd965] font-semibold">{kpis.activeCustomers} activos</span>
            {' · '}
            <span className="text-[#eb6767] font-semibold">{kpis.cutCustomers} cortados</span>
          </p>
        </button>

        {/* KPI 3: Ventas TPV */}
        <button
          type="button"
          onClick={() => canAccessVentas && setActiveTab('ventas')}
          className="text-left bg-[#2b2e3b] border border-[#363a4b] hover:border-[#4b5169] rounded-[18px] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[13px] font-medium text-[#b8bfd4]">
              Facturas TPV
            </span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums bg-[#636be8]/25 text-[#a9b0f7]">
              {fmtUSD(kpis.monthSalesUSD)} mes
            </span>
          </div>
          <div className="text-[26px] font-bold tracking-tight text-white font-mono tabular-nums">
            {kpis.totalSalesCount.toLocaleString('es-VE')}
          </div>
          <p className="mt-1.5 text-[11px] text-[#8d95ae] font-mono tabular-nums">
            Acumulado: {fmtUSD(kpis.totalSalesUSD)}
          </p>
        </button>

        {/* KPI 4: Total General */}
        <button
          type="button"
          onClick={() => canAccessCaja && setActiveTab('caja')}
          className="text-left bg-[#2b2e3b] border border-[#363a4b] hover:border-[#4b5169] rounded-[18px] p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[13px] font-medium text-[#b8bfd4]">
              Total Recaudado
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#8d95ae]" />
          </div>
          <div className="text-[26px] font-bold tracking-tight text-white font-mono tabular-nums truncate">
            {fmtUSD(kpis.grandTotalUSD)}
          </div>
          <p className="mt-1.5 text-[11px] text-[#8d95ae] font-mono tabular-nums truncate">
            BCV: {exchangeRate.toFixed(2)} Bs/$
          </p>
        </button>
      </div>

      {/* ROW 2: ANALYTICAL CHARTS (Grouped Bar Chart + Donut Chart) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* LEFT CARD: Grouped Dual-Bar Chart ("Rendimiento de Ingresos") */}
        <div className="bg-[#2b2e3b] border border-[#363a4b] rounded-[18px] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-white tracking-tight">
                Rendimiento de Ingresos
              </h2>
              <p className="text-[12px] text-[#8d95ae] mt-0.5">
                Comparativa últimos 5 meses · Ventas TPV vs Cobros Internet
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#b8bfd4] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#a9b0f7]" />
                Ventas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#636be8]" />
                Internet
              </span>
            </div>
          </div>

          <div className="relative w-full h-[185px] pt-2">
            <svg
              viewBox="0 0 480 175"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Gráfico de rendimiento mensual de ingresos"
            >
              {/* Horizontal subtle guide lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = 142 - ratio * 120;
                const val = Math.round(maxBarValue * ratio);
                return (
                  <g key={idx}>
                    <line
                      x1="44"
                      y1={y}
                      x2="465"
                      y2={y}
                      stroke="#393e52"
                      strokeWidth="1"
                      strokeDasharray={idx === 0 ? undefined : '2 4'}
                    />
                    <text
                      x="36"
                      y={y + 4}
                      textAnchor="end"
                      fill="#7f87a3"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                    </text>
                  </g>
                );
              })}

              {/* Grouped Bars */}
              {monthlySeries.map((m, idx) => {
                const groupWidth = 82;
                const xStart = 64 + idx * groupWidth;
                const salesH = Math.max(
                  m.salesUSD > 0 ? 6 : 2,
                  (m.salesUSD / maxBarValue) * 120
                );
                const internetH = Math.max(
                  m.internetUSD > 0 ? 6 : 2,
                  (m.internetUSD / maxBarValue) * 120
                );
                const isHovered = hoveredMonthIdx === idx;

                return (
                  <g
                    key={m.ym}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className="cursor-pointer"
                  >
                    {/* Hover highlight backdrop */}
                    {isHovered && (
                      <rect
                        x={xStart - 8}
                        y="16"
                        width="56"
                        height="130"
                        rx="8"
                        fill="#ffffff"
                        fillOpacity="0.04"
                      />
                    )}

                    {/* Sales Bar (Soft Lavender #a9b0f7) */}
                    <rect
                      x={xStart}
                      y={142 - salesH}
                      width="16"
                      height={salesH}
                      rx="3"
                      fill="#a9b0f7"
                      opacity={hoveredMonthIdx === null || isHovered ? 1 : 0.45}
                    />

                    {/* Internet Payments Bar (Indigo #636be8) */}
                    <rect
                      x={xStart + 21}
                      y={142 - internetH}
                      width="16"
                      height={internetH}
                      rx="3"
                      fill="#636be8"
                      opacity={hoveredMonthIdx === null || isHovered ? 1 : 0.45}
                    />

                    {/* Month Label */}
                    <text
                      x={xStart + 18}
                      y="162"
                      textAnchor="middle"
                      fill={isHovered ? '#ffffff' : '#949cb8'}
                      fontSize="10.5"
                      fontWeight={isHovered ? '700' : '500'}
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Interactive Hover Tooltip */}
            {hoveredMonthIdx !== null && monthlySeries[hoveredMonthIdx] && (
              <div className="absolute top-1 right-2 bg-[#1c1e27] border border-[#454b63] rounded-xl px-3 py-2 text-[11px] shadow-xl pointer-events-none">
                <p className="font-bold text-white mb-1">
                  {monthlySeries[hoveredMonthIdx].label} ({monthlySeries[hoveredMonthIdx].ym})
                </p>
                <p className="text-[#a9b0f7] font-mono tabular-nums">
                  Ventas: {fmtUSD(monthlySeries[hoveredMonthIdx].salesUSD)} (
                  {monthlySeries[hoveredMonthIdx].salesCount})
                </p>
                <p className="text-[#818cf8] font-mono tabular-nums">
                  Internet: {fmtUSD(monthlySeries[hoveredMonthIdx].internetUSD)} (
                  {monthlySeries[hoveredMonthIdx].internetCount})
                </p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT CARD: Donut Chart ("Ingresos por Método de Pago") */}
        <div className="bg-[#2b2e3b] border border-[#363a4b] rounded-[18px] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="text-[16px] font-bold text-white tracking-tight">
                Ingresos por Método
              </h2>
              <p className="text-[12px] text-[#8d95ae] mt-0.5">
                Distribución real en USD equivalente ({chartScope === 'all' ? 'Histórico' : 'Mes actual'})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChartScope((prev) => (prev === 'all' ? 'month' : 'all'))}
              title="Alternar entre Histórico y Mes actual"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#222531] hover:bg-[#35394a] border border-[#3d4256] text-[11px] font-semibold text-[#cbd5e1] transition-colors cursor-pointer shrink-0"
            >
              <span>{chartScope === 'all' ? 'Todo' : 'Este Mes'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8d95ae]" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-5 my-auto">
            {/* Donut SVG */}
            <div className="sm:col-span-5 flex items-center justify-center">
              <div className="relative w-[156px] h-[156px]">
                <svg viewBox="0 0 156 156" className="w-full h-full -rotate-90">
                  <circle
                    cx="78"
                    cy="78"
                    r={donutRadius}
                    fill="none"
                    stroke="#363a4b"
                    strokeWidth="22"
                  />
                  {methodDistribution.total > 0 &&
                    methodDistribution.items.map((seg) => {
                      const segLen = (seg.pct / 100) * donutCircumference;
                      const dashOffset = -(accumulatedPct / 100) * donutCircumference;
                      accumulatedPct += seg.pct;
                      const isDimmed = hoveredSegment !== null && hoveredSegment !== seg.id;
                      return (
                        <circle
                          key={seg.id}
                          cx="78"
                          cy="78"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={hoveredSegment === seg.id ? '25' : '22'}
                          strokeDasharray={`${segLen} ${donutCircumference - segLen}`}
                          strokeDashoffset={dashOffset}
                          opacity={isDimmed ? 0.35 : 1}
                          onMouseEnter={() => setHoveredSegment(seg.id)}
                          onMouseLeave={() => setHoveredSegment(null)}
                          className="transition-all duration-150 cursor-pointer"
                        />
                      );
                    })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                  <span className="text-[10px] text-[#8d95ae] font-medium">Total</span>
                  <span className="text-[13px] font-bold text-white font-mono tabular-nums">
                    {fmtUSD(methodDistribution.total)}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Legend List */}
            <div className="sm:col-span-7 space-y-2.5">
              {methodDistribution.items.map((item) => (
                <div
                  key={item.id}
                  onMouseEnter={() => setHoveredSegment(item.id)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors cursor-default ${
                    hoveredSegment === item.id ? 'bg-[#35394a]' : 'hover:bg-[#313545]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-[#e2e8f0] truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[#8d95ae] font-mono tabular-nums">
                        {fmtUSD(item.value)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums shrink-0 ${item.pillBg}`}
                  >
                    {item.pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: BOTTOM OPERATIONAL CARDS (Recent Operations Table + Network & Operations Overview) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* LEFT CARD: Recent Operations Table (matches "Top Products" in screenshot) */}
        <div className="bg-[#2b2e3b] border border-[#363a4b] rounded-[18px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div>
              <h2 className="text-[16px] font-bold text-white tracking-tight">
                Últimas Operaciones
              </h2>
              <p className="text-[12px] text-[#8d95ae] mt-0.5">
                Pagos de servicio y facturas recientes registradas en la nube
              </p>
            </div>
            {canAccessPagos && (
              <button
                type="button"
                onClick={() => setActiveTab('pagos_internet')}
                className="text-[12px] font-semibold text-[#8c94ff] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Ver todo
              </button>
            )}
          </div>

          {recentOperations.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#8d95ae]">
              Aún no hay cobros ni ventas registradas. Selecciona un módulo del menú izquierdo para comenzar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold text-[#8d95ae] border-b border-[#393e52]">
                    <th className="pb-2.5 pr-2">Cliente / Detalle</th>
                    <th className="pb-2.5 px-2">Tipo</th>
                    <th className="pb-2.5 px-2 text-right">Monto</th>
                    <th className="pb-2.5 px-2 text-center">Estado</th>
                    <th className="pb-2.5 pl-2 text-right">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343849] text-[12.5px]">
                  {recentOperations.map((op) => {
                    const dObj = new Date(op.dateRaw);
                    const dateShort = Number.isNaN(dObj.getTime())
                      ? (op.dateRaw || '').slice(5, 10)
                      : `${String(dObj.getDate()).padStart(2, '0')}-${String(
                          dObj.getMonth() + 1
                        ).padStart(2, '0')}`;
                    return (
                      <tr
                        key={op.id}
                        onClick={() => setActiveTab(op.targetTab)}
                        className="hover:bg-[#323647] transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 pr-2 font-medium text-[#f1f5f9] max-w-[160px] truncate">
                          {op.name}
                        </td>
                        <td className="py-2.5 px-2 text-[#a7afc9] whitespace-nowrap">
                          {op.category}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                          {fmtUSD(op.amount)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10.5px] font-bold whitespace-nowrap ${
                              op.isPositive
                                ? 'bg-[#8cd965]/20 text-[#9ce876]'
                                : 'bg-[#eb6767]/20 text-[#ff8a8a]'
                            }`}
                          >
                            {op.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono text-[11.5px] text-[#949cb8] tabular-nums whitespace-nowrap">
                          {dateShort}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* RIGHT CARD: Network & Operational Status (matches "Traffic" bottom-right card in screenshot) */}
        <div className="bg-[#2b2e3b] border border-[#363a4b] rounded-[18px] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-white tracking-tight">
                Operación Red Suramerica
              </h2>
              <p className="text-[12px] text-[#8d95ae] mt-0.5">
                Estado de abonados, instalaciones y almacén en tiempo real
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[22px] font-bold text-white font-mono tabular-nums leading-none">
                {kpis.activeCustomers.toLocaleString('es-VE')}
              </div>
              <div className="text-[11px] font-semibold text-[#8cd965] font-mono tabular-nums mt-1">
                {kpis.activeRatePct.toFixed(1)}% servicio activo
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center my-auto">
            {/* Operational Breakdown Rows */}
            <div className="sm:col-span-6 space-y-2.5 text-[12.5px]">
              <button
                type="button"
                onClick={() => canAccessPagos && setActiveTab('pagos_internet')}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#242734] hover:bg-[#343849] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#d4d9eb]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#8cd965]" />
                  Activos al día
                </span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {kpis.activeCustomers}
                </span>
              </button>

              <button
                type="button"
                onClick={() => canAccessPagos && setActiveTab('pagos_internet')}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#242734] hover:bg-[#343849] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#d4d9eb]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#eb6767]" />
                  Cortados / Mora
                </span>
                <span className="font-mono font-bold text-[#ff8a8a] tabular-nums">
                  {kpis.cutCustomers + kpis.pendingCustomers}
                </span>
              </button>

              <button
                type="button"
                onClick={() => canAccessPagos && setActiveTab('pagos_internet')}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#242734] hover:bg-[#343849] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#d4d9eb]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#636be8]" />
                  Adelantos reg.
                </span>
                <span className="font-mono font-bold text-[#a9b0f7] tabular-nums">
                  {kpis.advancePaymentsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => canAccessInstalaciones && setActiveTab('instalaciones')}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#242734] hover:bg-[#343849] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#d4d9eb]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#a9b0f7]" />
                  Instalaciones pend.
                </span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {kpis.pendingInstallations}
                </span>
              </button>

              <button
                type="button"
                onClick={() => canAccessAlmacen && setActiveTab('inventario')}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#242734] hover:bg-[#343849] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#d4d9eb]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                  Stock bajo almacén
                </span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  {kpis.lowStockCount}
                </span>
              </button>
            </div>

            {/* Stylized Dark Fiber/Coverage Topology Graphic (echoing the screenshot map aesthetic) */}
            <div className="sm:col-span-6 flex flex-col items-center justify-center bg-[#232633] border border-[#35394b] rounded-2xl p-3.5 h-full min-h-[168px]">
              <svg
                viewBox="0 0 220 120"
                className="w-full h-[116px]"
                role="img"
                aria-label="Topología de cobertura Red Suramerica"
              >
                {/* Subtle geographic / fiber grid contour */}
                <path
                  d="M18,74 Q42,32 82,42 T148,34 T202,62 Q186,98 140,94 T72,100 Q34,96 18,74 Z"
                  fill="#373c4f"
                  opacity="0.65"
                />
                <path
                  d="M35,55 L84,48 L128,66 L174,45"
                  fill="none"
                  stroke="#636be8"
                  strokeWidth="1.8"
                  strokeDasharray="3 3"
                />
                <path
                  d="M84,48 L106,86 L160,78 L174,45"
                  fill="none"
                  stroke="#8cd965"
                  strokeWidth="1.5"
                  opacity="0.7"
                />
                {/* Node pins */}
                {[
                  { x: 35, y: 55, c: '#a9b0f7' },
                  { x: 84, y: 48, c: '#636be8' },
                  { x: 128, y: 66, c: '#8cd965' },
                  { x: 174, y: 45, c: '#636be8' },
                  { x: 106, y: 86, c: '#a9b0f7' },
                  { x: 160, y: 78, c: '#8cd965' },
                ].map((pt, idx) => (
                  <g key={idx}>
                    <circle cx={pt.x} cy={pt.y} r="9" fill={pt.c} opacity="0.2" />
                    <circle cx={pt.x} cy={pt.y} r="4.2" fill={pt.c} />
                  </g>
                ))}
              </svg>
              <div className="w-full flex items-center justify-between text-[11px] text-[#949cb8] mt-1 px-1">
                <span>REDSURCA · Red Activa</span>
                <span className="font-mono text-[#a9b0f7] tabular-nums">
                  {products.length} ítems inv.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
