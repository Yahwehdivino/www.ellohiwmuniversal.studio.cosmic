import { AdminModuleId } from '../types';

export type PlatformProvider = 'ellohiwmcorporation_web' | 'ellohiwmcorporation_pay' | 'bridge';

export interface UnifiedServiceItem {
  id: string;
  provider: PlatformProvider;
  categoryEs: string;
  categoryEn: string;
  titleEs: string;
  titleEn: string;
  summaryEs: string;
  summaryEn: string;
  capabilitiesEs: string[];
  capabilitiesEn: string[];
  linkedModule: AdminModuleId;
  pairedServiceId?: string;
}

export type TransactionStatus = 'succeeded' | 'pending' | 'refunded' | 'disputed';

export interface EllohiwmTransaction {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  divisionCode: string;
  description: string;
  amountUsd: number;
  feeUsd: number;
  netUsd: number;
  currency: 'USD' | 'EUR';
  methodBrand: 'Visa' | 'Mastercard' | 'Amex' | 'ACH';
  methodLast4: string;
  status: TransactionStatus;
  createdAt: string; // YYYY-MM-DD
  productId?: string;
}

export interface EllohiwmCustomer {
  id: string;
  name: string;
  email: string;
  organization: string;
  divisionCode: string;
  country: string;
  createdAt: string;
}

export type BillingInterval = 'one_time' | 'month' | 'year';

export interface EllohiwmProduct {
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

export type SubscriptionState = 'active' | 'paused' | 'canceled';

export interface EllohiwmSubscription {
  id: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  amountUsd: number;
  interval: 'month' | 'year';
  status: SubscriptionState;
  currentPeriodEnd: string;
  linkedDomain?: string;
}

export type InvoiceStatus = 'draft' | 'open' | 'paid' | 'void';

export interface EllohiwmInvoice {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  productName: string;
  amountUsd: number;
  status: InvoiceStatus;
  dueDate: string;
  issuedAt: string;
}

export interface PaymentLinkConfig {
  id: string;
  slug: string;
  productId: string;
  productName: string;
  divisionCode: string;
  amountUsd: number;
  currency: 'USD' | 'EUR';
  interval: BillingInterval;
  collectAddress: boolean;
  allowPromoCode: boolean;
  active: boolean;
  createdAt: string;
  linkedUrl?: string;
}

export interface EllohiwmPayout {
  id: string;
  amountUsd: number;
  destination: string;
  status: 'paid' | 'in_transit' | 'scheduled';
  arrivalDate: string;
  createdAt: string;
  source?: 'wondera_ai' | 'platform';
  method?: string;
  methodLabel?: string;
  orderCount?: number;
  totalCredits?: number;
  receiptId?: string;
  receiptSignature?: string;
  memo?: string;
  settlementMode?: 'internal_ledger_manual_bank';
}

export interface RadarRule {
  id: string;
  labelEs: string;
  labelEn: string;
  expression: string;
  action: 'block' | 'review' | 'challenge_3ds';
  enabled: boolean;
}

export interface EllohiwmDispute {
  id: string;
  transactionId: string;
  customerName: string;
  amountUsd: number;
  reason: string;
  status: 'needs_response' | 'under_review' | 'won' | 'lost';
  dueBy: string;
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  provider: PlatformProvider;
  events: string[];
  enabled: boolean;
}

export interface UnifiedWebhookEvent {
  id: string;
  type: string;
  provider: PlatformProvider;
  summary: string;
  httpStatus: number;
  createdAt: string;
  payload: Record<string, unknown>;
}

export type FCAccountCategory = 'cash' | 'credit' | 'investment' | 'other';
export type FCAccountSubcategory =
  | 'checking'
  | 'savings'
  | 'credit_card'
  | 'line_of_credit'
  | 'mortgage'
  | 'other';
export type FCAccountStatus = 'active' | 'inactive' | 'disconnected';
export type FCPermission = 'balances' | 'ownership' | 'payment_method' | 'transactions';
export type FCRefreshStatus = 'succeeded' | 'pending' | 'failed';

export interface FCOwner {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface FinancialConnectionsAccount {
  id: string; // fca_...
  institutionName: string;
  displayName: string;
  last4: string;
  customerId: string;
  customerName: string;
  divisionCode: string;
  category: FCAccountCategory;
  subcategory: FCAccountSubcategory;
  status: FCAccountStatus;
  currency: 'USD' | 'EUR';
  balanceCurrentUsd: number;
  balanceAvailableUsd: number;
  permissions: FCPermission[];
  subscriptions: ('transactions')[];
  supportedPaymentMethodTypes: ('us_bank_account' | 'link')[];
  balanceRefreshStatus: FCRefreshStatus;
  balanceLastRefreshedAt: string;
  transactionRefreshStatus: FCRefreshStatus;
  transactionLastRefreshedAt: string;
  createdAt: string;
  owners: FCOwner[];
  accountNumberMasked?: string;
  routingNumberAch?: string;
  routingNumberWire?: string;
  accountNumberFull?: string;
  settlementOnly?: boolean;
}

export interface FinancialConnectionsTransaction {
  id: string; // fctrx_...
  accountId: string;
  institutionLabel: string;
  description: string;
  amountUsd: number; // negative = debit, positive = credit
  currency: 'USD' | 'EUR';
  status: 'posted' | 'pending' | 'void';
  transactedAt: string;
  postedAt: string;
}

export interface FinancialConnectionsSession {
  id: string; // fcsess_...
  accountHolderName: string;
  accountHolderType: 'customer' | 'account';
  permissions: FCPermission[];
  accountSubcategories: FCAccountSubcategory[];
  countries: string[];
  linkedAccountsCount: number;
  status: 'completed' | 'active' | 'expired';
  createdAt: string;
}

export type CreditOrderStatus = 'pending_charge' | 'charged' | 'refunded';
export type CreditBankStatus = 'pending_deposit' | 'deposited_to_bank';
export type WonderaBankMethod =
  | 'ach'
  | 'wire_domestic'
  | 'wire_swift'
  | 'zelle'
  | 'business_check';

export interface WonderaCreditPack {
  id: string;
  nameEs: string;
  nameEn: string;
  credits: number;
  amountUsd: number;
  unitRateUsd: number;
  serviceUrl: string;
  recommended?: boolean;
}

export interface CreditPurchaseOrder {
  id: string;
  packId: string;
  packLabel: string;
  credits: number;
  unitRateUsd: number;
  subtotalUsd: number;
  feeUsd: number;
  netUsd: number;
  currency: 'USD' | 'EUR';
  methodBrand: 'Visa' | 'Mastercard' | 'Amex' | 'ACH';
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
  bankStatus?: CreditBankStatus;
  bankPayoutId?: string;
  bankAccountId?: string;
  bankMethod?: WonderaBankMethod;
  bankSettledAt?: string;
}

export interface UnifiedPlatformState {
  transactions: EllohiwmTransaction[];
  customers: EllohiwmCustomer[];
  products: EllohiwmProduct[];
  subscriptions: EllohiwmSubscription[];
  invoices: EllohiwmInvoice[];
  paymentLinks: PaymentLinkConfig[];
  creditOrders: CreditPurchaseOrder[];
  payouts: EllohiwmPayout[];
  payoutSchedule: 'daily' | 'weekly' | 'manual';
  radarRules: RadarRule[];
  disputes: EllohiwmDispute[];
  webhookEndpoints: WebhookEndpoint[];
  webhookEvents: UnifiedWebhookEvent[];
  fcAccounts: FinancialConnectionsAccount[];
  fcTransactions: FinancialConnectionsTransaction[];
  fcSessions: FinancialConnectionsSession[];
}

export const UNIFIED_STORAGE_KEY = 'ellohiwmcorporation_unified_v2';
const LEGACY_UNIFIED_STORAGE_KEY = 'ellohiwmcorporation_unified_v1';
const WONDERA_SEED_KEY = 'ellohiwmcorporation_wondera_seeded_v1';
const BOA_TREASURY_SEED_KEY = 'ellohiwmcorporation_boa_treasury_seeded_v1';
export const UNIFIED_SYNC_EVENT = 'ellohiwmcorporation:unified-platform-updated';
export const WONDERA_CREATE_URL = 'https://www.wondera.ai/create';
export const WONDERA_COMMERCE_TAB_KEY = 'ellohiwmcorporation_commerce_target_tab';
export const WONDERA_CUSTOM_CREDIT_RATE_USD = 0.05;

export const CORPORATE_BOA_TREASURY = {
  id: 'fca_ell_boa_5969',
  institutionName: 'Bank of America',
  displayName: 'ELLOHIWM® Corporate Treasury Checking',
  accountNumber: '898084395969',
  accountNumberMasked: '••••••••5969',
  last4: '5969',
  routingNumberAch: '063100277',
  routingNumberWire: '026009593',
  holderName: 'ELLOHIWM® Universal Essence Corporation',
  holderEmail: 'direccion@ellohiwmuniversal.cosmic',
  divisionCode: 'CORP',
  currency: 'USD' as const,
};

export const DEFAULT_BOA_FC_ACCOUNT: FinancialConnectionsAccount = {
  id: CORPORATE_BOA_TREASURY.id,
  institutionName: CORPORATE_BOA_TREASURY.institutionName,
  displayName: CORPORATE_BOA_TREASURY.displayName,
  last4: CORPORATE_BOA_TREASURY.last4,
  customerId: 'cus_ell_corp_treasury',
  customerName: CORPORATE_BOA_TREASURY.holderName,
  divisionCode: CORPORATE_BOA_TREASURY.divisionCode,
  category: 'cash',
  subcategory: 'checking',
  status: 'active',
  currency: CORPORATE_BOA_TREASURY.currency,
  balanceCurrentUsd: 0,
  balanceAvailableUsd: 0,
  permissions: ['ownership', 'payment_method'],
  subscriptions: [],
  supportedPaymentMethodTypes: ['us_bank_account'],
  balanceRefreshStatus: 'pending',
  balanceLastRefreshedAt: 'Manual ACH/Wire',
  transactionRefreshStatus: 'pending',
  transactionLastRefreshedAt: 'Manual ACH/Wire',
  createdAt: '2026-12-27',
  owners: [
    {
      id: 'fcown_ell_boa',
      name: CORPORATE_BOA_TREASURY.holderName,
      email: CORPORATE_BOA_TREASURY.holderEmail,
      phone: '+1 (800) 555-0190',
      address: 'Oficina Central · www.ellohiwmuniversal.studio.cosmic',
    },
  ],
  accountNumberMasked: CORPORATE_BOA_TREASURY.accountNumberMasked,
  routingNumberAch: CORPORATE_BOA_TREASURY.routingNumberAch,
  routingNumberWire: CORPORATE_BOA_TREASURY.routingNumberWire,
  settlementOnly: true,
};

export const WONDERA_CREDIT_PACKS: WonderaCreditPack[] = [
  {
    id: 'wondera_credits_250',
    nameEs: 'Pack Inicial · 250 Créditos',
    nameEn: 'Starter Pack · 250 Credits',
    credits: 250,
    amountUsd: 19,
    unitRateUsd: 0.076,
    serviceUrl: WONDERA_CREATE_URL,
  },
  {
    id: 'wondera_credits_1000',
    nameEs: 'Pack Creador Pro · 1,000 Créditos',
    nameEn: 'Creator Pro Pack · 1,000 Credits',
    credits: 1000,
    amountUsd: 49,
    unitRateUsd: 0.049,
    serviceUrl: WONDERA_CREATE_URL,
    recommended: true,
  },
  {
    id: 'wondera_credits_3000',
    nameEs: 'Pack Estudio · 3,000 Créditos',
    nameEn: 'Studio Pack · 3,000 Credits',
    credits: 3000,
    amountUsd: 119,
    unitRateUsd: 0.0397,
    serviceUrl: WONDERA_CREATE_URL,
  },
  {
    id: 'wondera_credits_10000',
    nameEs: 'Pack Corporativo · 10,000 Créditos',
    nameEn: 'Enterprise Pack · 10,000 Credits',
    credits: 10000,
    amountUsd: 349,
    unitRateUsd: 0.0349,
    serviceUrl: WONDERA_CREATE_URL,
  },
];

export const DEFAULT_WONDERA_PRODUCT: EllohiwmProduct = {
  id: 'prod_wondera_create',
  nameEs: 'Wondera AI Create · Dominio y Acceso de Cobro',
  nameEn: 'Wondera AI Create · Domain & Billing Access',
  divisionCode: 'DIV-TECH',
  source: 'ellohiwmcorporation_web',
  unitAmountUsd: 49,
  interval: 'month',
  active: true,
  descriptionEs:
    'Plan de cobro mensual y enlace comercial vinculado al dominio externo https://www.wondera.ai/create.',
  descriptionEn:
    'Monthly billing plan and commercial checkout linked to the external domain https://www.wondera.ai/create.',
  linkedUrl: WONDERA_CREATE_URL,
};

export const DEFAULT_WONDERA_PAYMENT_LINK: PaymentLinkConfig = {
  id: 'plink_wondera_create',
  slug: 'wondera-ai-create',
  productId: DEFAULT_WONDERA_PRODUCT.id,
  productName: 'Wondera AI Create (www.wondera.ai/create)',
  divisionCode: 'DIV-TECH',
  amountUsd: 49,
  currency: 'USD',
  interval: 'month',
  collectAddress: true,
  allowPromoCode: true,
  active: true,
  createdAt: '2026-12-26',
  linkedUrl: WONDERA_CREATE_URL,
};

export const UNIFIED_SERVICE_CATALOG: UnifiedServiceItem[] = [
  {
    id: 'ec-web-domains',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Identidad Web',
    categoryEn: 'Web Identity',
    titleEs: 'Dominios, WHOIS y DNSSEC',
    titleEn: 'Domains, WHOIS & DNSSEC',
    summaryEs: 'Portafolio de dominios corporativos, subdominios divisionales, bloqueo de transferencia y servidores de nombres.',
    summaryEn: 'Corporate domain portfolio, divisional subdomains, transfer lock, and authoritative nameservers.',
    capabilitiesEs: ['7 activos .cosmic', 'Bloqueo de transferencia', 'Privacidad WHOIS'],
    capabilitiesEn: ['7 .cosmic assets', 'Transfer lock', 'WHOIS privacy'],
    linkedModule: 'domains',
    pairedServiceId: 'ec-pay-checkout',
  },
  {
    id: 'ec-web-hosting',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Infraestructura Cloud',
    categoryEn: 'Cloud Infrastructure',
    titleEs: 'Hosting Web, CDN y Respaldos',
    titleEn: 'Web Hosting, CDN & Snapshots',
    summaryEs: 'Entornos de producción y staging, purga de caché global, HTTPS forzado y puntos de restauración.',
    summaryEn: 'Production and staging environments, global CDN cache purge, forced HTTPS, and restore snapshots.',
    capabilitiesEs: ['Producción + Staging', 'Caché CDN global', 'Snapshots restaurables'],
    capabilitiesEn: ['Production + Staging', 'Global CDN cache', 'Restore snapshots'],
    linkedModule: 'hosting',
    pairedServiceId: 'ec-pay-billing',
  },
  {
    id: 'ec-web-email',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Comunicación',
    categoryEn: 'Communications',
    titleEs: 'Correo Profesional Corporativo',
    titleEn: 'Professional Corporate Email',
    summaryEs: 'Buzones institucionales @ellohiwmuniversal.cosmic, cuotas de almacenamiento y validación SPF/DKIM/DMARC.',
    summaryEn: 'Institutional @ellohiwmuniversal.cosmic mailboxes, storage quotas, and SPF/DKIM/DMARC validation.',
    capabilitiesEs: ['7 buzones divisionales', 'Reenvíos corporativos', 'SPF · DKIM · DMARC'],
    capabilitiesEn: ['7 divisional mailboxes', 'Corporate forwarders', 'SPF · DKIM · DMARC'],
    linkedModule: 'email',
  },
  {
    id: 'ec-web-dns',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Enrutamiento',
    categoryEn: 'Routing',
    titleEs: 'Editor de Zona DNS (BIND)',
    titleEn: 'DNS Zone Editor (BIND)',
    summaryEs: 'Registros A, CNAME, MX y TXT para enrutar tráfico web, correo y verificación de pasarelas.',
    summaryEn: 'A, CNAME, MX, and TXT records routing web traffic, email, and payment gateway domain verification.',
    capabilitiesEs: ['Registros A/CNAME/MX/TXT', 'Exportación archivo .zone', 'Validación SSL y Apple Pay'],
    capabilitiesEn: ['A/CNAME/MX/TXT records', 'BIND .zone export', 'SSL & domain verification'],
    linkedModule: 'dns-records',
    pairedServiceId: 'ec-pay-developers',
  },
  {
    id: 'ec-web-ssl',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Seguridad Web',
    categoryEn: 'Web Security',
    titleEs: 'Certificados SSL/TLS Wildcard y WAF',
    titleEn: 'Wildcard SSL/TLS & WAF Shield',
    summaryEs: 'Cifrado extremo a extremo TLS 1.3 para subdominios y endpoints de webhooks de pago.',
    summaryEn: 'End-to-end TLS 1.3 encryption across subdomains and payment webhook endpoints.',
    capabilitiesEs: ['Wildcard *.cosmic', 'TLS 1.3 obligatorio', 'Protección WAF'],
    capabilitiesEn: ['Wildcard *.cosmic', 'TLS 1.3 enforced', 'WAF protection'],
    linkedModule: 'ssl-certificate',
    pairedServiceId: 'ec-pay-radar',
  },
  {
    id: 'ec-web-marketing',
    provider: 'ellohiwmcorporation_web',
    categoryEs: 'Crecimiento Digital',
    categoryEn: 'Digital Growth',
    titleEs: 'Marketing Digital, SEO y Sitemap XML',
    titleEn: 'Digital Marketing, SEO & Sitemap',
    summaryEs: 'Posicionamiento internacional, metadatos OpenGraph, campañas UTM y monitoreo de tráfico.',
    summaryEn: 'International search optimization, OpenGraph metadata, UTM campaign links, and presence tracking.',
    capabilitiesEs: ['Sitemap XML + Robots', 'Etiquetas hreflang', 'Generador de UTM'],
    capabilitiesEn: ['XML Sitemap + Robots', 'hreflang metadata', 'UTM campaign builder'],
    linkedModule: 'marketing',
  },
  {
    id: 'ec-pay-payments',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Cobros Globales',
    categoryEn: 'Global Payments',
    titleEs: 'Pagos, Balances y Reembolsos',
    titleEn: 'Payments, Balances & Refunds',
    summaryEs: 'Control de cargos, comisiones, volumen neto, reembolsos parciales o totales y calendario de transferencias.',
    summaryEn: 'Ledger for charges, processing fees, net volume, full/partial refunds, and bank payout schedules.',
    capabilitiesEs: ['Transacciones en vivo local', 'Balances disponible/pendiente', 'Payouts programables'],
    capabilitiesEn: ['Local transaction ledger', 'Available/pending balance', 'Scheduled payouts'],
    linkedModule: 'ellohiwmcorporation-payments',
    pairedServiceId: 'ec-web-ssl',
  },
  {
    id: 'ec-pay-financial-connections',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Banca Conectada',
    categoryEn: 'Connected Banking',
    titleEs: 'Financial Connections · Cuentas Bancarias',
    titleEn: 'Financial Connections · Bank Accounts',
    summaryEs: 'Tablas internas de cuentas vinculadas (fca_), balances, permisos, titularidad, sesiones y movimientos bancarios.',
    summaryEn: 'Internal tables for linked bank accounts (fca_), balances, permissions, ownership, sessions, and bank transactions.',
    capabilitiesEs: ['Refresh balance/tx', 'Acciones masivas + CSV', 'Inspector JSON y Ownership'],
    capabilitiesEn: ['Balance/tx refresh', 'Bulk actions + CSV', 'JSON & ownership inspector'],
    linkedModule: 'ellohiwmcorporation-financial-connections',
    pairedServiceId: 'ec-web-ssl',
  },
  {
    id: 'ec-pay-checkout',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Comercio Unificado',
    categoryEn: 'Unified Commerce',
    titleEs: 'Checkout y Enlaces de Pago',
    titleEn: 'Checkout & Payment Links',
    summaryEs: 'Creación de enlaces de cobro compartibles para productos de lujo, bienestar, tecnología y donaciones.',
    summaryEn: 'Shareable checkout link builder for luxury, wellness, technology, and foundation donations.',
    capabilitiesEs: ['Multi-divisa USD/EUR', 'Códigos promocionales', 'Vista previa de Checkout'],
    capabilitiesEn: ['Multi-currency USD/EUR', 'Promo code support', 'Checkout preview modal'],
    linkedModule: 'ellohiwmcorporation-commerce',
    pairedServiceId: 'ec-web-domains',
  },
  {
    id: 'ec-pay-billing',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Ingresos Recurrentes',
    categoryEn: 'Recurring Revenue',
    titleEs: 'Suscripciones, MRR y Facturas',
    titleEn: 'Subscriptions, MRR & Invoices',
    summaryEs: 'Administración de planes mensuales y anuales, cálculo automático de MRR/ARR y facturación corporativa.',
    summaryEn: 'Monthly and annual plan management, live MRR/ARR metrics, and corporate invoicing.',
    capabilitiesEs: ['Ciclos mensuales/anuales', 'Facturas emitibles/CSV', 'Pausar o cancelar planes'],
    capabilitiesEn: ['Monthly/annual cycles', 'Issuable invoices & CSV', 'Pause/cancel plans'],
    linkedModule: 'ellohiwmcorporation-commerce',
    pairedServiceId: 'ec-web-hosting',
  },
  {
    id: 'ec-pay-credits',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Cobro de Créditos IA',
    categoryEn: 'AI Credits Billing',
    titleEs: 'Cobro de Créditos Comprados · Wondera AI',
    titleEn: 'Purchased Credits Billing · Wondera AI',
    summaryEs: 'Liquida y factura paquetes o cantidades personalizadas de créditos comprados en https://www.wondera.ai/create con cálculo y firma HMAC en servidor.',
    summaryEn: 'Settles and invoices credit packs or custom purchased credit balances from https://www.wondera.ai/create with server-verified pricing and HMAC receipts.',
    capabilitiesEs: ['Packs 250–10,000 créditos', 'Liquidación individual/masiva', 'Recibo firmado + factura'],
    capabilitiesEn: ['250–10,000 credit packs', 'Single & batch settlement', 'Signed receipt + invoice'],
    linkedModule: 'ellohiwmcorporation-commerce',
    pairedServiceId: 'ec-pay-payments',
  },
  {
    id: 'ec-pay-radar',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Riesgo y Cumplimiento',
    categoryEn: 'Risk & Compliance',
    titleEs: 'Radar Antifraude y Disputas',
    titleEn: 'Fraud Radar & Disputes',
    summaryEs: 'Reglas configurables de verificación 3DS, CVC, dirección AVS y seguimiento de contracargos.',
    summaryEn: 'Configurable 3DS challenge, CVC, AVS verification rules, and chargeback dispute tracking.',
    capabilitiesEs: ['Reglas 3DS / CVC / AVS', 'Gestión de disputas', 'Umbral de bloqueo'],
    capabilitiesEn: ['3DS / CVC / AVS rules', 'Dispute workflow', 'Block thresholds'],
    linkedModule: 'ellohiwmcorporation-payments',
    pairedServiceId: 'ec-web-ssl',
  },
  {
    id: 'ec-pay-developers',
    provider: 'ellohiwmcorporation_pay',
    categoryEs: 'Ingeniería y API',
    categoryEn: 'Engineering & API',
    titleEs: 'Motor Propio, API y Webhooks Independientes',
    titleEn: 'Proprietary Engine, API & Independent Webhooks',
    summaryEs: 'Procedimientos propios en servidor bajo www.ellohiwmuniversal.studio.cosmic, firma HMAC-SHA256 y webhooks unificados EllohiwmCorporation.',
    summaryEn: 'Proprietary server procedures on www.ellohiwmuniversal.studio.cosmic, HMAC-SHA256 signing, and unified EllohiwmCorporation webhooks.',
    capabilitiesEs: ['Logs de eventos firmados', 'Despacho HMAC-SHA256', 'Cero dependencia externa'],
    capabilitiesEn: ['Signed event logs', 'HMAC-SHA256 dispatch', 'Zero external gateway'],
    linkedModule: 'ellohiwmcorporation-developers',
    pairedServiceId: 'ec-web-dns',
  },
  {
    id: 'bridge-renewals',
    provider: 'bridge',
    categoryEs: 'Puente Unificado',
    categoryEn: 'Unified Bridge',
    titleEs: 'Renovaciones y Accesos Delegados',
    titleEn: 'Renewals & Delegate Access',
    summaryEs: 'Vincula los ciclos de renovación de infraestructura EllohiwmCorporation con suscripciones y facturas internas.',
    summaryEn: 'Connects EllohiwmCorporation infrastructure renewal cycles directly to managed subscriptions and invoices.',
    capabilitiesEs: ['Auto-renovación sincronizada', 'Delegación por permisos', 'Auditoría CSV unificada'],
    capabilitiesEn: ['Synced auto-renewal', 'Scoped delegate roles', 'Unified CSV audit'],
    linkedModule: 'billing',
  },
];

export const DEFAULT_UNIFIED_PLATFORM_STATE: UnifiedPlatformState = {
  customers: [],
  products: [DEFAULT_WONDERA_PRODUCT],
  transactions: [],
  subscriptions: [],
  invoices: [],
  paymentLinks: [DEFAULT_WONDERA_PAYMENT_LINK],
  creditOrders: [],
  payouts: [],
  payoutSchedule: 'weekly',
  radarRules: [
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
  ],
  disputes: [],
  webhookEndpoints: [
    {
      id: 'we_unified',
      url: 'https://www.ellohiwmuniversal.studio.cosmic/api/webhooks/unified',
      provider: 'bridge',
      events: [
        'payment_intent.succeeded',
        'credits.purchased',
        'credits.charged',
        'invoice.paid',
        'customer.subscription.updated',
        'domain.dns.updated',
        'ssl.certificate.renewed',
      ],
      enabled: true,
    },
    {
      id: 'we_ellohiwmcorporation_pay',
      url: 'https://www.ellohiwmuniversal.studio.cosmic/api/webhooks/ellohiwmcorporation-payments',
      provider: 'ellohiwmcorporation_pay',
      events: ['charge.refunded', 'charge.dispute.created', 'payout.paid'],
      enabled: true,
    },
    {
      id: 'we_ellohiwmcorporation_web',
      url: 'https://www.ellohiwmuniversal.studio.cosmic/api/webhooks/ellohiwmcorporation-web',
      provider: 'ellohiwmcorporation_web',
      events: ['domain.transfer_lock.changed', 'hosting.cache.purged'],
      enabled: true,
    },
  ],
  webhookEvents: [],
  fcAccounts: [DEFAULT_BOA_FC_ACCOUNT],
  fcTransactions: [],
  fcSessions: [],
};

export interface IntegrationModuleDef {
  id: string;
  titleEs: string;
  titleEn: string;
  category: 'payments' | 'dns' | 'webhooks' | 'commerce';
  fileName: string;
  descriptionEs: string;
  descriptionEn: string;
  statusEs: string;
  statusEn: string;
}

export const INTEGRATION_MODULES: IntegrationModuleDef[] = [
  {
    id: 'independent-billing-engine',
    titleEs: 'Motor Independiente de Pagos, Checkout y Tesorería',
    titleEn: 'Independent Payments, Checkout & Treasury Core',
    category: 'payments',
    fileName: 'server/independentBillingEngine.ts',
    descriptionEs:
      'Ejecuta cobros directos, reembolsos, facturas, suscripciones, enlaces /pay/:slug, Radar antifraude, payouts y API pública separada /api/public/site-info bajo www.ellohiwmuniversal.studio.cosmic sin pasarelas externas.',
    descriptionEn:
      'Runs direct charges, refunds, invoices, subscriptions, /pay/:slug hosted checkout, Fraud Radar, payouts, and isolated /api/public/site-info on www.ellohiwmuniversal.studio.cosmic with zero third-party gateways.',
    statusEs: '100% Independiente',
    statusEn: '100% Independent',
  },
  {
    id: 'unified-bridge',
    titleEs: 'Orquestador Unificado (EllohiwmCorporation)',
    titleEn: 'Unified Orchestrator (EllohiwmCorporation)',
    category: 'payments',
    fileName: 'server/unifiedPlatform.ts',
    descriptionEs:
      'Une el ciclo de compra de EllohiwmCorporation Checkout con la activación automática de dominios, DNS y hosting sobre el dominio oficial www.ellohiwmuniversal.studio.cosmic.',
    descriptionEn:
      'Connects EllohiwmCorporation Checkout lifecycle events directly with domain, DNS, and hosting provisioning on the official domain www.ellohiwmuniversal.studio.cosmic.',
    statusEs: 'Integrado en servidor',
    statusEn: 'Integrated on server',
  },
  {
    id: 'ellohiwmcorporation-webhook',
    titleEs: 'Receptor de Webhooks EllohiwmCorporation',
    titleEn: 'EllohiwmCorporation Webhook Handler',
    category: 'webhooks',
    fileName: 'server/webhooks/ellohiwmcorporation.ts',
    descriptionEs:
      'Valida la firma criptográfica del webhook y actualiza facturas, suscripciones y aprovisionamiento web sin exponer secretos al navegador.',
    descriptionEn:
      'Verifies webhook signatures server-side and reconciles invoices, subscriptions, and web provisioning without exposing secrets in the browser.',
    statusEs: 'Integrado en servidor',
    statusEn: 'Integrated on server',
  },
  {
    id: 'ellohiwmcorporation-dns',
    titleEs: 'Sincronización DNS EllohiwmCorporation + Verificación',
    titleEn: 'EllohiwmCorporation DNS Sync & Verification',
    category: 'dns',
    fileName: 'server/integrations/ellohiwmcorporationDns.ts',
    descriptionEs:
      'Actualiza registros A, CNAME, MX y TXT (incluyendo verificación de dominio y enlaces de pago) desde un módulo de servidor protegido.',
    descriptionEn:
      'Updates A, CNAME, MX, and TXT records (including domain verification and payment links) from a protected server module.',
    statusEs: 'Integrado en módulo',
    statusEn: 'Integrated in module',
  },
  {
    id: 'financial-connections',
    titleEs: 'Conector de Cuentas Financieras',
    titleEn: 'Financial Connections Service',
    category: 'payments',
    fileName: 'server/financialConnections.ts',
    descriptionEs:
      'Gestiona sesiones de vinculación bancaria, consulta de cuentas, actualización de balances y desconexión segura en servidor.',
    descriptionEn:
      'Handles bank linking sessions, account queries, balance refreshes, and secure disconnects on the server.',
    statusEs: 'Integrado en servidor',
    statusEn: 'Integrated on server',
  },
  {
    id: 'credits-billing',
    titleEs: 'Servicio de Cobro de Créditos (Wondera AI)',
    titleEn: 'Purchased Credits Billing Service (Wondera AI)',
    category: 'payments',
    fileName: 'server/creditsBilling.ts',
    descriptionEs:
      'Calcula tarifas oficiales en servidor, firma recibos HMAC-SHA256 y liquida créditos comprados en https://www.wondera.ai/create hacia Pagos y Facturas.',
    descriptionEn:
      'Computes canonical credit pack prices server-side, signs HMAC-SHA256 receipts, and settles purchased credits from https://www.wondera.ai/create into Payments and Invoices.',
    statusEs: 'Integrado en servidor',
    statusEn: 'Integrated on server',
  },
  {
    id: 'payment-link',
    titleEs: 'Generador de Enlaces de Pago',
    titleEn: 'Payment Link Builder',
    category: 'commerce',
    fileName: 'src/utils/paymentLinkUrl.ts',
    descriptionEs:
      'Construye la URL pública sobre el dominio oficial www.ellohiwmuniversal.studio.cosmic para compartir enlaces de cobro alineados con cada división.',
    descriptionEn:
      'Builds canonical shareable URLs on www.ellohiwmuniversal.studio.cosmic aligned with each corporate division.',
    statusEs: 'Integrado en utilidades',
    statusEn: 'Integrated in utilities',
  },
];

export function loadUnifiedPlatformState(): UnifiedPlatformState {
  try {
    localStorage.removeItem(LEGACY_UNIFIED_STORAGE_KEY);
    const raw = localStorage.getItem(UNIFIED_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WONDERA_SEED_KEY, '1');
      return DEFAULT_UNIFIED_PLATFORM_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<UnifiedPlatformState>;
    const merged: UnifiedPlatformState = {
      ...DEFAULT_UNIFIED_PLATFORM_STATE,
      ...parsed,
      products: Array.isArray(parsed.products) ? parsed.products : [DEFAULT_WONDERA_PRODUCT],
      paymentLinks: Array.isArray(parsed.paymentLinks)
        ? parsed.paymentLinks
        : [DEFAULT_WONDERA_PAYMENT_LINK],
      creditOrders: Array.isArray(parsed.creditOrders) ? parsed.creditOrders : [],
    };

    if (!localStorage.getItem(WONDERA_SEED_KEY)) {
      if (!merged.products.some((p) => p.id === DEFAULT_WONDERA_PRODUCT.id)) {
        merged.products = [DEFAULT_WONDERA_PRODUCT, ...merged.products];
      }
      if (!merged.paymentLinks.some((l) => l.id === DEFAULT_WONDERA_PAYMENT_LINK.id)) {
        merged.paymentLinks = [DEFAULT_WONDERA_PAYMENT_LINK, ...merged.paymentLinks];
      }
      localStorage.setItem(WONDERA_SEED_KEY, '1');
      localStorage.setItem(UNIFIED_STORAGE_KEY, JSON.stringify(merged));
    }

    if (!localStorage.getItem(BOA_TREASURY_SEED_KEY)) {
      const existingFc = Array.isArray(merged.fcAccounts) ? merged.fcAccounts : [];
      if (!existingFc.some((a) => a.id === DEFAULT_BOA_FC_ACCOUNT.id)) {
        merged.fcAccounts = [DEFAULT_BOA_FC_ACCOUNT, ...existingFc];
      }
      localStorage.setItem(BOA_TREASURY_SEED_KEY, '1');
      localStorage.setItem(UNIFIED_STORAGE_KEY, JSON.stringify(merged));
    }

    return merged;
  } catch {
    return DEFAULT_UNIFIED_PLATFORM_STATE;
  }
}

export function saveUnifiedPlatformState(next: UnifiedPlatformState): void {
  try {
    localStorage.setItem(UNIFIED_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(UNIFIED_SYNC_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetUnifiedPlatformState(): UnifiedPlatformState {
  try {
    localStorage.removeItem(LEGACY_UNIFIED_STORAGE_KEY);
    localStorage.removeItem(UNIFIED_STORAGE_KEY);
    localStorage.removeItem(WONDERA_SEED_KEY);
    localStorage.removeItem(BOA_TREASURY_SEED_KEY);
    window.dispatchEvent(new CustomEvent(UNIFIED_SYNC_EVENT));
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_UNIFIED_PLATFORM_STATE;
}

export function exportRowsToCsv(fileName: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
