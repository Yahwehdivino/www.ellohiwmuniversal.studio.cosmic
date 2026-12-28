import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Edit3,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { DnsRecordItem, DnsRecordType } from './DnsRecordsModule';
import type {
  DnsSyncDeliveryReceipt,
  DnsSyncProviderStatus,
  DnsSyncWebhookConfig,
} from './DnsSyncWebhookPanel';

interface CloudflareRoute53ManagerProps {
  records: DnsRecordItem[];
  syncConfig: DnsSyncWebhookConfig;
  onSyncConfigChange: (next: DnsSyncWebhookConfig) => void;
  providerStatuses: DnsSyncProviderStatus[];
  deliveries: DnsSyncDeliveryReceipt[];
  syncing: boolean;
  lastError: string | null;
  onAddRecord: (rec: Omit<DnsRecordItem, 'id'>) => void;
  onUpdateRecord: (id: string, patch: Partial<DnsRecordItem>) => void;
  onDeleteRecord: (id: string) => void;
  onToggleLock: (id: string) => void;
  onSyncBoth: () => void;
}

const APEX_DOMAIN = 'ellohiwmuniversal.cosmic';
const QUICK_TYPES: DnsRecordType[] = ['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'SRV'];

function isProxyEligible(type: DnsRecordType, host: string): boolean {
  const h = host.trim().toLowerCase();
  if (h.startsWith('_') || h === 'autodiscover' || h === 'mail') return false;
  return type === 'A' || type === 'AAAA' || type === 'CNAME';
}

function validateRecordSyntax(type: DnsRecordType, host: string, value: string, ttl: number): {
  valid: boolean;
  messageEs: string;
  messageEn: string;
} {
  const h = host.trim();
  const v = value.trim();
  if (!h || !v) {
    return {
      valid: false,
      messageEs: 'Ingrese host y destino para validar.',
      messageEn: 'Enter host and target to validate.',
    };
  }
  if (!Number.isFinite(ttl) || ttl < 1 || ttl > 86400) {
    return {
      valid: false,
      messageEs: 'TTL debe estar entre 1 y 86,400 segundos.',
      messageEn: 'TTL must be between 1 and 86,400 seconds.',
    };
  }
  if (type === 'A' && !/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(v)) {
    return {
      valid: false,
      messageEs: 'Valor inválido para registro A (se requiere IPv4).',
      messageEn: 'Invalid A record value (IPv4 required).',
    };
  }
  if (type === 'AAAA' && !v.includes(':')) {
    return {
      valid: false,
      messageEs: 'Valor inválido para registro AAAA (se requiere IPv6).',
      messageEn: 'Invalid AAAA record value (IPv6 required).',
    };
  }
  if (type === 'CNAME' && /\s/.test(v)) {
    return {
      valid: false,
      messageEs: 'El destino CNAME no puede contener espacios.',
      messageEn: 'CNAME target cannot contain spaces.',
    };
  }
  return {
    valid: true,
    messageEs: 'Sintaxis RFC válida para Cloudflare y Route53.',
    messageEn: 'Valid RFC syntax for Cloudflare and Route53.',
  };
}

function formatFqdn(host: string): string {
  const clean = host.trim();
  if (!clean || clean === '@') return APEX_DOMAIN;
  return clean.endsWith(APEX_DOMAIN) ? clean : `${clean}.${APEX_DOMAIN}`;
}

export const CloudflareRoute53Manager: React.FC<CloudflareRoute53ManagerProps> = ({
  records,
  syncConfig,
  onSyncConfigChange,
  providerStatuses,
  deliveries,
  syncing,
  lastError,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onToggleLock,
  onSyncBoth,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DnsRecordType>('all');
  const [payloadView, setPayloadView] = useState<'cloudflare' | 'route53'>('cloudflare');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add record state
  const [newType, setNewType] = useState<DnsRecordType>('A');
  const [newHost, setNewHost] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newTtl, setNewTtl] = useState('300');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editHost, setEditHost] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editTtl, setEditTtl] = useState('300');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cfEnabled = syncConfig.providers.includes('cloudflare');
  const r53Enabled = syncConfig.providers.includes('aws-route53');

  const cfStatus = providerStatuses.find((p) => p.id === 'cloudflare');
  const r53Status = providerStatuses.find((p) => p.id === 'aws-route53');

  const dualDeliveries = useMemo(
    () =>
      deliveries.filter((d) =>
        d.providerDeliveries.some(
          (pd) => pd.provider === 'cloudflare' || pd.provider === 'aws-route53'
        )
      ),
    [deliveries]
  );

  const latestCf = useMemo(() => {
    for (const d of deliveries) {
      const hit = d.providerDeliveries.find((p) => p.provider === 'cloudflare');
      if (hit) return { delivery: d, result: hit };
    }
    return null;
  }, [deliveries]);

  const latestR53 = useMemo(() => {
    for (const d of deliveries) {
      const hit = d.providerDeliveries.find((p) => p.provider === 'aws-route53');
      if (hit) return { delivery: d, result: hit };
    }
    return null;
  }, [deliveries]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (typeFilter !== 'all' && rec.type !== typeFilter) return false;
      if (!q) return true;
      return [rec.type, rec.host, formatFqdn(rec.host), rec.value]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, typeFilter]);

  const newValidation = validateRecordSyntax(newType, newHost, newValue, Number(newTtl));

  const cloudflareBatch = useMemo(
    () => ({
      format: 'CloudflareDnsBatch',
      zone: APEX_DOMAIN,
      generatedAt: new Date().toISOString(),
      patches: records.map((r) => ({
        type: r.type,
        name: r.host,
        content: r.value,
        ttl: r.ttl,
        proxied: isProxyEligible(r.type, r.host),
      })),
    }),
    [records]
  );

  const route53Batch = useMemo(
    () => ({
      format: 'Route53ChangeBatch',
      zone: APEX_DOMAIN,
      generatedAt: new Date().toISOString(),
      ChangeBatch: {
        Comment: `ELLOHIWM auto-sync for ${APEX_DOMAIN}`,
        Changes: records.map((r) => ({
          Action: 'UPSERT',
          ResourceRecordSet: {
            Name: formatFqdn(r.host),
            Type: r.type,
            TTL: r.ttl,
            ResourceRecords: [
              {
                Value:
                  r.type === 'TXT' && !r.value.startsWith('"')
                    ? `"${r.value}"`
                    : r.value,
              },
            ],
          },
        })),
      },
    }),
    [records]
  );

  const activePayloadJson = JSON.stringify(
    payloadView === 'cloudflare' ? cloudflareBatch : route53Batch,
    null,
    2
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const downloadActiveBatch = () => {
    const fileName =
      payloadView === 'cloudflare'
        ? `cloudflare-dns-batch-${new Date().toISOString().slice(0, 10)}.json`
        : `route53-change-batch-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([activePayloadJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const toggleProvider = (providerId: 'cloudflare' | 'aws-route53') => {
    const exists = syncConfig.providers.includes(providerId);
    const nextProviders = exists
      ? syncConfig.providers.filter((p) => p !== providerId)
      : [...syncConfig.providers, providerId];
    onSyncConfigChange({
      ...syncConfig,
      providers: nextProviders.length > 0 ? nextProviders : [providerId],
    });
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValidation.valid) return;
    onAddRecord({
      type: newType,
      host: newHost.trim(),
      value: newValue.trim(),
      ttl: Number(newTtl),
      descriptionEs: `Registro ${newType} gestionado con sincronización Cloudflare y Route53`,
      descriptionEn: `${newType} record managed with Cloudflare & Route53 sync`,
      verified: true,
      locked: false,
    });
    setNewHost('');
    setNewValue('');
    setNewTtl('300');
  };

  const startEdit = (rec: DnsRecordItem) => {
    setConfirmDeleteId(null);
    setEditError(null);
    setEditingId(rec.id);
    setEditHost(rec.host);
    setEditValue(rec.value);
    setEditTtl(String(rec.ttl));
  };

  const saveEdit = (rec: DnsRecordItem) => {
    const check = validateRecordSyntax(rec.type, editHost, editValue, Number(editTtl));
    if (!check.valid) {
      setEditError(isEs ? check.messageEs : check.messageEn);
      return;
    }
    onUpdateRecord(rec.id, {
      host: editHost.trim(),
      value: editValue.trim(),
      ttl: Number(editTtl),
    });
    setEditingId(null);
    setEditError(null);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="rounded-xl p-6 surface-card-gold space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
              Cloudflare v4 Zones · AWS Route 53 ChangeBatch · {APEX_DOMAIN}
            </p>
            <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Sincronización Automática Cloudflare y Route53'
                : 'Automated Cloudflare & Route53 DNS Sync'}
            </h4>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl leading-relaxed">
              {isEs
                ? 'Gestione registros DNS corporativos y genere automáticamente lotes CloudflareDnsBatch y Route53ChangeBatch firmados con HMAC-SHA256 en cada cambio.'
                : 'Manage corporate DNS records and automatically dispatch HMAC-SHA256 signed CloudflareDnsBatch and Route53ChangeBatch updates on every change.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={syncConfig.autoSync}
              onClick={() =>
                onSyncConfigChange({ ...syncConfig, autoSync: !syncConfig.autoSync })
              }
              className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                syncConfig.autoSync
                  ? 'border-[#487A35]/45 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
                  : 'border-[#061A40]/18 dark:border-white/18 text-[#536480] dark:text-[#C9CCD0]'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {syncConfig.autoSync
                  ? isEs ? 'Auto-Sync: ON' : 'Auto-Sync: ON'
                  : isEs ? 'Auto-Sync: OFF' : 'Auto-Sync: OFF'}
              </span>
            </button>

            <button
              type="button"
              disabled={syncing || (!cfEnabled && !r53Enabled) || records.length === 0}
              onClick={onSyncBoth}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-semibold border border-[#D99A24]/70 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {syncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#FFD86A]" aria-hidden="true" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              )}
              <span>
                {syncing
                  ? isEs ? 'Sincronizando...' : 'Syncing...'
                  : isEs ? 'Sincronizar Cloudflare + Route53' : 'Sync Cloudflare + Route53'}
              </span>
            </button>
          </div>
        </div>

        {/* Dual Provider Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Cloudflare Card */}
          <div className="rounded-xl p-4 border border-[#061A40]/12 dark:border-white/12 bg-white/75 dark:bg-[#041330]/75 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-5 h-5 text-[#D99A24]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    Cloudflare DNS (v4 Zones API)
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    {cfStatus?.externalEndpointConfigured
                      ? isEs ? 'Endpoint externo configurado' : 'External endpoint configured'
                      : isEs ? 'Despacho interno firmado (HMAC)' : 'Signed internal dispatch (HMAC)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cfEnabled}
                onClick={() => toggleProvider('cloudflare')}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  cfEnabled
                    ? 'border-[#D99A24]/70 bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
                    : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#98A9C4]'
                }`}
              >
                {cfEnabled ? (isEs ? 'Activo' : 'Active') : isEs ? 'Inactivo' : 'Inactive'}
              </button>
            </div>
            <p className="font-mono-tabular text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0]">
              {latestCf
                ? `${latestCf.result.ok ? 'HTTP ' + latestCf.result.httpStatus : 'Error'} · ${latestCf.result.latencyMs}ms · ${latestCf.delivery.deliveryId}`
                : isEs
                ? 'Sin despachos recientes en esta sesión.'
                : 'No recent deliveries in this session.'}
            </p>
          </div>

          {/* AWS Route 53 Card */}
          <div className="rounded-xl p-4 border border-[#061A40]/12 dark:border-white/12 bg-white/75 dark:bg-[#041330]/75 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Server className="w-5 h-5 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    AWS Route 53 (ChangeBatch)
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    {r53Status?.externalEndpointConfigured
                      ? isEs ? 'Endpoint externo configurado' : 'External endpoint configured'
                      : isEs ? 'Despacho interno firmado (HMAC)' : 'Signed internal dispatch (HMAC)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={r53Enabled}
                onClick={() => toggleProvider('aws-route53')}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  r53Enabled
                    ? 'border-[#06489A]/60 bg-[#06489A]/15 text-[#06489A] dark:text-[#21A8F6]'
                    : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#98A9C4]'
                }`}
              >
                {r53Enabled ? (isEs ? 'Activo' : 'Active') : isEs ? 'Inactivo' : 'Inactive'}
              </button>
            </div>
            <p className="font-mono-tabular text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0]">
              {latestR53
                ? `${latestR53.result.ok ? 'HTTP ' + latestR53.result.httpStatus : 'Error'} · ${latestR53.result.latencyMs}ms · ${latestR53.delivery.deliveryId}`
                : isEs
                ? 'Sin despachos recientes en esta sesión.'
                : 'No recent deliveries in this session.'}
            </p>
          </div>
        </div>

        {lastError && (
          <p className="text-xs font-medium text-red-700 dark:text-red-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{lastError}</span>
          </p>
        )}

        <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0] flex items-start gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isEs
              ? 'Los despachos se firman en servidor (server/dnsSyncWebhook.ts). Configure las variables de webhook externas en el entorno del servidor para publicar en zonas reales de Cloudflare o AWS Route53.'
              : 'Dispatches are signed server-side (server/dnsSyncWebhook.ts). Configure external webhook environment variables on the server to push directly to live Cloudflare or AWS Route53 zones.'}
          </span>
        </p>
      </section>

      {/* Quick Add Form */}
      <section className="rounded-xl p-5 surface-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs ? 'Agregar registro y sincronizar' : 'Add record & auto-sync'}
          </h5>
          <span
            className={`text-[11px] font-medium ${
              !newHost && !newValue
                ? 'text-[#536480] dark:text-[#98A9C4]'
                : newValidation.valid
                ? 'text-[#2E5420] dark:text-[#86C46D]'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {isEs ? newValidation.messageEs : newValidation.messageEn}
          </span>
        </div>

        <form onSubmit={handleQuickAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>{isEs ? 'Tipo' : 'Type'}</span>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as DnsRecordType)}
              className="px-3 py-2 min-h-[40px] rounded-lg text-xs bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            >
              {QUICK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>Host</span>
            <input
              type="text"
              value={newHost}
              onChange={(e) => setNewHost(e.target.value)}
              placeholder="@, www, api"
              className="px-3 py-2 min-h-[40px] rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            />
          </label>
          <label className="lg:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>{isEs ? 'Destino / Valor' : 'Target / Value'}</span>
            <input
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder={newType === 'A' ? '34.149.182.90' : APEX_DOMAIN}
              className="px-3 py-2 min-h-[40px] rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>TTL (s)</span>
            <input
              type="number"
              min={1}
              max={86400}
              value={newTtl}
              onChange={(e) => setNewTtl(e.target.value)}
              className="px-3 py-2 min-h-[40px] rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            />
          </label>
          <button
            type="submit"
            disabled={!newValidation.valid}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] text-xs font-semibold cursor-pointer disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Agregar' : 'Add'}</span>
          </button>
        </form>
      </section>

      {/* DNS Matrix Table */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#061A40]/12 dark:border-white/12 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEs ? 'Buscar host, tipo o valor...' : 'Search host, type, or value...'}
              className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/15 dark:border-white/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...QUICK_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono-tabular border cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {t === 'all' ? (isEs ? 'Todos' : 'All') : t}
              </button>
            ))}
          </div>
        </div>

        {editError && (
          <p className="px-5 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 border-b border-[#061A40]/10 dark:border-white/10">
            {editError}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#061A40]/12 dark:border-white/12 text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-5 font-semibold">{isEs ? 'Tipo' : 'Type'}</th>
                <th className="py-3 px-3 font-semibold">FQDN</th>
                <th className="py-3 px-3 font-semibold">{isEs ? 'Destino / Valor' : 'Target / Value'}</th>
                <th className="py-3 px-3 font-semibold">TTL</th>
                <th className="py-3 px-3 font-semibold">Cloudflare</th>
                <th className="py-3 px-3 font-semibold">Route53</th>
                <th className="py-3 px-5 font-semibold text-right">{isEs ? 'Acciones' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-white/8">
              {filteredRecords.map((rec) => {
                const isEditing = editingId === rec.id;
                const isConfirmDelete = confirmDeleteId === rec.id;
                const cfProxy = isProxyEligible(rec.type, rec.host);
                const fqdn = formatFqdn(rec.host);

                return (
                  <tr key={rec.id} className="hover:bg-[#061A40]/[0.02] dark:hover:bg-white/[0.03]">
                    <td className="py-3 px-5 font-mono-tabular font-bold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                      {rec.type}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editHost}
                          onChange={(e) => setEditHost(e.target.value)}
                          className="px-2 py-1 rounded text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#06489A]/50 w-36"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <span>{fqdn}</span>
                          <button
                            type="button"
                            onClick={() => void copyText(rec.id, fqdn)}
                            aria-label={isEs ? 'Copiar FQDN' : 'Copy FQDN'}
                            className="text-[#536480] dark:text-[#98A9C4] hover:text-[#D99A24] cursor-pointer"
                          >
                            {copiedKey === rec.id ? (
                              <Check className="w-3 h-3 text-[#2E5420] dark:text-[#86C46D]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0] max-w-[240px]" title={rec.value}>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="px-2 py-1 rounded text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#06489A]/50 w-full min-w-[180px]"
                        />
                      ) : (
                        <span className="block truncate">{rec.value}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#536480] dark:text-[#C9CCD0] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="number"
                          min={1}
                          max={86400}
                          value={editTtl}
                          onChange={(e) => setEditTtl(e.target.value)}
                          className="px-2 py-1 rounded text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#06489A]/50 w-20"
                        />
                      ) : (
                        `${rec.ttl}s`
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                      <span
                        className={
                          cfProxy
                            ? 'text-[#8A5510] dark:text-[#FFD86A] font-semibold'
                            : 'text-[#536480] dark:text-[#98A9C4]'
                        }
                      >
                        {cfProxy ? 'Proxied' : isEs ? 'Solo DNS' : 'DNS Only'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[#06489A] dark:text-[#21A8F6] font-semibold">
                      UPSERT
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEdit(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#06489A] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>{isEs ? 'Guardar' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditError(null);
                            }}
                            aria-label={isEs ? 'Cancelar' : 'Cancel'}
                            className="p-1 rounded border border-[#061A40]/15 dark:border-white/15 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isConfirmDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecord(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {isEs ? 'Confirmar' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-[#061A40]/15 dark:border-white/15 text-[11px] font-semibold cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleLock(rec.id)}
                            title={rec.locked ? (isEs ? 'Desbloquear' : 'Unlock') : (isEs ? 'Bloquear' : 'Lock')}
                            className="p-1.5 rounded text-[#536480] dark:text-[#98A9C4] hover:text-[#D99A24] cursor-pointer"
                          >
                            {rec.locked ? (
                              <Lock className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {!rec.locked && (
                            <button
                              type="button"
                              onClick={() => startEdit(rec)}
                              title={isEs ? 'Editar' : 'Edit'}
                              className="p-1.5 rounded text-[#536480] dark:text-[#98A9C4] hover:text-[#06489A] dark:hover:text-[#FFD86A] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!rec.locked && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              title={isEs ? 'Eliminar' : 'Delete'}
                              className="p-1.5 rounded text-[#536480] dark:text-[#98A9C4] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Changeset Batch Payload Preview & Delivery History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl p-5 surface-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['cloudflare', 'route53'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setPayloadView(view)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                    payloadView === view
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                  }`}
                >
                  {view === 'cloudflare' ? 'CloudflareDnsBatch' : 'Route53ChangeBatch'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void copyText('batch', activePayloadJson)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/15 dark:border-white/15 text-xs font-medium cursor-pointer"
              >
                {copiedKey === 'batch' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isEs ? 'Copiar' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={downloadActiveBatch}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/15 dark:border-white/15 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <pre className="rounded-lg p-3 bg-[#041330] text-[#E6EEF9] text-[11px] font-mono-tabular overflow-auto max-h-64 border border-white/10">
            {activePayloadJson}
          </pre>
        </section>

        <section className="rounded-xl p-5 surface-card space-y-3">
          <h5 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs ? 'Historial de sincronización (Cloudflare & Route53)' : 'Sync history (Cloudflare & Route53)'}
          </h5>
          {dualDeliveries.length === 0 ? (
            <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
              {isEs
                ? 'Aún no hay sincronizaciones registradas. Pulse "Sincronizar Cloudflare + Route53" o edite un registro con Auto-Sync activo.'
                : 'No sync deliveries recorded yet. Click "Sync Cloudflare + Route53" or edit a record with Auto-Sync enabled.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {dualDeliveries.slice(0, 8).map((d) => (
                <div
                  key={d.deliveryId}
                  className="rounded-lg p-3 border border-[#061A40]/10 dark:border-white/10 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {d.eventType}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                      {d.totalLatencyMs}ms
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 font-mono-tabular text-[11px]">
                    {d.providerDeliveries
                      .filter((p) => p.provider === 'cloudflare' || p.provider === 'aws-route53')
                      .map((p) => (
                        <span
                          key={p.provider}
                          className={`inline-flex items-center gap-1 ${
                            p.ok
                              ? 'text-[#2E5420] dark:text-[#86C46D]'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {p.ok ? (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>
                            {p.providerLabel} · HTTP {p.httpStatus}
                          </span>
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
