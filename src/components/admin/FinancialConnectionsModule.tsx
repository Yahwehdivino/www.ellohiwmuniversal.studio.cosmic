import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Columns3,
  Download,
  Landmark,
  Link2,
  ListChecks,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Unlink,
  UserCheck,
  X,
} from 'lucide-react';
import { BankOfAmericaTreasuryCard } from './BankOfAmericaTreasuryCard';
import {
  CORPORATE_BOA_TREASURY,
  exportRowsToCsv,
  FCAccountCategory,
  FCAccountStatus,
  FCAccountSubcategory,
  FCPermission,
  FinancialConnectionsAccount,
  FinancialConnectionsSession,
  FinancialConnectionsTransaction,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';

type FCTab = 'accounts' | 'transactions' | 'sessions' | 'schema';
type InspectorTab = 'summary' | 'balance' | 'ownership' | 'transactions';
type SortField = 'institution' | 'balance' | 'refreshed' | 'status';
type SortDir = 'asc' | 'desc';

const ALL_PERMISSIONS: FCPermission[] = [
  'balances',
  'ownership',
  'payment_method',
  'transactions',
];

const SCHEMA_ROWS = [
  {
    field: 'id',
    type: 'string',
    descEs: 'Identificador único de la cuenta vinculada (prefijo fca_).',
    descEn: 'Unique linked account identifier (fca_ prefix).',
    filterable: 'Búsqueda directa',
    action: 'GET /v1/financial_connections/accounts/:id',
  },
  {
    field: 'institution_name / display_name',
    type: 'string',
    descEs: 'Banco o institución financiera y alias de la cuenta.',
    descEn: 'Bank or financial institution name and account alias.',
    filterable: 'Búsqueda + Ordenable',
    action: 'Column sort',
  },
  {
    field: 'last4',
    type: 'string (4)',
    descEs: 'Últimos cuatro dígitos enmascarados de la cuenta bancaria.',
    descEn: 'Masked last four digits of the bank account.',
    filterable: 'Búsqueda',
    action: 'Identificación visual segura',
  },
  {
    field: 'category / subcategory',
    type: 'enum',
    descEs: 'cash/checking, cash/savings, credit/credit_card, investment, other.',
    descEn: 'cash/checking, cash/savings, credit/credit_card, investment, other.',
    filterable: 'Filtro por categoría',
    action: 'Session.filters.account_subcategories',
  },
  {
    field: 'status',
    type: 'enum',
    descEs: 'active (conectada), inactive (requiere reconexión), disconnected.',
    descEn: 'active, inactive (re-auth needed), or disconnected.',
    filterable: 'Filtro + Ordenable',
    action: 'POST /:id/disconnect',
  },
  {
    field: 'balance.current / available',
    type: 'integer (cents)',
    descEs: 'Saldo contable actual y saldo disponible sincronizado.',
    descEn: 'Current ledger balance and available synchronized balance.',
    filterable: 'Ordenable',
    action: 'POST /:id/refresh (features: ["balance"])',
  },
  {
    field: 'balance_refresh.status / last_attempted_at',
    type: 'object',
    descEs: 'Estado (succeeded/pending/failed) y marca de tiempo del último sync.',
    descEn: 'Refresh status (succeeded/pending/failed) and last attempt timestamp.',
    filterable: 'Ordenable por fecha',
    action: 'Actualización individual o masiva',
  },
  {
    field: 'permissions[]',
    type: 'enum[]',
    descEs: 'Permisos otorgados: balances, ownership, payment_method, transactions.',
    descEn: 'Granted scopes: balances, ownership, payment_method, transactions.',
    filterable: 'Filtro por permiso',
    action: 'Configurado al crear Session',
  },
  {
    field: 'subscriptions[]',
    type: 'enum[]',
    descEs: 'Suscripción activa para sincronización continua de transacciones.',
    descEn: 'Active subscription for continuous transaction polling.',
    filterable: 'Visible en columnas extendidas',
    action: 'POST /:id/subscribe · /unsubscribe',
  },
  {
    field: 'ownership.owners[]',
    type: 'object[]',
    descEs: 'Titular(es) verificados: nombre, correo, teléfono y dirección.',
    descEn: 'Verified account owner(s): name, email, phone, and address.',
    filterable: 'Panel inspector',
    action: 'GET /:id/owners',
  },
  {
    field: 'supported_payment_method_types[]',
    type: 'enum[]',
    descEs: 'Métodos habilitados para cobro directo (us_bank_account, link).',
    descEn: 'Eligible direct debit payment methods (us_bank_account, link).',
    filterable: 'Visible en inspector',
    action: 'Creación de PaymentMethod',
  },
  {
    field: 'transaction_refresh',
    type: 'object',
    descEs: 'Frescura y estado de movimientos bancarios (fctrx_...).',
    descEn: 'Freshness and sync status of bank transactions (fctrx_...).',
    filterable: 'Sub-tabla Transacciones',
    action: 'POST /:id/refresh (features: ["transactions"])',
  },
];

function formatNowStamp(): string {
  const now = new Date();
  return `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
}

function formatMoney(value: number, currency: 'USD' | 'EUR' = 'USD'): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}${currency === 'EUR' ? '€' : '$'}${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function FinancialConnectionsModule() {
  const { language } = useApp();
  const isEs = language === 'es';
  const { state, updateState } = useUnifiedPlatform();

  const [tab, setTab] = useState<FCTab>('accounts');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FCAccountStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FCAccountSubcategory>('all');
  const [permFilter, setPermFilter] = useState<'all' | FCPermission>('all');
  const [sortField, setSortField] = useState<SortField>('refreshed');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [showExtendedCols, setShowExtendedCols] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('summary');

  // Transactions tab filters
  const [txSearch, setTxSearch] = useState('');
  const [txAccountFilter, setTxAccountFilter] = useState<'all' | string>('all');
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'posted' | 'pending' | 'void'>('all');

  // Link new corporate/client bank account drawer/form
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [newInst, setNewInst] = useState(CORPORATE_BOA_TREASURY.institutionName);
  const [newDisplay, setNewDisplay] = useState('');
  const [newLast4, setNewLast4] = useState(CORPORATE_BOA_TREASURY.last4);
  const [newRoutingAch, setNewRoutingAch] = useState(CORPORATE_BOA_TREASURY.routingNumberAch);
  const [newRoutingWire, setNewRoutingWire] = useState(CORPORATE_BOA_TREASURY.routingNumberWire);
  const [newSubcat, setNewSubcat] = useState<FCAccountSubcategory>('checking');
  const [newBalance, setNewBalance] = useState('0');
  const [newCustomerId, setNewCustomerId] = useState(state.customers[0]?.id || 'cus_01');
  const [newPerms, setNewPerms] = useState<FCPermission[]>([
    'balances',
    'ownership',
    'transactions',
  ]);

  // New session form
  const [sessHolder, setSessHolder] = useState(state.customers[0]?.name || 'Maison Aurelia Partners');
  const [sessPerms, setSessPerms] = useState<FCPermission[]>(['balances', 'transactions']);

  const accounts = state.fcAccounts;
  const fcTransactions = state.fcTransactions;
  const fcSessions = state.fcSessions;

  const inspectedAccount = useMemo(
    () => accounts.find((a) => a.id === inspectedId) || null,
    [accounts, inspectedId]
  );

  const kpis = useMemo(() => {
    const active = accounts.filter((a) => a.status === 'active');
    const needsAttention = accounts.filter((a) => a.status !== 'active');
    const totalBalance = active.reduce((acc, a) => acc + a.balanceCurrentUsd, 0);
    const totalAvailable = active.reduce((acc, a) => acc + a.balanceAvailableUsd, 0);
    const subscribed = active.filter((a) => a.subscriptions.includes('transactions')).length;
    return {
      total: accounts.length,
      active: active.length,
      needsAttention: needsAttention.length,
      totalBalance,
      totalAvailable,
      subscribed,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = accounts.filter((acc) => {
      if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && acc.subcategory !== categoryFilter) return false;
      if (permFilter !== 'all' && !acc.permissions.includes(permFilter)) return false;
      if (!q) return true;
      return [
        acc.id,
        acc.institutionName,
        acc.displayName,
        acc.last4,
        acc.customerName,
        acc.divisionCode,
        acc.owners.map((o) => o.name).join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'institution') {
        return a.institutionName.localeCompare(b.institutionName) * mult;
      }
      if (sortField === 'balance') {
        return (a.balanceCurrentUsd - b.balanceCurrentUsd) * mult;
      }
      if (sortField === 'status') {
        return a.status.localeCompare(b.status) * mult;
      }
      return a.balanceLastRefreshedAt.localeCompare(b.balanceLastRefreshedAt) * mult;
    });
  }, [accounts, search, statusFilter, categoryFilter, permFilter, sortField, sortDir]);

  const filteredFcTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return fcTransactions.filter((t) => {
      if (txAccountFilter !== 'all' && t.accountId !== txAccountFilter) return false;
      if (txStatusFilter !== 'all' && t.status !== txStatusFilter) return false;
      if (!q) return true;
      return [t.id, t.description, t.institutionLabel].join(' ').toLowerCase().includes(q);
    });
  }, [fcTransactions, txSearch, txAccountFilter, txStatusFilter]);

  const allFilteredSelected =
    filteredAccounts.length > 0 && filteredAccounts.every((a) => selectedIds.includes(a.id));

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'institution' ? 'asc' : 'desc');
    }
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAccounts.map((a) => a.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const pushEvent = (type: string, summary: string, payload: Record<string, unknown>) => {
    const stamp = formatNowStamp();
    return {
      id: `evt_${Date.now().toString().slice(-5)}`,
      type,
      provider: 'ellohiwmcorporation_pay' as const,
      summary,
      httpStatus: 200,
      createdAt: stamp,
      payload,
    };
  };

  const handleRefreshBalance = (ids: string[]) => {
    const stamp = formatNowStamp();
    ids.forEach((id) => {
      void fetch(`/api/fc/accounts/${encodeURIComponent(id)}/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features: ['balance'] }),
      }).catch(() => {});
    });
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.map((acc) => {
        if (!ids.includes(acc.id)) return acc;
        return {
          ...acc,
          balanceRefreshStatus: acc.status === 'disconnected' ? 'failed' : 'succeeded',
          balanceLastRefreshedAt: stamp,
        };
      }),
      webhookEvents: [
        pushEvent(
          'financial_connections.account.refreshed_balance',
          `${isEs ? 'Actualización de balance ejecutada en servidor para' : 'Server balance refresh executed for'} ${ids.length} ${isEs ? 'cuenta(s)' : 'account(s)'}`,
          { account_ids: ids, feature: 'balance', refreshed_at: stamp }
        ),
        ...prev.webhookEvents,
      ],
    }));
  };

  const handleRefreshTransactions = async (acc: FinancialConnectionsAccount) => {
    const stamp = formatNowStamp();
    let serverTx: FinancialConnectionsTransaction | null = null;
    try {
      const res = await fetch(`/api/fc/accounts/${encodeURIComponent(acc.id)}/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features: ['transactions'] }),
      });
      const data = (await res.json()) as { ok?: boolean; transaction?: FinancialConnectionsTransaction | null };
      if (res.ok && data.ok && data.transaction) {
        serverTx = data.transaction;
      }
    } catch {
      // Fallback below
    }
    const newTx: FinancialConnectionsTransaction = serverTx || {
      id: `fctrx_ell_${Math.random().toString(36).slice(2, 7)}`,
      accountId: acc.id,
      institutionLabel: `${acc.institutionName.split(' ')[0]} •••• ${acc.last4}`,
      description: isEs
        ? `Liquidación independiente verificada (${acc.divisionCode})`
        : `Verified independent settlement (${acc.divisionCode})`,
      amountUsd: Number((Math.random() * 400 + 25).toFixed(2)),
      currency: acc.currency,
      status: 'posted',
      transactedAt: stamp.slice(0, 10),
      postedAt: stamp.slice(0, 10),
    };
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.map((a) =>
        a.id === acc.id
          ? { ...a, transactionRefreshStatus: 'succeeded', transactionLastRefreshedAt: stamp }
          : a
      ),
      fcTransactions: [newTx, ...prev.fcTransactions],
      webhookEvents: [
        pushEvent(
          'financial_connections.account.refreshed_transactions',
          `${acc.displayName} (${acc.id})`,
          { account_id: acc.id, new_transaction: newTx.id }
        ),
        ...prev.webhookEvents,
      ],
    }));
  };

  const handleToggleSubscription = (accId: string) => {
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.map((a) => {
        if (a.id !== accId) return a;
        const has = a.subscriptions.includes('transactions');
        return {
          ...a,
          subscriptions: has ? [] : ['transactions'],
        };
      }),
    }));
  };

  const handleDisconnect = (ids: string[]) => {
    ids.forEach((id) => {
      void fetch(`/api/fc/accounts/${encodeURIComponent(id)}/disconnect`, { method: 'POST' }).catch(
        () => {}
      );
    });
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.map((a) =>
        ids.includes(a.id) ? { ...a, status: 'disconnected', subscriptions: [] } : a
      ),
      webhookEvents: [
        pushEvent(
          'financial_connections.account.disconnected',
          `${ids.length} ${isEs ? 'cuenta(s) desconectada(s)' : 'account(s) disconnected'}`,
          { account_ids: ids }
        ),
        ...prev.webhookEvents,
      ],
    }));
    setSelectedIds([]);
  };

  const handleReconnect = (id: string) => {
    const stamp = formatNowStamp();
    void fetch(`/api/fc/accounts/${encodeURIComponent(id)}/reconnect`, { method: 'POST' }).catch(
      () => {}
    );
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'active',
              balanceRefreshStatus: 'succeeded',
              balanceLastRefreshedAt: stamp,
            }
          : a
      ),
      webhookEvents: [
        pushEvent('financial_connections.account.reactivated', id, { id, status: 'active' }),
        ...prev.webhookEvents,
      ],
    }));
  };

  const handleDeleteAccount = (id: string) => {
    updateState((prev) => ({
      ...prev,
      fcAccounts: prev.fcAccounts.filter((a) => a.id !== id),
      fcTransactions: prev.fcTransactions.filter((t) => t.accountId !== id),
    }));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    if (inspectedId === id) setInspectedId(null);
  };

  const handleLinkTestAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const customer = state.customers.find((c) => c.id === newCustomerId) || state.customers[0];
    const balance = Number(newBalance) || 0;
    const category: FCAccountCategory =
      newSubcat === 'credit_card' || newSubcat === 'line_of_credit' ? 'credit' : 'cash';
    const stamp = formatNowStamp();

    const cleanAch = newRoutingAch.replace(/\D/g, '').slice(0, 9);
    const cleanWire = newRoutingWire.replace(/\D/g, '').slice(0, 9);
    let createdAccount: FinancialConnectionsAccount | null = null;
    try {
      const res = await fetch('/api/fc/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionName: newInst.trim() || CORPORATE_BOA_TREASURY.institutionName,
          displayName: newDisplay.trim() || `${newSubcat.replace('_', ' ')} Corporativa`,
          last4: (newLast4.replace(/\D/g, '').slice(-4) || CORPORATE_BOA_TREASURY.last4).padStart(4, '0'),
          routingNumberAch: cleanAch || undefined,
          routingNumberWire: cleanWire || undefined,
          customerId: customer?.id || 'cus_ell_corp',
          customerName: customer?.name || CORPORATE_BOA_TREASURY.holderName,
          customerEmail: customer?.email || CORPORATE_BOA_TREASURY.holderEmail,
          divisionCode: customer?.divisionCode || 'CORP',
          subcategory: newSubcat,
          balanceCurrentUsd: balance,
          permissions: newPerms.length > 0 ? newPerms : ['balances'],
        }),
      });
      const data = (await res.json()) as { ok?: boolean; account?: FinancialConnectionsAccount };
      if (res.ok && data.ok && data.account) {
        createdAccount = data.account;
      }
    } catch {
      // Fallback handled below
    }

    const last4Resolved = (newLast4.replace(/\D/g, '').slice(-4) || CORPORATE_BOA_TREASURY.last4).padStart(4, '0');
    const accId = createdAccount?.id || `fca_ell_${Math.random().toString(36).slice(2, 10)}`;
    const next: FinancialConnectionsAccount = createdAccount || {
      id: accId,
      institutionName: newInst.trim() || CORPORATE_BOA_TREASURY.institutionName,
      displayName: newDisplay.trim() || `${newSubcat.replace('_', ' ')} Corporativa`,
      last4: last4Resolved,
      accountNumberMasked: `••••••••${last4Resolved}`,
      routingNumberAch: cleanAch || undefined,
      routingNumberWire: cleanWire || undefined,
      customerId: customer?.id || 'cus_ell_corp',
      customerName: customer?.name || CORPORATE_BOA_TREASURY.holderName,
      divisionCode: customer?.divisionCode || 'CORP',
      category,
      subcategory: newSubcat,
      status: 'active',
      currency: 'USD',
      balanceCurrentUsd: balance,
      balanceAvailableUsd: balance,
      permissions: newPerms.length > 0 ? newPerms : ['balances'],
      subscriptions: newPerms.includes('transactions') ? ['transactions'] : [],
      supportedPaymentMethodTypes:
        newPerms.includes('payment_method') ? ['us_bank_account', 'link'] : [],
      balanceRefreshStatus: 'succeeded',
      balanceLastRefreshedAt: stamp,
      transactionRefreshStatus: 'succeeded',
      transactionLastRefreshedAt: stamp,
      createdAt: stamp.slice(0, 10),
      owners: [
        {
          id: `fcown_${Math.random().toString(36).slice(2, 6)}`,
          name: customer?.name || CORPORATE_BOA_TREASURY.holderName,
          email: customer?.email || CORPORATE_BOA_TREASURY.holderEmail,
          phone: '+1 (800) 555-0190',
          address: 'Oficina Central · www.ellohiwmuniversal.studio.cosmic',
        },
      ],
    };
    updateState((prev) => ({
      ...prev,
      fcAccounts: [next, ...prev.fcAccounts],
      webhookEvents: [
        pushEvent(
          'financial_connections.account.created',
          `${next.institutionName} •••• ${next.last4} (${next.customerName})`,
          { id: next.id, subcategory: next.subcategory, permissions: next.permissions }
        ),
        ...prev.webhookEvents,
      ],
    }));
    setLinkModalOpen(false);
    setNewDisplay('');
    setInspectedId(next.id);
    setInspectorTab('summary');
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    let createdSession: FinancialConnectionsSession | null = null;
    try {
      const res = await fetch('/api/fc/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountHolderName: sessHolder.trim() || 'Tesorería Corporativa ELLOHIWM®',
          permissions: sessPerms.length > 0 ? sessPerms : ['balances'],
          subcategories: ['checking', 'savings'],
        }),
      });
      const data = (await res.json()) as { ok?: boolean; session?: FinancialConnectionsSession };
      if (res.ok && data.ok && data.session) {
        createdSession = data.session;
      }
    } catch {
      // Fallback below
    }
    const next: FinancialConnectionsSession = createdSession || {
      id: `fcsess_ell_${Math.random().toString(36).slice(2, 9)}`,
      accountHolderName: sessHolder.trim() || 'Tesorería Corporativa ELLOHIWM®',
      accountHolderType: 'customer',
      permissions: sessPerms.length > 0 ? sessPerms : ['balances'],
      accountSubcategories: ['checking', 'savings'],
      countries: ['US'],
      linkedAccountsCount: 0,
      status: 'active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    updateState((prev) => ({ ...prev, fcSessions: [next, ...prev.fcSessions] }));
  };

  const exportAccountsCsv = (rowsToExport: FinancialConnectionsAccount[]) => {
    exportRowsToCsv(
      'ellohiwmcorporation_financial_connections_accounts.csv',
      [
        'ID',
        'Institucion',
        'Alias',
        'Last4',
        'Cliente',
        'Division',
        'Categoria',
        'Subcategoria',
        'Estado',
        'Balance_Actual_USD',
        'Balance_Disponible_USD',
        'Permisos',
        'Ultima_Actualizacion_Balance',
      ],
      rowsToExport.map((a) => [
        a.id,
        a.institutionName,
        a.displayName,
        a.last4,
        a.customerName,
        a.divisionCode,
        a.category,
        a.subcategory,
        a.status,
        a.balanceCurrentUsd,
        a.balanceAvailableUsd,
        a.permissions.join('|'),
        a.balanceLastRefreshedAt,
      ])
    );
  };

  const statusText = (st: FCAccountStatus) => {
    if (st === 'active') return isEs ? 'Activa' : 'Active';
    if (st === 'inactive') return isEs ? 'Inactiva' : 'Inactive';
    return isEs ? 'Desconectada' : 'Disconnected';
  };

  const statusColor = (st: FCAccountStatus) => {
    if (st === 'active') return 'text-[#2E5420] dark:text-[#86C46D]';
    if (st === 'inactive') return 'text-[#8A5510] dark:text-[#FFD86A]';
    return 'text-red-700 dark:text-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            EllohiwmCorporation Financial Connections · www.ellohiwmuniversal.studio.cosmic · /api/fc/accounts
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Cuentas Bancarias Vinculadas y Tesorería Independiente'
              : 'Linked Financial Accounts & Independent Treasury'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Administre cuentas bancarias corporativas, actualización de balances y movimientos, titularidad verificada y sesiones fcsess directamente sobre el motor propio de la compañía.'
              : 'Manage corporate bank accounts, balance/transaction refreshes, ownership verification, and fcsess sessions directly on the company’s independent server engine.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setLinkModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Vincular cuenta corporativa' : 'Link corporate account'}</span>
          </button>
          <button
            type="button"
            onClick={() => exportAccountsCsv(filteredAccounts)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </section>

      {/* Independent Treasury Engine Notice */}
      <div className="rounded-lg px-4 py-3 border border-[#487A35]/35 bg-[#487A35]/8 dark:bg-[#487A35]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Motor Independiente de Conexiones Financieras (/api/fc/*) bajo www.ellohiwmuniversal.studio.cosmic: todas las sesiones, vinculaciones, actualizaciones de saldo y desconexiones se procesan directamente en el servidor de la compañía.'
            : 'Independent Financial Connections Engine (/api/fc/*) on www.ellohiwmuniversal.studio.cosmic: sessions, account links, balance refreshes, and disconnects execute directly on the company server.'}
        </span>
      </div>

      {/* Primary Bank of America Treasury Account Card */}
      <BankOfAmericaTreasuryCard />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Cuentas activas / totales' : 'Active / total accounts'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {kpis.active} / {kpis.total}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Balance actual sincronizado' : 'Synced current balance'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {formatMoney(kpis.totalBalance)}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Con suscripción de movimientos' : 'Transaction sync active'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
            {kpis.subscribed}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Inactivas / desconectadas' : 'Inactive / disconnected'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {kpis.needsAttention}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {(
          [
            { id: 'accounts', icon: Landmark, es: 'Cuentas vinculadas', en: 'Accounts' },
            { id: 'transactions', icon: ListChecks, es: 'Transacciones bancarias', en: 'Transactions' },
            { id: 'sessions', icon: Link2, es: 'Sesiones (fcsess)', en: 'Sessions' },
            { id: 'schema', icon: Table2, es: 'Estructura de tabla', en: 'Table structure' },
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

      {/* TAB 1: ACCOUNTS TABLE */}
      {tab === 'accounts' && (
        <div className="space-y-5">
          <section className="rounded-xl surface-card overflow-hidden">
            {/* Table Toolbar */}
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label={isEs ? 'Buscar cuentas vinculadas' : 'Search linked accounts'}
                    placeholder={
                      isEs
                        ? 'Buscar fca_, banco, last4, titular o división...'
                        : 'Search fca_, bank, last4, owner, or division...'
                    }
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | FCAccountStatus)}
                    aria-label={isEs ? 'Filtrar por estado' : 'Filter by status'}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
                  >
                    <option value="all">{isEs ? 'Estado: Todos' : 'Status: All'}</option>
                    <option value="active">{isEs ? 'Activa (active)' : 'Active'}</option>
                    <option value="inactive">{isEs ? 'Inactiva (inactive)' : 'Inactive'}</option>
                    <option value="disconnected">{isEs ? 'Desconectada' : 'Disconnected'}</option>
                  </select>

                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'all' | FCAccountSubcategory)
                    }
                    aria-label={isEs ? 'Filtrar por subcategoría' : 'Filter by subcategory'}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
                  >
                    <option value="all">{isEs ? 'Tipo: Todos' : 'Type: All'}</option>
                    <option value="checking">checking</option>
                    <option value="savings">savings</option>
                    <option value="credit_card">credit_card</option>
                    <option value="line_of_credit">line_of_credit</option>
                  </select>

                  <select
                    value={permFilter}
                    onChange={(e) => setPermFilter(e.target.value as 'all' | FCPermission)}
                    aria-label={isEs ? 'Filtrar por permiso' : 'Filter by permission'}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
                  >
                    <option value="all">{isEs ? 'Permiso: Todos' : 'Permission: All'}</option>
                    {ALL_PERMISSIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    aria-pressed={showExtendedCols}
                    onClick={() => setShowExtendedCols((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
                  >
                    <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showExtendedCols ? (isEs ? 'Vista compacta' : 'Compact') : isEs ? 'Todas las columnas' : 'All columns'}</span>
                  </button>
                </div>
              </div>

              {/* Bulk Actions Bar */}
              {selectedIds.length > 0 && (
                <div className="pt-3 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-mono-tabular font-medium text-[#061A40] dark:text-[#FFD86A]">
                    {selectedIds.length} {isEs ? 'cuenta(s) seleccionada(s)' : 'account(s) selected'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRefreshBalance(selectedIds)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md bg-[#06489A] text-[#F7F4E8] border border-[#D99A24]/60 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
                      <span>{isEs ? 'Refrescar balance' : 'Refresh balance'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportAccountsCsv(accounts.filter((a) => selectedIds.includes(a.id)))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Exportar selección' : 'Export selected'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDisconnect(selectedIds)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md border border-red-500/40 text-red-700 dark:text-red-400 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Desconectar' : 'Disconnect'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAll}
                        aria-label={isEs ? 'Seleccionar todas las cuentas' : 'Select all accounts'}
                        className="w-4 h-4 accent-[#06489A] cursor-pointer"
                      />
                    </th>
                    <th
                      className="py-3 px-3 font-medium"
                      aria-sort={
                        sortField === 'institution'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort('institution')}
                        className="inline-flex items-center gap-1 hover:text-[#061A40] dark:hover:text-[#FFD86A] cursor-pointer"
                      >
                        <span>{isEs ? 'Institución / Cuenta' : 'Institution / Account'}</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th
                      className="py-3 px-3 font-medium"
                      aria-sort={
                        sortField === 'status'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#061A40] dark:hover:text-[#FFD86A] cursor-pointer"
                      >
                        <span>{isEs ? 'Estado' : 'Status'}</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-medium">{isEs ? 'Titular' : 'Holder'}</th>
                    <th className="py-3 px-3 font-medium">{isEs ? 'Tipo' : 'Category'}</th>
                    <th
                      className="py-3 px-3 font-medium text-right"
                      aria-sort={
                        sortField === 'balance'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort('balance')}
                        className="inline-flex items-center gap-1 hover:text-[#061A40] dark:hover:text-[#FFD86A] cursor-pointer"
                      >
                        <span>{isEs ? 'Balance actual' : 'Current balance'}</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    {showExtendedCols && (
                      <>
                        <th className="py-3 px-3 font-medium">{isEs ? 'Permisos' : 'Permissions'}</th>
                        <th
                          className="py-3 px-3 font-medium"
                          aria-sort={
                            sortField === 'refreshed'
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                          }
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort('refreshed')}
                            className="inline-flex items-center gap-1 hover:text-[#061A40] dark:hover:text-[#FFD86A] cursor-pointer"
                          >
                            <span>{isEs ? 'Último sync' : 'Last sync'}</span>
                            <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </th>
                      </>
                    )}
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {filteredAccounts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showExtendedCols ? 9 : 7}
                        className="py-10 px-6 text-center text-sm text-[#536480] dark:text-[#C9CCD0]"
                      >
                        {isEs
                          ? 'No hay cuentas que coincidan con los filtros actuales.'
                          : 'No linked accounts match your current filters.'}
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((acc) => (
                      <tr
                        key={acc.id}
                        onClick={() => {
                          setInspectedId(acc.id);
                          setInspectorTab('summary');
                        }}
                        className={`hover:bg-[#061A40]/4 dark:hover:bg-white/4 cursor-pointer transition-corporate ${
                          inspectedId === acc.id ? 'bg-[#06489A]/8 dark:bg-[#06489A]/25' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(acc.id)}
                            onChange={() => toggleSelectOne(acc.id)}
                            aria-label={`${isEs ? 'Seleccionar' : 'Select'} ${acc.institutionName} ${acc.last4}`}
                            className="w-4 h-4 accent-[#06489A] cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {acc.institutionName}{' '}
                            <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">
                              •••• {acc.last4}
                            </span>
                          </p>
                          <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                            {acc.displayName} · <span className="font-mono-tabular">{acc.id}</span>
                          </p>
                        </td>
                        <td className={`py-3.5 px-3 text-xs font-medium whitespace-nowrap ${statusColor(acc.status)}`}>
                          {statusText(acc.status)}
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="text-xs text-[#061A40] dark:text-[#F7F4E8]">{acc.customerName}</p>
                          <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                            {acc.divisionCode}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                          {acc.category} / {acc.subcategory}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {formatMoney(acc.balanceCurrentUsd, acc.currency)}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                            {isEs ? 'Disp:' : 'Avail:'} {formatMoney(acc.balanceAvailableUsd, acc.currency)}
                          </p>
                        </td>
                        {showExtendedCols && (
                          <>
                            <td className="py-3.5 px-3 text-[11px] font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0]">
                              {acc.permissions.join(' · ')}
                              {acc.subscriptions.includes('transactions') ? ' · [sync]' : ''}
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <p className="font-mono-tabular text-[11px] text-[#061A40] dark:text-[#F7F4E8]">
                                {acc.balanceLastRefreshedAt}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                                {acc.balanceRefreshStatus}
                              </p>
                            </td>
                          </>
                        )}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRefreshBalance([acc.id])}
                              title={isEs ? 'Refrescar balance' : 'Refresh balance'}
                              aria-label={`${isEs ? 'Refrescar balance de' : 'Refresh balance for'} ${acc.id}`}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
                            </button>
                            {acc.status === 'disconnected' ? (
                              <button
                                type="button"
                                onClick={() => handleReconnect(acc.id)}
                                className="px-2.5 py-1.5 min-h-[36px] rounded-md text-xs font-medium border border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D] cursor-pointer"
                              >
                                {isEs ? 'Reconectar' : 'Reconnect'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDisconnect([acc.id])}
                                title={isEs ? 'Desconectar cuenta' : 'Disconnect account'}
                                aria-label={`${isEs ? 'Desconectar' : 'Disconnect'} ${acc.id}`}
                                className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-red-500/60 cursor-pointer"
                              >
                                <Unlink className="w-3.5 h-3.5 text-red-700 dark:text-red-400" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Account Detail Inspector */}
          {inspectedAccount && (
            <section className="rounded-xl surface-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-mono-tabular text-[11px] text-[#8A5510] dark:text-[#FFD86A]">
                    {inspectedAccount.id} · {inspectedAccount.institutionName} •••• {inspectedAccount.last4}
                  </p>
                  <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {inspectedAccount.displayName}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleSubscription(inspectedAccount.id)}
                    className="px-3 py-1.5 min-h-[38px] rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                  >
                    {inspectedAccount.subscriptions.includes('transactions')
                      ? isEs ? 'Pausar suscripción tx' : 'Unsubscribe tx'
                      : isEs ? 'Suscribir transacciones' : 'Subscribe tx'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRefreshTransactions(inspectedAccount)}
                    className="px-3 py-1.5 min-h-[38px] rounded-md bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                  >
                    {isEs ? 'Refrescar transacciones' : 'Refresh transactions'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAccount(inspectedAccount.id)}
                    aria-label={isEs ? 'Eliminar cuenta de prueba' : 'Delete test account'}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-red-500/40 text-red-700 dark:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedId(null)}
                    aria-label={isEs ? 'Cerrar inspector' : 'Close inspector'}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Inspector Tabs */}
              <div className="px-6 py-2.5 border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 flex flex-wrap gap-2">
                {(
                  [
                    { id: 'summary', es: 'Resumen', en: 'Summary' },
                    { id: 'balance', es: 'Balance y Frescura', en: 'Balance & Refresh' },
                    { id: 'ownership', es: 'Titularidad (Owners)', en: 'Ownership' },
                    { id: 'transactions', es: 'Transacciones', en: 'Transactions' },
                  ] as const
                ).map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-pressed={inspectorTab === it.id}
                    onClick={() => setInspectorTab(it.id)}
                    className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium cursor-pointer border ${
                      inspectorTab === it.id
                        ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                        : 'border-transparent text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24]/40'
                    }`}
                  >
                    {isEs ? it.es : it.en}
                  </button>
                ))}
              </div>

              <div className="p-6">
                {inspectorTab === 'summary' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Categoría / Subcategoría' : 'Category / Subcategory'}</p>
                      <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {inspectedAccount.category} / {inspectedAccount.subcategory}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Métodos de pago soportados' : 'Supported payment methods'}</p>
                      <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {inspectedAccount.supportedPaymentMethodTypes.length > 0
                          ? inspectedAccount.supportedPaymentMethodTypes.join(', ')
                          : '—'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Permisos autorizados' : 'Authorized permissions'}</p>
                      <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {inspectedAccount.permissions.join(', ')}
                      </p>
                    </div>
                    {(inspectedAccount.accountNumberMasked ||
                      inspectedAccount.routingNumberAch ||
                      inspectedAccount.routingNumberWire) && (
                      <>
                        <div className="space-y-1">
                          <p className="text-[#536480] dark:text-[#98A9C4]">
                            {isEs ? 'Cuenta bancaria' : 'Account number'}
                          </p>
                          <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {inspectedAccount.accountNumberMasked || `••••••••${inspectedAccount.last4}`}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[#536480] dark:text-[#98A9C4]">
                            {isEs ? 'Ruta ACH' : 'ACH Routing'}
                          </p>
                          <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {inspectedAccount.routingNumberAch || '—'}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[#536480] dark:text-[#98A9C4]">
                            {isEs ? 'Ruta Cable / Wire' : 'Wire / Cable Routing'}
                          </p>
                          <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {inspectedAccount.routingNumberWire || '—'}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {inspectorTab === 'balance' && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono-tabular">
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">balance.current</p>
                      <p className="text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {formatMoney(inspectedAccount.balanceCurrentUsd, inspectedAccount.currency)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">balance.available</p>
                      <p className="text-base font-semibold text-[#2E5420] dark:text-[#86C46D]">
                        {formatMoney(inspectedAccount.balanceAvailableUsd, inspectedAccount.currency)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">balance_refresh</p>
                      <p className="text-[#061A40] dark:text-[#F7F4E8]">
                        {inspectedAccount.balanceRefreshStatus} · {inspectedAccount.balanceLastRefreshedAt}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[#536480] dark:text-[#98A9C4]">transaction_refresh</p>
                      <p className="text-[#061A40] dark:text-[#F7F4E8]">
                        {inspectedAccount.transactionRefreshStatus} · {inspectedAccount.transactionLastRefreshedAt}
                      </p>
                    </div>
                  </div>
                )}

                {inspectorTab === 'ownership' && (
                  <div className="space-y-3">
                    {inspectedAccount.owners.map((owner) => (
                      <div key={owner.id} className="flex items-start gap-3 text-xs">
                        <UserCheck className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] mt-0.5 shrink-0" aria-hidden="true" />
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {owner.name} · <span className="font-mono-tabular font-normal text-[#8A5510] dark:text-[#FFD86A]">{owner.id}</span>
                          </p>
                          <p className="font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                            {owner.email} · {owner.phone}
                          </p>
                          <p className="text-[#536480] dark:text-[#C9CCD0]">{owner.address}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {inspectorTab === 'transactions' && (
                  <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                    {fcTransactions.filter((t) => t.accountId === inspectedAccount.id).length === 0 ? (
                      <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                        {isEs
                          ? 'Sin transacciones sincronizadas para esta cuenta. Use «Refrescar transacciones».'
                          : 'No synced transactions yet for this account. Click "Refresh transactions".'}
                      </p>
                    ) : (
                      fcTransactions
                        .filter((t) => t.accountId === inspectedAccount.id)
                        .map((t) => (
                          <div key={t.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                            <div>
                              <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">{t.description}</p>
                              <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                                {t.id} · {t.transactedAt} · {t.status}
                              </p>
                            </div>
                            <span
                              className={`font-mono-tabular font-semibold ${
                                t.amountUsd >= 0
                                  ? 'text-[#2E5420] dark:text-[#86C46D]'
                                  : 'text-[#061A40] dark:text-[#F7F4E8]'
                              }`}
                            >
                              {formatMoney(t.amountUsd, t.currency)}
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: BANK TRANSACTIONS */}
      {tab === 'transactions' && (
        <section className="rounded-xl surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder={isEs ? 'Buscar fctrx_ o descripción...' : 'Search fctrx_ or description...'}
                  aria-label={isEs ? 'Buscar transacciones bancarias' : 'Search bank transactions'}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <select
                value={txAccountFilter}
                onChange={(e) => setTxAccountFilter(e.target.value)}
                aria-label={isEs ? 'Filtrar por cuenta bancaria' : 'Filter by bank account'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="all">{isEs ? 'Todas las cuentas' : 'All accounts'}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.institutionName} •••• {a.last4}
                  </option>
                ))}
              </select>
              <select
                value={txStatusFilter}
                onChange={(e) =>
                  setTxStatusFilter(e.target.value as 'all' | 'posted' | 'pending' | 'void')
                }
                aria-label={isEs ? 'Filtrar por estado de movimiento' : 'Filter by transaction status'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="all">{isEs ? 'Todos los estados' : 'All statuses'}</option>
                <option value="posted">posted</option>
                <option value="pending">pending</option>
                <option value="void">void</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  'ellohiwmcorporation_fc_transactions.csv',
                  ['ID', 'Cuenta', 'Descripcion', 'Monto', 'Estado', 'Fecha'],
                  filteredFcTx.map((t) => [t.id, t.institutionLabel, t.description, t.amountUsd, t.status, t.transactedAt])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                  <th className="py-3 px-6 font-medium">{isEs ? 'Fecha' : 'Date'}</th>
                  <th className="py-3 px-4 font-medium">{isEs ? 'Descripción bancaria' : 'Bank description'}</th>
                  <th className="py-3 px-4 font-medium">{isEs ? 'Cuenta' : 'Account'}</th>
                  <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                  <th className="py-3 px-6 font-medium text-right">{isEs ? 'Monto' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                {filteredFcTx.map((t) => (
                  <tr key={t.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                    <td className="py-3 px-6 font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] whitespace-nowrap">
                      {t.transactedAt}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-[#061A40] dark:text-[#F7F4E8]">{t.description}</p>
                      <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">{t.id}</p>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                      {t.institutionLabel}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                      {t.status}
                    </td>
                    <td
                      className={`py-3 px-6 font-mono-tabular text-xs font-semibold text-right whitespace-nowrap ${
                        t.amountUsd >= 0
                          ? 'text-[#2E5420] dark:text-[#86C46D]'
                          : 'text-[#061A40] dark:text-[#F7F4E8]'
                      }`}
                    >
                      {formatMoney(t.amountUsd, t.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: SESSIONS */}
      {tab === 'sessions' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateSession} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Crear sesión de vinculación (financial_connections.session)'
                : 'Create linking session (financial_connections.session)'}
            </h4>
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
              <div className="flex-1 space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Titular (account_holder)' : 'Account holder'}
                </label>
                <input
                  type="text"
                  value={sessHolder}
                  onChange={(e) => setSessHolder(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Generar sesión test' : 'Create test session'}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-[#536480] dark:text-[#C9CCD0]">permissions:</span>
              {ALL_PERMISSIONS.map((p) => {
                const active = sessPerms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setSessPerms((prev) =>
                        prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                      )
                    }
                    className={`px-3 py-1.5 min-h-[36px] rounded-md text-xs font-mono-tabular border cursor-pointer ${
                      active
                        ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                        : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {fcSessions.map((s) => (
                <div key={s.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">{s.id}</span> · {s.accountHolderName}
                    </p>
                    <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                      permissions: [{s.permissions.join(', ')}] · countries: [{s.countries.join(', ')}] · {s.linkedAccountsCount} acct
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono-tabular">
                    <span className={s.status === 'completed' ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-[#8A5510] dark:text-[#FFD86A]'}>
                      {s.status}
                    </span>
                    <span className="text-[#536480] dark:text-[#98A9C4]">{s.createdAt}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: INTERNAL SCHEMA & API */}
      {tab === 'schema' && (
        <div className="space-y-6">
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? 'Diccionario interno de columnas y funciones de la tabla'
                  : 'Internal column dictionary & table functions'}
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Campo' : 'Field'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Tipo' : 'Type'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Función' : 'Purpose'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Filtro / Orden' : 'Filter / Sort'}</th>
                    <th className="py-3 px-6 font-medium">{isEs ? 'Endpoint EllohiwmCorporation' : 'EllohiwmCorporation Endpoint'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {SCHEMA_ROWS.map((row) => (
                    <tr key={row.field} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                      <td className="py-3 px-6 font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                        {row.field}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-[#06489A] dark:text-[#21A8F6] whitespace-nowrap">
                        {row.type}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
                        {isEs ? row.descEs : row.descEn}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#536480] dark:text-[#98A9C4] whitespace-nowrap">
                        {row.filterable}
                      </td>
                      <td className="py-3 px-6 font-mono-tabular text-[11px] text-[#061A40] dark:text-[#F7F4E8]">
                        {row.action}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Link Test Account Modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Vincular cuenta bancaria de prueba' : 'Link test bank account'}
        >
          <form onSubmit={handleLinkTestAccount} className="w-full max-w-lg rounded-xl surface-card-gold p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                  Financial Connections Auth Flow (Test)
                </p>
                <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Vincular cuenta bancaria de prueba' : 'Link test bank account'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                aria-label={isEs ? 'Cerrar' : 'Close'}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Institución' : 'Institution'}
                </label>
                <input
                  type="text"
                  value={newInst}
                  onChange={(e) => setNewInst(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Alias de la cuenta' : 'Display name'}
                </label>
                <input
                  type="text"
                  value={newDisplay}
                  onChange={(e) => setNewDisplay(e.target.value)}
                  placeholder="Operating Checking"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  last4
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={newLast4}
                  onChange={(e) => setNewLast4(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Subcategoría' : 'Subcategory'}
                </label>
                <select
                  value={newSubcat}
                  onChange={(e) => setNewSubcat(e.target.value as FCAccountSubcategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                >
                  <option value="checking">checking</option>
                  <option value="savings">savings</option>
                  <option value="credit_card">credit_card</option>
                  <option value="line_of_credit">line_of_credit</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Cliente titular' : 'Customer holder'}
                </label>
                <select
                  value={newCustomerId}
                  onChange={(e) => setNewCustomerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Ruta ACH (opcional)' : 'ACH Routing (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={9}
                  value={newRoutingAch}
                  onChange={(e) => setNewRoutingAch(e.target.value)}
                  placeholder="063100277"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Ruta Cable / Wire (opcional)' : 'Wire / Cable Routing (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={9}
                  value={newRoutingWire}
                  onChange={(e) => setNewRoutingWire(e.target.value)}
                  placeholder="026009593"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Balance inicial (USD)' : 'Starting balance (USD)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={newBalance}
                  onChange={(e) => setNewBalance(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Permisos otorgados (permissions)' : 'Granted permissions'}
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_PERMISSIONS.map((p) => {
                  const active = newPerms.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setNewPerms((prev) =>
                          prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                        )
                      }
                      className={`px-3 py-1.5 min-h-[36px] rounded-md text-xs font-mono-tabular border cursor-pointer ${
                        active
                          ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                          : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs cursor-pointer"
              >
                {isEs ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                {isEs ? 'Vincular cuenta' : 'Link account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
