import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Pause,
  Play,
  Radio,
  ScrollText,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

type VerificationStatus =
  | 'verified'
  | 'unsigned'
  | 'invalid_signature'
  | 'expired_timestamp'
  | 'invalid_payload'
  | 'internal_signed';

type SourceService =
  | 'cloudflare'
  | 'aws-route53'
  | 'gcp-cloud-dns'
  | 'azure-dns'
  | 'propagation-monitor'
  | 'dns-sync-internal'
  | 'external';

interface IncomingWebhookLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  endpoint: string;
  method: string;
  sourceService: SourceService;
  eventType: string;
  zone: string;
  httpStatus: number;
  verificationStatus: VerificationStatus;
  latencyMs: number;
  sourceIp: string;
  payloadSizeBytes: number;
  payloadSha256: string;
  recordCount: number | null;
  headers: Record<string, string>;
  payloadPreview: string;
  errorDetail?: string;
}

interface WebhookLogsSummary {
  total: number;
  verifiedCount: number;
  unsignedCount: number;
  rejectedCount: number;
  avgLatencyMs: number;
  lastReceivedAt: string | null;
}

interface EndpointMeta {
  path: string;
  method: string;
  labelEs: string;
  labelEn: string;
}

interface WebhookLogsSnapshot {
  zone: string;
  zoneLabel: string;
  watchersCount: number;
  secretConfiguredInEnv: boolean;
  endpoints: EndpointMeta[];
  summary: WebhookLogsSummary;
  logs: IncomingWebhookLogEntry[];
}

interface DnsWebhookLogsTabProps {
  zone?: string;
}

function formatTime(iso: string | null, isEs: boolean): string {
  if (!iso) return isEs ? 'Sin registros' : 'No events';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(isEs ? 'es-ES' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(iso: string, isEs: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(isEs ? 'es-ES' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const SOURCE_LABELS: Record<SourceService, string> = {
  cloudflare: 'Cloudflare',
  'aws-route53': 'AWS Route 53',
  'gcp-cloud-dns': 'Google Cloud DNS',
  'azure-dns': 'Azure DNS',
  'propagation-monitor': 'Monitor Propagación',
  'dns-sync-internal': 'DNS Sync Interno',
  external: 'Externo',
};

export function DnsWebhookLogsTab({ zone = 'ellohiwmuniversal.cosmic' }: DnsWebhookLogsTabProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [connState, setConnState] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [watchersCount, setWatchersCount] = useState(0);
  const [secretConfiguredInEnv, setSecretConfiguredInEnv] = useState(false);
  const [endpoints, setEndpoints] = useState<EndpointMeta[]>([]);
  const [logs, setLogs] = useState<IncomingWebhookLogEntry[]>([]);
  const [summary, setSummary] = useState<WebhookLogsSummary>({
    total: 0,
    verifiedCount: 0,
    unsignedCount: 0,
    rejectedCount: 0,
    avgLatencyMs: 0,
    lastReceivedAt: null,
  });

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const bufferedRef = useRef<IncomingWebhookLogEntry[]>([]);
  const [bufferedCount, setBufferedCount] = useState(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [endpointFilter, setEndpointFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'unsigned' | 'rejected'>('all');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    let closed = false;
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      setConnState((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));
      es = new EventSource('/api/cosmic/webhook-logs/stream');

      es.onopen = () => {
        if (!closed) setConnState('live');
      };

      es.addEventListener('init', (evt) => {
        try {
          const data = JSON.parse((evt as MessageEvent).data) as WebhookLogsSnapshot;
          if (closed) return;
          setConnState('live');
          setWatchersCount(data.watchersCount ?? 0);
          setSecretConfiguredInEnv(Boolean(data.secretConfiguredInEnv));
          setEndpoints(Array.isArray(data.endpoints) ? data.endpoints : []);
          setSummary(data.summary);
          setLogs(Array.isArray(data.logs) ? data.logs : []);
          if (data.logs && data.logs.length > 0) {
            setSelectedId((prev) => prev || data.logs[0].id);
          }
        } catch {
          // ignore malformed payload
        }
      });

      es.addEventListener('log:created', (evt) => {
        try {
          const data = JSON.parse((evt as MessageEvent).data) as {
            entry: IncomingWebhookLogEntry;
            summary: WebhookLogsSummary;
          };
          if (closed || !data.entry) return;
          setSummary(data.summary);
          if (pausedRef.current) {
            bufferedRef.current = [data.entry, ...bufferedRef.current].slice(0, 100);
            setBufferedCount(bufferedRef.current.length);
            return;
          }
          setLogs((prev) => [data.entry, ...prev].slice(0, 200));
          setSelectedId((prev) => prev || data.entry.id);
        } catch {
          // ignore
        }
      });

      es.addEventListener('logs:cleared', (evt) => {
        try {
          const data = JSON.parse((evt as MessageEvent).data) as { summary: WebhookLogsSummary };
          if (closed) return;
          setLogs([]);
          bufferedRef.current = [];
          setBufferedCount(0);
          setSelectedId(null);
          if (data.summary) setSummary(data.summary);
        } catch {
          // ignore
        }
      });

      es.addEventListener('presence', (evt) => {
        try {
          const data = JSON.parse((evt as MessageEvent).data) as { watchersCount?: number };
          if (!closed && typeof data.watchersCount === 'number') {
            setWatchersCount(data.watchersCount);
          }
        } catch {
          // ignore
        }
      });

      es.onerror = () => {
        if (es) {
          es.close();
          es = null;
        }
        if (closed) return;
        setConnState('reconnecting');
        retryTimer = setTimeout(connect, 4000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (es) es.close();
    };
  }, []);

  const handleTogglePause = () => {
    if (paused) {
      if (bufferedRef.current.length > 0) {
        const pending = bufferedRef.current;
        bufferedRef.current = [];
        setBufferedCount(0);
        setLogs((prev) => [...pending, ...prev].slice(0, 200));
      }
      setPaused(false);
    } else {
      setPaused(true);
    }
  };

  const handleSendSignedTest = async () => {
    setSendingTest(true);
    setNotice(null);
    try {
      const res = await fetch('/api/cosmic/webhook-logs/send-signed-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: '/api/webhooks/dns-propagation' }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; deliveryId?: string };
      if (!res.ok || !data.ok) {
        setNotice({
          kind: 'err',
          text: data.error || (isEs ? 'No se pudo enviar la prueba firmada.' : 'Failed to send signed probe.'),
        });
        return;
      }
      setNotice({
        kind: 'ok',
        text: isEs
          ? `Petición HMAC-SHA256 verificada enviada (${data.deliveryId}). Aparece en vivo en el log.`
          : `Verified HMAC-SHA256 probe sent (${data.deliveryId}). Streaming live in the log.`,
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red enviando la prueba.' : 'Network error sending probe.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleClearLogs = async () => {
    setClearing(true);
    try {
      await fetch('/api/cosmic/webhook-logs', { method: 'DELETE' });
    } finally {
      setClearing(false);
    }
  };

  const handleCopy = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (endpointFilter !== 'all' && entry.endpoint !== endpointFilter) return false;
      if (statusFilter === 'verified') {
        if (entry.verificationStatus !== 'verified' && entry.verificationStatus !== 'internal_signed') {
          return false;
        }
      } else if (statusFilter === 'unsigned') {
        if (entry.verificationStatus !== 'unsigned') return false;
      } else if (statusFilter === 'rejected') {
        if (
          entry.verificationStatus === 'verified' ||
          entry.verificationStatus === 'internal_signed' ||
          entry.verificationStatus === 'unsigned'
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        entry.eventType.toLowerCase().includes(q) ||
        entry.sourceService.toLowerCase().includes(q) ||
        entry.endpoint.toLowerCase().includes(q) ||
        entry.zone.toLowerCase().includes(q) ||
        entry.sourceIp.toLowerCase().includes(q) ||
        entry.payloadPreview.toLowerCase().includes(q)
      );
    });
  }, [logs, endpointFilter, statusFilter, searchQuery]);

  const selectedEntry = useMemo(
    () => filteredLogs.find((l) => l.id === selectedId) || filteredLogs[0] || null,
    [filteredLogs, selectedId]
  );

  const verificationBadge = (status: VerificationStatus) => {
    if (status === 'verified' || status === 'internal_signed') {
      return {
        label:
          status === 'verified'
            ? isEs
              ? 'HMAC válido'
              : 'HMAC valid'
            : isEs
            ? 'Interno firmado'
            : 'Internal signed',
        cls: 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]',
        Icon: ShieldCheck,
      };
    }
    if (status === 'unsigned') {
      return {
        label: isEs ? 'Sin firmar' : 'Unsigned',
        cls: 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]',
        Icon: AlertCircle,
      };
    }
    return {
      label:
        status === 'expired_timestamp'
          ? isEs
            ? 'Firma expirada'
            : 'Expired sig'
          : status === 'invalid_payload'
          ? isEs
            ? 'Payload inválido'
            : 'Bad payload'
          : isEs
          ? 'Firma inválida'
          : 'Invalid sig',
      cls: 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]',
      Icon: ShieldAlert,
    };
  };

  const httpBadgeCls = (code: number) =>
    code >= 200 && code < 300
      ? 'bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
      : code === 429
      ? 'bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
      : 'bg-[#B8281A]/12 text-[#B8281A] dark:text-[#F48A7E]';

  const origin = typeof window !== 'undefined' ? window.location.origin : `https://www.${zone}`;
  const curlExample = `curl -X POST "${origin}/api/webhooks/dns-propagation" \\
  -H "Content-Type: application/json" \\
  -H "x-ellohiwm-event: dns.propagation.updated" \\
  -H "x-ellohiwm-zone: ${zone}" \\
  -d '{"source":"cloudflare","eventType":"dns.propagation.updated","zone":"${zone}","recordCount":1}'`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold border border-[#D99A24]/40 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
              <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEs
                  ? `Logs de Webhooks Entrantes · @${zone}`
                  : `Incoming Webhook Logs · @${zone}`}
              </span>
            </div>
            <h3 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Inspector en Tiempo Real de Peticiones DNS y Propagación'
                : 'Real-Time DNS & Propagation Webhook Request Inspector'}
            </h3>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
              {isEs
                ? `Supervisa al instante cada petición HTTP entrante de proveedores DNS y monitores de propagación hacia @${zone}. Las firmas HMAC, tokens y claves sensibles se ocultan automáticamente antes de mostrarse.`
                : `Monitor every incoming HTTP webhook from DNS providers and propagation monitors for @${zone} in real time. HMAC signatures, tokens, and sensitive keys are automatically redacted before display.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-medium ${
                connState === 'live'
                  ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                  : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
              }`}
            >
              <Radio
                className={`w-3.5 h-3.5 ${connState === 'live' && !paused ? 'animate-pulse' : ''}`}
                aria-hidden="true"
              />
              <span>
                {paused
                  ? isEs
                    ? `En pausa${bufferedCount > 0 ? ` (+${bufferedCount})` : ''}`
                    : `Paused${bufferedCount > 0 ? ` (+${bufferedCount})` : ''}`
                  : connState === 'live'
                  ? isEs
                    ? 'En vivo (SSE)'
                    : 'Live (SSE)'
                  : connState === 'reconnecting'
                  ? isEs
                    ? 'Reconectando…'
                    : 'Reconnecting…'
                  : isEs
                  ? 'Conectando…'
                  : 'Connecting…'}
              </span>
            </span>

            <span
              title={isEs ? 'Sesiones conectadas al flujo de logs' : 'Connected log watchers'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white/75 dark:bg-[#041330] text-[11px] font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0]"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{watchersCount}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-medium ${
                secretConfiguredInEnv
                  ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                  : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
              }`}
            >
              {secretConfiguredInEnv ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {secretConfiguredInEnv
                  ? isEs
                    ? 'Firma HMAC estricta'
                    : 'Strict HMAC active'
                  : isEs
                  ? 'Clave env pendiente'
                  : 'Env secret pending'}
              </span>
            </span>
          </div>
        </div>

        {/* Registered Receiver Endpoints */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
          {endpoints.map((ep) => (
            <div
              key={ep.path}
              className="rounded-lg px-3 py-2.5 bg-white/80 dark:bg-[#041330]/85 border border-[#061A40]/10 dark:border-[#C9CCD0]/15 flex items-center justify-between gap-2 min-w-0"
            >
              <div className="min-w-0">
                <p className="text-[11px] text-[#536480] dark:text-[#98A9C4] truncate">
                  {isEs ? ep.labelEs : ep.labelEn}
                </p>
                <p className="font-mono-tabular text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8] truncate">
                  <span className="text-[#06489A] dark:text-[#66C4FF] mr-1">{ep.method}</span>
                  {ep.path}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(ep.path, `${origin}${ep.path}`)}
                aria-label={`Copy ${ep.path}`}
                className="p-1.5 rounded-md border border-[#061A40]/12 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#2B3D5E] dark:text-[#C9CCD0] shrink-0 cursor-pointer"
              >
                {copiedKey === ep.path ? (
                  <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Toolbar Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {secretConfiguredInEnv
              ? isEs
                ? 'Las peticiones sin firma válida a /api/webhooks/dns-propagation se rechazan con HTTP 401 y quedan registradas.'
                : 'Unsigned/invalid requests to /api/webhooks/dns-propagation are rejected with HTTP 401 and logged.'
              : isEs
              ? 'Configura DNS_SYNC_WEBHOOK_SECRET en Settings > Secrets para exigir firma HMAC estricta en producción.'
              : 'Set DNS_SYNC_WEBHOOK_SECRET in Settings > Secrets to strictly require HMAC signatures in production.'}
          </p>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleSendSignedTest()}
              disabled={sendingTest}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {sendingTest
                  ? isEs
                    ? 'Enviando…'
                    : 'Sending…'
                  : isEs
                  ? 'Enviar prueba firmada'
                  : 'Send signed probe'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/25 bg-white/80 dark:bg-[#041330] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>
                {paused
                  ? isEs
                    ? 'Reanudar'
                    : 'Resume'
                  : isEs
                  ? 'Pausar'
                  : 'Pause'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleClearLogs()}
              disabled={clearing || logs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#B8281A]/30 text-xs font-medium text-[#B8281A] dark:text-[#F48A7E] hover:bg-[#B8281A]/10 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEs ? 'Limpiar logs' : 'Clear logs'}</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-lg px-3.5 py-2 text-xs border ${
              notice.kind === 'ok'
                ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                : notice.kind === 'warn'
                ? 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
                : 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
            }`}
          >
            {notice.text}
          </div>
        )}
      </section>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: isEs ? 'Total recibidos' : 'Total received', value: String(summary.total) },
          { label: isEs ? 'Verificados (HMAC)' : 'Verified (HMAC)', value: String(summary.verifiedCount) },
          { label: isEs ? 'Sin firmar' : 'Unsigned', value: String(summary.unsignedCount) },
          { label: isEs ? 'Rechazados / error' : 'Rejected / error', value: String(summary.rejectedCount) },
          {
            label: isEs ? 'Latencia prom.' : 'Avg latency',
            value: summary.avgLatencyMs > 0 ? `${summary.avgLatencyMs} ms` : '—',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl p-4 surface-card space-y-1">
            <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">{kpi.label}</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isEs
                ? 'Filtrar por evento, proveedor, IP, ruta o contenido JSON…'
                : 'Filter by event, provider, IP, path, or JSON payload…'
            }
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
          />
        </div>

        <select
          value={endpointFilter}
          onChange={(e) => setEndpointFilter(e.target.value)}
          className="min-h-[40px] px-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
        >
          <option value="all">{isEs ? 'Todos los endpoints' : 'All endpoints'}</option>
          <option value="/api/webhooks/dns-propagation">/api/webhooks/dns-propagation</option>
          <option value="/api/webhooks/dns-sync-receiver">/api/webhooks/dns-sync-receiver</option>
          <option value="/api/cosmic/dns-sync/webhook">/api/cosmic/dns-sync/webhook</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'verified' | 'unsigned' | 'rejected')
          }
          className="min-h-[40px] px-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]"
        >
          <option value="all">{isEs ? 'Todos los estados' : 'All statuses'}</option>
          <option value="verified">{isEs ? 'Verificados (HMAC)' : 'Verified (HMAC)'}</option>
          <option value="unsigned">{isEs ? 'Sin firmar' : 'Unsigned'}</option>
          <option value="rejected">{isEs ? 'Rechazados / error' : 'Rejected / error'}</option>
        </select>
      </div>

      {/* Main Split View: Live Stream List + Payload Inspector */}
      {filteredLogs.length === 0 ? (
        <section className="rounded-xl p-8 surface-card space-y-4">
          <div className="space-y-1 text-center max-w-xl mx-auto">
            <p className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {logs.length === 0
                ? isEs
                  ? 'Aún no se han recibido peticiones de webhook DNS'
                  : 'No incoming DNS webhook requests yet'
                : isEs
                ? 'Ningún registro coincide con los filtros actuales'
                : 'No webhook logs match the current filters'}
            </p>
            <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
              {isEs
                ? 'Usa "Enviar prueba firmada" para validar el receptor HMAC al instante, o envía un POST desde tu proveedor DNS a:'
                : 'Click "Send signed probe" to verify the HMAC receiver live, or send a POST from your DNS provider to:'}
            </p>
          </div>

          {logs.length === 0 && (
            <div className="rounded-lg bg-[#061A40] text-[#F7F4E8] p-4 space-y-2 max-w-3xl mx-auto">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#FFD86A]">
                  cURL Example
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('curl', curlExample)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-white/20 text-[10px] font-mono-tabular hover:border-[#FFD86A] cursor-pointer"
                >
                  {copiedKey === 'curl' ? (
                    <Check className="w-3 h-3 text-[#86C46D]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{isEs ? 'Copiar' : 'Copy'}</span>
                </button>
              </div>
              <pre className="font-mono-tabular text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap break-all">
                {curlExample}
              </pre>
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Request Feed */}
          <section className="xl:col-span-6 rounded-xl surface-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 flex items-center justify-between text-xs">
              <span className="font-display font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? `Peticiones (${filteredLogs.length})`
                  : `Requests (${filteredLogs.length})`}
              </span>
              <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                {isEs ? 'Último: ' : 'Latest: '}
                {formatTime(summary.lastReceivedAt, isEs)}
              </span>
            </div>

            <div className="max-h-[540px] overflow-y-auto divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredLogs.map((entry) => {
                const active = selectedEntry?.id === entry.id;
                const badge = verificationBadge(entry.verificationStatus);
                const BadgeIcon = badge.Icon;

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full text-left px-4 py-3 space-y-1.5 transition-corporate cursor-pointer ${
                      active
                        ? 'bg-[#06489A]/8 dark:bg-[#06489A]/25 border-l-2 border-l-[#D99A24]'
                        : 'hover:bg-[#061A40]/[0.03] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-semibold ${httpBadgeCls(
                            entry.httpStatus
                          )}`}
                        >
                          {entry.httpStatus}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                          {entry.eventType}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                        {formatTime(entry.timestamp, isEs)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-tabular text-[#536480] dark:text-[#98A9C4] truncate">
                        {entry.endpoint}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono-tabular ${badge.cls}`}
                      >
                        <BadgeIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                      <span>{SOURCE_LABELS[entry.sourceService]}</span>
                      <span>·</span>
                      <span>{entry.latencyMs} ms</span>
                      <span>·</span>
                      <span>{entry.payloadSizeBytes} B</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Inspector Detail */}
          <section className="xl:col-span-6 rounded-xl surface-card p-5 space-y-4">
            {selectedEntry && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 pb-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono-tabular text-xs font-semibold ${httpBadgeCls(
                          selectedEntry.httpStatus
                        )}`}
                      >
                        {selectedEntry.method} {selectedEntry.httpStatus}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {selectedEntry.eventType}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4] break-all">
                      {selectedEntry.endpoint}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                    {formatDateTime(selectedEntry.timestamp, isEs)}
                  </span>
                </div>

                {selectedEntry.errorDetail && (
                  <div className="rounded-lg px-3 py-2 border border-[#B8281A]/40 bg-[#B8281A]/10 text-xs text-[#B8281A] dark:text-[#F48A7E]">
                    {selectedEntry.errorDetail}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Origen' : 'Source'}
                    </p>
                    <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                      {SOURCE_LABELS[selectedEntry.sourceService]}
                    </p>
                  </div>
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">IP</p>
                    <p className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] truncate">
                      {selectedEntry.sourceIp}
                    </p>
                  </div>
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Zona' : 'Zone'}
                    </p>
                    <p className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] truncate">
                      @{selectedEntry.zone}
                    </p>
                  </div>
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Latencia' : 'Latency'}
                    </p>
                    <p className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
                      {selectedEntry.latencyMs} ms
                    </p>
                  </div>
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Tamaño' : 'Size'}
                    </p>
                    <p className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
                      {selectedEntry.payloadSizeBytes} bytes
                    </p>
                  </div>
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.03] dark:bg-white/[0.03]">
                    <p className="text-[#536480] dark:text-[#98A9C4]">SHA-256</p>
                    <p className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] truncate">
                      {selectedEntry.payloadSha256.slice(0, 14)}…
                    </p>
                  </div>
                </div>

                {/* Redacted Headers */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Encabezados (secretos ocultos)' : 'Headers (secrets redacted)'}
                  </p>
                  <div className="rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/15 divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10 text-[11px] font-mono-tabular max-h-40 overflow-y-auto">
                    {Object.entries(selectedEntry.headers).map(([k, v]) => (
                      <div key={k} className="px-3 py-1.5 flex gap-2">
                        <span className="text-[#06489A] dark:text-[#66C4FF] shrink-0">{k}:</span>
                        <span className="text-[#061A40] dark:text-[#F7F4E8] break-all">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payload Preview */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#536480] dark:text-[#98A9C4]">
                      {isEs ? 'Payload JSON recibido' : 'Received JSON Payload'}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy('payload', selectedEntry.payloadPreview)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[10px] font-mono-tabular hover:border-[#D99A24] cursor-pointer"
                    >
                      {copiedKey === 'payload' ? (
                        <Check className="w-3 h-3 text-[#2E5420] dark:text-[#86C46D]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{isEs ? 'Copiar JSON' : 'Copy JSON'}</span>
                    </button>
                  </div>
                  <pre className="rounded-lg bg-[#061A40] text-[#F7F4E8] p-3.5 text-[11px] font-mono-tabular leading-relaxed overflow-auto max-h-64 whitespace-pre-wrap break-all">
                    {selectedEntry.payloadPreview}
                  </pre>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
