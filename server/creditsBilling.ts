import crypto from 'crypto';
import express from 'express';

export const WONDERA_SERVICE_URL = 'https://www.wondera.ai/create';
export const CUSTOM_CREDIT_RATE_USD = 0.05;
const MIN_CUSTOM_CREDITS = 50;
const MAX_CUSTOM_CREDITS = 100_000;
const MAX_LEDGER_ORDERS = 200;

export type CreditCurrency = 'USD' | 'EUR';
export type CreditMethodBrand = 'Visa' | 'Mastercard' | 'Amex' | 'ACH';
export type CreditOrderStatus = 'pending_charge' | 'charged' | 'refunded';

export interface ServerCreditPack {
  id: string;
  nameEs: string;
  nameEn: string;
  credits: number;
  amountUsd: number;
  unitRateUsd: number;
  serviceUrl: string;
  recommended?: boolean;
}

export interface ServerCreditOrder {
  id: string;
  packId: string;
  packLabel: string;
  credits: number;
  unitRateUsd: number;
  subtotalUsd: number;
  feeUsd: number;
  netUsd: number;
  currency: CreditCurrency;
  methodBrand: CreditMethodBrand;
  methodLast4: string;
  status: CreditOrderStatus;
  customerId: string;
  customerName: string;
  customerEmail: string;
  divisionCode: string;
  wonderaAccountRef: string;
  serviceUrl: string;
  transactionId?: string;
  invoiceNumber?: string;
  receiptId: string;
  receiptSignature: string;
  purchasedAt: string;
  chargedAt?: string;
  refundedAt?: string;
}

export const WONDERA_CREDIT_PACKS: readonly ServerCreditPack[] = [
  {
    id: 'wondera_credits_250',
    nameEs: 'Pack Inicial · 250 Créditos Wondera AI',
    nameEn: 'Starter Pack · 250 Wondera AI Credits',
    credits: 250,
    amountUsd: 19,
    unitRateUsd: 0.076,
    serviceUrl: WONDERA_SERVICE_URL,
  },
  {
    id: 'wondera_credits_1000',
    nameEs: 'Pack Creador Pro · 1,000 Créditos Wondera AI',
    nameEn: 'Creator Pro Pack · 1,000 Wondera AI Credits',
    credits: 1000,
    amountUsd: 49,
    unitRateUsd: 0.049,
    serviceUrl: WONDERA_SERVICE_URL,
    recommended: true,
  },
  {
    id: 'wondera_credits_3000',
    nameEs: 'Pack Estudio · 3,000 Créditos Wondera AI',
    nameEn: 'Studio Pack · 3,000 Wondera AI Credits',
    credits: 3000,
    amountUsd: 119,
    unitRateUsd: 0.0397,
    serviceUrl: WONDERA_SERVICE_URL,
  },
  {
    id: 'wondera_credits_10000',
    nameEs: 'Pack Corporativo · 10,000 Créditos Wondera AI',
    nameEn: 'Enterprise Pack · 10,000 Wondera AI Credits',
    credits: 10000,
    amountUsd: 349,
    unitRateUsd: 0.0349,
    serviceUrl: WONDERA_SERVICE_URL,
  },
] as const;

const PACK_MAP = new Map<string, ServerCreditPack>(
  WONDERA_CREDIT_PACKS.map((pack) => [pack.id, pack])
);

const ALLOWED_DIVISIONS = new Set([
  'DIV-TECH',
  'DIV-LUX',
  'DIV-WELL',
  'DIV-HOPE',
  'DIV-CINE',
  'DIV-CONST',
  'DIV-COSM',
  'CORP',
]);
const ALLOWED_CURRENCIES = new Set<CreditCurrency>(['USD', 'EUR']);
const ALLOWED_METHODS = new Set<CreditMethodBrand>(['Visa', 'Mastercard', 'Amex', 'ACH']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ephemeral per-process fallback key if ELLOHIWMCORPORATION_WEBHOOK_SECRET is not set
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.ELLOHIWMCORPORATION_WEBHOOK_SECRET?.trim() || EPHEMERAL_SIGNING_SECRET;
}

function signReceipt(payload: Record<string, string | number>): string {
  const canonical = Object.keys(payload)
    .sort()
    .map((key) => `${key}=${payload[key]}`)
    .join('&');
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(canonical)
    .digest('hex');
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function methodLast4For(brand: CreditMethodBrand): string {
  switch (brand) {
    case 'Mastercard':
      return '5100';
    case 'Amex':
      return '0005';
    case 'ACH':
      return '5969';
    default:
      return '4242';
  }
}

export interface ResolvedCreditPricing {
  packId: string;
  packLabel: string;
  credits: number;
  unitRateUsd: number;
  subtotalUsd: number;
  feeUsd: number;
  netUsd: number;
}

/**
 * Strictly computes pricing on the server from canonical pack definitions or
 * bounded custom credit quantities. Never accepts client-supplied prices.
 */
export function resolveWonderaCreditPricing(
  rawPackId: unknown,
  rawCustomCredits: unknown,
  methodBrand: CreditMethodBrand = 'Visa'
): { ok: true; pricing: ResolvedCreditPricing } | { ok: false; error: string } {
  const packId = typeof rawPackId === 'string' ? rawPackId.trim() : '';

  let resolvedPackId = 'custom';
  let packLabel = '';
  let credits = 0;
  let subtotalUsd = 0;
  let unitRateUsd = CUSTOM_CREDIT_RATE_USD;

  if (packId && packId !== 'custom') {
    const found = PACK_MAP.get(packId);
    if (!found) {
      return { ok: false, error: 'Invalid credit pack identifier.' };
    }
    resolvedPackId = found.id;
    packLabel = found.nameEs;
    credits = found.credits;
    subtotalUsd = found.amountUsd;
    unitRateUsd = found.unitRateUsd;
  } else {
    const parsedCredits = Number(rawCustomCredits);
    if (
      !Number.isInteger(parsedCredits) ||
      parsedCredits < MIN_CUSTOM_CREDITS ||
      parsedCredits > MAX_CUSTOM_CREDITS
    ) {
      return {
        ok: false,
        error: `Custom credits must be an integer between ${MIN_CUSTOM_CREDITS} and ${MAX_CUSTOM_CREDITS}.`,
      };
    }
    credits = parsedCredits;
    subtotalUsd = Number((credits * CUSTOM_CREDIT_RATE_USD).toFixed(2));
    unitRateUsd = CUSTOM_CREDIT_RATE_USD;
    packLabel = `Créditos Wondera AI (${credits.toLocaleString('en-US')} cr)`;
  }

  const feeUsd =
    methodBrand === 'ACH'
      ? Number(Math.min(subtotalUsd * 0.008, 5).toFixed(2))
      : Number((subtotalUsd * 0.029 + 0.3).toFixed(2));
  const netUsd = Number(Math.max(0, subtotalUsd - feeUsd).toFixed(2));

  return {
    ok: true,
    pricing: {
      packId: resolvedPackId,
      packLabel,
      credits,
      unitRateUsd,
      subtotalUsd,
      feeUsd,
      netUsd,
    },
  };
}

// Bounded in-memory server ledger
const creditOrders: ServerCreditOrder[] = [];
let invoiceSequence = 2100;

function recordOrder(order: ServerCreditOrder): void {
  const existingIdx = creditOrders.findIndex((item) => item.id === order.id);
  if (existingIdx >= 0) {
    creditOrders[existingIdx] = order;
  } else {
    creditOrders.unshift(order);
    if (creditOrders.length > MAX_LEDGER_ORDERS) {
      creditOrders.length = MAX_LEDGER_ORDERS;
    }
  }
}

function buildSummary() {
  let totalPurchasedCredits = 0;
  let totalChargedCredits = 0;
  let pendingCredits = 0;
  let refundedCredits = 0;
  let totalGrossUsd = 0;
  let totalFeesUsd = 0;
  let totalNetUsd = 0;
  let pendingAmountUsd = 0;
  let pendingOrderCount = 0;

  for (const order of creditOrders) {
    totalPurchasedCredits += order.credits;
    if (order.status === 'charged') {
      totalChargedCredits += order.credits;
      totalGrossUsd += order.subtotalUsd;
      totalFeesUsd += order.feeUsd;
      totalNetUsd += order.netUsd;
    } else if (order.status === 'pending_charge') {
      pendingCredits += order.credits;
      pendingAmountUsd += order.subtotalUsd;
      pendingOrderCount += 1;
    } else if (order.status === 'refunded') {
      refundedCredits += order.credits;
    }
  }

  return {
    totalPurchasedCredits,
    totalChargedCredits,
    pendingCredits,
    refundedCredits,
    totalGrossUsd: Number(totalGrossUsd.toFixed(2)),
    totalFeesUsd: Number(totalFeesUsd.toFixed(2)),
    totalNetUsd: Number(totalNetUsd.toFixed(2)),
    pendingAmountUsd: Number(pendingAmountUsd.toFixed(2)),
    orderCount: creditOrders.length,
    pendingOrderCount,
  };
}

function nextInvoiceNumber(): string {
  invoiceSequence += 1;
  return `INV-CRD-2026-${invoiceSequence}`;
}

export const creditsBillingRouter = express.Router();

// 1. Canonical credit packs, service URL, and current server ledger summary
creditsBillingRouter.get('/api/credits/catalog', (_req, res) => {
  res.json({
    ok: true,
    serviceUrl: WONDERA_SERVICE_URL,
    ratePerCreditUsd: CUSTOM_CREDIT_RATE_USD,
    minCustomCredits: MIN_CUSTOM_CREDITS,
    maxCustomCredits: MAX_CUSTOM_CREDITS,
    packs: WONDERA_CREDIT_PACKS,
    summary: buildSummary(),
    orders: creditOrders.slice(0, 50),
  });
});

// 2. Charge Wondera AI purchased credits immediately or log pending purchased credits
creditsBillingRouter.post('/api/credits/charge', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;

  const rawCurrency = typeof body.currency === 'string' ? body.currency.toUpperCase() : 'USD';
  const currency: CreditCurrency = ALLOWED_CURRENCIES.has(rawCurrency as CreditCurrency)
    ? (rawCurrency as CreditCurrency)
    : 'USD';

  const rawMethod = typeof body.methodBrand === 'string' ? body.methodBrand.trim() : 'Visa';
  const methodBrand: CreditMethodBrand = ALLOWED_METHODS.has(rawMethod as CreditMethodBrand)
    ? (rawMethod as CreditMethodBrand)
    : 'Visa';

  const rawDivision = typeof body.divisionCode === 'string' ? body.divisionCode.trim() : 'DIV-TECH';
  const divisionCode = ALLOWED_DIVISIONS.has(rawDivision) ? rawDivision : 'DIV-TECH';

  const mode =
    body.mode === 'log_purchased_pending' ? 'log_purchased_pending' : 'charge_now';

  const customerName = sanitizeText(body.customerName, 120, 'Cliente Wondera AI');
  const customerEmail = sanitizeText(body.customerEmail, 160, 'facturacion@wondera.ai').toLowerCase();
  if (!EMAIL_REGEX.test(customerEmail)) {
    res.status(400).json({ ok: false, error: 'Invalid customer email address.' });
    return;
  }

  const customerId = sanitizeText(body.customerId, 48, `cus_${crypto.randomBytes(3).toString('hex')}`);
  const wonderaAccountRef = sanitizeText(body.wonderaAccountRef, 80, 'wondera-create-workspace');

  const pricingResult = resolveWonderaCreditPricing(body.packId, body.customCredits, methodBrand);
  if (pricingResult.ok === false) {
    res.status(400).json({ ok: false, error: pricingResult.error });
    return;
  }

  const { pricing } = pricingResult;
  const nowIso = new Date().toISOString();
  const orderId = `crd_${crypto.randomBytes(4).toString('hex')}`;
  const receiptId = `rcpt_${crypto.randomBytes(5).toString('hex')}`;
  const isCharged = mode === 'charge_now';
  const transactionId = isCharged ? `ch_crd_${crypto.randomBytes(4).toString('hex')}` : undefined;
  const invoiceNumber = isCharged ? nextInvoiceNumber() : undefined;

  const receiptSignature = signReceipt({
    orderId,
    receiptId,
    packId: pricing.packId,
    credits: pricing.credits,
    subtotalUsd: pricing.subtotalUsd,
    feeUsd: pricing.feeUsd,
    netUsd: pricing.netUsd,
    status: isCharged ? 'charged' : 'pending_charge',
    serviceUrl: WONDERA_SERVICE_URL,
  });

  const order: ServerCreditOrder = {
    id: orderId,
    packId: pricing.packId,
    packLabel: pricing.packLabel,
    credits: pricing.credits,
    unitRateUsd: pricing.unitRateUsd,
    subtotalUsd: pricing.subtotalUsd,
    feeUsd: pricing.feeUsd,
    netUsd: pricing.netUsd,
    currency,
    methodBrand,
    methodLast4: methodLast4For(methodBrand),
    status: isCharged ? 'charged' : 'pending_charge',
    customerId,
    customerName,
    customerEmail,
    divisionCode,
    wonderaAccountRef,
    serviceUrl: WONDERA_SERVICE_URL,
    transactionId,
    invoiceNumber,
    receiptId,
    receiptSignature,
    purchasedAt: nowIso,
    chargedAt: isCharged ? nowIso : undefined,
  };

  recordOrder(order);

  res.status(201).json({
    ok: true,
    order,
    summary: buildSummary(),
  });
});

// 3. Settle one or more previously purchased pending credit orders (server-verified pricing)
creditsBillingRouter.post('/api/credits/settle-purchased', (req, res) => {
  const body = (req.body || {}) as {
    orderIds?: unknown;
    orders?: unknown;
  };

  const settledOrders: ServerCreditOrder[] = [];
  const nowIso = new Date().toISOString();

  // Case A: Settle by order IDs already stored in server ledger
  if (Array.isArray(body.orderIds)) {
    const requestedIds = new Set(
      body.orderIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .slice(0, 50)
    );

    for (const order of creditOrders) {
      if (!requestedIds.has(order.id) || order.status !== 'pending_charge') continue;

      const recheck = resolveWonderaCreditPricing(order.packId, order.credits, order.methodBrand);
      if (recheck.ok === false) continue;

      const { pricing } = recheck;
      order.subtotalUsd = pricing.subtotalUsd;
      order.feeUsd = pricing.feeUsd;
      order.netUsd = pricing.netUsd;
      order.status = 'charged';
      order.chargedAt = nowIso;
      order.transactionId = `ch_crd_${crypto.randomBytes(4).toString('hex')}`;
      order.invoiceNumber = nextInvoiceNumber();
      order.receiptId = `rcpt_${crypto.randomBytes(5).toString('hex')}`;
      order.receiptSignature = signReceipt({
        orderId: order.id,
        receiptId: order.receiptId,
        packId: order.packId,
        credits: order.credits,
        subtotalUsd: order.subtotalUsd,
        feeUsd: order.feeUsd,
        netUsd: order.netUsd,
        status: 'charged',
        serviceUrl: WONDERA_SERVICE_URL,
      });
      settledOrders.push(order);
    }
  }

  // Case B: Settle client-synced pending orders (e.g., persisted in browser across server restart)
  // Always recompute canonical pricing strictly on server from packId/credits.
  if (Array.isArray(body.orders)) {
    const alreadySettledIds = new Set(settledOrders.map((o) => o.id));
    for (const raw of body.orders.slice(0, 50)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = sanitizeText(item.id, 48);
      if (!id || alreadySettledIds.has(id)) continue;

      const existing = creditOrders.find((o) => o.id === id);
      if (existing && existing.status !== 'pending_charge') continue;

      const rawMethod = typeof item.methodBrand === 'string' ? item.methodBrand.trim() : 'Visa';
      const methodBrand: CreditMethodBrand = ALLOWED_METHODS.has(rawMethod as CreditMethodBrand)
        ? (rawMethod as CreditMethodBrand)
        : 'Visa';
      const rawCurrency = typeof item.currency === 'string' ? item.currency.toUpperCase() : 'USD';
      const currency: CreditCurrency = ALLOWED_CURRENCIES.has(rawCurrency as CreditCurrency)
        ? (rawCurrency as CreditCurrency)
        : 'USD';
      const rawDivision = typeof item.divisionCode === 'string' ? item.divisionCode.trim() : 'DIV-TECH';
      const divisionCode = ALLOWED_DIVISIONS.has(rawDivision) ? rawDivision : 'DIV-TECH';

      const pricingResult = resolveWonderaCreditPricing(item.packId, item.credits, methodBrand);
      if (pricingResult.ok === false) continue;

      const { pricing } = pricingResult;
      const customerName = sanitizeText(item.customerName, 120, 'Cliente Wondera AI');
      const customerEmail = sanitizeText(
        item.customerEmail,
        160,
        'facturacion@wondera.ai'
      ).toLowerCase();
      if (!EMAIL_REGEX.test(customerEmail)) continue;

      const customerId = sanitizeText(
        item.customerId,
        48,
        `cus_${crypto.randomBytes(3).toString('hex')}`
      );
      const wonderaAccountRef = sanitizeText(
        item.wonderaAccountRef,
        80,
        'wondera-create-workspace'
      );
      const receiptId = `rcpt_${crypto.randomBytes(5).toString('hex')}`;
      const receiptSignature = signReceipt({
        orderId: id,
        receiptId,
        packId: pricing.packId,
        credits: pricing.credits,
        subtotalUsd: pricing.subtotalUsd,
        feeUsd: pricing.feeUsd,
        netUsd: pricing.netUsd,
        status: 'charged',
        serviceUrl: WONDERA_SERVICE_URL,
      });

      const settled: ServerCreditOrder = {
        id,
        packId: pricing.packId,
        packLabel: pricing.packLabel,
        credits: pricing.credits,
        unitRateUsd: pricing.unitRateUsd,
        subtotalUsd: pricing.subtotalUsd,
        feeUsd: pricing.feeUsd,
        netUsd: pricing.netUsd,
        currency,
        methodBrand,
        methodLast4: methodLast4For(methodBrand),
        status: 'charged',
        customerId,
        customerName,
        customerEmail,
        divisionCode,
        wonderaAccountRef,
        serviceUrl: WONDERA_SERVICE_URL,
        transactionId: `ch_crd_${crypto.randomBytes(4).toString('hex')}`,
        invoiceNumber: nextInvoiceNumber(),
        receiptId,
        receiptSignature,
        purchasedAt: sanitizeText(item.purchasedAt, 40, nowIso),
        chargedAt: nowIso,
      };
      recordOrder(settled);
      settledOrders.push(settled);
      alreadySettledIds.add(id);
    }
  }

  if (settledOrders.length === 0) {
    res.status(404).json({
      ok: false,
      error: 'No pending purchased credit orders found to settle.',
    });
    return;
  }

  const totalChargedUsd = Number(
    settledOrders.reduce((acc, o) => acc + o.subtotalUsd, 0).toFixed(2)
  );
  const totalFeesUsd = Number(
    settledOrders.reduce((acc, o) => acc + o.feeUsd, 0).toFixed(2)
  );
  const totalNetUsd = Number(
    settledOrders.reduce((acc, o) => acc + o.netUsd, 0).toFixed(2)
  );
  const totalCreditsCharged = settledOrders.reduce((acc, o) => acc + o.credits, 0);

  res.json({
    ok: true,
    settledOrders,
    totalChargedUsd,
    totalFeesUsd,
    totalNetUsd,
    totalCreditsCharged,
    summary: buildSummary(),
  });
});

// 4. Refund a previously charged credit order
creditsBillingRouter.post('/api/credits/refund', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const orderId = sanitizeText(body.orderId, 48);
  if (!orderId) {
    res.status(400).json({ ok: false, error: 'Missing orderId.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const existing = creditOrders.find((o) => o.id === orderId);
  if (existing && existing.status === 'refunded') {
    res.status(409).json({ ok: false, error: 'Credit order is already refunded.' });
    return;
  }

  const refundReceiptId = `rfnd_${crypto.randomBytes(5).toString('hex')}`;
  if (existing) {
    existing.status = 'refunded';
    existing.refundedAt = nowIso;
  }

  const refundReceiptSignature = signReceipt({
    orderId,
    refundReceiptId,
    status: 'refunded',
    refundedAt: nowIso,
    serviceUrl: WONDERA_SERVICE_URL,
  });

  res.json({
    ok: true,
    orderId,
    status: 'refunded',
    refundedAt: nowIso,
    refundReceiptId,
    refundReceiptSignature,
    summary: buildSummary(),
  });
});
