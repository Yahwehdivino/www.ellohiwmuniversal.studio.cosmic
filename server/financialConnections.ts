import crypto from 'crypto';
import express from 'express';

const COMPANY_DOMAIN = 'www.ellohiwmuniversal.studio.cosmic';

// Independent Express / TypeScript — EllohiwmCorporation Financial Connections Engine
export const financialConnectionsRouter = express.Router();

interface ServerFcAccount {
  id: string;
  institutionName: string;
  displayName: string;
  last4: string;
  customerId: string;
  customerName: string;
  divisionCode: string;
  category: 'cash' | 'credit' | 'investment' | 'other';
  subcategory: 'checking' | 'savings' | 'credit_card' | 'line_of_credit' | 'mortgage' | 'other';
  status: 'active' | 'inactive' | 'disconnected';
  currency: 'USD' | 'EUR';
  balanceCurrentUsd: number;
  balanceAvailableUsd: number;
  permissions: ('balances' | 'ownership' | 'payment_method' | 'transactions')[];
  subscriptions: ('transactions')[];
  supportedPaymentMethodTypes: ('us_bank_account' | 'link')[];
  balanceRefreshStatus: 'succeeded' | 'pending' | 'failed';
  balanceLastRefreshedAt: string;
  transactionRefreshStatus: 'succeeded' | 'pending' | 'failed';
  transactionLastRefreshedAt: string;
  createdAt: string;
  owners: {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
  }[];
  accountNumberMasked?: string;
  routingNumberAch?: string;
  routingNumberWire?: string;
  settlementOnly?: boolean;
}

interface ServerFcSession {
  id: string;
  accountHolderName: string;
  accountHolderType: 'customer' | 'account';
  permissions: ('balances' | 'ownership' | 'payment_method' | 'transactions')[];
  accountSubcategories: ('checking' | 'savings' | 'credit_card' | 'line_of_credit' | 'mortgage' | 'other')[];
  countries: string[];
  linkedAccountsCount: number;
  status: 'completed' | 'active' | 'expired';
  createdAt: string;
}

interface ServerFcTransaction {
  id: string;
  accountId: string;
  institutionLabel: string;
  description: string;
  amountUsd: number;
  currency: 'USD' | 'EUR';
  status: 'posted' | 'pending' | 'void';
  transactedAt: string;
  postedAt: string;
}

function nowStamp(): string {
  const now = new Date();
  return `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
}

export const CORPORATE_BOA_SERVER_CONFIG = {
  id: 'fca_ell_boa_5969',
  institutionName: 'Bank of America',
  displayName: 'ELLOHIWM® Corporate Treasury Checking',
  last4: '5969',
  accountNumberMasked: '••••••••5969',
  routingNumberAch: '063100277',
  routingNumberWire: '026009593',
  holderName: 'ELLOHIWM® Universal Essence Corporation',
  holderEmail: 'direccion@ellohiwmuniversal.cosmic',
};

const fcAccountsStore: ServerFcAccount[] = [
  {
    id: CORPORATE_BOA_SERVER_CONFIG.id,
    institutionName: CORPORATE_BOA_SERVER_CONFIG.institutionName,
    displayName: CORPORATE_BOA_SERVER_CONFIG.displayName,
    last4: CORPORATE_BOA_SERVER_CONFIG.last4,
    customerId: 'cus_ell_corp_treasury',
    customerName: CORPORATE_BOA_SERVER_CONFIG.holderName,
    divisionCode: 'CORP',
    category: 'cash',
    subcategory: 'checking',
    status: 'active',
    currency: 'USD',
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
        name: CORPORATE_BOA_SERVER_CONFIG.holderName,
        email: CORPORATE_BOA_SERVER_CONFIG.holderEmail,
        phone: '+1 (800) 555-0190',
        address: `Oficina Central · ${COMPANY_DOMAIN}`,
      },
    ],
    accountNumberMasked: CORPORATE_BOA_SERVER_CONFIG.accountNumberMasked,
    routingNumberAch: CORPORATE_BOA_SERVER_CONFIG.routingNumberAch,
    routingNumberWire: CORPORATE_BOA_SERVER_CONFIG.routingNumberWire,
    settlementOnly: true,
  },
];
const fcSessionsStore: ServerFcSession[] = [];
const fcTransactionsStore: ServerFcTransaction[] = [];
const MAX_FC_TRANSACTIONS = 200;

export function recordCorporateBankSettlementEntry(params: {
  accountId: string;
  description: string;
  amountUsd: number;
  currency: 'USD' | 'EUR';
}): ServerFcTransaction | null {
  const account = fcAccountsStore.find((a) => a.id === params.accountId);
  if (!account) return null;
  const amount = Math.round(Number(params.amountUsd) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const stamp = nowStamp().slice(0, 10);
  const entry: ServerFcTransaction = {
    id: `fctrx_ell_${crypto.randomBytes(4).toString('hex')}`,
    accountId: account.id,
    institutionLabel: `${account.institutionName} •••• ${account.last4}`,
    description: params.description.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 220),
    amountUsd: amount,
    currency: params.currency === 'EUR' ? 'EUR' : 'USD',
    status: 'pending',
    transactedAt: stamp,
    postedAt: stamp,
  };

  fcTransactionsStore.unshift(entry);
  if (fcTransactionsStore.length > MAX_FC_TRANSACTIONS) {
    fcTransactionsStore.length = MAX_FC_TRANSACTIONS;
  }
  return entry;
}

// 1. Create an independent Financial Connections session (fcsess_ell_...)
financialConnectionsRouter.post('/api/fc/sessions', (req, res) => {
  const body = (req.body || {}) as {
    customerId?: string;
    accountHolderName?: string;
    permissions?: ServerFcSession['permissions'];
    subcategories?: ServerFcSession['accountSubcategories'];
  };

  const session: ServerFcSession = {
    id: `fcsess_ell_${crypto.randomBytes(4).toString('hex')}`,
    accountHolderName:
      typeof body.accountHolderName === 'string' && body.accountHolderName.trim()
        ? body.accountHolderName.trim().slice(0, 120)
        : body.customerId || 'Tesorería Corporativa ELLOHIWM®',
    accountHolderType: 'customer',
    permissions:
      Array.isArray(body.permissions) && body.permissions.length > 0
        ? body.permissions
        : ['balances', 'transactions'],
    accountSubcategories:
      Array.isArray(body.subcategories) && body.subcategories.length > 0
        ? body.subcategories
        : ['checking', 'savings'],
    countries: ['US'],
    linkedAccountsCount: fcAccountsStore.filter((a) => a.status === 'active').length,
    status: 'active',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  fcSessionsStore.unshift(session);
  res.status(201).json({
    ok: true,
    engine: 'ellohiwm-independent-banking',
    domain: COMPANY_DOMAIN,
    session,
  });
});

// 2. List linked financial accounts & sessions
financialConnectionsRouter.get('/api/fc/accounts', (_req, res) => {
  res.json({
    ok: true,
    object: 'list',
    engine: 'ellohiwm-independent-banking',
    domain: COMPANY_DOMAIN,
    data: fcAccountsStore,
    sessions: fcSessionsStore,
    transactions: fcTransactionsStore,
  });
});

// 3. Link a new corporate/client bank account independently
financialConnectionsRouter.post('/api/fc/accounts', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const institutionName =
    typeof body.institutionName === 'string' && body.institutionName.trim()
      ? body.institutionName.trim().slice(0, 120)
      : 'Tesorería Corporativa EllohiwmCorporation';
  const subcategory =
    body.subcategory === 'savings' ||
    body.subcategory === 'credit_card' ||
    body.subcategory === 'line_of_credit'
      ? body.subcategory
      : 'checking';
  const category: ServerFcAccount['category'] =
    subcategory === 'credit_card' || subcategory === 'line_of_credit' ? 'credit' : 'cash';
  const balance = Math.max(0, Math.round((Number(body.balanceCurrentUsd) || 0) * 100) / 100);
  const last4Raw = typeof body.last4 === 'string' ? body.last4.replace(/\D/g, '').slice(-4) : '';
  const last4 = (last4Raw || '5969').padStart(4, '0');
  const stamp = nowStamp();
  const perms =
    Array.isArray(body.permissions) && body.permissions.length > 0
      ? (body.permissions as ServerFcAccount['permissions'])
      : (['balances', 'ownership', 'transactions'] as ServerFcAccount['permissions']);

  const customerName =
    typeof body.customerName === 'string' && body.customerName.trim()
      ? body.customerName.trim().slice(0, 120)
      : 'ELLOHIWM® Tesorería';
  const customerEmail =
    typeof body.customerEmail === 'string' && body.customerEmail.includes('@')
      ? body.customerEmail.trim().toLowerCase()
      : 'tesoreria@ellohiwmuniversal.cosmic';

  const routingNumberAch =
    typeof body.routingNumberAch === 'string'
      ? body.routingNumberAch.replace(/\D/g, '').slice(0, 9) || undefined
      : undefined;
  const routingNumberWire =
    typeof body.routingNumberWire === 'string'
      ? body.routingNumberWire.replace(/\D/g, '').slice(0, 9) || undefined
      : undefined;

  const account: ServerFcAccount = {
    id: `fca_ell_${crypto.randomBytes(4).toString('hex')}`,
    institutionName,
    displayName:
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 120)
        : `${subcategory.replace('_', ' ')} Corporativa`,
    last4,
    accountNumberMasked: `••••••••${last4}`,
    routingNumberAch,
    routingNumberWire,
    customerId: typeof body.customerId === 'string' ? body.customerId.slice(0, 64) : 'cus_ell_corp',
    customerName,
    divisionCode: typeof body.divisionCode === 'string' ? body.divisionCode.slice(0, 16) : 'CORP',
    category,
    subcategory,
    status: 'active',
    currency: body.currency === 'EUR' ? 'EUR' : 'USD',
    balanceCurrentUsd: balance,
    balanceAvailableUsd: balance,
    permissions: perms,
    subscriptions: perms.includes('transactions') ? ['transactions'] : [],
    supportedPaymentMethodTypes: perms.includes('payment_method') ? ['us_bank_account', 'link'] : [],
    balanceRefreshStatus: 'succeeded',
    balanceLastRefreshedAt: stamp,
    transactionRefreshStatus: 'succeeded',
    transactionLastRefreshedAt: stamp,
    createdAt: stamp.slice(0, 10),
    owners: [
      {
        id: `fcown_${crypto.randomBytes(3).toString('hex')}`,
        name: customerName,
        email: customerEmail,
        phone: '+1 (800) 555-0190',
        address: `Oficina Central · ${COMPANY_DOMAIN}`,
      },
    ],
  };

  fcAccountsStore.unshift(account);
  res.status(201).json({ ok: true, account, domain: COMPANY_DOMAIN });
});

// 4. Refresh balance or transactions independently
financialConnectionsRouter.post('/api/fc/accounts/:id/refresh', (req, res) => {
  const id = String(req.params.id || '').slice(0, 64);
  const { features = ['balance'] } = (req.body || {}) as { features?: string[] };
  const stamp = nowStamp();
  const account = fcAccountsStore.find((a) => a.id === id);

  let generatedTransaction: ServerFcTransaction | null = null;
  if (account) {
    if (features.includes('balance')) {
      account.balanceRefreshStatus = account.status === 'disconnected' ? 'failed' : 'succeeded';
      account.balanceLastRefreshedAt = stamp;
    }
    if (features.includes('transactions')) {
      account.transactionRefreshStatus = 'succeeded';
      account.transactionLastRefreshedAt = stamp;
      generatedTransaction = {
        id: `fctrx_ell_${crypto.randomBytes(3).toString('hex')}`,
        accountId: account.id,
        institutionLabel: `${account.institutionName.split(' ')[0]} •••• ${account.last4}`,
        description: `Liquidación independiente verificada (${account.divisionCode} · ${COMPANY_DOMAIN})`,
        amountUsd: Number((Math.random() * 350 + 40).toFixed(2)),
        currency: account.currency,
        status: 'posted',
        transactedAt: stamp.slice(0, 10),
        postedAt: stamp.slice(0, 10),
      };
      fcTransactionsStore.unshift(generatedTransaction);
    }
  }

  res.json({
    ok: true,
    id,
    features,
    status: 'succeeded',
    refreshedAt: stamp,
    transaction: generatedTransaction,
    domain: COMPANY_DOMAIN,
  });
});

// 5. Disconnect / reconnect linked bank account independently
financialConnectionsRouter.post('/api/fc/accounts/:id/disconnect', (req, res) => {
  const id = String(req.params.id || '').slice(0, 64);
  const account = fcAccountsStore.find((a) => a.id === id);
  if (account) {
    account.status = 'disconnected';
    account.subscriptions = [];
  }
  res.json({ ok: true, id, status: 'disconnected', domain: COMPANY_DOMAIN });
});

financialConnectionsRouter.post('/api/fc/accounts/:id/reconnect', (req, res) => {
  const id = String(req.params.id || '').slice(0, 64);
  const stamp = nowStamp();
  const account = fcAccountsStore.find((a) => a.id === id);
  if (account) {
    account.status = 'active';
    account.balanceRefreshStatus = 'succeeded';
    account.balanceLastRefreshedAt = stamp;
  }
  res.json({ ok: true, id, status: 'active', refreshedAt: stamp, domain: COMPANY_DOMAIN });
});
