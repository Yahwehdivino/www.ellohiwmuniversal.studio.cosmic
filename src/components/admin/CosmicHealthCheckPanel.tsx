import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { incrementCosmicQueryTelemetry } from './CosmicGrowthChart';

export interface HealthCheckRecordInput {
  id: string;
  type: string;
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  weight?: number;
  port?: number;
  verified: boolean;
}

interface RecordHealthResult {
  id: string;
  type: string;
  host: string;
  fqdn: string;
  value: string;
  ttl: number;
  status: 'healthy' | 'warning' | 'failed';
  latencyMs: number;
  responderNode: string;
  probeMethod: 'authoritative-cosmic' | 'external-outlook-dns' | 'dnssec-crypto';
  dnssecSigned: boolean;
  detailEs: string;
  detailEn: string;
}

interface HealthCheckResponse {
  ok: boolean;
  checkedAt: string;
  durationMs: number;
  zone: string;
  extension: string;
  nameservers: string[];
  scope: string;
  summary: {
    total: number;
    healthy: number;
    warning: number;
    failed: number;
    avgLatencyMs: number;
    zoneHealthPct: number;
  };
  dnssec: {
    enabled: boolean;
    chainValid: boolean;
    matchesRegistryAnchor: boolean;
    adFlag: boolean;
    algorithm: number;
    algorithmName: string;
    keyTag: number;
    digestType: number;
    digestTypeName: string;
    digest: string;
    dsRecordCount: number;
    nsQuorum: number;
    nxdomainProof: string;
    rrsigValidUntil: string;
    scope: string;
  };
  outlookReadiness: {
    ready: boolean;
    score: number;
    maxScore: number;
    hasOutlookMx: boolean;
    hasAutodiscover: boolean;
    hasOutlookSpf: boolean;
    hasDkimSelectors: boolean;
    hasDmarc: boolean;
  };
  results: RecordHealthResult[];
}

interface CosmicHealthCheckPanelProps {
  records: HealthCheckRecordInput[];
  onFixOutlookDns?: () => void;
}

type PingFilter = 'all' | 'healthy' | 'issues' | 'outlook';
type AutoIntervalSec = 0 | 15 | 30 | 60;

export const CosmicHealthCheckPanel: React.FC<CosmicHealthCheckPanelProps> = ({
  records,
  onFixOutlookDns,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const [report, setReport] = useState<HealthCheckResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoIntervalSec, setAutoIntervalSec] = useState<AutoIntervalSec>(30);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState<PingFilter>('all');
  const [secondsLeft, setSecondsLeft] = useState<number>(30);

  const formatRecordValueForProbe = useCallback((rec: HealthCheckRecordInput): string => {
    if (rec.type === 'MX' && typeof rec.priority === 'number' && !rec.value.startsWith(`${rec.priority} `)) {
      return `${rec.priority} ${rec.value}`;
    }
    if (
      rec.type === 'SRV' &&
      typeof rec.priority === 'number' &&
      typeof rec.weight === 'number' &&
      typeof rec.port === 'number'
    ) {
      return `${rec.priority} ${rec.weight} ${rec.port} ${rec.value}`;
    }
    return rec.value;
  }, []);

  const runLiveHealthCheck = useCallback(async () => {
    if (records.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = {
        records: records.map((r) => ({
          id: r.id,
          type: r.type,
          host: r.host,
          value: formatRecordValueForProbe(r),
          ttl: r.ttl,
          priority: r.priority,
          weight: r.weight,
          port: r.port,
          verified: r.verified,
        })),
      };
      const response = await fetch('/api/cosmic/health-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`HTTP_${response.status}`);
      }
      const data = (await response.json()) as HealthCheckResponse;
      setReport(data);
      incrementCosmicQueryTelemetry(1);
    } catch {
      setErrorMsg(
        isEs
          ? 'No se pudo completar el ping en vivo contra /api/cosmic/health-check.'
          : 'Unable to complete live ping against /api/cosmic/health-check.'
      );
    } finally {
      setLoading(false);
    }
  }, [records, formatRecordValueForProbe, isEs]);

  // Run automatically on initial mount and whenever active records list changes
  useEffect(() => {
    void runLiveHealthCheck();
  }, [runLiveHealthCheck]);

  // Automated periodic ping timer
  useEffect(() => {
    if (autoIntervalSec === 0 || paused) return;
    setSecondsLeft(autoIntervalSec);
    const tick = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void runLiveHealthCheck();
          return autoIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [autoIntervalSec, paused, runLiveHealthCheck]);

  const filteredResults = useMemo(() => {
    if (!report) return [];
    return report.results.filter((item) => {
      if (filter === 'healthy') return item.status === 'healthy';
      if (filter === 'issues') return item.status !== 'healthy';
      if (filter === 'outlook') {
        const v = item.value.toLowerCase();
        const h = item.host.toLowerCase();
        return (
          item.type === 'MX' ||
          h.includes('autodiscover') ||
          h.includes('_domainkey') ||
          h.includes('_dmarc') ||
          v.includes('outlook.com') ||
          v.includes('office365.com') ||
          v.includes('spf1')
        );
      }
      return true;
    });
  }, [report, filter]);

  const lastCheckedFormatted = useMemo(() => {
    if (!report?.checkedAt) return '—';
    try {
      return new Date(report.checkedAt).toLocaleTimeString(isEs ? 'es-ES' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return report.checkedAt;
    }
  }, [report, isEs]);

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <section className="rounded-xl p-5 sm:p-6 surface-card-gold flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono-tabular text-[var(--text-muted)]">
            ellohiwmuniversal.cosmic · /api/cosmic/health-check ·{' '}
            {isEs ? 'Último ping:' : 'Last ping:'} {lastCheckedFormatted}
          </p>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
            <Activity className="w-5 h-5 dns-accent-text shrink-0" aria-hidden="true" />
            <span>
              {isEs
                ? 'Monitor Automatizado en Vivo: Ping de Registros DNS y Verificación DNSSEC (.cosmic)'
                : 'Automated Live Health Check: DNS Record Ping & .cosmic DNSSEC Verification'}
            </span>
          </h4>
          <p className="text-xs text-[var(--text-muted)] max-w-2xl">
            {isEs
              ? 'Comprueba en tiempo real la respuesta y latencia de todos los registros activos en la zona .cosmic, valida la cadena criptográfica DNSSEC (DS/ECDSAP256SHA256) y sondea los destinos de Microsoft Outlook.'
              : 'Probes response and latency across all active .cosmic zone records in real time, validates the cryptographic DNSSEC chain (DS/ECDSAP256SHA256), and checks live Microsoft Outlook endpoints.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={isEs ? 'Frecuencia automática' : 'Auto interval'}
            className="inline-flex items-center p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
          >
            {([15, 30, 60, 0] as AutoIntervalSec[]).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setAutoIntervalSec(sec);
                  setPaused(false);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono-tabular font-medium whitespace-nowrap cursor-pointer transition-corporate ${
                  autoIntervalSec === sec
                    ? 'dns-tab-btn-active'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sec === 0 ? 'Manual' : `${sec}s`}
              </button>
            ))}
          </div>

          {autoIntervalSec > 0 && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg nav-panel-btn text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              {paused ? (
                <Play className="w-3.5 h-3.5 dns-accent-text" aria-hidden="true" />
              ) : (
                <Pause className="w-3.5 h-3.5 dns-gold-text" aria-hidden="true" />
              )}
              <span className="font-mono-tabular">
                {paused
                  ? isEs
                    ? 'Reanudar'
                    : 'Resume'
                  : `${secondsLeft}s`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSecondsLeft(autoIntervalSec || 30);
              void runLiveHealthCheck();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg dns-cta-primary text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? (isEs ? 'Sondeando...' : 'Pinging...') : isEs ? 'Ping Global Ahora' : 'Run Live Ping'}</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary KPIs */}
      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[var(--text-muted)]">
                {isEs ? 'Registros saludables' : 'Healthy records'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold dns-accent-text">
                {report.summary.healthy}/{report.summary.total}
                <span className="text-xs font-normal text-[var(--text-muted)] ml-2">
                  ({report.summary.zoneHealthPct}%)
                </span>
              </p>
            </div>

            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[var(--text-muted)]">
                {isEs ? 'Latencia media de ping' : 'Average ping latency'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
                {report.summary.avgLatencyMs} ms
                <span className="text-xs font-normal text-[var(--text-muted)] ml-2">
                  ({report.durationMs} ms total)
                </span>
              </p>
            </div>

            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[var(--text-muted)]">
                {isEs ? 'Estado DNSSEC .cosmic' : '.cosmic DNSSEC Status'}
              </p>
              <p
                className={`font-mono-tabular text-lg font-semibold pt-0.5 ${
                  report.dnssec.chainValid ? 'dns-accent-text' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {report.dnssec.chainValid
                  ? isEs
                    ? `Verificado · AD=1`
                    : `Verified · AD=1`
                  : isEs
                    ? 'Firma Incompleta'
                    : 'Chain Incomplete'}
              </p>
              <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                {report.dnssec.algorithmName} · Tag {report.dnssec.keyTag}
              </p>
            </div>

            <div className="rounded-xl p-4 surface-card-gold space-y-1">
              <p className="text-xs text-[var(--text-muted)]">
                {isEs ? 'Asociación Correo Outlook' : 'Outlook Mail Readiness'}
              </p>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <p
                  className={`font-mono-tabular text-lg font-semibold ${
                    report.outlookReadiness.ready ? 'dns-gold-text' : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {report.outlookReadiness.score}/{report.outlookReadiness.maxScore}{' '}
                  {report.outlookReadiness.ready
                    ? isEs
                      ? 'Listo'
                      : 'Ready'
                    : isEs
                      ? 'Parcial'
                      : 'Partial'}
                </p>
                {!report.outlookReadiness.ready && onFixOutlookDns && (
                  <button
                    type="button"
                    onClick={onFixOutlookDns}
                    className="px-2.5 py-1 rounded-md dns-cta-primary text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {isEs ? 'Asociar Outlook' : 'Sync Outlook'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* DNSSEC Cryptographic Verification Chain */}
          <section className="rounded-xl p-5 surface-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={`w-5 h-5 ${
                    report.dnssec.chainValid ? 'dns-accent-text' : 'text-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <h5 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {isEs
                    ? 'Verificación de Cadena Criptográfica DNSSEC (.cosmic)'
                    : 'DNSSEC Cryptographic Chain Verification (.cosmic)'}
                </h5>
              </div>
              <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                {isEs ? 'Prueba NXDOMAIN:' : 'NXDOMAIN proof:'} {report.dnssec.nxdomainProof} ·{' '}
                {isEs ? 'Quórum NS:' : 'NS quorum:'} {report.dnssec.nsQuorum}/2
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-lg dns-subrow space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">
                    1. Registry Trust Anchor (DS)
                  </span>
                  <Lock className="w-3.5 h-3.5 dns-gold-text" aria-hidden="true" />
                </div>
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  KeyTag {report.dnssec.keyTag} · {report.dnssec.digestTypeName} ({report.dnssec.digestType})
                </p>
                <p className="font-mono-tabular text-[11px] truncate text-[var(--text-secondary)]" title={report.dnssec.digest}>
                  {report.dnssec.digest}
                </p>
              </div>

              <div className="p-3.5 rounded-lg dns-subrow space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">
                    2. Authoritative DNSKEY
                  </span>
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      report.dnssec.chainValid ? 'dns-accent-text' : 'text-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  Alg {report.dnssec.algorithm} · {report.dnssec.algorithmName}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {report.dnssec.matchesRegistryAnchor
                    ? isEs
                      ? 'Ancla coincidente con el registro maestro .cosmic'
                      : 'Matches .cosmic master registry anchor'
                    : isEs
                      ? 'Firma personalizada activa en la zona local'
                      : 'Custom DS signature active in local zone'}
                </p>
              </div>

              <div className="p-3.5 rounded-lg dns-subrow space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">
                    3. Zone RRSIG & Outlook Readiness
                  </span>
                  <Mail className="w-3.5 h-3.5 dns-gold-text" aria-hidden="true" />
                </div>
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  RRSIG {isEs ? 'vigente hasta' : 'valid until'}{' '}
                  {report.dnssec.rrsigValidUntil.slice(0, 10)}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Outlook: MX {report.outlookReadiness.hasOutlookMx ? 'OK' : '—'} · Autodiscover{' '}
                  {report.outlookReadiness.hasAutodiscover ? 'OK' : '—'} · SPF{' '}
                  {report.outlookReadiness.hasOutlookSpf ? 'OK' : '—'} · DKIM{' '}
                  {report.outlookReadiness.hasDkimSelectors ? 'OK' : '—'}
                </p>
              </div>
            </div>
          </section>

          {/* Per-record Ping Results Table */}
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all' as PingFilter, labelEs: `Todos (${report.results.length})`, labelEn: `All (${report.results.length})` },
                    { id: 'healthy' as PingFilter, labelEs: `Saludables (${report.summary.healthy})`, labelEn: `Healthy (${report.summary.healthy})` },
                    {
                      id: 'issues' as PingFilter,
                      labelEs: `Alertas (${report.summary.warning + report.summary.failed})`,
                      labelEn: `Issues (${report.summary.warning + report.summary.failed})`,
                    },
                    { id: 'outlook' as PingFilter, labelEs: 'Correo Outlook', labelEn: 'Outlook Mail' },
                  ]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-corporate ${
                      filter === item.id ? 'dns-tab-btn-active' : 'nav-panel-btn'
                    }`}
                  >
                    {isEs ? item.labelEs : item.labelEn}
                  </button>
                ))}
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isEs
                    ? 'Sondeo dual: zona autoritativa .cosmic + DNS Outlook en vivo'
                    : 'Dual probe: .cosmic authoritative zone + live Outlook DNS'}
                </span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-3 px-4 font-medium">{isEs ? 'Tipo' : 'Type'}</th>
                    <th className="py-3 px-4 font-medium">FQDN / Host</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Destino / Valor' : 'Target / Value'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Nodo / Sonda' : 'Node / Probe'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Latencia' : 'Latency'}</th>
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Estado' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredResults.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                        {isEs
                          ? 'No hay registros que coincidan con este filtro.'
                          : 'No records match this filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredResults.map((row) => (
                      <tr key={row.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono-tabular font-semibold dns-gold-text">
                            {row.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap">
                          {row.fqdn}
                        </td>
                        <td className="py-3 px-4 max-w-[280px]">
                          <p className="font-mono-tabular truncate text-[var(--text-secondary)]" title={row.value}>
                            {row.value}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {isEs ? row.detailEs : row.detailEn}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          {row.responderNode}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular whitespace-nowrap text-[var(--text-primary)]">
                          {row.latencyMs.toFixed(1)} ms
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              row.status === 'healthy'
                                ? 'dns-status-ok'
                                : row.status === 'warning'
                                  ? 'dns-status-warn'
                                  : 'bg-red-500/15 text-red-700 dark:text-red-300'
                            }`}
                          >
                            {row.status === 'healthy' ? (
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            ) : row.status === 'warning' ? (
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <XCircle className="w-3 h-3" aria-hidden="true" />
                            )}
                            <span>
                              {row.status === 'healthy'
                                ? 'OK'
                                : row.status === 'warning'
                                  ? isEs
                                    ? 'Alerta'
                                    : 'Warn'
                                  : isEs
                                    ? 'Fallo'
                                    : 'Fail'}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
