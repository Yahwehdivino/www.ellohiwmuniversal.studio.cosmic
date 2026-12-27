import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  KeyRound,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Webhook,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type CloudDnsProviderId =
  | 'cloudflare'
  | 'aws-route53'
  | 'gcp-cloud-dns'
  | 'azure-dns'
  | 'custom-webhook';

export interface ProviderDeliveryResult {
  provider: CloudDnsProviderId;
  providerLabel: string;
  targetEndpoint: string;
  mode: 'live-external-webhook' | 'signed-internal-dispatch' | 'blocked';
  httpStatus: number;
  ok: boolean;
  latencyMs: number;
  detailEs: string;
  detailEn: string;
}

export interface DnsSyncDeliveryReceipt {
  deliveryId: string;
  eventType: string;
  zone: string;
  recordCount: number;
  timestamp: string;
  payloadSha256: string;
  signatureHeader: string;
  ok: boolean;
  totalLatencyMs: number;
  providerDeliveries: ProviderDeliveryResult[];
}

export interface DnsSyncWebhookConfig {
  autoSync: boolean;
  providers: CloudDnsProviderId[];
  customWebhookUrl: string;
}

export interface DnsSyncProviderStatus {
  id: CloudDnsProviderId;
  label: string;
  envVar: string | null;
  externalEndpointConfigured: boolean;
}

interface DnsSyncWebhookPanelProps {
  recordCount: number;
  config: DnsSyncWebhookConfig;
  onConfigChange: (next: DnsSyncWebhookConfig) => void;
  providerStatuses: DnsSyncProviderStatus[];
  secretConfiguredInEnv: boolean;
  deliveries: DnsSyncDeliveryReceipt[];
  syncing: boolean;
  lastError: string | null;
  onManualSync: () => void;
}

const PROVIDER_CATALOG: {
  id: CloudDnsProviderId;
  name: string;
  badge: string;
  descEs: string;
  descEn: string;
}[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare DNS (v4 Zones API)',
    badge: 'Anycast Proxy',
    descEs: 'Despacha lotes CloudflareDnsBatch firmados para A, AAAA, CNAME, TXT, MX, CAA y SRV.',
    descEn: 'Dispatches signed CloudflareDnsBatch payloads for A, AAAA, CNAME, TXT, MX, CAA, and SRV.',
  },
  {
    id: 'aws-route53',
    name: 'AWS Route 53 (ChangeBatch)',
    badge: 'UPSERT Batch',
    descEs: 'Genera lotes Route53ChangeBatch en tiempo real al crear o editar registros .cosmic.',
    descEn: 'Generates real-time Route53ChangeBatch sets whenever .cosmic records are created or updated.',
  },
  {
    id: 'gcp-cloud-dns',
    name: 'Google Cloud DNS (ManagedZones)',
    badge: 'ManagedZone',
    descEs: 'Sincroniza additions/deletions sobre la zona gestionada ellohiwmuniversal-cosmic.',
    descEn: 'Synchronizes zone additions over the ellohiwmuniversal-cosmic managed zone.',
  },
  {
    id: 'azure-dns',
    name: 'Microsoft Azure DNS (RecordSets)',
    badge: 'ARM RecordSets',
    descEs: 'Publica cambios AzureDnsRecordSetBatch compatibles con correo corporativo Outlook.',
    descEn: 'Publishes AzureDnsRecordSetBatch changes aligned with corporate Outlook mail routing.',
  },
  {
    id: 'custom-webhook',
    name: 'Custom HTTPS Webhook Endpoint',
    badge: 'HTTPS + HMAC',
    descEs: 'Envía el envelope JSON firmado con HMAC-SHA256 hacia su receptor HTTPS externo.',
    descEn: 'Delivers an HMAC-SHA256 signed JSON envelope to your external HTTPS receiver.',
  },
];

export const DnsSyncWebhookPanel: React.FC<DnsSyncWebhookPanelProps> = ({
  recordCount,
  config,
  onConfigChange,
  providerStatuses,
  secretConfiguredInEnv,
  deliveries,
  syncing,
  lastError,
  onManualSync,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const latest = deliveries[0] || null;
  const customEnabled = config.providers.includes('custom-webhook');
  const trimmedCustomUrl = config.customWebhookUrl.trim();
  const customUrlValidSyntax =
    !trimmedCustomUrl || trimmedCustomUrl.toLowerCase().startsWith('https://');

  const toggleProvider = (providerId: CloudDnsProviderId) => {
    const exists = config.providers.includes(providerId);
    const nextProviders = exists
      ? config.providers.filter((p) => p !== providerId)
      : [...config.providers, providerId];
    onConfigChange({
      ...config,
      providers: nextProviders.length > 0 ? nextProviders : [providerId],
    });
  };

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <section className="rounded-2xl p-6 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Webhook className="w-5 h-5 dns-gold-text" aria-hidden="true" />
              <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {isEs
                  ? 'Webhook Automatizado de Sincronización DNS en Tiempo Real'
                  : 'Automated Real-Time DNS Synchronization Webhook'}
              </h4>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono-tabular font-semibold ${
                  config.autoSync ? 'dns-status-ok' : 'dns-status-warn'
                }`}
              >
                {config.autoSync
                  ? isEs
                    ? 'AUTO-SYNC ACTIVO'
                    : 'AUTO-SYNC LIVE'
                  : isEs
                    ? 'MODO MANUAL'
                    : 'MANUAL MODE'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] max-w-3xl leading-relaxed">
              {isEs
                ? `Cada alta, edición, verificación o sincronización de registros DNS en ellohiwmuniversal.cosmic (${recordCount} registros activos) dispara un webhook firmado con HMAC-SHA256 hacia los proveedores cloud seleccionados.`
                : `Every creation, update, verification, or Outlook sync on ellohiwmuniversal.cosmic (${recordCount} active records) dispatches an HMAC-SHA256 signed webhook to your selected cloud DNS providers.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={config.autoSync}
              onClick={() => onConfigChange({ ...config, autoSync: !config.autoSync })}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                config.autoSync
                  ? 'border-[#487A35]/45 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
                  : 'nav-panel-btn'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${config.autoSync ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {config.autoSync
                  ? isEs
                    ? 'Sincronización automática: ON'
                    : 'Real-time Auto-Sync: ON'
                  : isEs
                    ? 'Sincronización automática: OFF'
                    : 'Real-time Auto-Sync: OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onManualSync}
              disabled={syncing || recordCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {syncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {syncing
                  ? isEs
                    ? 'Sincronizando...'
                    : 'Syncing...'
                  : isEs
                    ? 'Sincronizar Ahora'
                    : 'Sync Now'}
              </span>
            </button>
          </div>
        </div>

        {/* Status Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="rounded-lg p-3 dns-subrow space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] block">
              {isEs ? 'Último despacho' : 'Latest delivery'}
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] block truncate">
              {latest ? latest.deliveryId : isEs ? 'En espera de envío' : 'Awaiting dispatch'}
            </span>
          </div>
          <div className="rounded-lg p-3 dns-subrow space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] block">
              {isEs ? 'Proveedores activos' : 'Active providers'}
            </span>
            <span className="font-mono-tabular text-xs font-semibold dns-gold-text block">
              {config.providers.length} / {PROVIDER_CATALOG.length}
            </span>
          </div>
          <div className="rounded-lg p-3 dns-subrow space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] block">
              {isEs ? 'Firma criptográfica' : 'Cryptographic signing'}
            </span>
            <span className="font-mono-tabular text-xs font-semibold dns-accent-text inline-flex items-center gap-1">
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                HMAC-SHA256 ({secretConfiguredInEnv ? 'ENV' : 'Server Runtime'})
              </span>
            </span>
          </div>
          <div className="rounded-lg p-3 dns-subrow space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] block">
              {isEs ? 'Latencia último lote' : 'Latest batch latency'}
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] block">
              {latest ? `${latest.totalLatencyMs} ms · ${latest.recordCount} reg.` : '—'}
            </span>
          </div>
        </div>
      </section>

      {lastError && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 border border-red-500/35 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{lastError}</span>
        </div>
      )}

      {/* Cloud Provider Targets */}
      <section className="rounded-2xl p-6 surface-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h5 className="font-display text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Cloud className="w-4 h-4 dns-accent-text" aria-hidden="true" />
              <span>
                {isEs
                  ? 'Proveedores Cloud de Destino y Webhook HTTPS'
                  : 'Target Cloud Providers & HTTPS Webhook'}
              </span>
            </h5>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isEs
                ? 'Active los adaptadores cloud que recibirán actualizaciones automáticas de la zona .cosmic.'
                : 'Enable the cloud adapters that receive real-time .cosmic DNS zone updates.'}
            </p>
          </div>
          <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
            Header: x-ellohiwm-dns-signature
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {PROVIDER_CATALOG.map((item) => {
            const active = config.providers.includes(item.id);
            const srvStatus = providerStatuses.find((s) => s.id === item.id);
            const liveConfigured = Boolean(srvStatus?.externalEndpointConfigured);

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleProvider(item.id)}
                className={`text-left rounded-xl p-4 border transition-corporate cursor-pointer space-y-2 ${
                  active
                    ? 'border-[#D99A24]/65 bg-[#D99A24]/8 dark:bg-[#D99A24]/12'
                    : 'border-[var(--border-subtle)] hover:border-[#D99A24]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{item.name}</p>
                    <p className="text-[11px] font-mono-tabular dns-gold-text">{item.badge}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono-tabular font-semibold shrink-0 ${
                      active ? 'dns-status-ok' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {isEs ? item.descEs : item.descEn}
                </p>
                <div className="pt-1 flex items-center justify-between text-[10px] font-mono-tabular text-[var(--text-muted)]">
                  <span>
                    {item.id === 'custom-webhook'
                      ? isEs
                        ? 'Destino HTTPS configurable'
                        : 'Configurable HTTPS target'
                      : liveConfigured
                        ? isEs
                          ? 'Endpoint externo activo'
                          : 'External endpoint live'
                        : isEs
                          ? 'Adaptador firmado interno'
                          : 'Signed internal adapter'}
                  </span>
                  {srvStatus?.envVar && <span>{srvStatus.envVar}</span>}
                </div>
              </button>
            );
          })}
        </div>

        {customEnabled && (
          <div className="rounded-xl p-4 dns-subrow space-y-2.5 border border-[#D99A24]/35">
            <label
              htmlFor="custom-dns-webhook-url"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              {isEs
                ? 'URL HTTPS del Webhook Personalizado'
                : 'Custom HTTPS Webhook URL'}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="custom-dns-webhook-url"
                type="url"
                value={config.customWebhookUrl}
                onChange={(e) =>
                  onConfigChange({ ...config, customWebhookUrl: e.target.value })
                }
                placeholder="https://dns-sync.your-cloud.example/webhooks/cosmic"
                className="flex-1 px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={onManualSync}
                disabled={syncing || !trimmedCustomUrl || !customUrlValidSyntax}
                className="px-4 py-2 rounded-lg dns-cta-primary text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isEs ? 'Probar envío HTTPS' : 'Test HTTPS Dispatch'}
              </button>
            </div>
            <p
              className={`text-[11px] ${
                customUrlValidSyntax
                  ? 'text-[var(--text-muted)]'
                  : 'text-red-600 dark:text-red-400 font-medium'
              }`}
            >
              {customUrlValidSyntax
                ? isEs
                  ? 'Por seguridad, solo se permiten endpoints públicos HTTPS (se bloquean direcciones locales, privadas o con credenciales incrustadas).'
                  : 'For security, only public HTTPS endpoints are permitted (private, loopback, and credentialed URLs are blocked).'
                : isEs
                  ? 'La URL debe comenzar obligatoriamente con https://'
                  : 'URL must start with https://'}
            </p>
          </div>
        )}
      </section>

      {/* Delivery Log */}
      <section className="rounded-2xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h5 className="font-display text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 dns-accent-text" aria-hidden="true" />
              <span>
                {isEs
                  ? 'Historial de Entregas Webhook en Tiempo Real'
                  : 'Real-Time Webhook Delivery Log'}
              </span>
            </h5>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isEs
                ? 'Registro auditado de los últimos lotes firmados enviados desde el servidor.'
                : 'Audited ledger of recent signed DNS sync batches dispatched from the server.'}
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {deliveries.length} {isEs ? 'entregas' : 'deliveries'}
          </span>
        </div>

        {deliveries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-[var(--text-primary)] font-medium">
              {isEs
                ? 'Aún no se ha ejecutado ninguna sincronización en esta sesión.'
                : 'No DNS webhook sync has been dispatched in this session yet.'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {isEs
                ? 'Pulse "Sincronizar Ahora" o modifique cualquier registro DNS para ver el envío firmado en tiempo real.'
                : 'Click "Sync Now" or modify any DNS record to inspect the live signed dispatch.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {deliveries.slice(0, 12).map((receipt) => (
              <div key={receipt.deliveryId} className="p-5 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {receipt.ok ? (
                      <CheckCircle2 className="w-4 h-4 dns-accent-text shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                      {receipt.deliveryId}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono-tabular bg-[#D99A24]/15 dns-gold-text">
                      {receipt.eventType}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] font-mono-tabular">
                      {receipt.recordCount} {isEs ? 'registros' : 'records'} · {receipt.totalLatencyMs} ms
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {receipt.timestamp.replace('T', ' ').slice(0, 19)} UTC
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <KeyRound className="w-3 h-3 dns-gold-text" aria-hidden="true" />
                    SHA-256: {receipt.payloadSha256.slice(0, 16)}…
                  </span>
                  <span>
                    Sig: {receipt.signatureHeader.slice(0, 26)}…
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {receipt.providerDeliveries.map((pd) => (
                    <div
                      key={`${receipt.deliveryId}-${pd.provider}`}
                      className="rounded-lg px-3 py-2 dns-subrow flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {pd.ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 dns-accent-text shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                          )}
                          <span className="font-semibold text-[var(--text-primary)] truncate">
                            {pd.providerLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {isEs ? pd.detailEs : pd.detailEn}
                        </p>
                      </div>
                      <span
                        className={`font-mono-tabular text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          pd.ok ? 'dns-status-ok' : 'bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        HTTP {pd.httpStatus} · {pd.latencyMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
