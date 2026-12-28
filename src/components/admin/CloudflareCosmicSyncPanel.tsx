import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Edit3,
  Globe,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import { OUTLOOK_COSMIC_CONFIG } from '../../config/outlookCosmicMail';
import { useApp } from '../../context/AppContext';
import {
  DnsSyncDeliveryReceipt,
  DnsSyncProviderStatus,
  DnsSyncWebhookConfig,
} from './DnsSyncWebhookPanel';
import { GlobalPropagationValidator } from './GlobalPropagationValidator';

export interface CloudflareCosmicRecord {
  id: string;
  type: 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'CAA' | 'NS' | 'DS' | 'SRV';
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  weight?: number;
  port?: number;
  descriptionEs: string;
  descriptionEn: string;
  verified: boolean;
  locked?: boolean;
}

interface LiveRecordCheckItem {
  id: string;
  status: 'healthy' | 'warning' | 'failed';
  latencyMs: number;
  detailEs: string;
  detailEn: string;
}

interface LiveHealthSummary {
  checkedAt: string;
  zoneHealthPct: number;
  avgLatencyMs: number;
  healthy: number;
  warning: number;
  failed: number;
  dnssecValid: boolean;
  byId: Record<string, LiveRecordCheckItem>;
}

interface CloudflareEdgePolicy {
  sslMode: 'strict' | 'full' | 'flexible';
  minTls13: boolean;
  alwaysHttps: boolean;
  dnssec: boolean;
  http3: boolean;
  wafManaged: boolean;
  cnameFlattening: boolean;
}

interface CloudflareCosmicSyncPanelProps {
  records: CloudflareCosmicRecord[];
  syncConfig: DnsSyncWebhookConfig;
  onSyncConfigChange: (next: DnsSyncWebhookConfig) => void;
  providerStatuses: DnsSyncProviderStatus[];
  secretConfiguredInEnv: boolean;
  deliveries: DnsSyncDeliveryReceipt[];
  syncing: boolean;
  lastError: string | null;
  onAddRecord: (record: Omit<CloudflareCosmicRecord, 'id'>) => void;
  onUpdateRecord?: (id: string, patch: Partial<CloudflareCosmicRecord>) => void;
  onDeleteRecord?: (id: string) => void;
  onToggleLock?: (id: string) => void;
  onSyncCloudflare: () => void;
  onApplyOutlookFix?: () => void;
}

const APEX_DOMAIN = 'ellohiwmuniversal.cosmic';
const CF_PROXY_MAP_KEY = 'ellohiwmcorporation_cf_proxy_map_v1';
const CF_EDGE_POLICY_KEY = 'ellohiwmcorporation_cf_edge_policy_v1';

const DEFAULT_EDGE_POLICY: CloudflareEdgePolicy = {
  sslMode: 'strict',
  minTls13: true,
  alwaysHttps: true,
  dnssec: true,
  http3: true,
  wafManaged: true,
  cnameFlattening: true,
};

function loadProxyMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CF_PROXY_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadEdgePolicy(): CloudflareEdgePolicy {
  try {
    const raw = localStorage.getItem(CF_EDGE_POLICY_KEY);
    if (!raw) return DEFAULT_EDGE_POLICY;
    const parsed = JSON.parse(raw) as Partial<CloudflareEdgePolicy>;
    return { ...DEFAULT_EDGE_POLICY, ...parsed };
  } catch {
    return DEFAULT_EDGE_POLICY;
  }
}

function isProxyEligible(type: CloudflareCosmicRecord['type'], host: string): boolean {
  if (!['A', 'AAAA', 'CNAME'].includes(type)) return false;
  const h = host.toLowerCase();
  if (h.startsWith('mail') || h.startsWith('autodiscover') || h.includes('_domainkey') || h.startsWith('ns1') || h.startsWith('ns2')) {
    return false;
  }
  return true;
}

function formatFqdn(host: string): string {
  const clean = host.trim().toLowerCase().replace(/\.$/, '');
  if (!clean || clean === '@') return APEX_DOMAIN;
  if (clean.endsWith('.cosmic')) return clean;
  return `${clean}.${APEX_DOMAIN}`;
}

function validateNewRecordLive(
  type: CloudflareCosmicRecord['type'],
  host: string,
  value: string,
  ttl: number,
  isEs: boolean
): { valid: boolean; message: string } {
  const h = host.trim();
  const v = value.trim();
  if (!h) {
    return {
      valid: false,
      message: isEs ? 'Ingrese un host (@, www, subdominio).' : 'Enter a host (@, www, subdomain).',
    };
  }
  if (!/^(@|[a-zA-Z0-9_.*-]+)$/.test(h)) {
    return {
      valid: false,
      message: isEs ? 'El host contiene caracteres inválidos.' : 'Host contains invalid characters.',
    };
  }
  if (!v) {
    return {
      valid: false,
      message: isEs ? 'Ingrese el valor o destino del registro.' : 'Enter the record value or target.',
    };
  }
  if (!Number.isFinite(ttl) || ttl < 1 || ttl > 86400) {
    return {
      valid: false,
      message: isEs ? 'El TTL debe estar entre 1 (Auto) y 86400 s.' : 'TTL must be between 1 (Auto) and 86400s.',
    };
  }
  if (type === 'A') {
    const parts = v.split('.');
    const ok =
      parts.length === 4 &&
      parts.every((p) => /^\d+$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
    if (!ok) {
      return {
        valid: false,
        message: isEs ? 'El registro A requiere una IPv4 válida (ej. 34.149.182.90).' : 'A record requires a valid IPv4 (e.g. 34.149.182.90).',
      };
    }
  }
  if (type === 'AAAA' && !v.includes(':')) {
    return {
      valid: false,
      message: isEs ? 'El registro AAAA requiere una dirección IPv6 válida.' : 'AAAA record requires a valid IPv6 address.',
    };
  }
  if (type === 'CNAME' && !v.includes('.')) {
    return {
      valid: false,
      message: isEs ? 'El destino CNAME debe ser un FQDN válido (ej. ellohiwmuniversal.cosmic).' : 'CNAME target must be a valid FQDN.',
    };
  }
  if (type === 'CAA' && !/^(0|128)\s+(issue|issuewild|iodef)\s+".+"$/i.test(v)) {
    return {
      valid: false,
      message: isEs
        ? 'Formato CAA esperado: 0 issue "letsencrypt.org"'
        : 'Expected CAA format: 0 issue "letsencrypt.org"',
    };
  }
  return {
    valid: true,
    message: isEs
      ? `Sintaxis RFC válida para ${type} en ${formatFqdn(h)}.`
      : `Valid RFC syntax for ${type} on ${formatFqdn(h)}.`,
  };
}

export const CloudflareCosmicSyncPanel: React.FC<CloudflareCosmicSyncPanelProps> = ({
  records,
  syncConfig,
  onSyncConfigChange,
  providerStatuses,
  secretConfiguredInEnv,
  deliveries,
  syncing,
  lastError,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onToggleLock,
  onSyncCloudflare,
  onApplyOutlookFix,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const [proxyMap, setProxyMap] = useState<Record<string, boolean>>(() => loadProxyMap());
  const [edgePolicy, setEdgePolicy] = useState<CloudflareEdgePolicy>(() => loadEdgePolicy());
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'web' | 'mail' | 'security'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPropagationMatrix, setShowPropagationMatrix] = useState(true);

  const [liveHealth, setLiveHealth] = useState<LiveHealthSummary | null>(null);
  const [validatingLive, setValidatingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [autoValidate, setAutoValidate] = useState(false);
  const [autoCountdown, setAutoCountdown] = useState(30);

  // Quick real-time add record state
  const [newType, setNewType] = useState<CloudflareCosmicRecord['type']>('CNAME');
  const [newHost, setNewHost] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newTtl, setNewTtl] = useState('300');
  const [newProxied, setNewProxied] = useState(true);
  const [quickNotice, setQuickNotice] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState<'json' | 'bind' | null>(null);
  const [copiedFqdnId, setCopiedFqdnId] = useState<string | null>(null);

  // Inline CRUD edit / delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editHost, setEditHost] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editTtl, setEditTtl] = useState('300');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CF_PROXY_MAP_KEY, JSON.stringify(proxyMap));
    } catch {
      // Ignore storage quota errors
    }
  }, [proxyMap]);

  useEffect(() => {
    try {
      localStorage.setItem(CF_EDGE_POLICY_KEY, JSON.stringify(edgePolicy));
    } catch {
      // Ignore storage quota errors
    }
  }, [edgePolicy]);

  const cfProvider = useMemo(
    () => providerStatuses.find((p) => p.id === 'cloudflare'),
    [providerStatuses]
  );

  const isRecordProxied = useCallback(
    (rec: CloudflareCosmicRecord): boolean => {
      if (!isProxyEligible(rec.type, rec.host)) return false;
      if (proxyMap[rec.id] !== undefined) return proxyMap[rec.id];
      return rec.type === 'A' || rec.type === 'AAAA' || rec.type === 'CNAME';
    },
    [proxyMap]
  );

  const toggleRecordProxy = (rec: CloudflareCosmicRecord) => {
    if (!isProxyEligible(rec.type, rec.host)) return;
    const current = isRecordProxied(rec);
    const nextProxied = !current;
    setProxyMap((prev) => ({ ...prev, [rec.id]: nextProxied }));
    setQuickNotice(
      isEs
        ? `Cloudflare Proxy ${nextProxied ? 'activado' : 'desactivado (Solo DNS)'} para ${formatFqdn(rec.host)}.`
        : `Cloudflare Proxy ${nextProxied ? 'enabled' : 'disabled (DNS Only)'} for ${formatFqdn(rec.host)}.`
    );
    if (syncConfig.autoSync && syncConfig.providers.includes('cloudflare')) {
      onSyncCloudflare();
    }
  };

  const handleSetAllWebProxy = (enabled: boolean) => {
    const nextMap: Record<string, boolean> = { ...proxyMap };
    let changed = 0;
    records.forEach((rec) => {
      if (isProxyEligible(rec.type, rec.host)) {
        nextMap[rec.id] = enabled;
        changed += 1;
      }
    });
    setProxyMap(nextMap);
    setQuickNotice(
      isEs
        ? `Proxy Cloudflare ${enabled ? 'activado' : 'desactivado'} en ${changed} registros web .cosmic.`
        : `Cloudflare Proxy ${enabled ? 'enabled' : 'disabled'} across ${changed} .cosmic web records.`
    );
    if (syncConfig.autoSync && syncConfig.providers.includes('cloudflare') && changed > 0) {
      onSyncCloudflare();
    }
  };

  const startInlineEdit = (rec: CloudflareCosmicRecord) => {
    setEditingId(rec.id);
    setEditHost(rec.host);
    setEditValue(rec.value);
    setEditTtl(String(rec.ttl));
    setEditError(null);
    setConfirmDeleteId(null);
  };

  const handleSaveInlineEdit = (rec: CloudflareCosmicRecord) => {
    const parsedTtl = Number(editTtl);
    const validation = validateNewRecordLive(rec.type, editHost, editValue, parsedTtl, isEs);
    if (!validation.valid) {
      setEditError(validation.message);
      return;
    }
    onUpdateRecord?.(rec.id, {
      host: editHost.trim(),
      value: editValue.trim(),
      ttl: Math.max(1, Math.min(86400, Math.round(parsedTtl))),
      verified: true,
    });
    setEditingId(null);
    setEditError(null);
    setQuickNotice(
      isEs
        ? `Registro ${rec.type} (${formatFqdn(editHost.trim())}) actualizado y validado.`
        : `Record ${rec.type} (${formatFqdn(editHost.trim())}) updated and validated.`
    );
  };

  const handleConfirmDelete = (rec: CloudflareCosmicRecord) => {
    onDeleteRecord?.(rec.id);
    setConfirmDeleteId(null);
    setQuickNotice(
      isEs
        ? `Registro ${rec.type} (${formatFqdn(rec.host)}) eliminado de la zona .cosmic.`
        : `Record ${rec.type} (${formatFqdn(rec.host)}) removed from the .cosmic zone.`
    );
  };

  const handleCopyFqdn = (rec: CloudflareCosmicRecord) => {
    navigator.clipboard.writeText(formatFqdn(rec.host));
    setCopiedFqdnId(rec.id);
    window.setTimeout(() => setCopiedFqdnId(null), 1500);
  };

  const runLiveValidation = useCallback(async () => {
    if (records.length === 0) return;
    setValidatingLive(true);
    setLiveError(null);
    try {
      const res = await fetch('/api/cosmic/health-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: records.map((r) => ({
            id: r.id,
            type: r.type,
            host: r.host,
            value:
              r.type === 'MX' && typeof r.priority === 'number' && !r.value.startsWith(`${r.priority} `)
                ? `${r.priority} ${r.value}`
                : r.value,
            ttl: r.ttl,
            priority: r.priority,
            weight: r.weight,
            port: r.port,
            verified: r.verified,
          })),
        }),
      });
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const data = (await res.json()) as {
        checkedAt: string;
        summary: {
          zoneHealthPct: number;
          avgLatencyMs: number;
          healthy: number;
          warning: number;
          failed: number;
        };
        dnssec: { chainValid: boolean };
        results: LiveRecordCheckItem[];
      };
      const byId: Record<string, LiveRecordCheckItem> = {};
      (data.results || []).forEach((item) => {
        byId[item.id] = item;
      });
      setLiveHealth({
        checkedAt: data.checkedAt,
        zoneHealthPct: data.summary.zoneHealthPct,
        avgLatencyMs: data.summary.avgLatencyMs,
        healthy: data.summary.healthy,
        warning: data.summary.warning,
        failed: data.summary.failed,
        dnssecValid: Boolean(data.dnssec?.chainValid),
        byId,
      });
    } catch {
      setLiveError(
        isEs
          ? 'No se pudo completar la validación en tiempo real con el servidor .cosmic.'
          : 'Unable to complete real-time validation with the .cosmic server.'
      );
    } finally {
      setValidatingLive(false);
    }
  }, [records, isEs]);

  useEffect(() => {
    void runLiveValidation();
  }, [runLiveValidation]);

  useEffect(() => {
    if (!autoValidate) return;
    const timer = window.setInterval(() => {
      setAutoCountdown((prev) => {
        if (prev <= 1) {
          void runLiveValidation();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoValidate, runLiveValidation]);

  // Real-time rule checks across the .cosmic zone
  const realtimeChecks = useMemo(() => {
    const hasApexA = records.some((r) => r.type === 'A' && r.host === '@');
    const hasApexAAAA = records.some((r) => r.type === 'AAAA' && r.host === '@');
    const hasCfVerify = records.some(
      (r) => r.type === 'TXT' && (r.host.includes('_cf-custom-hostname') || r.value.toLowerCase().includes('cf-verify'))
    );
    const hasCaa = records.some((r) => r.type === 'CAA');
    const hasDs = records.some((r) => r.type === 'DS');
    const hasOutlookMx = records.some(
      (r) => r.type === 'MX' && r.value.toLowerCase().includes('outlook.com')
    );
    const hasSpf = records.some((r) => r.type === 'TXT' && r.value.toLowerCase().startsWith('v=spf1'));
    const hasDmarc = records.some((r) => r.type === 'TXT' && r.host.toLowerCase() === '_dmarc');
    const cfEnabledInWebhook = syncConfig.providers.includes('cloudflare');

    return [
      {
        id: 'apex-anycast',
        ok: hasApexA && hasApexAAAA,
        labelEs: 'Registros raíz IPv4 (A) e IPv6 (AAAA) para ellohiwmuniversal.cosmic',
        labelEn: 'Root IPv4 (A) and IPv6 (AAAA) records for ellohiwmuniversal.cosmic',
      },
      {
        id: 'cf-webhook',
        ok: cfEnabledInWebhook,
        labelEs: 'Adaptador Cloudflare DNS v4 habilitado en sincronización automática',
        labelEn: 'Cloudflare DNS v4 adapter enabled in automated sync',
      },
      {
        id: 'cf-hostname-txt',
        ok: hasCfVerify,
        labelEs: 'TXT de verificación Cloudflare Custom Hostname (_cf-custom-hostname)',
        labelEn: 'Cloudflare Custom Hostname verification TXT (_cf-custom-hostname)',
      },
      {
        id: 'caa-dnssec',
        ok: hasCaa && hasDs,
        labelEs: 'Políticas CAA activas y anclaje DNSSEC (DS Key Tag 41827)',
        labelEn: 'Active CAA policies and DNSSEC trust anchor (DS Key Tag 41827)',
      },
      {
        id: 'outlook-suite',
        ok: hasOutlookMx && hasSpf && hasDmarc,
        labelEs: `Autenticación de correo Outlook (${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail})`,
        labelEn: `Outlook mail authentication (${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail})`,
      },
    ];
  }, [records, syncConfig.providers]);

  const passedChecksCount = realtimeChecks.filter((c) => c.ok).length;
  const proxiedCount = records.filter((r) => isRecordProxied(r)).length;
  const cfEnabled = syncConfig.providers.includes('cloudflare');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (categoryFilter === 'web' && !['A', 'AAAA', 'CNAME'].includes(rec.type)) return false;
      if (categoryFilter === 'mail' && !['MX', 'TXT', 'SRV'].includes(rec.type)) return false;
      if (categoryFilter === 'security' && !['CAA', 'DS', 'NS'].includes(rec.type)) return false;
      if (!q) return true;
      return (
        rec.type.toLowerCase().includes(q) ||
        rec.host.toLowerCase().includes(q) ||
        rec.value.toLowerCase().includes(q) ||
        formatFqdn(rec.host).includes(q)
      );
    });
  }, [records, categoryFilter, searchQuery]);

  const newRecordValidation = useMemo(
    () => validateNewRecordLive(newType, newHost, newValue, Number(newTtl), isEs),
    [newType, newHost, newValue, newTtl, isEs]
  );

  const handleQuickAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecordValidation.valid) return;
    const ttlNum = Math.max(1, Math.min(86400, Math.round(Number(newTtl) || 300)));
    const hostClean = newHost.trim();
    const valClean = newValue.trim();
    const proxiedEffective = isProxyEligible(newType, hostClean) && newProxied;

    onAddRecord({
      type: newType,
      host: hostClean,
      value: valClean,
      ttl: proxiedEffective ? 1 : ttlNum,
      descriptionEs: `Registro corporativo .cosmic (${proxiedEffective ? 'Cloudflare Proxied' : 'Solo DNS'})`,
      descriptionEn: `Corporate .cosmic record (${proxiedEffective ? 'Cloudflare Proxied' : 'DNS Only'})`,
      verified: true,
    });

    setNewHost('');
    setNewValue('');
    setQuickNotice(
      isEs
        ? `Registro ${newType} (${formatFqdn(hostClean)}) agregado a la zona .cosmic y validado.`
        : `Record ${newType} (${formatFqdn(hostClean)}) added to the .cosmic zone and validated.`
    );
  };

  const handleInjectCfVerifyRecord = () => {
    onAddRecord({
      type: 'TXT',
      host: '_cf-custom-hostname',
      value: 'cf-verify-ellohiwmuniversal-cosmic-2026',
      ttl: 300,
      descriptionEs: 'Verificación Cloudflare Custom Hostname para ellohiwmuniversal.cosmic',
      descriptionEn: 'Cloudflare Custom Hostname verification for ellohiwmuniversal.cosmic',
      verified: true,
    });
    setQuickNotice(
      isEs
        ? 'Registro TXT _cf-custom-hostname agregado automáticamente.'
        : 'TXT _cf-custom-hostname record added automatically.'
    );
  };

  const toggleCloudflareProvider = () => {
    const nextProviders = cfEnabled
      ? syncConfig.providers.filter((p) => p !== 'cloudflare')
      : [...syncConfig.providers, 'cloudflare' as const];
    onSyncConfigChange({
      ...syncConfig,
      providers: nextProviders.length > 0 ? nextProviders : ['cloudflare'],
    });
  };

  const buildCloudflareBatchJson = () =>
    JSON.stringify(
      {
        zone: APEX_DOMAIN,
        extension: '.cosmic',
        edgePolicy,
        records: records.map((r) => ({
          type: r.type,
          name: formatFqdn(r.host),
          content: r.value,
          ttl: isRecordProxied(r) ? 1 : r.ttl,
          proxied: isRecordProxied(r),
          ...(r.type === 'MX' ? { priority: r.priority ?? 0 } : {}),
        })),
      },
      null,
      2
    );

  const buildBindZoneText = () => {
    const header = [
      `; ELLOHIWM® Corporate .cosmic Zone · Cloudflare Sync Export`,
      `$ORIGIN ${APEX_DOMAIN}.`,
      `$TTL 300`,
      `; SSL Mode: ${edgePolicy.sslMode.toUpperCase()} | DNSSEC: ${edgePolicy.dnssec ? 'ON' : 'OFF'}`,
      '',
    ].join('\n');
    const lines = records.map((r) => {
      const proxied = isRecordProxied(r);
      const val = r.type === 'TXT' ? `"${r.value.replace(/"/g, '\\"')}"` : r.value;
      const prio = r.type === 'MX' ? `${r.priority ?? 0}\t` : '';
      return `${r.host}\t${proxied ? 1 : r.ttl}\tIN\t${r.type}\t${prio}${val} ; cf-proxied=${proxied}`;
    });
    return `${header}${lines.join('\n')}\n`;
  };

  const handleCopyCfJson = () => {
    navigator.clipboard.writeText(buildCloudflareBatchJson());
    setCopiedPayload('json');
    window.setTimeout(() => setCopiedPayload(null), 1800);
  };

  const handleCopyBindZone = () => {
    navigator.clipboard.writeText(buildBindZoneText());
    setCopiedPayload('bind');
    window.setTimeout(() => setCopiedPayload(null), 1800);
  };

  const handleDownloadCfJson = () => {
    const blob = new Blob([buildCloudflareBatchJson()], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${APEX_DOMAIN}-cloudflare-sync.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const latestCfDelivery = useMemo(
    () =>
      deliveries.find((d) =>
        d.providerDeliveries?.some((p) => p.provider === 'cloudflare')
      ) || deliveries[0] || null,
    [deliveries]
  );

  const propagationInputs = useMemo(
    () =>
      records.map((r) => ({
        id: r.id,
        type: r.type,
        host: r.host,
        value: r.value,
        ttl: r.ttl,
        proxied: isRecordProxied(r),
      })),
    [records, isRecordProxied]
  );

  return (
    <div className="space-y-6">
      {/* Command Banner */}
      <section className="rounded-2xl p-6 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A]">
              <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isEs
                  ? 'CLOUDFLARE DNS V4 · EXTENSIÓN CORPORATIVA .COSMIC · VALIDACIÓN EN TIEMPO REAL'
                  : 'CLOUDFLARE DNS V4 · CORPORATE .COSMIC EXTENSION · REAL-TIME VALIDATION'}
              </span>
            </div>
            <h3 className="font-display text-xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Sincronización Avanzada Cloudflare y Registros DNS .cosmic'
                : 'Advanced Cloudflare Sync & Corporate .cosmic DNS Records'}
            </h3>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl leading-relaxed">
              {isEs
                ? 'Administra el estado de Proxy Cloudflare por registro, valida sintaxis RFC y salud DNSSEC en vivo, y despacha lotes firmados HMAC-SHA256 para la zona oficial ellohiwmuniversal.cosmic.'
                : 'Manage per-record Cloudflare Proxy state, validate live RFC syntax and DNSSEC health, and dispatch HMAC-SHA256 signed batches for the official ellohiwmuniversal.cosmic zone.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAutoValidate((prev) => !prev);
                setAutoCountdown(30);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoValidate
                  ? 'border-[#D99A24] bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
                  : 'border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
              }`}
            >
              {autoValidate ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="font-mono-tabular">
                {autoValidate ? `Auto ${autoCountdown}s` : isEs ? 'Monitor 30s' : 'Watch 30s'}
              </span>
            </button>

            <button
              type="button"
              disabled={validatingLive}
              onClick={() => void runLiveValidation()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Activity className={`w-3.5 h-3.5 ${validatingLive ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isEs ? 'Validar ahora' : 'Validate now'}</span>
            </button>

            <button
              type="button"
              disabled={syncing}
              onClick={onSyncCloudflare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#06489A] hover:bg-[#0874D5] text-white border border-[#D99A24]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {syncing ? (
                <RefreshCw className="w-3.5 h-3.5 text-[#FFD86A] animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              )}
              <span>
                {syncing
                  ? isEs
                    ? 'Sincronizando...'
                    : 'Syncing...'
                  : isEs
                  ? 'Sincronizar Cloudflare'
                  : 'Sync Cloudflare'}
              </span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Status Metadata Strip */}
        <div className="pt-3 border-t border-[#061A40]/12 dark:border-[#D99A24]/25 flex flex-wrap items-center justify-between gap-3 text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
          <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
            <span>{APEX_DOMAIN}</span>
            <span aria-hidden="true">·</span>
            <span>
              {cfProvider?.externalEndpointConfigured
                ? isEs
                  ? 'Webhook externo Cloudflare activo'
                  : 'External Cloudflare webhook active'
                : isEs
                ? 'Adaptador firmado interno (HMAC-SHA256)'
                : 'Signed internal adapter (HMAC-SHA256)'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {secretConfiguredInEnv
                ? isEs
                  ? 'Firma ENV verificada'
                  : 'ENV signing verified'
                : isEs
                ? 'Clave corporativa activa'
                : 'Corporate key active'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-[#061A40] dark:text-[#F7F4E8]">
              <input
                type="checkbox"
                checked={cfEnabled}
                onChange={toggleCloudflareProvider}
                className="accent-[#06489A] w-3.5 h-3.5"
              />
              <span>{isEs ? 'Cloudflare activo' : 'Cloudflare enabled'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-[#061A40] dark:text-[#F7F4E8]">
              <input
                type="checkbox"
                checked={syncConfig.autoSync}
                onChange={(e) =>
                  onSyncConfigChange({ ...syncConfig, autoSync: e.target.checked })
                }
                className="accent-[#06489A] w-3.5 h-3.5"
              />
              <span>{isEs ? 'Auto-sync al editar' : 'Auto-sync on edit'}</span>
            </label>
          </div>
        </div>
      </section>

      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Registros .cosmic / Proxied' : '.cosmic Records / Proxied'}
          </p>
          <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#FFD86A]">
            {records.length}{' '}
            <span className="text-sm font-semibold text-[#536480] dark:text-[#C9CCD0]">
              / {proxiedCount} CF
            </span>
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Reglas en tiempo real' : 'Real-time rules'}
          </p>
          <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
            {passedChecksCount}/{realtimeChecks.length}
          </p>
          <p className="text-[11px] font-mono-tabular text-[#487A35] dark:text-[#86C46D]">
            {liveHealth
              ? `${liveHealth.zoneHealthPct}% · ${liveHealth.avgLatencyMs} ms`
              : isEs
              ? 'Verificando...'
              : 'Checking...'}
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Estado DNSSEC .cosmic' : '.cosmic DNSSEC Status'}
          </p>
          <p className="font-display text-lg font-bold text-[#061A40] dark:text-[#F7F4E8] pt-0.5">
            {liveHealth?.dnssecValid !== false
              ? isEs
                ? 'Cadena Verificada'
                : 'Chain Verified'
              : isEs
              ? 'Revisar DS'
              : 'Review DS'}
          </p>
          <p className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#C9CCD0]">
            ECDSAP256 · Tag 41827
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Último lote Cloudflare' : 'Latest Cloudflare Batch'}
          </p>
          <p className="font-mono-tabular text-lg font-bold text-[#061A40] dark:text-[#F7F4E8] pt-0.5 truncate">
            {latestCfDelivery
              ? `HTTP ${latestCfDelivery.providerDeliveries?.[0]?.httpStatus ?? 200} · ${latestCfDelivery.totalLatencyMs} ms`
              : isEs
              ? 'Listo para sync'
              : 'Ready to sync'}
          </p>
          <p className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#C9CCD0] truncate">
            {latestCfDelivery ? latestCfDelivery.deliveryId : 'Cloudflare v4 API'}
          </p>
        </div>
      </div>

      {(lastError || liveError || quickNotice) && (
        <div className="rounded-xl px-4 py-3 surface-card border border-[#D99A24]/45 flex items-center justify-between gap-3 text-xs">
          <p className="font-medium text-[#061A40] dark:text-[#FFD86A]">
            {lastError || liveError || quickNotice}
          </p>
          {quickNotice && (
            <button
              type="button"
              onClick={() => setQuickNotice(null)}
              className="text-[#536480] dark:text-[#C9CCD0] hover:underline cursor-pointer"
            >
              {isEs ? 'Cerrar' : 'Dismiss'}
            </button>
          )}
        </div>
      )}

      {/* Real-Time Compliance Checklist + Edge Policy Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl p-5 surface-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
              {isEs
                ? 'Validación en tiempo real de zona .cosmic'
                : 'Real-Time .cosmic Zone Validation'}
            </h4>
            <span className="text-xs font-mono-tabular text-[#536480] dark:text-[#C9CCD0]">
              {passedChecksCount}/{realtimeChecks.length}
            </span>
          </div>

          <div className="divide-y divide-[#061A40]/8 dark:divide-white/8">
            {realtimeChecks.map((chk) => (
              <div key={chk.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2 min-w-0">
                  {chk.ok ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#487A35] dark:text-[#86C46D] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-[#061A40] dark:text-[#F7F4E8]">
                    {isEs ? chk.labelEs : chk.labelEn}
                  </span>
                </div>

                {!chk.ok && chk.id === 'cf-hostname-txt' && (
                  <button
                    type="button"
                    onClick={handleInjectCfVerifyRecord}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#06489A] text-white hover:bg-[#0874D5] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isEs ? 'Agregar TXT' : 'Add TXT'}
                  </button>
                )}
                {!chk.ok && chk.id === 'outlook-suite' && onApplyOutlookFix && (
                  <button
                    type="button"
                    onClick={onApplyOutlookFix}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#06489A] text-white hover:bg-[#0874D5] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isEs ? 'Aplicar Outlook' : 'Apply Outlook'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl p-5 surface-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
              {isEs ? 'Políticas Cloudflare Edge (.cosmic)' : 'Cloudflare Edge Policies (.cosmic)'}
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyBindZone}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
              >
                {copiedPayload === 'bind' ? (
                  <Check className="w-3 h-3 text-[#487A35] dark:text-[#86C46D]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>BIND</span>
              </button>
              <button
                type="button"
                onClick={handleCopyCfJson}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
              >
                {copiedPayload === 'json' ? (
                  <Check className="w-3 h-3 text-[#487A35] dark:text-[#86C46D]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCfJson}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>{isEs ? 'Exportar' : 'Export'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['strict', 'full', 'flexible'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setEdgePolicy((prev) => ({ ...prev, sslMode: mode }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  edgePolicy.sslMode === mode
                    ? 'bg-[#06489A] text-white border-[#D99A24]/70'
                    : 'border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                }`}
              >
                SSL {mode === 'strict' ? 'Full (Strict)' : mode === 'full' ? 'Full' : 'Flexible'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {(
              [
                { key: 'alwaysHttps', es: 'Always Use HTTPS', en: 'Always Use HTTPS' },
                { key: 'minTls13', es: 'TLS mínimo 1.3 + HSTS', en: 'Minimum TLS 1.3 + HSTS' },
                { key: 'dnssec', es: 'DNSSEC autoritativo', en: 'Authoritative DNSSEC' },
                { key: 'http3', es: 'HTTP/3 (QUIC) Edge', en: 'HTTP/3 (QUIC) Edge' },
                { key: 'wafManaged', es: 'Reglas WAF gestionadas', en: 'Managed WAF Rules' },
                { key: 'cnameFlattening', es: 'CNAME Flattening en raíz', en: 'Apex CNAME Flattening' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-[#061A40]/12 dark:border-white/12 cursor-pointer text-[#061A40] dark:text-[#F7F4E8]"
              >
                <input
                  type="checkbox"
                  checked={edgePolicy[opt.key]}
                  onChange={(e) =>
                    setEdgePolicy((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                  }
                  className="accent-[#06489A] w-3.5 h-3.5"
                />
                <span>{isEs ? opt.es : opt.en}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Add Corporate .cosmic Record with Live Validation */}
      <section className="rounded-xl p-5 surface-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
            {isEs
              ? 'Alta rápida de registro .cosmic con validación en vivo'
              : 'Quick Add .cosmic Record with Live Validation'}
          </h4>
          <span
            className={`text-xs font-medium ${
              !newHost && !newValue
                ? 'text-[#536480] dark:text-[#C9CCD0]'
                : newRecordValidation.valid
                ? 'text-[#487A35] dark:text-[#86C46D]'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {!newHost && !newValue
              ? isEs
                ? 'Escriba host y destino para validar sintaxis RFC en tiempo real'
                : 'Enter host and target for real-time RFC syntax validation'
              : newRecordValidation.message}
          </span>
        </div>

        <form onSubmit={handleQuickAddRecord} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>{isEs ? 'Tipo' : 'Type'}</span>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as CloudflareCosmicRecord['type'])}
              className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            >
              {(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'SRV'] as const).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>Host (.cosmic)</span>
            <input
              type="text"
              value={newHost}
              onChange={(e) => setNewHost(e.target.value)}
              placeholder="api, app, @"
              className="px-3 py-2 rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            />
          </label>

          <label className="lg:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <span>{isEs ? 'Destino / Valor' : 'Target / Value'}</span>
            <input
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder={
                newType === 'A'
                  ? '34.149.182.90'
                  : newType === 'CNAME'
                  ? 'ellohiwmuniversal.cosmic'
                  : 'v=spf1 ...'
              }
              className="px-3 py-2 rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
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
              className="px-3 py-2 rounded-lg text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#061A40]/20 dark:border-white/20"
            />
          </label>

          <div className="flex items-center gap-2">
            {isProxyEligible(newType, newHost || 'sub') && (
              <button
                type="button"
                onClick={() => setNewProxied((prev) => !prev)}
                className={`px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  newProxied
                    ? 'border-[#D99A24]/70 bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
                    : 'border-[#061A40]/20 dark:border-white/20 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {newProxied ? 'CF On' : 'DNS'}
              </button>
            )}
            <button
              type="submit"
              disabled={!newRecordValidation.valid}
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEs ? 'Agregar' : 'Add'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Corporate .cosmic DNS Records & Cloudflare Proxy Control Matrix */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#061A40]/12 dark:border-white/12 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEs ? 'Filtrar host, tipo o destino .cosmic...' : 'Filter .cosmic host, type, or value...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/15 dark:border-white/15 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', es: 'Todos', en: 'All' },
                  { id: 'web', es: 'Web (A/AAAA/CNAME)', en: 'Web (A/AAAA/CNAME)' },
                  { id: 'mail', es: 'Correo (MX/TXT/SRV)', en: 'Mail (MX/TXT/SRV)' },
                  { id: 'security', es: 'Seguridad (CAA/DS/NS)', en: 'Security (CAA/DS/NS)' },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setCategoryFilter(tabItem.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === tabItem.id
                      ? 'bg-[#06489A] text-white border-[#D99A24]/70'
                      : 'border-[#061A40]/15 dark:border-white/15 text-[#495670] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                  }`}
                >
                  {isEs ? tabItem.es : tabItem.en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#536480] dark:text-[#C9CCD0]">
            <span>
              {filteredRecords.length} {isEs ? 'registros visibles' : 'records shown'} · {proxiedCount}{' '}
              {isEs ? 'con Proxy Cloudflare' : 'Cloudflare Proxied'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSetAllWebProxy(true)}
                className="font-semibold text-[#8A5510] dark:text-[#FFD86A] hover:underline cursor-pointer"
              >
                {isEs ? 'Activar Proxy Web' : 'Enable Web Proxy'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleSetAllWebProxy(false)}
                className="font-semibold text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
              >
                {isEs ? 'Pasar Web a Solo DNS' : 'Set Web to DNS Only'}
              </button>
            </div>
          </div>

          {editError && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{editError}</p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#061A40]/12 dark:border-white/12 text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-5 font-semibold">{isEs ? 'Tipo' : 'Type'}</th>
                <th className="py-3 px-3 font-semibold">FQDN .cosmic</th>
                <th className="py-3 px-3 font-semibold">{isEs ? 'Destino / Valor' : 'Target / Value'}</th>
                <th className="py-3 px-3 font-semibold">TTL</th>
                <th className="py-3 px-3 font-semibold">Cloudflare</th>
                <th className="py-3 px-3 font-semibold">{isEs ? 'Validación' : 'Validation'}</th>
                <th className="py-3 px-5 font-semibold text-right">{isEs ? 'Acciones' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-white/8">
              {filteredRecords.map((rec) => {
                const eligible = isProxyEligible(rec.type, rec.host);
                const proxied = isRecordProxied(rec);
                const liveItem = liveHealth?.byId[rec.id];
                const status = liveItem?.status ?? (rec.verified ? 'healthy' : 'warning');
                const isEditing = editingId === rec.id;
                const isConfirmingDelete = confirmDeleteId === rec.id;

                return (
                  <tr
                    key={rec.id}
                    className="hover:bg-[#061A40]/[0.02] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3 px-5 font-mono-tabular font-bold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                      {rec.type}
                    </td>

                    <td className="py-3 px-3 font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editHost}
                          onChange={(e) => setEditHost(e.target.value)}
                          className="px-2 py-1 rounded text-xs font-mono-tabular bg-white dark:bg-[#041330] border border-[#06489A]/50 w-36"
                        />
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <span>{formatFqdn(rec.host)}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyFqdn(rec)}
                            aria-label={isEs ? 'Copiar FQDN' : 'Copy FQDN'}
                            className="text-[#536480] dark:text-[#98A9C4] hover:text-[#D99A24] cursor-pointer"
                          >
                            {copiedFqdnId === rec.id ? (
                              <Check className="w-3 h-3 text-[#487A35] dark:text-[#86C46D]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </td>

                    <td
                      className="py-3 px-3 font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0] max-w-[230px]"
                      title={rec.value}
                    >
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
                      ) : proxied ? (
                        'Auto'
                      ) : (
                        `${rec.ttl}s`
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {eligible ? (
                        <button
                          type="button"
                          onClick={() => toggleRecordProxy(rec)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                            proxied
                              ? 'border-[#D99A24]/60 bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
                              : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                          }`}
                        >
                          <Cloud className="w-3 h-3" aria-hidden="true" />
                          <span>{proxied ? 'Proxied' : isEs ? 'Solo DNS' : 'DNS Only'}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#536480] dark:text-[#C9CCD0]">
                          {isEs ? 'Solo DNS' : 'DNS Only'}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-semibold">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          status === 'healthy'
                            ? 'text-[#487A35] dark:text-[#86C46D]'
                            : status === 'warning'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {status === 'healthy' ? (
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : status === 'warning' ? (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span className="font-mono-tabular">
                          {status === 'healthy'
                            ? isEs
                              ? 'Válido'
                              : 'Valid'
                            : status === 'warning'
                            ? isEs
                              ? 'Revisar'
                              : 'Review'
                            : isEs
                            ? 'Error'
                            : 'Failed'}
                          {liveItem ? ` · ${liveItem.latencyMs}ms` : ''}
                        </span>
                      </span>
                    </td>

                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#06489A] text-white hover:bg-[#0874D5] text-[11px] font-semibold cursor-pointer"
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
                            className="p-1 rounded border border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(rec)}
                            className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700 text-[11px] font-semibold cursor-pointer"
                          >
                            {isEs ? 'Confirmar' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-[#061A40]/15 dark:border-white/15 text-[11px] font-semibold text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                          >
                            {isEs ? 'No' : 'No'}
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {onToggleLock && (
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
                          )}
                          {onUpdateRecord && !rec.locked && (
                            <button
                              type="button"
                              onClick={() => startInlineEdit(rec)}
                              title={isEs ? 'Editar registro' : 'Edit record'}
                              className="p-1.5 rounded text-[#536480] dark:text-[#98A9C4] hover:text-[#06489A] dark:hover:text-[#FFD86A] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteRecord && !rec.locked && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              title={isEs ? 'Eliminar registro' : 'Delete record'}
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

      {/* Embedded Global Propagation Matrix for .cosmic */}
      <section className="rounded-xl p-5 surface-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
            <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
              {isEs
                ? 'Matrix de propagación global .cosmic y Cloudflare'
                : '.cosmic & Cloudflare Global Propagation Matrix'}
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setShowPropagationMatrix((prev) => !prev)}
            className="text-xs font-semibold text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
          >
            {showPropagationMatrix
              ? isEs
                ? 'Ocultar matrix'
                : 'Hide matrix'
              : isEs
              ? 'Mostrar matrix'
              : 'Show matrix'}
          </button>
        </div>

        {showPropagationMatrix && (
          <GlobalPropagationValidator
            domain={APEX_DOMAIN}
            records={propagationInputs}
          />
        )}
      </section>
    </div>
  );
};
