import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  Coins,
  Download,
  Landmark,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CreditPurchaseOrder,
  exportRowsToCsv,
  EllohiwmCustomer,
  EllohiwmInvoice,
  EllohiwmTransaction,
  TransactionStatus,
  WONDERA_CREDIT_PACKS,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';

type PaymentsTab = 'payments' | 'balances' | 'customers' | 'radar';

const DIVISION_CODES = ['DIV-LUX', 'DIV-TECH', 'DIV-WELL', 'DIV-HOPE', 'DIV-CINE', 'CORP'];

export function EllohiwmPaymentsModule() {
  const { language } = useApp();
  const isEs = language === 'es';
  const { state, updateState } = useUnifiedPlatform();

  const [tab, setTab] = useState<PaymentsTab>('payments');
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<'7d' | '30d' | '90d' | '12m'>('30d');
  const [selectedTx, setSelectedTx] = useState<EllohiwmTransaction | null>(null);

  // New local test charge / Wondera credits charge form
  const [chargeOpen, setChargeOpen] = useState(false);
  const [chargeCustomerId, setChargeCustomerId] = useState(state.customers[0]?.id || '');
  const [quickPayerName, setQuickPayerName] = useState('Cliente Wondera AI');
  const [quickPayerEmail, setQuickPayerEmail] = useState('facturacion@wondera.ai');
  const [chargeAmount, setChargeAmount] = useState('250');
  const [chargeDivision, setChargeDivision] = useState('DIV-LUX');
  const [chargeDesc, setChargeDesc] = useState('');
  const [selectedCreditPackId, setSelectedCreditPackId] = useState<string | null>(null);
  const [chargeSubmitting, setChargeSubmitting] = useState(false);

  // New customer form
  const [cusName, setCusName] = useState('');
  const [cusEmail, setCusEmail] = useState('');
  const [cusOrg, setCusOrg] = useState('');
  const [cusDiv, setCusDiv] = useState('DIV-LUX');

  const kpis = useMemo(() => {
    const succeeded = state.transactions.filter((t) => t.status === 'succeeded');
    const pending = state.transactions.filter((t) => t.status === 'pending');
    const refunded = state.transactions.filter((t) => t.status === 'refunded');
    const gross = succeeded.reduce((a, t) => a + t.amountUsd, 0) + pending.reduce((a, t) => a + t.amountUsd, 0);
    const fees = succeeded.reduce((a, t) => a + t.feeUsd, 0);
    const net = succeeded.reduce((a, t) => a + t.netUsd, 0);
    const paidOut = state.payouts.reduce((a, p) => a + p.amountUsd, 0);
    const available = Math.max(0, Number((net - paidOut).toFixed(2)));
    const pendingBal = Number(pending.reduce((a, t) => a + t.netUsd, 0).toFixed(2));
    return {
      gross: Number(gross.toFixed(2)),
      fees: Number(fees.toFixed(2)),
      net: Number(net.toFixed(2)),
      available,
      pendingBal,
      refundedTotal: Number(refunded.reduce((a, t) => a + t.amountUsd, 0).toFixed(2)),
    };
  }, [state.transactions, state.payouts]);

  const chartBars = useMemo(() => {
    const labels =
      range === '7d'
        ? ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', isEs ? 'Hoy' : 'Today']
        : range === '30d'
        ? ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', isEs ? 'Hoy' : 'Today']
        : range === '90d'
        ? ['M1', 'M1.5', 'M2', 'M2.5', 'M3', isEs ? 'Act.' : 'Now', isEs ? 'Proy.' : 'Proj.']
        : ['E-F', 'M-A', 'M-J', 'J-A', 'S-O', 'Nov', 'Dic'];
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    state.transactions
      .filter((t) => t.status === 'succeeded' || t.status === 'pending')
      .forEach((tx, idx) => {
        buckets[idx % buckets.length] += tx.amountUsd;
      });
    const max = Math.max(...buckets, 1);
    return buckets.map((val, idx) => ({
      val: Math.round(val),
      pct: val > 0 ? Math.round((val / max) * 100) : 0,
      label: labels[idx],
    }));
  }, [range, state.transactions, isEs]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.transactions.filter((tx) => {
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (!q) return true;
      return [tx.id, tx.customerName, tx.customerEmail, tx.description, tx.divisionCode]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [state.transactions, statusFilter, search]);

  const customerSpend = (customerId: string) =>
    state.transactions
      .filter((t) => t.customerId === customerId && t.status !== 'refunded')
      .reduce((acc, t) => acc + t.amountUsd, 0);

  const handleCreateCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const today = new Date().toISOString().slice(0, 10);
    let customer =
      state.customers.find((c) => c.id === chargeCustomerId) || state.customers[0];
    let createdQuickCustomer: EllohiwmCustomer | null = null;

    if (!customer) {
      const payerName = quickPayerName.trim() || 'Cliente Wondera AI';
      const payerEmail = quickPayerEmail.trim().includes('@')
        ? quickPayerEmail.trim().toLowerCase()
        : 'facturacion@wondera.ai';
      createdQuickCustomer = {
        id: `cus_${Math.random().toString(36).slice(2, 6)}`,
        name: payerName,
        email: payerEmail,
        organization: payerName,
        divisionCode: chargeDivision,
        country: 'US',
        createdAt: today,
      };
      customer = createdQuickCustomer;
    }

    // If charging a Wondera AI credit pack, execute server-verified /api/credits/charge
    if (selectedCreditPackId) {
      setChargeSubmitting(true);
      try {
        const res = await fetch('/api/credits/charge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            packId: selectedCreditPackId,
            customerId: customer.id,
            customerName: customer.name,
            customerEmail: customer.email,
            divisionCode: chargeDivision,
            currency: 'USD',
            methodBrand: 'Visa',
            mode: 'charge_now',
          }),
        });
        const data = (await res.json()) as { ok?: boolean; order?: CreditPurchaseOrder };
        if (res.ok && data.ok && data.order) {
          const order = data.order;
          const dateStr = (order.chargedAt || order.purchasedAt).slice(0, 10);
          const newTx: EllohiwmTransaction = {
            id: order.transactionId || `ch_crd_${order.id.slice(-6)}`,
            customerId: order.customerId,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            divisionCode: order.divisionCode,
            description: `${order.packLabel} · ${order.credits.toLocaleString('en-US')} cr (${order.serviceUrl})`,
            amountUsd: order.subtotalUsd,
            feeUsd: order.feeUsd,
            netUsd: order.netUsd,
            currency: order.currency,
            methodBrand: order.methodBrand,
            methodLast4: order.methodLast4,
            status: 'succeeded',
            createdAt: dateStr,
            productId: order.packId,
          };
          const newInvoice: EllohiwmInvoice = {
            id: `in_${order.id}`,
            number: order.invoiceNumber || `INV-CRD-${order.id.slice(-4).toUpperCase()}`,
            customerId: order.customerId,
            customerName: order.customerName,
            productName: `${order.packLabel} (${order.wonderaAccountRef})`,
            amountUsd: order.subtotalUsd,
            status: 'paid',
            dueDate: dateStr,
            issuedAt: dateStr,
          };
          updateState((prev) => ({
            ...prev,
            customers: createdQuickCustomer ? [createdQuickCustomer, ...prev.customers] : prev.customers,
            creditOrders: [order, ...(prev.creditOrders || [])],
            transactions: [newTx, ...prev.transactions],
            invoices: [newInvoice, ...prev.invoices],
            webhookEvents: [
              {
                id: `evt_${Date.now().toString().slice(-5)}`,
                type: 'credits.charged',
                provider: 'ellohiwmcorporation_pay',
                summary: `${order.customerName} · ${order.credits.toLocaleString('en-US')} cr ($${order.subtotalUsd} USD)`,
                httpStatus: 200,
                createdAt: `${today} ${new Date().toTimeString().slice(0, 5)}`,
                payload: {
                  orderId: order.id,
                  credits: order.credits,
                  subtotalUsd: order.subtotalUsd,
                  receiptId: order.receiptId,
                  serviceUrl: order.serviceUrl,
                },
              },
              ...prev.webhookEvents,
            ],
          }));
          setChargeDesc('');
          setSelectedCreditPackId(null);
          setChargeOpen(false);
          return;
        }
      } finally {
        setChargeSubmitting(false);
      }
      return;
    }

    const amount = Number(chargeAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const fee = Number((amount * 0.029 + 0.3).toFixed(2));
    const net = Number(Math.max(0, amount - fee).toFixed(2));
    const id = `ch_${Math.random().toString(36).slice(2, 8)}`;

    const newTx: EllohiwmTransaction = {
      id,
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      divisionCode: chargeDivision,
      description: chargeDesc.trim() || (isEs ? 'Cargo de prueba local' : 'Local test charge'),
      amountUsd: amount,
      feeUsd: fee,
      netUsd: net,
      currency: 'USD',
      methodBrand: 'Visa',
      methodLast4: '4242',
      status: 'succeeded',
      createdAt: today,
    };

    updateState((prev) => ({
      ...prev,
      customers: createdQuickCustomer ? [createdQuickCustomer, ...prev.customers] : prev.customers,
      transactions: [newTx, ...prev.transactions],
      webhookEvents: [
        {
          id: `evt_${Date.now().toString().slice(-4)}`,
          type: 'payment_intent.succeeded',
          provider: 'ellohiwmcorporation_pay',
          summary: `${customer.name} ($${amount.toLocaleString('en-US')} USD · ${chargeDivision})`,
          httpStatus: 200,
          createdAt: `${today} ${new Date().toTimeString().slice(0, 5)}`,
          payload: { charge: id, amountUsd: amount, division: chargeDivision },
        },
        ...prev.webhookEvents,
      ],
    }));
    setChargeDesc('');
    setChargeOpen(false);
  };

  const handleRefund = (txId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, status: 'refunded' } : t
      ),
      webhookEvents: [
        {
          id: `evt_${Date.now().toString().slice(-4)}`,
          type: 'charge.refunded',
          provider: 'ellohiwmcorporation_pay',
          summary: `${isEs ? 'Reembolso local registrado' : 'Local refund recorded'} (${txId})`,
          httpStatus: 200,
          createdAt: `${today} ${new Date().toTimeString().slice(0, 5)}`,
          payload: { charge: txId, status: 'refunded' },
        },
        ...prev.webhookEvents,
      ],
    }));
    setSelectedTx((prev) => (prev?.id === txId ? { ...prev, status: 'refunded' } : prev));
  };

  const handleTriggerPayout = () => {
    if (kpis.available <= 0) return;
    const amount = Number(kpis.available.toFixed(2));
    const today = new Date().toISOString().slice(0, 10);
    const arrival = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    updateState((prev) => ({
      ...prev,
      payouts: [
        {
          id: `po_${Math.random().toString(36).slice(2, 6)}`,
          amountUsd: amount,
          destination: 'Cuenta Corporativa •••• 4820 (Planificación)',
          status: 'in_transit',
          arrivalDate: arrival,
          createdAt: today,
        },
        ...prev.payouts,
      ],
    }));
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cusName.trim() || !cusEmail.includes('@')) return;
    const next: EllohiwmCustomer = {
      id: `cus_${Math.random().toString(36).slice(2, 6)}`,
      name: cusName.trim(),
      email: cusEmail.trim().toLowerCase(),
      organization: cusOrg.trim() || cusName.trim(),
      divisionCode: cusDiv,
      country: 'US',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    updateState((prev) => ({ ...prev, customers: [next, ...prev.customers] }));
    setCusName('');
    setCusEmail('');
    setCusOrg('');
  };

  const statusText = (status: TransactionStatus) => {
    if (status === 'succeeded') return isEs ? 'Exitoso' : 'Succeeded';
    if (status === 'pending') return isEs ? 'Pendiente' : 'Pending';
    if (status === 'refunded') return isEs ? 'Reembolsado' : 'Refunded';
    return isEs ? 'En disputa' : 'Disputed';
  };

  const statusClass = (status: TransactionStatus) => {
    if (status === 'succeeded') return 'text-[#2E5420] dark:text-[#86C46D]';
    if (status === 'pending') return 'text-[#8A5510] dark:text-[#FFD86A]';
    if (status === 'disputed') return 'text-red-700 dark:text-red-400';
    return 'text-[#536480] dark:text-[#98A9C4]';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs ? 'EllohiwmCorporation · Pagos, Balances y Riesgo' : 'EllohiwmCorporation · Payments, Balances & Risk'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Centro Financiero y Control de Cobros'
              : 'Financial Overview & Payment Operations'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Supervise volumen bruto, neto, comisiones, balances disponibles, transferencias bancarias planificadas, clientes y reglas antifraude Radar.'
              : 'Track gross volume, net revenue, processing fees, available balances, scheduled payouts, customer ledger, and Radar fraud controls.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setChargeOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Registrar cobro de prueba' : 'Log test charge'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                'ellohiwmcorporation_pagos.csv',
                ['ID', 'Cliente', 'Division', 'Monto_USD', 'Comision_USD', 'Neto_USD', 'Estado', 'Fecha'],
                state.transactions.map((t) => [
                  t.id,
                  t.customerName,
                  t.divisionCode,
                  t.amountUsd,
                  t.feeUsd,
                  t.netUsd,
                  t.status,
                  t.createdAt,
                ])
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </section>

      {/* Honest Disclosure */}
      <div className="rounded-lg px-4 py-3 border border-[#06489A]/25 dark:border-[#21A8F6]/25 bg-[#06489A]/6 dark:bg-[#06489A]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Modo sandbox local: las transacciones, reembolsos y transferencias mostradas se almacenan únicamente en su navegador para planificación interna. No procesan dinero real.'
            : 'Local sandbox mode: transactions, refunds, and payouts shown are stored strictly in your browser for internal planning. No real money is moved.'}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Volumen bruto' : 'Gross volume'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            ${kpis.gross.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Volumen neto (tras comisiones)' : 'Net volume (after fees)'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            ${kpis.net.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Balance disponible' : 'Available balance'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
            ${kpis.available.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Pendiente · Reembolsos' : 'Pending · Refunds'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            ${kpis.pendingBal.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* Inline Test Charge & Wondera Credits Charge Form */}
      {chargeOpen && (
        <form onSubmit={(e) => void handleCreateCharge(e)} className="rounded-xl p-6 surface-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {selectedCreditPackId
                ? isEs
                  ? 'Cobrar créditos comprados · Wondera AI (verificado en servidor)'
                  : 'Charge purchased credits · Wondera AI (server-verified)'
                : isEs
                  ? 'Nuevo cobro de prueba (local)'
                  : 'New local test charge'}
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              {WONDERA_CREDIT_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  aria-pressed={selectedCreditPackId === pack.id}
                  onClick={() => {
                    setSelectedCreditPackId(pack.id);
                    setChargeDivision('DIV-TECH');
                    setChargeAmount(String(pack.amountUsd));
                    setChargeDesc(`${isEs ? pack.nameEs : pack.nameEn} · ${pack.serviceUrl}`);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    selectedCreditPackId === pack.id
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]'
                      : 'border-[#D99A24]/45 bg-[#D99A24]/10 hover:bg-[#D99A24]/20 text-[#8A5510] dark:text-[#FFD86A]'
                  }`}
                >
                  <Coins className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {pack.credits.toLocaleString('en-US')} cr · ${pack.amountUsd}
                  </span>
                </button>
              ))}
              {selectedCreditPackId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCreditPackId(null);
                    setChargeDesc('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs text-[#536480] dark:text-[#C9CCD0] cursor-pointer"
                >
                  {isEs ? 'Cobro libre' : 'Custom charge'}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            {state.customers.length > 0 ? (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Cliente' : 'Customer'}
                </label>
                <select
                  value={chargeCustomerId}
                  onChange={(e) => setChargeCustomerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Pagador rápido' : 'Quick payer'}
                </label>
                <input
                  type="text"
                  value={quickPayerName}
                  onChange={(e) => setQuickPayerName(e.target.value)}
                  placeholder="Cliente Wondera AI"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'División' : 'Division'}
              </label>
              <select
                value={chargeDivision}
                onChange={(e) => setChargeDivision(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                {DIVISION_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Monto (USD)' : 'Amount (USD)'}
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={chargeAmount}
                disabled={Boolean(selectedCreditPackId)}
                onChange={(e) => setChargeAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] disabled:opacity-70 text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Concepto' : 'Description'}
              </label>
              <input
                type="text"
                value={chargeDesc}
                onChange={(e) => setChargeDesc(e.target.value)}
                placeholder={isEs ? 'Ej. Wondera AI https://www.wondera.ai/create' : 'e.g. Wondera AI credits'}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>
          </div>
          {state.customers.length === 0 && (
            <div className="max-w-sm space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Correo del cliente (se creará automáticamente)' : 'Customer email (auto-registered)'}
              </label>
              <input
                type="email"
                value={quickPayerEmail}
                onChange={(e) => setQuickPayerEmail(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={chargeSubmitting}
              className="px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              {selectedCreditPackId
                ? isEs
                  ? 'Cobrar créditos ahora'
                  : 'Charge credits now'
                : isEs
                  ? 'Registrar cargo'
                  : 'Record charge'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCreditPackId(null);
                setChargeOpen(false);
              }}
              className="px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer"
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {(
          [
            { id: 'payments', icon: Wallet, es: 'Pagos y Transacciones', en: 'Payments & Transactions' },
            { id: 'balances', icon: Landmark, es: 'Balances y Payouts', en: 'Balances & Payouts' },
            { id: 'customers', icon: Users, es: 'Clientes', en: 'Customers' },
            { id: 'radar', icon: ShieldCheck, es: 'Radar y Disputas', en: 'Radar & Disputes' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                  : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEs ? item.es : item.en}</span>
            </button>
          );
        })}
      </div>

      {tab === 'payments' && (
        <div className="space-y-5">
          {/* Volume Chart */}
          <section className="rounded-xl surface-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Tendencia de volumen bruto (Referencia local)' : 'Gross volume trend (Local reference)'}
                </h4>
                <p className="text-xs text-[#536480] dark:text-[#C9CCD0] font-mono-tabular">
                  {isEs ? 'Comisión estimada acumulada:' : 'Estimated fees:'} ${kpis.fees.toLocaleString('en-US')} USD
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['7d', '30d', '90d', '12m'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => setRange(r)}
                    className={`px-3 py-1.5 min-h-[40px] rounded-md text-xs font-mono-tabular border cursor-pointer ${
                      range === r
                        ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                        : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-7 gap-3 items-end h-40 pt-4" role="img" aria-label={isEs ? 'Gráfico de volumen bruto por período' : 'Gross volume bar chart by period'}>
              {chartBars.map((bar) => (
                <div key={bar.label} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    ${bar.val}
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all duration-200 ${
                      bar.val > 0
                        ? 'bg-gradient-to-t from-[#06489A] to-[#D99A24]'
                        : 'bg-[#061A40]/10 dark:bg-white/10'
                    }`}
                    style={{ height: `${bar.val > 0 ? Math.max(12, bar.pct) : 4}%` }}
                  />
                  <span className="text-[11px] text-[#536480] dark:text-[#C9CCD0]">{bar.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Transactions Table */}
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isEs ? 'Buscar ID, cliente o división...' : 'Search ID, customer, or division...'}
                  aria-label={isEs ? 'Buscar transacciones' : 'Search transactions'}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'succeeded', 'pending', 'refunded', 'disputed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 min-h-[40px] rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                        : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {st === 'all' ? (isEs ? 'Todos' : 'All') : statusText(st)}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Monto' : 'Amount'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Cliente y concepto' : 'Customer & description'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Método' : 'Method'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Fecha' : 'Date'}</th>
                    <th className="py-3 px-6 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {filteredTx.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                        {isEs ? 'Sin transacciones registradas.' : 'No transactions recorded.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTx.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 cursor-pointer transition-corporate"
                    >
                      <td className="py-3.5 px-6 font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                        ${tx.amountUsd.toLocaleString('en-US')} {tx.currency}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${statusClass(tx.status)}`}>
                        {statusText(tx.status)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          {tx.customerName} · <span className="font-mono-tabular font-normal text-[#8A5510] dark:text-[#FFD86A]">{tx.divisionCode}</span>
                        </p>
                        <p className="text-xs text-[#536480] dark:text-[#98A9C4]">{tx.description}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                        {tx.methodBrand} •••• {tx.methodLast4}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] whitespace-nowrap">
                        {tx.createdAt}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {tx.status !== 'refunded' ? (
                          <button
                            type="button"
                            onClick={() => handleRefund(tx.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isEs ? 'Reembolsar' : 'Refund'}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#536480] dark:text-[#98A9C4]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>

            {selectedTx && (
              <div className="px-6 py-4 border-t border-[#D99A24]/30 bg-[#06489A]/5 dark:bg-[#041330]/80 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-0.5">
                  <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#FFD86A]">
                    {selectedTx.id} · {selectedTx.customerName} ({selectedTx.customerEmail})
                  </p>
                  <p className="font-mono-tabular text-[#536480] dark:text-[#C9CCD0]">
                    {isEs ? 'Bruto:' : 'Gross:'} ${selectedTx.amountUsd} · {isEs ? 'Comisión:' : 'Fee:'} ${selectedTx.feeUsd} · {isEs ? 'Neto:' : 'Net:'} ${selectedTx.netUsd}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="px-3 py-1.5 min-h-[36px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 cursor-pointer text-[#061A40] dark:text-[#F7F4E8]"
                >
                  {isEs ? 'Cerrar detalle' : 'Close detail'}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'balances' && (
        <div className="space-y-5">
          <section className="rounded-xl p-6 surface-card flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Frecuencia de transferencias (Payouts)' : 'Payout schedule'}
              </h4>
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs
                  ? 'Cuenta de destino de planificación: Banco Corporativo •••• 4820'
                  : 'Planning destination account: Corporate Bank •••• 4820'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['daily', 'weekly', 'manual'] as const).map((sch) => (
                <button
                  key={sch}
                  type="button"
                  aria-pressed={state.payoutSchedule === sch}
                  onClick={() => updateState((prev) => ({ ...prev, payoutSchedule: sch }))}
                  className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-medium border cursor-pointer ${
                    state.payoutSchedule === sch
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0]'
                  }`}
                >
                  {sch === 'daily'
                    ? isEs ? 'Diario' : 'Daily'
                    : sch === 'weekly'
                    ? isEs ? 'Semanal' : 'Weekly'
                    : isEs ? 'Manual' : 'Manual'}
                </button>
              ))}
              <button
                type="button"
                disabled={kpis.available <= 0}
                onClick={handleTriggerPayout}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                <ArrowDownLeft className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? `Programar $${kpis.available.toLocaleString('en-US')}` : `Schedule $${kpis.available.toLocaleString('en-US')}`}</span>
              </button>
            </div>
          </section>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.payouts.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin transferencias programadas.' : 'No payouts scheduled.'}
                </div>
              ) : (
                state.payouts.map((po) => (
                <div key={po.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      ${po.amountUsd.toLocaleString('en-US')} USD · {po.id}
                    </p>
                    <p className="text-xs text-[#536480] dark:text-[#98A9C4]">{po.destination}</p>
                  </div>
                  <div className="text-right text-xs font-mono-tabular space-y-0.5">
                    <p className={po.status === 'paid' ? 'text-[#2E5420] dark:text-[#86C46D] font-medium' : 'text-[#8A5510] dark:text-[#FFD86A] font-medium'}>
                      {po.status === 'paid' ? (isEs ? 'Pagado' : 'Paid') : isEs ? 'En tránsito' : 'In transit'}
                    </p>
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Llegada est.:' : 'Est. arrival:'} {po.arrivalDate}
                    </p>
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'customers' && (
        <div className="space-y-5">
          <form onSubmit={handleAddCustomer} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Registrar cliente corporativo' : 'Add corporate customer'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <input
                type="text"
                value={cusName}
                onChange={(e) => setCusName(e.target.value)}
                placeholder={isEs ? 'Nombre completo o empresa' : 'Full name or company'}
                aria-label={isEs ? 'Nombre del cliente' : 'Customer name'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
              <input
                type="email"
                value={cusEmail}
                onChange={(e) => setCusEmail(e.target.value)}
                placeholder="facturacion@empresa.example"
                aria-label={isEs ? 'Correo del cliente' : 'Customer email'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
              <select
                value={cusDiv}
                onChange={(e) => setCusDiv(e.target.value)}
                aria-label={isEs ? 'División asociada' : 'Linked division'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                {DIVISION_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Agregar cliente' : 'Add customer'}</span>
              </button>
            </div>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.customers.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin clientes registrados.' : 'No customers recorded.'}
                </div>
              ) : (
                state.customers.map((cus) => (
                <div key={cus.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {cus.name} · <span className="font-mono-tabular text-xs font-normal text-[#8A5510] dark:text-[#FFD86A]">{cus.divisionCode}</span>
                    </p>
                    <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                      {cus.email} · {cus.id} · {cus.country}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      ${customerSpend(cus.id).toLocaleString('en-US')} USD
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          customers: prev.customers.filter((c) => c.id !== cus.id),
                        }))
                      }
                      aria-label={`${isEs ? 'Eliminar cliente' : 'Delete customer'} ${cus.name}`}
                      className="text-xs text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'radar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Reglas EllohiwmCorporation Radar (Prevención de fraude)' : 'EllohiwmCorporation Radar rules (Fraud prevention)'}
              </h4>
            </div>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.radarRules.map((rule) => (
                <div key={rule.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs ? rule.labelEs : rule.labelEn}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                      {rule.expression} · {rule.action}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={rule.enabled}
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        radarRules: prev.radarRules.map((r) =>
                          r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                        ),
                      }))
                    }
                    className={`px-3 py-1.5 min-h-[40px] rounded-md text-xs font-medium border cursor-pointer shrink-0 ${
                      rule.enabled
                        ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                        : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {rule.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Disputas y contracargos' : 'Disputes & chargebacks'}
              </h4>
            </div>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.disputes.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin disputas activas.' : 'No active disputes.'}
                </div>
              ) : (
                state.disputes.map((dp) => (
                <div key={dp.id} className="px-6 py-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {dp.customerName} · <span className="font-mono-tabular">${dp.amountUsd} USD</span>
                      </p>
                      <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                        {dp.id} · {dp.transactionId} · {dp.reason} · {isEs ? 'Vence:' : 'Due:'} {dp.dueBy}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['needs_response', 'under_review', 'won', 'lost'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={dp.status === st}
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            disputes: prev.disputes.map((item) =>
                              item.id === dp.id ? { ...item, status: st } : item
                            ),
                          }))
                        }
                        className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer ${
                          dp.status === st
                            ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                            : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        {st === 'needs_response'
                          ? isEs ? 'Requiere evidencia' : 'Needs response'
                          : st === 'under_review'
                          ? isEs ? 'En revisión' : 'Under review'
                          : st === 'won'
                          ? isEs ? 'Ganada' : 'Won'
                          : isEs ? 'Perdida' : 'Lost'}
                      </button>
                    ))}
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
