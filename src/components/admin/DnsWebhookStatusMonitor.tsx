import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Radio,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  Webhook,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  useDnsWebhookStream,
  type DnsWebhookHealth,
  type DnsWebhookLogPreview,
} from '../../hooks/useDnsWebhookStream';

function formatShortTime(iso: string | null, isEs: boolean): string {
  if (!iso) return isEs ? 'Sin tráfico' : 'No traffic';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(isEs ? 'es-ES' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getHealthMeta(health: DnsWebhookHealth, isEs: boolean) {
  if (health === 'healthy') {
    return {
      label: isEs ? 'Saludable' : 'Healthy',
      dotCls: 'bg-[#2E5420] dark:bg-[#86C46D]',
      badgeCls: 'text-[#2E5420] dark:text-[#86C46D] bg-[#2E5420]/12 border-[#2E5420]/30',
      Icon: ShieldCheck,
    };
  }
  if (health === 'warning') {
    return {
      label: isEs ? 'Sin firma' : 'Unsigned',
      dotCls: 'bg-[#D99A24]',
      badgeCls: 'text-[#8A5510] dark:text-[#FFD86A] bg-[#D99A24]/15 border-[#D99A24]/35',
      Icon: AlertTriangle,
    };
  }
  if (health === 'degraded') {
    return {
      label: isEs ? 'Rechazos' : 'Rejected',
      dotCls: 'bg-[#B8281A] dark:bg-[#F48A7E]',
      badgeCls: 'text-[#B8281A] dark:text-[#F48A7E] bg-[#B8281A]/12 border-[#B8281A]/30',
      Icon: ShieldAlert,
    };
  }
  return {
    label: isEs ? 'En espera' : 'Standby',
    dotCls: 'bg-[#06489A] dark:bg-[#66C4FF]',
    badgeCls: 'text-[#06489A] dark:text-[#66C4FF] bg-[#06489A]/12 border-[#06489A]/30',
    Icon: Radio,
  };
}

function getLogRowStatusCls(entry: DnsWebhookLogPreview): string {
  if (entry.httpStatus >= 400 || entry.verificationStatus === 'invalid_signature' || entry.verificationStatus === 'expired_timestamp' || entry.verificationStatus === 'invalid_payload') {
    return 'text-[#B8281A] dark:text-[#F48A7E]';
  }
  if (entry.verificationStatus === 'unsigned') {
    return 'text-[#8A5510] dark:text-[#FFD86A]';
  }
  return 'text-[#2E5420] dark:text-[#86C46D]';
}

export function DnsWebhookHeaderIndicator({ onClick }: { onClick: () => void }) {
  const { language } = useApp();
  const isEs = language === 'es';
  const { connState, health, summary, zoneLabel } = useDnsWebhookStream();
  const meta = getHealthMeta(health, isEs);

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${zoneLabel} DNS Webhooks · ${meta.label} · ${summary.total} req`}
      className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] bg-white/60 dark:bg-[#0A2352]/70 text-[11px] font-mono-tabular cursor-pointer transition-corporate shrink-0"
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          connState === 'live' ? `${meta.dotCls} animate-pulse` : 'bg-[#D99A24]'
        }`}
        aria-hidden="true"
      />
      <Webhook className="w-3.5 h-3.5 text-[#06489A] dark:text-[#66C4FF] shrink-0" aria-hidden="true" />
      <span className="text-[#061A40] dark:text-[#F7F4E8] font-medium">
        DNS {summary.total}
      </span>
      <span className="hidden 2xl:inline text-[#536480] dark:text-[#98A9C4]">
        · {meta.label}
      </span>
    </button>
  );
}

export function DnsWebhookDashboardMonitor({ onOpenLogs }: { onOpenLogs: () => void }) {
  const { language } = useApp();
  const isEs = language === 'es';
  const {
    connState,
    health,
    zoneLabel,
    watchersCount,
    secretConfiguredInEnv,
    endpoints,
    summary,
    recentLogs,
    sendSignedProbe,
  } = useDnsWebhookStream();

  const [probing, setProbing] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const meta = getHealthMeta(health, isEs);
  const MetaIcon = meta.Icon;

  const total = Math.max(0, summary.total);
  const verifiedPct = total > 0 ? Math.round((summary.verifiedCount / total) * 100) : 0;
  const unsignedPct = total > 0 ? Math.round((summary.unsignedCount / total) * 100) : 0;
  const rejectedPct = total > 0 ? Math.max(0, 100 - verifiedPct - unsignedPct) : 0;

  const handleProbe = async () => {
    setProbing(true);
    setNotice(null);
    try {
      await sendSignedProbe('/api/webhooks/dns-propagation');
      setNotice({
        kind: 'ok',
        text: isEs
          ? 'Sonda HMAC-SHA256 recibida en tiempo real por /api/webhooks/dns-propagation.'
          : 'HMAC-SHA256 probe received live on /api/webhooks/dns-propagation.',
      });
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : isEs ? 'Error al enviar sonda.' : 'Failed to send probe.',
      });
    } finally {
      setProbing(false);
    }
  };

  return (
    <section
      aria-label={
        isEs
          ? 'Monitor de estado en tiempo real de webhooks DNS'
          : 'Real-time DNS webhook status monitor'
      }
      className="rounded-xl p-5 sm:p-6 surface-card space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-[#06489A] dark:text-[#66C4FF]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? `Monitor en Tiempo Real — Webhooks DNS ${zoneLabel}`
                : `Real-Time Monitor — ${zoneLabel} DNS Webhooks`}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[11px] font-mono-tabular font-medium ${meta.badgeCls}`}
            >
              <MetaIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{meta.label}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  connState === 'live' ? 'bg-[#2E5420] dark:bg-[#86C46D] animate-pulse' : 'bg-[#D99A24]'
                }`}
              />
              {connState === 'live'
                ? isEs
                  ? 'Stream SSE activo'
                  : 'SSE stream live'
                : isEs
                  ? 'Reconectando…'
                  : 'Reconnecting…'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" aria-hidden="true" />
              {watchersCount} {isEs ? 'monitoreando' : 'watching'}
            </span>
            <span>
              {secretConfiguredInEnv
                ? isEs
                  ? 'HMAC estricto (.env)'
                  : 'Strict HMAC (.env)'
                : isEs
                  ? 'Clave efímera (dev)'
                  : 'Ephemeral key (dev)'}
            </span>
            <span>
              {endpoints.length > 0 ? `${endpoints.length} endpoints` : '3 endpoints'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleProbe()}
            disabled={probing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
          >
            <Send className={`w-3.5 h-3.5 ${probing ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>
              {probing
                ? isEs
                  ? 'Enviando…'
                  : 'Sending…'
                : isEs
                  ? 'Probar webhook firmado'
                  : 'Send signed probe'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
          >
            <span>{isEs ? 'Abrir logs DNS' : 'Open DNS logs'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            notice.kind === 'ok'
              ? 'border-[#2E5420]/35 bg-[#2E5420]/10 text-[#2E5420] dark:text-[#86C46D]'
              : 'border-[#B8281A]/35 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
          }`}
        >
          {notice.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Real-time KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-lg p-3 border border-[#061A40]/10 dark:border-[#C9CCD0]/12 bg-white/55 dark:bg-[#061A40]/35">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Total recibidas' : 'Total received'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {summary.total}
          </p>
        </div>
        <div className="rounded-lg p-3 border border-[#2E5420]/20 bg-[#2E5420]/[0.06]">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#2E5420] dark:text-[#86C46D]">
            {isEs ? 'Verificadas HMAC' : 'HMAC verified'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {summary.verifiedCount}
          </p>
        </div>
        <div className="rounded-lg p-3 border border-[#D99A24]/25 bg-[#D99A24]/[0.08]">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs ? 'Sin firma' : 'Unsigned'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {summary.unsignedCount}
          </p>
        </div>
        <div className="rounded-lg p-3 border border-[#B8281A]/20 bg-[#B8281A]/[0.06]">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#B8281A] dark:text-[#F48A7E]">
            {isEs ? 'Rechazadas' : 'Rejected'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#B8281A] dark:text-[#F48A7E]">
            {summary.rejectedCount}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-lg p-3 border border-[#061A40]/10 dark:border-[#C9CCD0]/12 bg-white/55 dark:bg-[#061A40]/35">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Latencia prom.' : 'Avg latency'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {summary.avgLatencyMs > 0 ? `${summary.avgLatencyMs} ms` : '—'}
          </p>
        </div>
      </div>

      {/* Distribution Bar */}
      {total > 0 && (
        <div className="space-y-1">
          <div className="h-2 w-full rounded-full overflow-hidden bg-[#061A40]/10 dark:bg-white/10 flex">
            {verifiedPct > 0 && (
              <div
                className="h-full bg-[#2E5420] dark:bg-[#86C46D] transition-all duration-300"
                style={{ width: `${verifiedPct}%` }}
              />
            )}
            {unsignedPct > 0 && (
              <div
                className="h-full bg-[#D99A24] transition-all duration-300"
                style={{ width: `${unsignedPct}%` }}
              />
            )}
            {rejectedPct > 0 && (
              <div
                className="h-full bg-[#B8281A] dark:bg-[#F48A7E] transition-all duration-300"
                style={{ width: `${rejectedPct}%` }}
              />
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
            <span>
              {verifiedPct}% {isEs ? 'verificadas' : 'verified'} · {unsignedPct}%{' '}
              {isEs ? 'sin firma' : 'unsigned'} · {rejectedPct}%{' '}
              {isEs ? 'rechazadas' : 'rejected'}
            </span>
            <span>
              {isEs ? 'Última:' : 'Last:'} {formatShortTime(summary.lastReceivedAt, isEs)}
            </span>
          </div>
        </div>
      )}

      {/* Latest Live Events Feed */}
      <div className="rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/12 bg-white/50 dark:bg-[#061A40]/30 divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12">
        {recentLogs.length === 0 ? (
          <div className="px-4 py-3 text-xs text-[#536480] dark:text-[#98A9C4] flex items-center justify-between gap-2">
            <span>
              {isEs
                ? `Escuchando peticiones entrantes de webhook DNS para ${zoneLabel}.`
                : `Listening for incoming DNS webhook requests for ${zoneLabel}.`}
            </span>
            <span className="font-mono-tabular text-[10px] text-[#06489A] dark:text-[#66C4FF] shrink-0">
              /api/webhooks/dns-propagation
            </span>
          </div>
        ) : (
          recentLogs.slice(0, 4).map((entry) => (
            <div
              key={entry.id}
              className="px-3.5 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-[11px] font-mono-tabular"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`font-semibold shrink-0 ${getLogRowStatusCls(entry)}`}>
                  {entry.httpStatus}
                </span>
                <span className="text-[#061A40] dark:text-[#F7F4E8] font-medium truncate">
                  {entry.eventType}
                </span>
                <span className="hidden sm:inline text-[#536480] dark:text-[#98A9C4] truncate">
                  {entry.endpoint}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                <span className={getLogRowStatusCls(entry)}>{entry.verificationStatus}</span>
                <span>{entry.latencyMs} ms</span>
                <span>{formatShortTime(entry.timestamp, isEs)}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
