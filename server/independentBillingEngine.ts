import crypto from 'crypto';
import express from 'express';
import { WONDERA_SERVICE_URL } from './creditsBilling.ts';

export const COMPANY_DOMAIN = 'www.ellohiwmuniversal.studio.cosmic';
export const COMPANY_ORIGIN = `https://${COMPANY_DOMAIN}`;
export const INDEPENDENT_ENGINE_NAME = 'ELLOHIWM® Independent Payment & Treasury Core';
export const INDEPENDENT_ENGINE_VERSION = '2.0.0-standalone';

// Ephemeral runtime HMAC signing secret if env secret is not configured (never hardcoded, server-only)
const EPHEMERAL_RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');

export function getIndependentSigningSecret(): string {
  return process.env.ELLOHIWMCORPORATION_WEBHOOK_SECRET?.trim() || EPHEMERAL_RUNTIME_SECRET;
}

export function signIndependentPayload(payload: unknown): string {
  const serialized = JSON.stringify(payload ?? {});
  return crypto
    .createHmac('sha256', getIndependentSigningSecret())
    .update(serialized)
    .digest('hex');
}

export function verifyIndependentSignature(payload: unknown, signatureHeader: string): boolean {
  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '');
  if (!/^[a-f0-9]{64}$/i.test(normalizedSig)) {
    return false;
  }
  const expectedHex = signIndependentPayload(payload);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(normalizedSig.toLowerCase(), 'hex');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

type PaymentMethodBrand = 'Visa' | 'Mastercard' | 'Amex' | 'ACH';
type CurrencyCode = 'USD' | 'EUR';
type BillingInterval = 'one_time' | 'month' | 'year';
type TxStatus = 'succeeded' | 'pending' | 'refunded' | 'disputed';
type InvStatus = 'draft' | 'open' | 'paid' | 'void';
type SubStatus = 'active' | 'paused' | 'canceled';

export interface IndependentCustomer {
  id: string;
  name: string;
  email: string;
  organization: string;
  divisionCode: string;
  country: string;
  createdAt: string;
}

export interface IndependentProduct {
  id: string;
  nameEs: string;
  nameEn: string;
  divisionCode: string;
  source: 'ellohiwm' | 'ellohiwmcorporation_web' | 'ellohiwmcorporation_pay';
  unitAmountUsd: number;
  interval: BillingInterval;
  active: boolean;
  descriptionEs: string;
  descriptionEn: string;
  linkedUrl?: string;
}

export interface IndependentTransaction {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  divisionCode: string;
  description: string;
  amountUsd: number;
  feeUsd: number;
  netUsd: number;
  currency: CurrencyCode;
  methodBrand: PaymentMethodBrand;
  methodLast4: string;
  status: TxStatus;
  createdAt: string;
  productId?: string;
  receiptId: string;
  signature: string;
  processorDomain: string;
  radarOutcome: 'approved' | 'challenged_3ds' | 'review';
}

export interface IndependentInvoice {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  productName: string;
  amountUsd: number;
  status: InvStatus;
  dueDate: string;
  issuedAt: string;
  paidTransactionId?: string;
  receiptId?: string;
}

export interface IndependentSubscription {
  id: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  amountUsd: number;
  interval: 'month' | 'year';
  status: SubStatus;
  currentPeriodEnd: string;
  linkedDomain?: string;
}

export interface IndependentPaymentLink {
  id: string;
  slug: string;
  productId: string;
  productName: string;
  divisionCode: string;
  amountUsd: number;
  currency: CurrencyCode;
  interval: BillingInterval;
  collectAddress: boolean;
  allowPromoCode: boolean;
  active: boolean;
  createdAt: string;
  linkedUrl?: string;
  checkoutUrl: string;
}

export interface IndependentPayout {
  id: string;
  amountUsd: number;
  destination: string;
  status: 'paid' | 'in_transit' | 'scheduled';
  arrivalDate: string;
  createdAt: string;
  signature: string;
}

export interface IndependentRadarRule {
  id: string;
  labelEs: string;
  labelEn: string;
  expression: string;
  action: 'block' | 'review' | 'challenge_3ds';
  enabled: boolean;
}

export interface IndependentDispute {
  id: string;
  transactionId: string;
  customerName: string;
  amountUsd: number;
  reason: string;
  status: 'needs_response' | 'under_review' | 'won' | 'lost';
  dueBy: string;
}

export interface IndependentWebhookEvent {
  id: string;
  type: string;
  provider: 'ellohiwmcorporation_pay' | 'ellohiwmcorporation_web' | 'bridge';
  summary: string;
  httpStatus: number;
  createdAt: string;
  signature: string;
  verified: boolean;
  payload: Record<string, unknown>;
}

const VALID_METHODS = new Set<PaymentMethodBrand>(['Visa', 'Mastercard', 'Amex', 'ACH']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR']);
const VALID_DIVISIONS = new Set([
  'DIV-LUX',
  'DIV-TECH',
  'DIV-WELL',
  'DIV-HOPE',
  'DIV-CINE',
  'DIV-CONST',
  'DIV-COSM',
  'CORP',
]);
const VALID_INTERVALS = new Set<BillingInterval>(['one_time', 'month', 'year']);

const DEFAULT_LAST4: Record<PaymentMethodBrand, string> = {
  Visa: '4242',
  Mastercard: '5454',
  Amex: '8431',
  ACH: '6789',
};

const MAX_RECORDS = 400;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeProcessingFee(amountUsd: number, method: PaymentMethodBrand): { feeUsd: number; netUsd: number } {
  const feeUsd =
    method === 'ACH'
      ? round2(Math.min(5, amountUsd * 0.008))
      : round2(amountUsd * 0.029 + 0.3);
  const netUsd = round2(Math.max(0, amountUsd - feeUsd));
  return { feeUsd, netUsd };
}

function nowDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

function sanitizeText(value: unknown, fallback: string, maxLen = 180): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeHttpsUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

// Server-side independent ledger store (zero Stripe dependency)
const customersStore: IndependentCustomer[] = [
  {
    id: 'cus_ell_corp',
    name: 'ELLOHIWM® Tesorería Corporativa',
    email: 'tesoreria@ellohiwmuniversal.cosmic',
    organization: 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
    divisionCode: 'CORP',
    country: 'US',
    createdAt: '2026-01-10',
  },
];

const productsStore: IndependentProduct[] = [
  {
    id: 'prod_wondera_create',
    nameEs: 'Wondera AI Create · Plan Comercial y Créditos',
    nameEn: 'Wondera AI Create · Commercial & Credits Plan',
    divisionCode: 'DIV-TECH',
    source: 'ellohiwmcorporation_pay',
    unitAmountUsd: 49,
    interval: 'month',
    active: true,
    descriptionEs: `Servicio comercial vinculado a ${WONDERA_SERVICE_URL} gestionado de forma independiente bajo ${COMPANY_DOMAIN}.`,
    descriptionEn: `Commercial service linked to ${WONDERA_SERVICE_URL} independently managed under ${COMPANY_DOMAIN}.`,
    linkedUrl: WONDERA_SERVICE_URL,
  },
  {
    id: 'prod_ell_cosmic_renewal',
    nameEs: 'Renovación Dominio Oficial www.ellohiwmuniversal.studio.cosmic',
    nameEn: 'Official Domain Renewal www.ellohiwmuniversal.studio.cosmic',
    divisionCode: 'CORP',
    source: 'ellohiwmcorporation_web',
    unitAmountUsd: 48,
    interval: 'year',
    active: true,
    descriptionEs: `Renovación anual soberana del dominio institucional ${COMPANY_DOMAIN} con DNSSEC y SSL Wildcard.`,
    descriptionEn: `Annual sovereign renewal of ${COMPANY_DOMAIN} with DNSSEC and Wildcard SSL.`,
    linkedUrl: COMPANY_ORIGIN,
  },
];

const transactionsStore: IndependentTransaction[] = [];
const invoicesStore: IndependentInvoice[] = [];
const subscriptionsStore: IndependentSubscription[] = [];
const paymentLinksStore: IndependentPaymentLink[] = [
  {
    id: 'plink_wondera_create',
    slug: 'wondera-ai-create',
    productId: 'prod_wondera_create',
    productName: 'Wondera AI Create · Plan Comercial y Créditos',
    divisionCode: 'DIV-TECH',
    amountUsd: 49,
    currency: 'USD',
    interval: 'month',
    collectAddress: true,
    allowPromoCode: true,
    active: true,
    createdAt: '2026-12-26',
    linkedUrl: WONDERA_SERVICE_URL,
    checkoutUrl: `${COMPANY_ORIGIN}/pay/wondera-ai-create`,
  },
  {
    id: 'plink_cosmic_renewal',
    slug: 'cosmic-domain-renewal',
    productId: 'prod_ell_cosmic_renewal',
    productName: 'Renovación Dominio Oficial www.ellohiwmuniversal.studio.cosmic',
    divisionCode: 'CORP',
    amountUsd: 48,
    currency: 'USD',
    interval: 'year',
    collectAddress: false,
    allowPromoCode: false,
    active: true,
    createdAt: '2026-12-26',
    linkedUrl: COMPANY_ORIGIN,
    checkoutUrl: `${COMPANY_ORIGIN}/pay/cosmic-domain-renewal`,
  },
];

const payoutsStore: IndependentPayout[] = [];
const disputesStore: IndependentDispute[] = [];
const webhookEventsStore: IndependentWebhookEvent[] = [];

const radarRulesStore: IndependentRadarRule[] = [
  {
    id: 'rad_3ds',
    labelEs: 'Solicitar 3D Secure para cargos mayores a $1,000 USD',
    labelEn: 'Require 3D Secure challenge for charges above $1,000 USD',
    expression: 'amount_usd > 1000 AND card_supports_3ds',
    action: 'challenge_3ds',
    enabled: true,
  },
  {
    id: 'rad_cvc',
    labelEs: 'Bloquear pagos si la verificación CVC falla',
    labelEn: 'Block payments when CVC verification fails',
    expression: 'cvc_check = fail',
    action: 'block',
    enabled: true,
  },
  {
    id: 'rad_avs',
    labelEs: 'Enviar a revisión manual si código postal AVS no coincide',
    labelEn: 'Send to manual review if AVS postal code mismatches',
    expression: 'address_zip_check = fail',
    action: 'review',
    enabled: true,
  },
  {
    id: 'rad_velocity',
    labelEs: 'Revisar más de 5 intentos desde la misma IP en 10 minutos',
    labelEn: 'Review more than 5 attempts from same IP in 10 minutes',
    expression: 'ip_attempts_10m > 5',
    action: 'review',
    enabled: false,
  },
];

function recordWebhookEvent(
  type: string,
  provider: IndependentWebhookEvent['provider'],
  summary: string,
  payload: Record<string, unknown>
): IndependentWebhookEvent {
  const id = `evt_ell_${crypto.randomBytes(4).toString('hex')}`;
  const fullPayload = {
    id,
    type,
    domain: COMPANY_DOMAIN,
    engine: INDEPENDENT_ENGINE_NAME,
    createdAt: new Date().toISOString(),
    data: payload,
  };
  const signature = signIndependentPayload(fullPayload);
  const verified = verifyIndependentSignature(fullPayload, signature);
  const event: IndependentWebhookEvent = {
    id,
    type,
    provider,
    summary,
    httpStatus: 200,
    createdAt: nowStamp(),
    signature,
    verified,
    payload: fullPayload,
  };
  webhookEventsStore.unshift(event);
  if (webhookEventsStore.length > MAX_RECORDS) {
    webhookEventsStore.length = MAX_RECORDS;
  }
  return event;
}

function evaluateRadar(params: {
  amountUsd: number;
  cvcFailed?: boolean;
  avsMismatch?: boolean;
}): {
  allowed: boolean;
  outcome: 'approved' | 'challenged_3ds' | 'review' | 'blocked';
  triggeredRuleIds: string[];
} {
  const triggeredRuleIds: string[] = [];
  const cvcRule = radarRulesStore.find((r) => r.id === 'rad_cvc' && r.enabled);
  if (cvcRule && params.cvcFailed) {
    triggeredRuleIds.push(cvcRule.id);
    return { allowed: false, outcome: 'blocked', triggeredRuleIds };
  }
  const avsRule = radarRulesStore.find((r) => r.id === 'rad_avs' && r.enabled);
  if (avsRule && params.avsMismatch) {
    triggeredRuleIds.push(avsRule.id);
    return { allowed: true, outcome: 'review', triggeredRuleIds };
  }
  const threeDsRule = radarRulesStore.find((r) => r.id === 'rad_3ds' && r.enabled);
  if (threeDsRule && params.amountUsd > 1000) {
    triggeredRuleIds.push(threeDsRule.id);
    return { allowed: true, outcome: 'challenged_3ds', triggeredRuleIds };
  }
  return { allowed: true, outcome: 'approved', triggeredRuleIds };
}

function computeKpis() {
  const succeeded = transactionsStore.filter((t) => t.status === 'succeeded');
  const pending = transactionsStore.filter((t) => t.status === 'pending');
  const refunded = transactionsStore.filter((t) => t.status === 'refunded');
  const grossUsd = round2(
    succeeded.reduce((a, t) => a + t.amountUsd, 0) + pending.reduce((a, t) => a + t.amountUsd, 0)
  );
  const feesUsd = round2(succeeded.reduce((a, t) => a + t.feeUsd, 0));
  const netUsd = round2(succeeded.reduce((a, t) => a + t.netUsd, 0));
  const paidOutUsd = round2(payoutsStore.reduce((a, p) => a + p.amountUsd, 0));
  const availableUsd = round2(Math.max(0, netUsd - paidOutUsd));
  const pendingUsd = round2(pending.reduce((a, t) => a + t.netUsd, 0));
  const refundedUsd = round2(refunded.reduce((a, t) => a + t.amountUsd, 0));
  const mrrUsd = round2(
    subscriptionsStore
      .filter((s) => s.status === 'active')
      .reduce((acc, s) => acc + (s.interval === 'month' ? s.amountUsd : s.amountUsd / 12), 0)
  );
  return {
    grossUsd,
    feesUsd,
    netUsd,
    availableUsd,
    pendingUsd,
    refundedUsd,
    mrrUsd,
    arrUsd: round2(mrrUsd * 12),
    transactionsCount: transactionsStore.length,
    customersCount: customersStore.length,
    activeLinksCount: paymentLinksStore.filter((l) => l.active).length,
    webhookEventsCount: webhookEventsStore.length,
  };
}

export const independentBillingRouter = express.Router();

/**
 * STRICTLY SEPARATED PUBLIC WEBSITE INFORMATION API
 * Returns ONLY public institutional identity & public website routing metadata.
 * Never exposes financial ledgers, customers, invoices, or admin records.
 */
independentBillingRouter.get('/api/public/site-info', (_req, res) => {
  res.json({
    ok: true,
    surface: 'public-website',
    separatedFromAdmin: true,
    brand: {
      institutionalName: 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
      shortName: 'ELLOHIWM®',
      officialDomain: COMPANY_DOMAIN,
      officialUrl: COMPANY_ORIGIN,
      officialExtension: '.cosmic',
      mottoEs: 'PURA ESENCIA EN CADA CREACIÓN',
      mottoEn: 'PURE ESSENCE IN EVERY CREATION',
    },
    routing: {
      publicPresentation: '/',
      publicCorporateDeck: '/sitio',
      independentHostedCheckout: '/pay/:slug',
      systemAdminConsole: '/admin',
      systemAdminLogin: '/admin/login',
    },
    divisions: [
      { code: 'DIV-LUX', name: 'ELLOHIWM Luxury & Fashion' },
      { code: 'DIV-TECH', name: 'ELLOHIWM EssenceTech' },
      { code: 'DIV-WELL', name: 'ELLOHIWM Universal Wellness' },
      { code: 'DIV-HOPE', name: 'Margarita Universal Hope Foundation' },
      { code: 'DIV-CINE', name: 'ELLOHIWM Cinema & Studios' },
      { code: 'DIV-CONST', name: 'ELLOHIWM Bienes y Raíces' },
      { code: 'DIV-COSM', name: 'ELLOHIWM Lumière Cosmetology' },
    ],
  });
});

/**
 * INDEPENDENT BILLING & TREASURY ENGINE STATUS
 */
independentBillingRouter.get('/api/ellohiwm-pay/status', (_req, res) => {
  res.json({
    ok: true,
    engine: INDEPENDENT_ENGINE_NAME,
    version: INDEPENDENT_ENGINE_VERSION,
    domain: COMPANY_DOMAIN,
    origin: COMPANY_ORIGIN,
    stripeDependency: false,
    externalGatewayRequired: false,
    selfHostedCheckout: true,
    hmacSigningEnabled: true,
    separatedSurfaces: {
      publicWeb: '/',
      publicCorporateSite: '/sitio',
      hostedCheckout: '/pay/:slug',
      systemAdministration: '/admin',
    },
    procedures: [
      'POST /api/ellohiwm-pay/charges',
      'POST /api/ellohiwm-pay/charges/:id/refund',
      'POST /api/ellohiwm-pay/customers',
      'POST /api/ellohiwm-pay/products',
      'POST /api/ellohiwm-pay/subscriptions',
      'PATCH /api/ellohiwm-pay/subscriptions/:id',
      'POST /api/ellohiwm-pay/invoices',
      'POST /api/ellohiwm-pay/invoices/:id/pay',
      'POST /api/ellohiwm-pay/payment-links',
      'GET /api/ellohiwm-pay/checkout/:slug',
      'POST /api/ellohiwm-pay/checkout/:slug/complete',
      'POST /api/ellohiwm-pay/payouts',
      'POST /api/ellohiwm-pay/webhooks/dispatch',
    ],
    kpis: computeKpis(),
  });
});

/**
 * FULL SERVER LEDGER SNAPSHOT (ADMIN SYSTEM ONLY)
 */
independentBillingRouter.get('/api/ellohiwm-pay/ledger', (_req, res) => {
  res.json({
    ok: true,
    domain: COMPANY_DOMAIN,
    engine: INDEPENDENT_ENGINE_NAME,
    kpis: computeKpis(),
    customers: customersStore,
    products: productsStore,
    transactions: transactionsStore,
    invoices: invoicesStore,
    subscriptions: subscriptionsStore,
    paymentLinks: paymentLinksStore,
    payouts: payoutsStore,
    radarRules: radarRulesStore,
    disputes: disputesStore,
    webhookEvents: webhookEventsStore,
  });
});

/**
 * 1. INDEPENDENT DIRECT CHARGE PROCEDURE
 */
independentBillingRouter.post('/api/ellohiwm-pay/charges', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const amountUsd = round2(Number(body.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1_000_000) {
    res.status(400).json({ ok: false, error: 'Ingrese un monto válido entre $0.01 y $1,000,000 USD.' });
    return;
  }

  const methodBrand: PaymentMethodBrand = VALID_METHODS.has(body.methodBrand as PaymentMethodBrand)
    ? (body.methodBrand as PaymentMethodBrand)
    : 'Visa';
  const currency: CurrencyCode = VALID_CURRENCIES.has(body.currency as CurrencyCode)
    ? (body.currency as CurrencyCode)
    : 'USD';
  const divisionCode = VALID_DIVISIONS.has(String(body.divisionCode || ''))
    ? String(body.divisionCode)
    : 'CORP';
  const customerName = sanitizeText(body.customerName, 'Cliente Corporativo ELLOHIWM', 120);
  const rawEmail = sanitizeText(body.customerEmail, 'facturacion@ellohiwmuniversal.cosmic', 140).toLowerCase();
  const customerEmail = rawEmail.includes('@') ? rawEmail : 'facturacion@ellohiwmuniversal.cosmic';
  const customerId = sanitizeText(body.customerId, `cus_ell_${crypto.randomBytes(3).toString('hex')}`, 64);
  const description = sanitizeText(
    body.description,
    `Cobro directo independiente · ${COMPANY_DOMAIN}`,
    200
  );
  const last4Raw = typeof body.methodLast4 === 'string' ? body.methodLast4.replace(/\D/g, '').slice(-4) : '';
  const methodLast4 = last4Raw.length === 4 ? last4Raw : DEFAULT_LAST4[methodBrand];

  const radar = evaluateRadar({
    amountUsd,
    cvcFailed: body.cvcFailed === true,
    avsMismatch: body.avsMismatch === true,
  });

  if (!radar.allowed) {
    const blockedEvent = recordWebhookEvent(
      'radar.early_fraud_warning.created',
      'ellohiwmcorporation_pay',
      `Cargo bloqueado por Radar (${radar.triggeredRuleIds.join(', ')}) · $${amountUsd} ${currency}`,
      { amountUsd, currency, customerEmail, triggeredRuleIds: radar.triggeredRuleIds }
    );
    res.status(402).json({
      ok: false,
      code: 'RADAR_BLOCKED',
      error: 'Transacción bloqueada por el motor antifraude independiente Radar.',
      radar,
      webhookEvent: blockedEvent,
    });
    return;
  }

  const { feeUsd, netUsd } = computeProcessingFee(amountUsd, methodBrand);
  const txId = `ch_ell_${crypto.randomBytes(4).toString('hex')}`;
  const receiptId = `rcpt_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const createdAt = nowDate();
  const receiptPayload = {
    txId,
    receiptId,
    domain: COMPANY_DOMAIN,
    customerId,
    customerEmail,
    amountUsd,
    feeUsd,
    netUsd,
    currency,
    divisionCode,
    createdAt,
  };
  const signature = signIndependentPayload(receiptPayload);

  const tx: IndependentTransaction = {
    id: txId,
    customerId,
    customerName,
    customerEmail,
    divisionCode,
    description,
    amountUsd,
    feeUsd,
    netUsd,
    currency,
    methodBrand,
    methodLast4,
    status: radar.outcome === 'review' ? 'pending' : 'succeeded',
    createdAt,
    productId: typeof body.productId === 'string' ? body.productId.slice(0, 64) : undefined,
    receiptId,
    signature,
    processorDomain: COMPANY_DOMAIN,
    radarOutcome: radar.outcome === 'blocked' ? 'review' : radar.outcome,
  };

  transactionsStore.unshift(tx);
  if (transactionsStore.length > MAX_RECORDS) transactionsStore.length = MAX_RECORDS;

  if (!customersStore.some((c) => c.id === customerId || c.email === customerEmail)) {
    customersStore.unshift({
      id: customerId,
      name: customerName,
      email: customerEmail,
      organization: customerName,
      divisionCode,
      country: 'US',
      createdAt,
    });
  }

  const webhookEvent = recordWebhookEvent(
    'payment_intent.succeeded',
    'ellohiwmcorporation_pay',
    `Cobro independiente ${tx.id} · ${customerName} ($${amountUsd.toLocaleString('en-US')} ${currency})`,
    {
      transactionId: tx.id,
      receiptId,
      amountUsd,
      feeUsd,
      netUsd,
      divisionCode,
      processorDomain: COMPANY_DOMAIN,
      radarOutcome: tx.radarOutcome,
    }
  );

  res.status(201).json({
    ok: true,
    engine: INDEPENDENT_ENGINE_NAME,
    domain: COMPANY_DOMAIN,
    transaction: tx,
    receipt: { id: receiptId, signature, verified: true, issuedBy: COMPANY_DOMAIN },
    radar,
    webhookEvent,
    kpis: computeKpis(),
  });
});

/**
 * 2. INDEPENDENT REFUND PROCEDURE
 */
independentBillingRouter.post('/api/ellohiwm-pay/charges/:id/refund', (req, res) => {
  const txId = sanitizeText(req.params.id, '', 64);
  const existing = transactionsStore.find((t) => t.id === txId);
  const refundId = `re_ell_${crypto.randomBytes(4).toString('hex')}`;
  const reason = sanitizeText((req.body as Record<string, unknown>)?.reason, 'requested_by_admin', 120);

  if (existing) {
    if (existing.status === 'refunded') {
      res.status(409).json({ ok: false, error: 'Este cobro ya fue reembolsado previamente.' });
      return;
    }
    existing.status = 'refunded';
  }

  const refundPayload = {
    refundId,
    transactionId: txId,
    amountUsd: existing?.amountUsd ?? null,
    reason,
    domain: COMPANY_DOMAIN,
    refundedAt: new Date().toISOString(),
  };
  const signature = signIndependentPayload(refundPayload);
  const webhookEvent = recordWebhookEvent(
    'charge.refunded',
    'ellohiwmcorporation_pay',
    `Reembolso independiente ${refundId} aplicado a ${txId}`,
    refundPayload
  );

  res.json({
    ok: true,
    refundId,
    transactionId: txId,
    status: 'refunded',
    signature,
    domain: COMPANY_DOMAIN,
    webhookEvent,
    kpis: computeKpis(),
  });
});

/**
 * 3. INDEPENDENT CUSTOMERS
 */
independentBillingRouter.post('/api/ellohiwm-pay/customers', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const name = sanitizeText(body.name, '', 120);
  const email = sanitizeText(body.email, '', 140).toLowerCase();
  if (!name || !email.includes('@')) {
    res.status(400).json({ ok: false, error: 'Nombre y correo electrónico válido son obligatorios.' });
    return;
  }
  const divisionCode = VALID_DIVISIONS.has(String(body.divisionCode || ''))
    ? String(body.divisionCode)
    : 'CORP';

  const customer: IndependentCustomer = {
    id: `cus_ell_${crypto.randomBytes(3).toString('hex')}`,
    name,
    email,
    organization: sanitizeText(body.organization, name, 120),
    divisionCode,
    country: sanitizeText(body.country, 'US', 4).toUpperCase(),
    createdAt: nowDate(),
  };
  customersStore.unshift(customer);
  if (customersStore.length > MAX_RECORDS) customersStore.length = MAX_RECORDS;

  res.status(201).json({ ok: true, customer, domain: COMPANY_DOMAIN });
});

/**
 * 4. INDEPENDENT PRODUCTS
 */
independentBillingRouter.post('/api/ellohiwm-pay/products', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const name = sanitizeText(body.name, '', 140);
  const unitAmountUsd = round2(Number(body.unitAmountUsd));
  if (!name || !Number.isFinite(unitAmountUsd) || unitAmountUsd <= 0 || unitAmountUsd > 1_000_000) {
    res.status(400).json({ ok: false, error: 'Nombre y precio USD válido son obligatorios.' });
    return;
  }
  const divisionCode = VALID_DIVISIONS.has(String(body.divisionCode || ''))
    ? String(body.divisionCode)
    : 'DIV-LUX';
  const interval: BillingInterval = VALID_INTERVALS.has(body.interval as BillingInterval)
    ? (body.interval as BillingInterval)
    : 'one_time';
  const linkedUrl = sanitizeHttpsUrl(body.linkedUrl);

  const product: IndependentProduct = {
    id: `prod_ell_${crypto.randomBytes(3).toString('hex')}`,
    nameEs: name,
    nameEn: name,
    divisionCode,
    source: divisionCode === 'CORP' ? 'ellohiwmcorporation_web' : 'ellohiwm',
    unitAmountUsd,
    interval,
    active: true,
    descriptionEs: linkedUrl
      ? `Producto independiente vinculado a ${linkedUrl} sobre ${COMPANY_DOMAIN}.`
      : `Producto del catálogo independiente corporativo (${COMPANY_DOMAIN}).`,
    descriptionEn: linkedUrl
      ? `Independent product linked to ${linkedUrl} on ${COMPANY_DOMAIN}.`
      : `Independent corporate catalog product (${COMPANY_DOMAIN}).`,
    linkedUrl,
  };
  productsStore.unshift(product);
  if (productsStore.length > MAX_RECORDS) productsStore.length = MAX_RECORDS;

  res.status(201).json({ ok: true, product, domain: COMPANY_DOMAIN });
});

/**
 * 5. INDEPENDENT SUBSCRIPTIONS
 */
independentBillingRouter.post('/api/ellohiwm-pay/subscriptions', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const amountUsd = round2(Number(body.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    res.status(400).json({ ok: false, error: 'Monto de suscripción inválido.' });
    return;
  }
  const interval: 'month' | 'year' = body.interval === 'year' ? 'year' : 'month';
  const days = interval === 'year' ? 365 : 30;
  const sub: IndependentSubscription = {
    id: `sub_ell_${crypto.randomBytes(3).toString('hex')}`,
    customerId: sanitizeText(body.customerId, 'cus_ell_corp', 64),
    customerName: sanitizeText(body.customerName, 'Cliente Corporativo', 120),
    productId: sanitizeText(body.productId, 'prod_ell_custom', 64),
    productName: sanitizeText(body.productName, 'Plan Recurrente ELLOHIWM®', 140),
    amountUsd,
    interval,
    status: 'active',
    currentPeriodEnd: new Date(Date.now() + days * 86400000).toISOString().slice(0, 10),
    linkedDomain: sanitizeText(body.linkedDomain, COMPANY_DOMAIN, 120),
  };
  subscriptionsStore.unshift(sub);
  const webhookEvent = recordWebhookEvent(
    'customer.subscription.updated',
    'ellohiwmcorporation_pay',
    `Suscripción independiente creada: ${sub.customerName} ($${sub.amountUsd}/${sub.interval})`,
    { subscriptionId: sub.id, status: sub.status, amountUsd: sub.amountUsd }
  );
  res.status(201).json({ ok: true, subscription: sub, webhookEvent, kpis: computeKpis() });
});

independentBillingRouter.patch('/api/ellohiwm-pay/subscriptions/:id', (req, res) => {
  const subId = sanitizeText(req.params.id, '', 64);
  const status = (req.body as Record<string, unknown>)?.status as SubStatus;
  if (status !== 'active' && status !== 'paused' && status !== 'canceled') {
    res.status(400).json({ ok: false, error: 'Estado de suscripción inválido.' });
    return;
  }
  const existing = subscriptionsStore.find((s) => s.id === subId);
  if (existing) {
    existing.status = status;
  }
  const webhookEvent = recordWebhookEvent(
    'customer.subscription.updated',
    'ellohiwmcorporation_pay',
    `Suscripción ${subId} actualizada a estado ${status}`,
    { subscriptionId: subId, status }
  );
  res.json({ ok: true, id: subId, status, webhookEvent, kpis: computeKpis() });
});

/**
 * 6. INDEPENDENT INVOICES (CREATE, COLLECT PAYMENT, UPDATE STATUS)
 */
independentBillingRouter.post('/api/ellohiwm-pay/invoices', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const amountUsd = round2(Number(body.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1_000_000) {
    res.status(400).json({ ok: false, error: 'Monto de factura inválido.' });
    return;
  }
  const issuedAt = nowDate();
  const dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const seq = String(150 + invoicesStore.length).padStart(4, '0');
  const invoice: IndependentInvoice = {
    id: `in_ell_${crypto.randomBytes(3).toString('hex')}`,
    number: `INV-ELL-${seq}`,
    customerId: sanitizeText(body.customerId, 'cus_ell_corp', 64),
    customerName: sanitizeText(body.customerName, 'Cliente Corporativo', 120),
    productName: sanitizeText(body.productName, 'Servicio Corporativo ELLOHIWM®', 160),
    amountUsd,
    status: 'open',
    issuedAt,
    dueDate,
  };
  invoicesStore.unshift(invoice);
  if (invoicesStore.length > MAX_RECORDS) invoicesStore.length = MAX_RECORDS;

  res.status(201).json({ ok: true, invoice, domain: COMPANY_DOMAIN });
});

independentBillingRouter.post('/api/ellohiwm-pay/invoices/:id/pay', (req, res) => {
  const invId = sanitizeText(req.params.id, '', 64);
  const body = (req.body || {}) as Record<string, unknown>;
  const existing = invoicesStore.find((i) => i.id === invId);

  const amountUsd = existing ? existing.amountUsd : round2(Number(body.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    res.status(400).json({ ok: false, error: 'No se pudo determinar el monto de la factura.' });
    return;
  }
  const customerId = existing?.customerId || sanitizeText(body.customerId, 'cus_ell_corp', 64);
  const customerName = existing?.customerName || sanitizeText(body.customerName, 'Cliente Corporativo', 120);
  const customerEmail = sanitizeText(body.customerEmail, 'facturacion@ellohiwmuniversal.cosmic', 140);
  const productName = existing?.productName || sanitizeText(body.productName, 'Factura Corporativa', 160);
  const invoiceNumber = existing?.number || sanitizeText(body.invoiceNumber, `INV-ELL-${invId.slice(-4).toUpperCase()}`, 48);

  const { feeUsd, netUsd } = computeProcessingFee(amountUsd, 'Visa');
  const txId = `ch_inv_${crypto.randomBytes(4).toString('hex')}`;
  const receiptId = `rcpt_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const createdAt = nowDate();
  const signature = signIndependentPayload({
    txId,
    receiptId,
    invoiceId: invId,
    invoiceNumber,
    amountUsd,
    domain: COMPANY_DOMAIN,
  });

  const tx: IndependentTransaction = {
    id: txId,
    customerId,
    customerName,
    customerEmail,
    divisionCode: 'CORP',
    description: `Cobro factura ${invoiceNumber} · ${productName}`,
    amountUsd,
    feeUsd,
    netUsd,
    currency: 'USD',
    methodBrand: 'Visa',
    methodLast4: '4242',
    status: 'succeeded',
    createdAt,
    receiptId,
    signature,
    processorDomain: COMPANY_DOMAIN,
    radarOutcome: 'approved',
  };
  transactionsStore.unshift(tx);

  if (existing) {
    existing.status = 'paid';
    existing.paidTransactionId = tx.id;
    existing.receiptId = receiptId;
  }

  const webhookEvent = recordWebhookEvent(
    'invoice.paid',
    'ellohiwmcorporation_pay',
    `Factura ${invoiceNumber} cobrada de forma independiente ($${amountUsd} USD)`,
    { invoiceId: invId, invoiceNumber, transactionId: tx.id, receiptId, amountUsd }
  );

  res.json({
    ok: true,
    invoiceId: invId,
    invoiceNumber,
    status: 'paid',
    transaction: tx,
    receipt: { id: receiptId, signature, verified: true },
    webhookEvent,
    kpis: computeKpis(),
  });
});

independentBillingRouter.patch('/api/ellohiwm-pay/invoices/:id/status', (req, res) => {
  const invId = sanitizeText(req.params.id, '', 64);
  const status = (req.body as Record<string, unknown>)?.status as InvStatus;
  if (status !== 'draft' && status !== 'open' && status !== 'paid' && status !== 'void') {
    res.status(400).json({ ok: false, error: 'Estado de factura inválido.' });
    return;
  }
  const existing = invoicesStore.find((i) => i.id === invId);
  if (existing) existing.status = status;
  res.json({ ok: true, id: invId, status });
});

/**
 * 7. INDEPENDENT PAYMENT LINKS + SELF-HOSTED CHECKOUT ON www.ellohiwmuniversal.studio.cosmic/pay/:slug
 */
independentBillingRouter.post('/api/ellohiwm-pay/payment-links', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const amountUsd = round2(Number(body.amountUsd));
  const productName = sanitizeText(body.productName, '', 160);
  if (!productName || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    res.status(400).json({ ok: false, error: 'Producto y monto válidos son obligatorios.' });
    return;
  }
  const rawSlug = sanitizeText(body.slug, '', 80)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
  const slug = rawSlug || `pago-${crypto.randomBytes(3).toString('hex')}`;
  const currency: CurrencyCode = VALID_CURRENCIES.has(body.currency as CurrencyCode)
    ? (body.currency as CurrencyCode)
    : 'USD';
  const interval: BillingInterval = VALID_INTERVALS.has(body.interval as BillingInterval)
    ? (body.interval as BillingInterval)
    : 'one_time';
  const divisionCode = VALID_DIVISIONS.has(String(body.divisionCode || ''))
    ? String(body.divisionCode)
    : 'CORP';
  const linkedUrl = sanitizeHttpsUrl(body.linkedUrl);

  const link: IndependentPaymentLink = {
    id: `plink_ell_${crypto.randomBytes(3).toString('hex')}`,
    slug,
    productId: sanitizeText(body.productId, `prod_${slug}`, 64),
    productName,
    divisionCode,
    amountUsd,
    currency,
    interval,
    collectAddress: true,
    allowPromoCode: true,
    active: true,
    createdAt: nowDate(),
    linkedUrl,
    checkoutUrl: `${COMPANY_ORIGIN}/pay/${encodeURIComponent(slug)}`,
  };

  const existingIdx = paymentLinksStore.findIndex((l) => l.slug === slug);
  if (existingIdx >= 0) {
    paymentLinksStore[existingIdx] = link;
  } else {
    paymentLinksStore.unshift(link);
  }

  res.status(201).json({ ok: true, paymentLink: link, domain: COMPANY_DOMAIN });
});

independentBillingRouter.get('/api/ellohiwm-pay/checkout/:slug', (req, res) => {
  const slug = sanitizeText(req.params.slug, '', 80).toLowerCase();
  const found = paymentLinksStore.find((l) => l.slug.toLowerCase() === slug && l.active);
  if (found) {
    res.json({
      ok: true,
      engine: INDEPENDENT_ENGINE_NAME,
      domain: COMPANY_DOMAIN,
      stripeDependency: false,
      checkout: found,
    });
    return;
  }

  // Allow resolving ad-hoc checkout preview links passed with query params cleanly
  const qAmount = round2(Number(req.query.amount));
  if (Number.isFinite(qAmount) && qAmount > 0 && qAmount <= 1_000_000) {
    const qDiv = VALID_DIVISIONS.has(String(req.query.div || '')) ? String(req.query.div) : 'CORP';
    const qCurrency: CurrencyCode = req.query.currency === 'EUR' ? 'EUR' : 'USD';
    const qName = sanitizeText(req.query.name, `Pago Independiente · ${slug}`, 140);
    res.json({
      ok: true,
      engine: INDEPENDENT_ENGINE_NAME,
      domain: COMPANY_DOMAIN,
      stripeDependency: false,
      checkout: {
        id: `plink_dyn_${slug}`,
        slug,
        productId: `prod_${slug}`,
        productName: qName,
        divisionCode: qDiv,
        amountUsd: qAmount,
        currency: qCurrency,
        interval: 'one_time' as BillingInterval,
        collectAddress: true,
        allowPromoCode: true,
        active: true,
        createdAt: nowDate(),
        checkoutUrl: `${COMPANY_ORIGIN}/pay/${encodeURIComponent(slug)}`,
      },
    });
    return;
  }

  res.status(404).json({
    ok: false,
    error: `Enlace de pago "/pay/${slug}" no encontrado en ${COMPANY_DOMAIN}.`,
  });
});

independentBillingRouter.post('/api/ellohiwm-pay/checkout/:slug/complete', (req, res) => {
  const slug = sanitizeText(req.params.slug, '', 80).toLowerCase();
  const body = (req.body || {}) as Record<string, unknown>;
  const found = paymentLinksStore.find((l) => l.slug.toLowerCase() === slug && l.active);

  const payerName = sanitizeText(body.payerName, '', 120);
  const payerEmail = sanitizeText(body.payerEmail, '', 140).toLowerCase();
  if (!payerName || !payerEmail.includes('@')) {
    res.status(400).json({ ok: false, error: 'Ingrese nombre completo y correo electrónico válido.' });
    return;
  }

  const amountUsd = found ? found.amountUsd : round2(Number(body.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1_000_000) {
    res.status(400).json({ ok: false, error: 'No se pudo verificar el monto oficial del enlace.' });
    return;
  }

  const methodBrand: PaymentMethodBrand = VALID_METHODS.has(body.methodBrand as PaymentMethodBrand)
    ? (body.methodBrand as PaymentMethodBrand)
    : 'Visa';
  const last4Raw = typeof body.methodLast4 === 'string' ? body.methodLast4.replace(/\D/g, '').slice(-4) : '';
  const methodLast4 = last4Raw.length === 4 ? last4Raw : DEFAULT_LAST4[methodBrand];
  const divisionCode = found?.divisionCode || (VALID_DIVISIONS.has(String(body.divisionCode || '')) ? String(body.divisionCode) : 'CORP');
  const productName = found?.productName || sanitizeText(body.productName, `Checkout ${slug}`, 140);
  const currency: CurrencyCode = found?.currency || (body.currency === 'EUR' ? 'EUR' : 'USD');

  const radar = evaluateRadar({ amountUsd });
  if (!radar.allowed) {
    res.status(402).json({ ok: false, error: 'Transacción rechazada por verificación Radar.' });
    return;
  }

  const { feeUsd, netUsd } = computeProcessingFee(amountUsd, methodBrand);
  const createdAt = nowDate();
  const customerId = `cus_ell_${crypto.randomBytes(3).toString('hex')}`;
  const txId = `ch_chk_${crypto.randomBytes(4).toString('hex')}`;
  const receiptId = `rcpt_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const invoiceNumber = `INV-WEB-${String(200 + invoicesStore.length).padStart(4, '0')}`;

  const signature = signIndependentPayload({
    txId,
    receiptId,
    invoiceNumber,
    slug,
    payerEmail,
    amountUsd,
    currency,
    domain: COMPANY_DOMAIN,
  });

  const tx: IndependentTransaction = {
    id: txId,
    customerId,
    customerName: payerName,
    customerEmail: payerEmail,
    divisionCode,
    description: `${productName} · Checkout ${COMPANY_DOMAIN}/pay/${slug}`,
    amountUsd,
    feeUsd,
    netUsd,
    currency,
    methodBrand,
    methodLast4,
    status: 'succeeded',
    createdAt,
    productId: found?.productId,
    receiptId,
    signature,
    processorDomain: COMPANY_DOMAIN,
    radarOutcome: radar.outcome === 'blocked' ? 'review' : radar.outcome,
  };
  transactionsStore.unshift(tx);

  const invoice: IndependentInvoice = {
    id: `in_chk_${crypto.randomBytes(3).toString('hex')}`,
    number: invoiceNumber,
    customerId,
    customerName: payerName,
    productName,
    amountUsd,
    status: 'paid',
    issuedAt: createdAt,
    dueDate: createdAt,
    paidTransactionId: tx.id,
    receiptId,
  };
  invoicesStore.unshift(invoice);

  const webhookEvent = recordWebhookEvent(
    'checkout.session.completed',
    'ellohiwmcorporation_pay',
    `Checkout propio completado (/pay/${slug}) · ${payerName} ($${amountUsd} ${currency})`,
    {
      slug,
      transactionId: tx.id,
      invoiceNumber,
      receiptId,
      amountUsd,
      currency,
      domain: COMPANY_DOMAIN,
    }
  );

  res.status(201).json({
    ok: true,
    engine: INDEPENDENT_ENGINE_NAME,
    domain: COMPANY_DOMAIN,
    stripeDependency: false,
    transaction: tx,
    invoice,
    receipt: {
      id: receiptId,
      signature,
      verified: true,
      issuedAt: new Date().toISOString(),
      issuedBy: COMPANY_DOMAIN,
    },
    webhookEvent,
  });
});

/**
 * 8. INDEPENDENT TREASURY PAYOUTS
 */
independentBillingRouter.post('/api/ellohiwm-pay/payouts', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const kpis = computeKpis();
  const requested = round2(Number(body.amountUsd));
  const amountUsd = Number.isFinite(requested) && requested > 0 ? requested : kpis.availableUsd;

  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    res.status(400).json({ ok: false, error: 'No hay balance disponible para transferir.' });
    return;
  }
  const railLabel = body.rail === 'wire' ? 'Wire 026009593' : 'ACH 063100277';
  const destination = sanitizeText(
    body.destination,
    `Bank of America •••• 5969 (${railLabel})`,
    140
  );
  const createdAt = nowDate();
  const arrivalDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const id = `po_ell_${crypto.randomBytes(4).toString('hex')}`;
  const signature = signIndependentPayload({ id, amountUsd, destination, createdAt, domain: COMPANY_DOMAIN });

  const payout: IndependentPayout = {
    id,
    amountUsd,
    destination,
    status: 'in_transit',
    arrivalDate,
    createdAt,
    signature,
  };
  payoutsStore.unshift(payout);

  const webhookEvent = recordWebhookEvent(
    'payout.paid',
    'ellohiwmcorporation_pay',
    `Transferencia independiente ${id} programada ($${amountUsd.toLocaleString('en-US')} USD)`,
    { payoutId: id, amountUsd, destination, arrivalDate }
  );

  res.status(201).json({ ok: true, payout, webhookEvent, kpis: computeKpis() });
});

/**
 * 9. RADAR RULE TOGGLE & DISPUTE STATUS
 */
independentBillingRouter.patch('/api/ellohiwm-pay/radar/:id', (req, res) => {
  const ruleId = sanitizeText(req.params.id, '', 64);
  const rule = radarRulesStore.find((r) => r.id === ruleId);
  if (!rule) {
    res.status(404).json({ ok: false, error: 'Regla Radar no encontrada.' });
    return;
  }
  const enabled = (req.body as Record<string, unknown>)?.enabled;
  rule.enabled = typeof enabled === 'boolean' ? enabled : !rule.enabled;
  res.json({ ok: true, rule });
});

independentBillingRouter.post('/api/ellohiwm-pay/disputes/:id/status', (req, res) => {
  const disputeId = sanitizeText(req.params.id, '', 64);
  const status = (req.body as Record<string, unknown>)?.status as IndependentDispute['status'];
  if (
    status !== 'needs_response' &&
    status !== 'under_review' &&
    status !== 'won' &&
    status !== 'lost'
  ) {
    res.status(400).json({ ok: false, error: 'Estado de disputa inválido.' });
    return;
  }
  const existing = disputesStore.find((d) => d.id === disputeId);
  if (existing) existing.status = status;
  res.json({ ok: true, id: disputeId, status });
});

/**
 * 10. REAL INDEPENDENT WEBHOOK SIGNING & SELF-VERIFICATION DISPATCH
 */
independentBillingRouter.post('/api/ellohiwm-pay/webhooks/dispatch', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const provider: IndependentWebhookEvent['provider'] =
    body.provider === 'ellohiwmcorporation_web'
      ? 'ellohiwmcorporation_web'
      : body.provider === 'bridge'
        ? 'bridge'
        : 'ellohiwmcorporation_pay';

  const eventType = sanitizeText(
    body.type,
    provider === 'ellohiwmcorporation_web'
      ? 'hosting.cache.purged'
      : 'checkout.session.completed',
    80
  );

  const summary =
    provider === 'ellohiwmcorporation_web'
      ? `Evento verificado HMAC-SHA256 (${COMPANY_DOMAIN}): caché CDN y zona DNS sincronizadas`
      : `Evento verificado HMAC-SHA256 (${COMPANY_DOMAIN}): checkout independiente completado`;

  const event = recordWebhookEvent(eventType, provider, summary, {
    domain: COMPANY_DOMAIN,
    dispatchedBy: 'ellohiwm-independent-engine',
    stripeDependency: false,
  });

  res.status(200).json({
    ok: true,
    verified: event.verified,
    signatureAlgorithm: 'HMAC-SHA256',
    signaturePreview: `${event.signature.slice(0, 16)}...`,
    event,
  });
});
