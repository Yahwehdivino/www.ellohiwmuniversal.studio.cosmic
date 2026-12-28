import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  Landmark,
  Loader2,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CORPORATE_BOA_TREASURY,
  CreditOrderStatus,
  CreditPurchaseOrder,
  EllohiwmCustomer,
  EllohiwmInvoice,
  EllohiwmPayout,
  EllohiwmTransaction,
  exportRowsToCsv,
  FinancialConnectionsTransaction,
  WONDERA_CREATE_URL,
  WONDERA_CREDIT_PACKS,
  WONDERA_CUSTOM_CREDIT_RATE_USD,
  WonderaBankMethod,
  WonderaCreditPack,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';

const BOA_METHODS_STORAGE_KEY = 'ellohiwmcorporation_boa_methods_v1';

const BANK_METHOD_OPTIONS: {
  id: WonderaBankMethod;
  labelEs: string;
  labelEn: string;
  timingEs: string;
  timingEn: string;
}[] = [
  {
    id: 'ach',
    labelEs: 'ACH / Depósito directo',
    labelEn: 'ACH / Direct Deposit',
    timingEs: '1–3 días hábiles',
    timingEn: '1–3 business days',
  },
  {
    id: 'wire_domestic',
    labelEs: 'Wire / Cable doméstico',
    labelEn: 'Domestic Wire / Cable',
    timingEs: 'Mismo día hábil',
    timingEn: 'Same business day',
  },
  {
    id: 'wire_swift',
    labelEs: 'Wire internacional (SWIFT)',
    labelEn: 'International Wire (SWIFT)',
    timingEs: '1–4 días hábiles',
    timingEn: '1–4 business days',
  },
  {
    id: 'zelle',
    labelEs: 'Zelle® Empresas',
    labelEn: 'Zelle® for Business',
    timingEs: 'Minutos (EE. UU.)',
    timingEn: 'Minutes (US)',
  },
  {
    id: 'business_check',
    labelEs: 'Cheque / Ventanilla',
    labelEn: 'Business Check / Branch',
    timingEs: 'Depósito físico',
    timingEn: 'Branch deposit',
  },
];

function loadDefaultBoaMethod(): WonderaBankMethod {
  try {
    const raw = localStorage.getItem(BOA_METHODS_STORAGE_KEY);
    if (!raw) return 'ach';
    const parsed = JSON.parse(raw) as { defaultMethod?: string };
    const found = BANK_METHOD_OPTIONS.find((m) => m.id === parsed.defaultMethod);
    return found ? found.id : 'ach';
  } catch {
    return 'ach';
  }
}

const DIVISION_CODES = ['DIV-TECH', 'DIV-LUX', 'DIV-WELL', 'DIV-HOPE', 'DIV-CINE', 'DIV-CONST', 'DIV-COSM', 'CORP'];

export function WonderaCreditsBillingPanel() {
  const { language } = useApp();
  const isEs = language === 'es';
  const { state, updateState } = useUnifiedPlatform();

  const [packs, setPacks] = useState<WonderaCreditPack[]>(WONDERA_CREDIT_PACKS);
  const [customRateUsd, setCustomRateUsd] = useState<number>(WONDERA_CUSTOM_CREDIT_RATE_USD);
  const [selectedPackId, setSelectedPackId] = useState<string>('wondera_credits_1000');
  const [customCredits, setCustomCredits] = useState<string>('500');

  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(() =>
    state.customers.length > 0 ? 'existing' : 'new'
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    state.customers[0]?.id || ''
  );
  const [buyerName, setBuyerName] = useState('Cliente Wondera AI');
  const [buyerEmail, setBuyerEmail] = useState('facturacion@wondera.ai');
  const [wonderaAccountRef, setWonderaAccountRef] = useState('wondera-create-workspace');
  const [divisionCode, setDivisionCode] = useState('DIV-TECH');
  const [currency, setCurrency] = useState<'USD' | 'EUR'>('USD');
  const [methodBrand, setMethodBrand] = useState<'Visa' | 'Mastercard' | 'Amex' | 'ACH'>('Visa');

  const [statusFilter, setStatusFilter] = useState<
    'all' | CreditOrderStatus | 'ready_for_bank' | 'deposited_to_bank'
  >('all');
  const [bankMethod, setBankMethod] = useState<WonderaBankMethod>(() => loadDefaultBoaMethod());
  const [bankMemo, setBankMemo] = useState('');
  const [copiedBank, setCopiedBank] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<CreditPurchaseOrder | null>(null);
  const [receiptPayout, setReceiptPayout] = useState<EllohiwmPayout | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  // Sync canonical packs & rate from server on mount
  useEffect(() => {
    let active = true;
    fetch('/api/credits/catalog')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !data.ok) return;
        if (Array.isArray(data.packs) && data.packs.length > 0) {
          setPacks(data.packs as WonderaCreditPack[]);
        }
        if (typeof data.ratePerCreditUsd === 'number') {
          setCustomRateUsd(data.ratePerCreditUsd);
        }
      })
      .catch(() => {
        // Fallback to local canonical definitions
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedPack = useMemo(
    () => packs.find((p) => p.id === selectedPackId) || null,
    [packs, selectedPackId]
  );

  const previewMath = useMemo(() => {
    const credits =
      selectedPackId === 'custom'
        ? Math.max(50, Math.min(100000, Math.floor(Number(customCredits) || 0)))
        : selectedPack?.credits || 1000;
    const subtotalUsd =
      selectedPackId === 'custom'
        ? Number((credits * customRateUsd).toFixed(2))
        : selectedPack?.amountUsd || 49;
    const feeUsd =
      methodBrand === 'ACH'
        ? Number(Math.min(subtotalUsd * 0.008, 5).toFixed(2))
        : Number((subtotalUsd * 0.029 + 0.3).toFixed(2));
    const netUsd = Number(Math.max(0, subtotalUsd - feeUsd).toFixed(2));
    return { credits, subtotalUsd, feeUsd, netUsd };
  }, [selectedPackId, customCredits, selectedPack, customRateUsd, methodBrand]);

  const kpis = useMemo(() => {
    const orders = state.creditOrders || [];
    const totalPurchasedCredits = orders.reduce((acc, o) => acc + o.credits, 0);
    const chargedOrders = orders.filter((o) => o.status === 'charged');
    const pendingOrders = orders.filter((o) => o.status === 'pending_charge');
    const undepositedOrders = chargedOrders.filter((o) => o.bankStatus !== 'deposited_to_bank');
    const depositedOrders = chargedOrders.filter((o) => o.bankStatus === 'deposited_to_bank');
    const chargedCredits = chargedOrders.reduce((acc, o) => acc + o.credits, 0);
    const pendingCredits = pendingOrders.reduce((acc, o) => acc + o.credits, 0);
    const pendingUsd = Number(
      pendingOrders.reduce((acc, o) => acc + o.subtotalUsd, 0).toFixed(2)
    );
    const netRevenueUsd = Number(
      chargedOrders.reduce((acc, o) => acc + o.netUsd, 0).toFixed(2)
    );
    const availableForBankUsd = Number(
      undepositedOrders.reduce((acc, o) => acc + o.netUsd, 0).toFixed(2)
    );
    const depositedToBankUsd = Number(
      depositedOrders.reduce((acc, o) => acc + o.netUsd, 0).toFixed(2)
    );
    return {
      totalPurchasedCredits,
      chargedCredits,
      pendingCredits,
      pendingUsd,
      pendingCount: pendingOrders.length,
      netRevenueUsd,
      availableForBankUsd,
      depositedToBankUsd,
      undepositedCount: undepositedOrders.length,
      depositedCount: depositedOrders.length,
    };
  }, [state.creditOrders]);

  const readyForBankOrders = useMemo(
    () =>
      (state.creditOrders || []).filter(
        (o) => o.status === 'charged' && o.bankStatus !== 'deposited_to_bank'
      ),
    [state.creditOrders]
  );

  const wonderaBankPayouts = useMemo(
    () =>
      (state.payouts || []).filter(
        (p) => p.source === 'wondera_ai' || p.id.startsWith('po_wdr_')
      ),
    [state.payouts]
  );

  const filteredOrders = useMemo(() => {
    const orders = state.creditOrders || [];
    if (statusFilter === 'all') return orders;
    if (statusFilter === 'ready_for_bank') {
      return orders.filter((o) => o.status === 'charged' && o.bankStatus !== 'deposited_to_bank');
    }
    if (statusFilter === 'deposited_to_bank') {
      return orders.filter((o) => o.bankStatus === 'deposited_to_bank');
    }
    return orders.filter((o) => o.status === statusFilter);
  }, [state.creditOrders, statusFilter]);

  const resolveCustomerInputs = () => {
    if (customerMode === 'existing' && state.customers.length > 0) {
      const existing =
        state.customers.find((c) => c.id === selectedCustomerId) || state.customers[0];
      return {
        customerId: existing.id,
        customerName: existing.name,
        customerEmail: existing.email,
        isNew: false,
      };
    }
    return {
      customerId: '',
      customerName: buyerName.trim() || 'Cliente Wondera AI',
      customerEmail: buyerEmail.trim().toLowerCase() || 'facturacion@wondera.ai',
      isNew: true,
    };
  };

  const buildArtifactsForChargedOrder = (
    order: CreditPurchaseOrder
  ): { tx: EllohiwmTransaction; invoice: EllohiwmInvoice } => {
    const dateStr = (order.chargedAt || order.purchasedAt).slice(0, 10);
    const tx: EllohiwmTransaction = {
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

    const invoice: EllohiwmInvoice = {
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

    return { tx, invoice };
  };

  const handleSubmitCredits = async (mode: 'charge_now' | 'log_purchased_pending') => {
    setFeedback(null);
    const cust = resolveCustomerInputs();
    if (!cust.customerEmail.includes('@')) {
      setFeedback({
        type: 'error',
        text: isEs
          ? 'Ingrese un correo electrónico válido para el comprador.'
          : 'Enter a valid buyer email address.',
      });
      return;
    }

    if (selectedPackId === 'custom') {
      const parsed = Number(customCredits);
      if (!Number.isInteger(parsed) || parsed < 50 || parsed > 100000) {
        setFeedback({
          type: 'error',
          text: isEs
            ? 'Ingrese una cantidad entera entre 50 y 100,000 créditos.'
            : 'Enter a whole number between 50 and 100,000 credits.',
        });
        return;
      }
    }

    setBusyAction(mode);
    try {
      const res = await fetch('/api/credits/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packId: selectedPackId,
          customCredits: selectedPackId === 'custom' ? Number(customCredits) : undefined,
          customerId: cust.customerId || undefined,
          customerName: cust.customerName,
          customerEmail: cust.customerEmail,
          divisionCode,
          currency,
          methodBrand,
          wonderaAccountRef: wonderaAccountRef.trim() || 'wondera-create-workspace',
          mode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: CreditPurchaseOrder;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        setFeedback({
          type: 'error',
          text:
            data.error ||
            (isEs ? 'No se pudo procesar la orden de créditos.' : 'Could not process credit order.'),
        });
        return;
      }

      const order = data.order;
      const nowTime = `${new Date().toISOString().slice(0, 10)} ${new Date()
        .toTimeString()
        .slice(0, 5)}`;

      updateState((prev) => {
        const hasCustomer = prev.customers.some(
          (c) =>
            c.id === order.customerId ||
            c.email.toLowerCase() === order.customerEmail.toLowerCase()
        );
        const newCustomer: EllohiwmCustomer | null = hasCustomer
          ? null
          : {
              id: order.customerId,
              name: order.customerName,
              email: order.customerEmail,
              organization: order.customerName,
              divisionCode: order.divisionCode,
              country: 'US',
              createdAt: order.purchasedAt.slice(0, 10),
            };

        if (order.status === 'charged') {
          const { tx, invoice } = buildArtifactsForChargedOrder(order);
          return {
            ...prev,
            customers: newCustomer ? [newCustomer, ...prev.customers] : prev.customers,
            creditOrders: [order, ...(prev.creditOrders || [])],
            transactions: [tx, ...prev.transactions],
            invoices: [invoice, ...prev.invoices],
            webhookEvents: [
              {
                id: `evt_${Date.now().toString().slice(-5)}`,
                type: 'credits.charged',
                provider: 'ellohiwmcorporation_pay',
                summary: `${order.customerName} · ${order.credits.toLocaleString('en-US')} cr ($${order.subtotalUsd} ${order.currency})`,
                httpStatus: 200,
                createdAt: nowTime,
                payload: {
                  orderId: order.id,
                  credits: order.credits,
                  subtotalUsd: order.subtotalUsd,
                  netUsd: order.netUsd,
                  receiptId: order.receiptId,
                  serviceUrl: order.serviceUrl,
                },
              },
              ...prev.webhookEvents,
            ],
          };
        }

        return {
          ...prev,
          customers: newCustomer ? [newCustomer, ...prev.customers] : prev.customers,
          creditOrders: [order, ...(prev.creditOrders || [])],
          webhookEvents: [
            {
              id: `evt_${Date.now().toString().slice(-5)}`,
              type: 'credits.purchased',
              provider: 'ellohiwmcorporation_pay',
              summary: `${order.customerName} · ${order.credits.toLocaleString('en-US')} cr (${isEs ? 'pendiente de cobro' : 'pending charge'})`,
              httpStatus: 200,
              createdAt: nowTime,
              payload: {
                orderId: order.id,
                credits: order.credits,
                subtotalUsd: order.subtotalUsd,
                status: order.status,
                serviceUrl: order.serviceUrl,
              },
            },
            ...prev.webhookEvents,
          ],
        };
      });

      setFeedback({
        type: 'ok',
        text:
          order.status === 'charged'
            ? isEs
              ? `Cobro liquidado: ${order.credits.toLocaleString('en-US')} créditos por $${order.subtotalUsd} ${order.currency} (Factura ${order.invoiceNumber}). Registrado en Pagos y Facturas.`
              : `Charge settled: ${order.credits.toLocaleString('en-US')} credits for $${order.subtotalUsd} ${order.currency} (Invoice ${order.invoiceNumber}). Recorded in Payments & Invoices.`
            : isEs
            ? `Créditos comprados registrados como pendientes de cobro (${order.credits.toLocaleString('en-US')} cr · $${order.subtotalUsd} ${order.currency}). Puede cobrarlos individualmente o en lote.`
            : `Purchased credits logged as pending charge (${order.credits.toLocaleString('en-US')} cr · $${order.subtotalUsd} ${order.currency}). Settle individually or in batch below.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: isEs
          ? 'Error de conexión con el servicio de cobro de créditos.'
          : 'Network error connecting to the credits billing service.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSettleOrders = async (targets: CreditPurchaseOrder[]) => {
    if (targets.length === 0) return;
    setFeedback(null);
    const actionId = targets.length === 1 ? `settle-${targets[0].id}` : 'settle-all';
    setBusyAction(actionId);

    try {
      const res = await fetch('/api/credits/settle-purchased', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIds: targets.map((t) => t.id),
          orders: targets.map((t) => ({
            id: t.id,
            packId: t.packId,
            credits: t.credits,
            customerId: t.customerId,
            customerName: t.customerName,
            customerEmail: t.customerEmail,
            divisionCode: t.divisionCode,
            currency: t.currency,
            methodBrand: t.methodBrand,
            wonderaAccountRef: t.wonderaAccountRef,
            purchasedAt: t.purchasedAt,
          })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settledOrders?: CreditPurchaseOrder[];
        totalChargedUsd?: number;
        totalCreditsCharged?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.settledOrders)) {
        setFeedback({
          type: 'error',
          text:
            data.error ||
            (isEs ? 'No se pudieron cobrar los créditos pendientes.' : 'Unable to settle pending credits.'),
        });
        return;
      }

      const settledMap = new Map(data.settledOrders.map((o) => [o.id, o]));
      const nowTime = `${new Date().toISOString().slice(0, 10)} ${new Date()
        .toTimeString()
        .slice(0, 5)}`;

      updateState((prev) => {
        const newTxs: EllohiwmTransaction[] = [];
        const newInvoices: EllohiwmInvoice[] = [];

        const nextCreditOrders = (prev.creditOrders || []).map((existing) => {
          const settled = settledMap.get(existing.id);
          if (!settled) return existing;
          const { tx, invoice } = buildArtifactsForChargedOrder(settled);
          newTxs.push(tx);
          newInvoices.push(invoice);
          return settled;
        });

        return {
          ...prev,
          creditOrders: nextCreditOrders,
          transactions: [...newTxs, ...prev.transactions],
          invoices: [...newInvoices, ...prev.invoices],
          webhookEvents: [
            {
              id: `evt_${Date.now().toString().slice(-5)}`,
              type: 'credits.charged',
              provider: 'ellohiwmcorporation_pay',
              summary: `${data.settledOrders!.length} ${isEs ? 'órdenes liquidadas' : 'orders settled'} · ${(data.totalCreditsCharged || 0).toLocaleString('en-US')} cr ($${data.totalChargedUsd || 0} USD)`,
              httpStatus: 200,
              createdAt: nowTime,
              payload: {
                settledCount: data.settledOrders!.length,
                totalCreditsCharged: data.totalCreditsCharged,
                totalChargedUsd: data.totalChargedUsd,
                serviceUrl: WONDERA_CREATE_URL,
              },
            },
            ...prev.webhookEvents,
          ],
        };
      });

      setFeedback({
        type: 'ok',
        text: isEs
          ? `Liquidación completada: ${(data.totalCreditsCharged || 0).toLocaleString('en-US')} créditos cobrados por $${(data.totalChargedUsd || 0).toLocaleString('en-US')} USD. Sincronizado con Pagos y Facturas.`
          : `Settlement completed: ${(data.totalCreditsCharged || 0).toLocaleString('en-US')} credits billed for $${(data.totalChargedUsd || 0).toLocaleString('en-US')} USD. Synced with Payments & Invoices.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: isEs
          ? 'Error de red al liquidar créditos pendientes.'
          : 'Network error while settling pending credits.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefundOrder = async (order: CreditPurchaseOrder) => {
    setFeedback(null);
    setBusyAction(`refund-${order.id}`);
    try {
      const res = await fetch('/api/credits/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        refundedAt?: string;
        refundReceiptId?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text:
            data.error ||
            (isEs ? 'No se pudo procesar el reembolso.' : 'Could not process refund.'),
        });
        return;
      }

      const nowTime = `${new Date().toISOString().slice(0, 10)} ${new Date()
        .toTimeString()
        .slice(0, 5)}`;

      updateState((prev) => ({
        ...prev,
        creditOrders: (prev.creditOrders || []).map((item) =>
          item.id === order.id
            ? { ...item, status: 'refunded', refundedAt: data.refundedAt || new Date().toISOString() }
            : item
        ),
        transactions: prev.transactions.map((t) =>
          order.transactionId && t.id === order.transactionId ? { ...t, status: 'refunded' } : t
        ),
        invoices: prev.invoices.map((inv) =>
          order.invoiceNumber && inv.number === order.invoiceNumber
            ? { ...inv, status: 'void' }
            : inv
        ),
        webhookEvents: [
          {
            id: `evt_${Date.now().toString().slice(-5)}`,
            type: 'charge.refunded',
            provider: 'ellohiwmcorporation_pay',
            summary: `${isEs ? 'Reembolso créditos Wondera AI' : 'Wondera AI credits refund'} (${order.id} · $${order.subtotalUsd} ${order.currency})`,
            httpStatus: 200,
            createdAt: nowTime,
            payload: {
              orderId: order.id,
              credits: order.credits,
              refundReceiptId: data.refundReceiptId,
            },
          },
          ...prev.webhookEvents,
        ],
      }));

      setFeedback({
        type: 'ok',
        text: isEs
          ? `Reembolso registrado para ${order.id} (${order.credits.toLocaleString('en-US')} créditos · $${order.subtotalUsd} ${order.currency}).`
          : `Refund recorded for ${order.id} (${order.credits.toLocaleString('en-US')} credits · $${order.subtotalUsd} ${order.currency}).`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: isEs ? 'Error de red al emitir el reembolso.' : 'Network error issuing refund.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDepositToBank = async (targets: CreditPurchaseOrder[]) => {
    const eligible = targets.filter(
      (o) => o.status === 'charged' && o.bankStatus !== 'deposited_to_bank'
    );
    if (eligible.length === 0) {
      setFeedback({
        type: 'error',
        text: isEs
          ? 'No hay ventas cobradas de Wondera.ai pendientes de depositar en Bank of America.'
          : 'No charged Wondera.ai sales available to deposit to Bank of America.',
      });
      return;
    }

    setFeedback(null);
    const actionId = eligible.length === 1 ? `bank-${eligible[0].id}` : 'bank-all';
    setBusyAction(actionId);

    try {
      const res = await fetch('/api/credits/deposit-to-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankAccountId: CORPORATE_BOA_TREASURY.id,
          method: bankMethod,
          memo: bankMemo.trim() || undefined,
          orderIds: eligible.map((o) => o.id),
          orders: eligible.map((o) => ({
            id: o.id,
            packId: o.packId,
            credits: o.credits,
            status: o.status,
            bankStatus: o.bankStatus,
            customerId: o.customerId,
            customerName: o.customerName,
            customerEmail: o.customerEmail,
            divisionCode: o.divisionCode,
            currency: o.currency,
            methodBrand: o.methodBrand,
            wonderaAccountRef: o.wonderaAccountRef,
            transactionId: o.transactionId,
            invoiceNumber: o.invoiceNumber,
            receiptId: o.receiptId,
            purchasedAt: o.purchasedAt,
            chargedAt: o.chargedAt,
          })),
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        payout?: {
          id: string;
          netUsd: number;
          destination: string;
          status: 'in_transit' | 'scheduled';
          arrivalDate: string;
          createdAt: string;
          method: WonderaBankMethod;
          methodLabel: string;
          orderCount: number;
          totalCredits: number;
          receiptId: string;
          receiptSignature: string;
          memo: string;
          settlementMode: 'internal_ledger_manual_bank';
        };
        depositedOrders?: CreditPurchaseOrder[];
        fcTransaction?: FinancialConnectionsTransaction | null;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.payout || !Array.isArray(data.depositedOrders)) {
        setFeedback({
          type: 'error',
          text:
            data.error ||
            (isEs
              ? 'No se pudo registrar el depósito bancario de Wondera.ai.'
              : 'Could not register the Wondera.ai bank deposit.'),
        });
        return;
      }

      const settledMap = new Map(data.depositedOrders.map((o) => [o.id, o]));
      const nowTime = `${new Date().toISOString().slice(0, 10)} ${new Date()
        .toTimeString()
        .slice(0, 5)}`;

      const newPayout: EllohiwmPayout = {
        id: data.payout.id,
        amountUsd: data.payout.netUsd,
        destination: data.payout.destination,
        status: data.payout.status,
        arrivalDate: data.payout.arrivalDate,
        createdAt: data.payout.createdAt,
        source: 'wondera_ai',
        method: data.payout.method,
        methodLabel: data.payout.methodLabel,
        orderCount: data.payout.orderCount,
        totalCredits: data.payout.totalCredits,
        receiptId: data.payout.receiptId,
        receiptSignature: data.payout.receiptSignature,
        memo: data.payout.memo,
        settlementMode: data.payout.settlementMode,
      };

      updateState((prev) => ({
        ...prev,
        creditOrders: (prev.creditOrders || []).map((item) => settledMap.get(item.id) || item),
        payouts: [newPayout, ...prev.payouts],
        fcTransactions: data.fcTransaction
          ? [data.fcTransaction, ...prev.fcTransactions]
          : prev.fcTransactions,
        webhookEvents: [
          {
            id: `evt_${Date.now().toString().slice(-5)}`,
            type: 'credits.bank_settled',
            provider: 'ellohiwmcorporation_pay',
            summary: `${isEs ? 'Liquidación Wondera.ai a Bank of America' : 'Wondera.ai settlement to Bank of America'} · $${newPayout.amountUsd.toLocaleString('en-US')} USD (${newPayout.id})`,
            httpStatus: 201,
            createdAt: nowTime,
            payload: {
              payoutId: newPayout.id,
              bankAccountId: CORPORATE_BOA_TREASURY.id,
              method: newPayout.method,
              orderCount: newPayout.orderCount,
              netUsd: newPayout.amountUsd,
              receiptId: newPayout.receiptId,
            },
          },
          ...prev.webhookEvents,
        ],
      }));

      setBankMemo('');
      setFeedback({
        type: 'ok',
        text: isEs
          ? `Instrucción bancaria registrada (${newPayout.id}): $${newPayout.amountUsd.toLocaleString('en-US')} USD de ${newPayout.orderCount} venta(s) de Wondera.ai asignados a Bank of America (•••• 5969) vía ${newPayout.methodLabel}. Sincronizado con Pagos y Tesorería.`
          : `Bank settlement recorded (${newPayout.id}): $${newPayout.amountUsd.toLocaleString('en-US')} USD from ${newPayout.orderCount} Wondera.ai sale(s) routed to Bank of America (•••• 5969) via ${newPayout.methodLabel}. Synced to Payments & Treasury.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: isEs
          ? 'Error de red al registrar el depósito en Bank of America.'
          : 'Network error recording the Bank of America deposit.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const pendingOrders = useMemo(
    () => (state.creditOrders || []).filter((o) => o.status === 'pending_charge'),
    [state.creditOrders]
  );

  const statusBadge = (status: CreditOrderStatus) => {
    if (status === 'charged') {
      return {
        label: isEs ? 'Cobrado' : 'Charged',
        cls: 'border-[#487A35]/40 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]',
      };
    }
    if (status === 'pending_charge') {
      return {
        label: isEs ? 'Pendiente de cobro' : 'Pending charge',
        cls: 'border-[#D99A24]/50 bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]',
      };
    }
    return {
      label: isEs ? 'Reembolsado' : 'Refunded',
      cls: 'border-[#061A40]/18 dark:border-[#C9CCD0]/20 bg-[#061A40]/6 dark:bg-white/6 text-[#536480] dark:text-[#98A9C4]',
    };
  };

  return (
    <div className="space-y-6">
      {/* Service Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Coins className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
              {isEs
                ? 'Servicio Integrado de Cobro de Créditos · Wondera AI'
                : 'Integrated Credits Billing Service · Wondera AI'}
            </p>
          </div>
          <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Cobrar y Liquidar Créditos Comprados'
              : 'Charge & Settle Purchased Credits'}
          </h4>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl leading-relaxed">
            {isEs
              ? 'Conectado al servicio de servidor (/api/credits/*): calcula tarifas oficiales, firma recibos HMAC-SHA256 y sincroniza automáticamente cada cobro con Pagos, Facturas y Webhooks.'
              : 'Connected to the server billing API (/api/credits/*): computes canonical pack rates server-side, signs HMAC-SHA256 receipts, and syncs every charge to Payments, Invoices, and Webhooks.'}
          </p>
          <a
            href={WONDERA_CREATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline"
          >
            <span>{WONDERA_CREATE_URL}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {pendingOrders.length > 0 && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSettleOrders(pendingOrders)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
            >
              {busyAction === 'settle-all' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FFD86A]" aria-hidden="true" />
              ) : (
                <CreditCard className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              )}
              <span>
                {isEs
                  ? `Cobrar ${pendingOrders.length} pendientes ($${kpis.pendingUsd.toLocaleString('en-US')})`
                  : `Charge ${pendingOrders.length} pending ($${kpis.pendingUsd.toLocaleString('en-US')})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                'ellohiwmcorporation_creditos_wondera.csv',
                [
                  'Orden_ID',
                  'Pack',
                  'Creditos',
                  'Subtotal_USD',
                  'Comision_USD',
                  'Neto_USD',
                  'Moneda',
                  'Estado',
                  'Cliente',
                  'Correo',
                  'Cuenta_Wondera',
                  'Factura',
                  'Recibo_ID',
                  'Estado_Banco',
                  'Metodo_Banco',
                  'Ref_Deposito',
                  'Fecha_Deposito',
                  'Fecha',
                ],
                (state.creditOrders || []).map((o) => [
                  o.id,
                  o.packLabel,
                  o.credits,
                  o.subtotalUsd,
                  o.feeUsd,
                  o.netUsd,
                  o.currency,
                  o.status,
                  o.customerName,
                  o.customerEmail,
                  o.wonderaAccountRef,
                  o.invoiceNumber || '',
                  o.receiptId,
                  o.bankStatus || 'pending_deposit',
                  o.bankMethod || '',
                  o.bankPayoutId || '',
                  o.bankSettledAt ? o.bankSettledAt.slice(0, 10) : '',
                  o.purchasedAt.slice(0, 10),
                ])
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar créditos CSV' : 'Export credits CSV'}</span>
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Créditos comprados' : 'Purchased credits'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {kpis.totalPurchasedCredits.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Créditos cobrados' : 'Billed credits'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {kpis.chargedCredits.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Pendientes de cobro' : 'Pending settlement'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {kpis.pendingCredits.toLocaleString('en-US')}{' '}
            <span className="text-xs font-normal text-[#536480] dark:text-[#C9CCD0]">
              (${kpis.pendingUsd.toLocaleString('en-US')})
            </span>
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Listo para banco (USD)' : 'Ready for bank (USD)'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
            ${kpis.availableForBankUsd.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {kpis.undepositedCount}{' '}
            {isEs ? 'venta(s) por liquidar' : 'sale(s) to deposit'}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Enviado a Bank of America' : 'Routed to Bank of America'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            ${kpis.depositedToBankUsd.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {kpis.depositedCount}{' '}
            {isEs ? 'venta(s) liquidadas' : 'sale(s) settled'}
          </p>
        </div>
      </div>

      {/* Bank of America Settlement Collection Panel */}
      <section className="rounded-xl p-6 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Landmark className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                {isEs
                  ? 'Cobro a Cuenta Bancaria · Tesorería Corporativa'
                  : 'Bank Account Collection · Corporate Treasury'}
              </p>
            </div>
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {CORPORATE_BOA_TREASURY.institutionName} ({CORPORATE_BOA_TREASURY.accountNumberMasked}) —{' '}
              {CORPORATE_BOA_TREASURY.holderName}
            </h5>
            <p className="font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Cuenta' : 'Account'}: {CORPORATE_BOA_TREASURY.accountNumber} · ACH:{' '}
              {CORPORATE_BOA_TREASURY.routingNumberAch} · Wire / Cable:{' '}
              {CORPORATE_BOA_TREASURY.routingNumberWire}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(
                  `${CORPORATE_BOA_TREASURY.institutionName} | Titular: ${CORPORATE_BOA_TREASURY.holderName} | Cuenta: ${CORPORATE_BOA_TREASURY.accountNumber} | ACH: ${CORPORATE_BOA_TREASURY.routingNumberAch} | Wire: ${CORPORATE_BOA_TREASURY.routingNumberWire}`
                )
                .catch(() => {});
              setCopiedBank(true);
              setTimeout(() => setCopiedBank(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[#D99A24]/60 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] cursor-pointer whitespace-nowrap self-start"
          >
            {copiedBank ? (
              <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedBank ? (isEs ? 'Copiado' : 'Copied') : isEs ? 'Copiar datos bancarios' : 'Copy bank details'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Método de recepción bancaria' : 'Bank transfer method'}
            </label>
            <select
              value={bankMethod}
              onChange={(e) => setBankMethod(e.target.value as WonderaBankMethod)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            >
              {BANK_METHOD_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isEs ? `${opt.labelEs} (${opt.timingEs})` : `${opt.labelEn} (${opt.timingEn})`}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Referencia / Memo (opcional)' : 'Reference / Memo (optional)'}
            </label>
            <input
              type="text"
              value={bankMemo}
              onChange={(e) => setBankMemo(e.target.value)}
              maxLength={140}
              placeholder={isEs ? 'Liquidación ventas Wondera.ai' : 'Wondera.ai sales settlement'}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
          <div className="md:col-span-4">
            <button
              type="button"
              disabled={busyAction !== null || readyForBankOrders.length === 0}
              onClick={() => void handleDepositToBank(readyForBankOrders)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/70 cursor-pointer whitespace-nowrap"
            >
              {busyAction === 'bank-all' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FFD86A]" aria-hidden="true" />
              ) : (
                <ArrowUpRight className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              )}
              <span>
                {readyForBankOrders.length > 0
                  ? isEs
                    ? `Depositar en Bank of America ($${kpis.availableForBankUsd.toLocaleString('en-US')})`
                    : `Deposit to Bank of America ($${kpis.availableForBankUsd.toLocaleString('en-US')})`
                  : isEs
                  ? 'Sin ventas cobradas por depositar'
                  : 'No charged sales ready'}
              </span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
          {isEs
            ? 'Este registro calcula el neto en el servidor, firma el comprobante HMAC-SHA256 y agrega la instrucción de liquidación en Pagos y Tesorería para Bank of America (•••• 5969). No ejecuta una transferencia externa automática: confirme el abono manualmente en su banca o conecte una API bancaria/ACH real.'
            : 'This action recomputes the net amount server-side, signs an HMAC-SHA256 remittance receipt, and records the settlement instruction in Payments & Treasury for Bank of America (•••• 5969). It does not send an automatic external wire: confirm manually in your bank portal or connect a live banking/ACH API.'}
        </p>
      </section>

      {/* Pack Selector + Charge / Register Form */}
      <section className="rounded-xl p-6 surface-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? '1. Seleccione paquete o cantidad de créditos comprados'
                : '1. Select purchased credit pack or custom amount'}
            </h5>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'El precio final, comisión y firma del recibo se validan estrictamente en el servidor.'
                : 'Final pricing, fees, and receipt signatures are computed and validated strictly on the server.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#2E5420] dark:text-[#86C46D]">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Tarifa verificada en servidor' : 'Server-verified pricing'}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          {packs.map((pack) => {
            const active = selectedPackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedPackId(pack.id)}
                className={`text-left p-4 rounded-xl border transition-corporate cursor-pointer space-y-1.5 ${
                  active
                    ? 'bg-[#06489A]/10 dark:bg-[#06489A]/28 border-[#D99A24] shadow-sm'
                    : 'border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24]/70 bg-white/60 dark:bg-[#041330]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                    {pack.credits.toLocaleString('en-US')} cr
                  </span>
                  {pack.recommended && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#D99A24]/20 text-[#8A5510] dark:text-[#FFD86A]">
                      <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Pro</span>
                    </span>
                  )}
                </div>
                <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  ${pack.amountUsd}{' '}
                  <span className="text-xs font-normal text-[#536480] dark:text-[#98A9C4]">
                    {currency}
                  </span>
                </p>
                <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0] leading-snug">
                  {isEs ? pack.nameEs : pack.nameEn}
                </p>
                <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4]">
                  ${pack.unitRateUsd.toFixed(3)} / cr
                </p>
              </button>
            );
          })}

          {/* Custom Credits Option */}
          <div
            onClick={() => setSelectedPackId('custom')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedPackId('custom');
              }
            }}
            className={`text-left p-4 rounded-xl border transition-corporate cursor-pointer space-y-2 ${
              selectedPackId === 'custom'
                ? 'bg-[#06489A]/10 dark:bg-[#06489A]/28 border-[#D99A24] shadow-sm'
                : 'border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24]/70 bg-white/60 dark:bg-[#041330]/60'
            }`}
          >
            <span className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A]">
              {isEs ? 'Personalizado' : 'Custom'}
            </span>
            <input
              type="number"
              min="50"
              max="100000"
              step="50"
              value={customCredits}
              onFocus={() => setSelectedPackId('custom')}
              onChange={(e) => {
                setSelectedPackId('custom');
                setCustomCredits(e.target.value);
              }}
              aria-label={isEs ? 'Cantidad personalizada de créditos' : 'Custom credits quantity'}
              className="w-full min-h-[38px] px-2.5 py-1 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#041330] font-mono-tabular text-sm text-[#061A40] dark:text-[#F7F4E8]"
            />
            <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4]">
              ${customRateUsd.toFixed(2)} USD / cr · 50–100k
            </p>
          </div>
        </div>

        {/* Buyer & Payment Parameters */}
        <div className="pt-2 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? '2. Datos del comprador y liquidación'
                : '2. Buyer & settlement details'}
            </h5>
            {state.customers.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={customerMode === 'existing'}
                  onClick={() => setCustomerMode('existing')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                    customerMode === 'existing'
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#536480] dark:text-[#C9CCD0]'
                  }`}
                >
                  {isEs ? 'Cliente registrado' : 'Existing customer'}
                </button>
                <button
                  type="button"
                  aria-pressed={customerMode === 'new'}
                  onClick={() => setCustomerMode('new')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                    customerMode === 'new'
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#536480] dark:text-[#C9CCD0]'
                  }`}
                >
                  {isEs ? 'Nuevo comprador' : 'New buyer'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            {customerMode === 'existing' && state.customers.length > 0 ? (
              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Cliente corporativo' : 'Corporate customer'}
                </label>
                <select
                  value={selectedCustomerId || state.customers[0]?.id || ''}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                    {isEs ? 'Nombre del comprador' : 'Buyer name'}
                  </label>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Cliente Wondera AI"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                    {isEs ? 'Correo de facturación' : 'Billing email'}
                  </label>
                  <input
                    type="email"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="facturacion@wondera.ai"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'ID cuenta / workspace Wondera AI' : 'Wondera AI account / workspace ID'}
              </label>
              <input
                type="text"
                value={wonderaAccountRef}
                onChange={(e) => setWonderaAccountRef(e.target.value)}
                placeholder="wondera-create-workspace"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'División' : 'Div.'}
                </label>
                <select
                  value={divisionCode}
                  onChange={(e) => setDivisionCode(e.target.value)}
                  className="w-full min-h-[44px] px-2 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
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
                  {isEs ? 'Método' : 'Method'}
                </label>
                <select
                  value={methodBrand}
                  onChange={(e) =>
                    setMethodBrand(e.target.value as 'Visa' | 'Mastercard' | 'Amex' | 'ACH')
                  }
                  className="w-full min-h-[44px] px-2 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
                >
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="Amex">Amex</option>
                  <option value="ACH">ACH</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Moneda' : 'Curr.'}
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR')}
                  className="w-full min-h-[44px] px-2 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          </div>

          {methodBrand === 'ACH' && (
            <div className="rounded-lg px-4 py-3 border border-[#D99A24]/45 bg-[#D99A24]/8 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-[#061A40] dark:text-[#FFD86A]">
                  {isEs
                    ? `Cuenta receptora: ${CORPORATE_BOA_TREASURY.institutionName} (${CORPORATE_BOA_TREASURY.accountNumberMasked})`
                    : `Receiving account: ${CORPORATE_BOA_TREASURY.institutionName} (${CORPORATE_BOA_TREASURY.accountNumberMasked})`}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Cuenta' : 'Account'}: {CORPORATE_BOA_TREASURY.accountNumber} · ACH:{' '}
                  {CORPORATE_BOA_TREASURY.routingNumberAch} · Wire / Cable:{' '}
                  {CORPORATE_BOA_TREASURY.routingNumberWire}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(
                      `Bank of America | Account: ${CORPORATE_BOA_TREASURY.accountNumber} | ACH: ${CORPORATE_BOA_TREASURY.routingNumberAch} | Wire: ${CORPORATE_BOA_TREASURY.routingNumberWire}`
                    )
                    .catch(() => {});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D99A24]/60 text-[11px] font-semibold text-[#8A5510] dark:text-[#FFD86A] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEs ? 'Copiar datos' : 'Copy details'}</span>
              </button>
            </div>
          )}

          {/* Live Breakdown + Submit Actions */}
          <div className="rounded-xl p-4 bg-[#061A40]/4 dark:bg-[#041330]/75 border border-[#061A40]/10 dark:border-[#D99A24]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs font-mono-tabular">
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Créditos' : 'Credits'}
                </span>
                <span className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {previewMath.credits.toLocaleString('en-US')} cr
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Total a cobrar' : 'Total charge'}
                </span>
                <span className="text-sm font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                  ${previewMath.subtotalUsd.toLocaleString('en-US')} {currency}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Comisión est.' : 'Est. fee'}
                </span>
                <span className="text-sm text-[#536480] dark:text-[#C9CCD0]">
                  ${previewMath.feeUsd.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Ingreso neto' : 'Net payout'}
                </span>
                <span className="text-sm font-semibold text-[#2E5420] dark:text-[#86C46D]">
                  ${previewMath.netUsd.toLocaleString('en-US')} {currency}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleSubmitCredits('charge_now')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
              >
                {busyAction === 'charge_now' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FFD86A]" aria-hidden="true" />
                ) : (
                  <CreditCard className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                )}
                <span>{isEs ? 'Cobrar créditos ahora' : 'Charge credits now'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleSubmitCredits('log_purchased_pending')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D99A24]/60 bg-[#D99A24]/10 hover:bg-[#D99A24]/20 disabled:opacity-50 text-[#8A5510] dark:text-[#FFD86A] text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                {busyAction === 'log_purchased_pending' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Coins className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {isEs
                    ? 'Registrar créditos comprados (pendiente)'
                    : 'Log purchased credits (pending)'}
                </span>
              </button>
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-lg px-4 py-3 text-xs border flex items-start gap-2.5 ${
                feedback.type === 'ok'
                  ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                  : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{feedback.text}</span>
            </div>
          )}
        </div>
      </section>

      {/* Purchased Credits Orders Ledger */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Registro de Créditos Comprados y Cobros'
                : 'Purchased Credits & Billing Ledger'}
            </h5>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? `${filteredOrders.length} orden(es) mostradas · vinculadas a ${WONDERA_CREATE_URL}`
                : `${filteredOrders.length} order(s) shown · linked to ${WONDERA_CREATE_URL}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', es: 'Todos', en: 'All' },
                { id: 'pending_charge', es: 'Pendientes', en: 'Pending' },
                { id: 'charged', es: 'Cobrados', en: 'Charged' },
                { id: 'ready_for_bank', es: 'Listos para banco', en: 'Ready for bank' },
                { id: 'deposited_to_bank', es: 'En banco', en: 'Deposited' },
                { id: 'refunded', es: 'Reembolsados', en: 'Refunded' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={statusFilter === f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                  statusFilter === f.id
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {isEs ? f.es : f.en}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-6 font-medium">{isEs ? 'Créditos y paquete' : 'Credits & pack'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Comprador / Cuenta' : 'Buyer / Account'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Importe / Neto' : 'Amount / Net'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                <th className="py-3 px-6 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-6 text-center text-sm text-[#536480] dark:text-[#C9CCD0]"
                  >
                    {isEs
                      ? 'Aún no hay créditos comprados registrados. Seleccione un paquete arriba para cobrar ahora o registrar créditos pendientes.'
                      : 'No purchased credit orders yet. Select a pack above to charge now or log pending credits.'}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const badge = statusBadge(order.status);
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          {order.credits.toLocaleString('en-US')} {isEs ? 'créditos' : 'credits'} ·{' '}
                          <span className="text-[#8A5510] dark:text-[#FFD86A]">{order.id}</span>
                        </p>
                        <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                          {order.packLabel}
                        </p>
                        {order.invoiceNumber && (
                          <p className="font-mono-tabular text-[11px] text-[#06489A] dark:text-[#21A8F6]">
                            {order.invoiceNumber}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          {order.customerName}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                          {order.customerEmail}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#8A5510] dark:text-[#FFD86A]">
                          {order.wonderaAccountRef} · {order.divisionCode}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-xs whitespace-nowrap">
                        <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          ${order.subtotalUsd.toLocaleString('en-US')} {order.currency}
                        </p>
                        <p className="text-[11px] text-[#2E5420] dark:text-[#86C46D]">
                          {isEs ? 'Neto:' : 'Net:'} ${order.netUsd.toLocaleString('en-US')} ({order.methodBrand} ••{order.methodLast4})
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          {order.status === 'charged' && (
                            <span
                              className={`text-[11px] font-mono-tabular ${
                                order.bankStatus === 'deposited_to_bank'
                                  ? 'text-[#2E5420] dark:text-[#86C46D]'
                                  : 'text-[#06489A] dark:text-[#21A8F6]'
                              }`}
                            >
                              {order.bankStatus === 'deposited_to_bank'
                                ? isEs
                                  ? `BoA ••5969 · ${order.bankPayoutId || ''}`
                                  : `BoA ••5969 · ${order.bankPayoutId || ''}`
                                : isEs
                                ? 'Pendiente depósito bancario'
                                : 'Awaiting bank deposit'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {order.status === 'pending_charge' && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleSettleOrders([order])}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                            >
                              {busyAction === `settle-${order.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFD86A]" />
                              ) : (
                                <CreditCard className="w-3.5 h-3.5 text-[#FFD86A]" />
                              )}
                              <span>{isEs ? 'Cobrar ahora' : 'Charge now'}</span>
                            </button>
                          )}
                          {order.status === 'charged' && order.bankStatus !== 'deposited_to_bank' && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleDepositToBank([order])}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                            >
                              {busyAction === `bank-${order.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFD86A]" aria-hidden="true" />
                              ) : (
                                <Landmark className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
                              )}
                              <span>{isEs ? 'Al banco' : 'To bank'}</span>
                            </button>
                          )}
                          {order.status === 'charged' && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleRefundOrder(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-red-500 text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isEs ? 'Reembolsar' : 'Refund'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#06489A] dark:text-[#21A8F6] cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isEs ? 'Recibo' : 'Receipt'}</span>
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
      </section>

      {/* Bank of America Deposit History for Wondera.ai */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Historial de liquidaciones Wondera.ai a Bank of America'
                : 'Wondera.ai to Bank of America settlement history'}
            </h5>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? `${wonderaBankPayouts.length} depósito(s) registrados · sincronizados con Pagos y Tesorería`
                : `${wonderaBankPayouts.length} deposit(s) recorded · synced with Payments & Treasury`}
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-medium text-[#8A5510] dark:text-[#FFD86A]">
            {CORPORATE_BOA_TREASURY.institutionName} {CORPORATE_BOA_TREASURY.accountNumberMasked}
          </span>
        </div>
        <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
          {wonderaBankPayouts.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'Aún no se han registrado liquidaciones de ventas de Wondera.ai hacia Bank of America.'
                : 'No Wondera.ai sales settlements have been routed to Bank of America yet.'}
            </div>
          ) : (
            wonderaBankPayouts.map((po) => (
              <div
                key={po.id}
                className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
              >
                <div className="space-y-0.5">
                  <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    ${po.amountUsd.toLocaleString('en-US')} USD ·{' '}
                    <span className="text-[#8A5510] dark:text-[#FFD86A]">{po.id}</span>
                  </p>
                  <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">{po.destination}</p>
                  <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    {po.orderCount || 0} {isEs ? 'venta(s)' : 'sale(s)'} ·{' '}
                    {(po.totalCredits || 0).toLocaleString('en-US')} cr ·{' '}
                    {isEs ? 'Llegada est.:' : 'Est. arrival:'} {po.arrivalDate}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-[#8A5510] dark:text-[#FFD86A]">
                    {po.status === 'paid'
                      ? isEs
                        ? 'Pagado'
                        : 'Paid'
                      : po.status === 'scheduled'
                      ? isEs
                        ? 'Programado'
                        : 'Scheduled'
                      : isEs
                      ? 'En tránsito (interno)'
                      : 'In transit (internal)'}
                  </span>
                  {po.receiptSignature && (
                    <button
                      type="button"
                      onClick={() => setReceiptPayout(po)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#06489A] dark:text-[#21A8F6] cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Comprobante' : 'Receipt'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Signed Receipt Inspector Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Recibo firmado de créditos' : 'Signed credits receipt'}
        >
          <div className="w-full max-w-lg rounded-xl surface-card-gold p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                  <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEs ? 'Recibo firmado HMAC-SHA256' : 'HMAC-SHA256 Signed Receipt'}</span>
                </p>
                <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptOrder.packLabel}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                aria-label={isEs ? 'Cerrar recibo' : 'Close receipt'}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular rounded-lg p-4 bg-[#061A40]/5 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-white/10">
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Orden' : 'Order'}
                </span>
                <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptOrder.id}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Recibo' : 'Receipt ID'}
                </span>
                <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptOrder.receiptId}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Créditos' : 'Credits'}
                </span>
                <span className="font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                  {receiptOrder.credits.toLocaleString('en-US')} cr
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Total / Neto' : 'Total / Net'}
                </span>
                <span className="font-semibold text-[#2E5420] dark:text-[#86C46D]">
                  ${receiptOrder.subtotalUsd} / ${receiptOrder.netUsd} {receiptOrder.currency}
                </span>
              </div>
              {receiptOrder.invoiceNumber && (
                <div>
                  <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Factura' : 'Invoice'}
                  </span>
                  <span className="text-[#06489A] dark:text-[#21A8F6]">
                    {receiptOrder.invoiceNumber}
                  </span>
                </div>
              )}
              {receiptOrder.transactionId && (
                <div>
                  <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Transacción' : 'Transaction'}
                  </span>
                  <span className="text-[#061A40] dark:text-[#F7F4E8]">
                    {receiptOrder.transactionId}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Firma criptográfica del servidor (SHA-256):' : 'Server cryptographic signature (SHA-256):'}
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 p-2.5 rounded-lg bg-[#061A40]/6 dark:bg-[#041330] border border-[#061A40]/12 dark:border-white/10 font-mono-tabular text-[11px] text-[#061A40] dark:text-[#FFD86A] break-all">
                  {receiptOrder.receiptSignature}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(receiptOrder.receiptSignature);
                    setCopiedReceipt(true);
                    setTimeout(() => setCopiedReceipt(false), 1800);
                  }}
                  aria-label={isEs ? 'Copiar firma' : 'Copy signature'}
                  className="min-h-[40px] px-3 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 cursor-pointer text-[#061A40] dark:text-[#F7F4E8]"
                >
                  {copiedReceipt ? (
                    <Check className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="w-full min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              {isEs ? 'Cerrar' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Signed Bank Settlement Receipt Modal */}
      {receiptPayout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Comprobante firmado de depósito bancario' : 'Signed bank settlement receipt'}
        >
          <div className="w-full max-w-lg rounded-xl surface-card-gold p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                  <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEs ? 'Comprobante de liquidación bancaria' : 'Bank Settlement Receipt'}</span>
                </p>
                <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptPayout.id} · ${receiptPayout.amountUsd.toLocaleString('en-US')} USD
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayout(null)}
                aria-label={isEs ? 'Cerrar comprobante' : 'Close receipt'}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular rounded-lg p-4 bg-[#061A40]/5 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-white/10">
              <div className="col-span-2">
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Cuenta destino' : 'Destination account'}
                </span>
                <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptPayout.destination}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Ventas / Créditos' : 'Sales / Credits'}
                </span>
                <span className="font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                  {receiptPayout.orderCount || 0} · {(receiptPayout.totalCredits || 0).toLocaleString('en-US')} cr
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Fecha est. llegada' : 'Est. arrival'}
                </span>
                <span className="text-[#061A40] dark:text-[#F7F4E8]">
                  {receiptPayout.arrivalDate}
                </span>
              </div>
              {receiptPayout.receiptId && (
                <div>
                  <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Recibo ID' : 'Receipt ID'}
                  </span>
                  <span className="text-[#06489A] dark:text-[#21A8F6]">
                    {receiptPayout.receiptId}
                  </span>
                </div>
              )}
              {receiptPayout.memo && (
                <div className="col-span-2">
                  <span className="block text-[10px] uppercase text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Referencia / Memo' : 'Reference / Memo'}
                  </span>
                  <span className="text-[#061A40] dark:text-[#F7F4E8]">{receiptPayout.memo}</span>
                </div>
              )}
            </div>

            {receiptPayout.receiptSignature && (
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Firma criptográfica del servidor (SHA-256):' : 'Server cryptographic signature (SHA-256):'}
                </span>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2.5 rounded-lg bg-[#061A40]/6 dark:bg-[#041330] border border-[#061A40]/12 dark:border-white/10 font-mono-tabular text-[11px] text-[#061A40] dark:text-[#FFD86A] break-all">
                    {receiptPayout.receiptSignature}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(receiptPayout.receiptSignature || '');
                      setCopiedReceipt(true);
                      setTimeout(() => setCopiedReceipt(false), 1800);
                    }}
                    aria-label={isEs ? 'Copiar firma' : 'Copy signature'}
                    className="min-h-[40px] px-3 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 cursor-pointer text-[#061A40] dark:text-[#F7F4E8]"
                  >
                    {copiedReceipt ? (
                      <Check className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setReceiptPayout(null)}
              className="w-full min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              {isEs ? 'Cerrar' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
