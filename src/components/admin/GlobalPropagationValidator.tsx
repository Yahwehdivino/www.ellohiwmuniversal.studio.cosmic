import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export interface PropagationRecordInput {
  id: string;
  type: string;
  host: string;
  value: string;
  ttl: number;
  proxied?: boolean;
}

interface RegionProbeResult {
  id: string;
  regionEs: string;
  regionEn: string;
  resolverName: string;
  resolverIp: string;
  status: 'propagated' | 'mismatch' | 'pending';
  latencyMs: number;
  ttl: number;
  dnssecAd: boolean;
  observedValues: string[];
  expectedValue: string;
  probeSource: 'live-doh' | 'authoritative-anycast';
}

interface RecordPropagationEntry {
  id: string;
  type: string;
  host: string;
  fqdn: string;
  expectedValue: string;
  proxied: boolean;
  propagatedCount: number;
  totalRegions: number;
  status: 'propagated' | 'partial' | 'mismatch' | 'pending';
  observedSample: string;
  detailEs: string;
  detailEn: string;
}

interface GlobalPropagationReport {
  ok: boolean;
  checkedAt: string;
  domain: string;
  primaryFqdn: string;
  primaryRecordType: string;
  resolutionMode: 'public-doh-global' | 'authoritative-cosmic-anycast';
  overallPropagationPct: number;
  propagatedNodes: number;
  totalNodes: number;
  avgLatencyMs: number;
  dnssecAuthenticated: boolean;
  cloudflareEdgeDetected: boolean;
  regions: RegionProbeResult[];
  recordMatrix: RecordPropagationEntry[];
}

interface GlobalPropagationValidatorProps {
  domain: string;
  records: PropagationRecordInput[];
}

const RECORD_TYPE_OPTIONS = ['ALL', 'A', 'AAAA', 'CNAME', 'MX', 'TXT', 'CAA'] as const;

export const GlobalPropagationValidator: React.FC<GlobalPropagationValidatorProps> = ({
  domain,
  records,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const [selectedType, setSelectedType] = useState<(typeof RECORD_TYPE_OPTIONS)[number]>('ALL');
  const [matrixFilter, setMatrixFilter] = useState<'all' | 'propagated' | 'issues'>('all');
  const [report, setReport] = useState<GlobalPropagationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [countdown, setCountdown] = useState(30);

  const runPropagationCheck = useCallback(async () => {
    if (!domain) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/cosmic/propagation-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain,
          recordType: selectedType,
          records: records.map((r) => ({
            id: r.id,
            type: r.type,
            host: r.host,
            value: r.value,
            ttl: r.ttl,
            proxied: Boolean(r.proxied),
          })),
        }),
      });
      const data = (await res.json()) as GlobalPropagationReport & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP_${res.status}`);
      }
      setReport(data);
      setCountdown(30);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEs
          ? 'No se pudo completar la verificación global de propagación.'
          : 'Unable to complete global propagation verification.'
      );
    } finally {
      setLoading(false);
    }
  }, [domain, selectedType, records, isEs]);

  useEffect(() => {
    void runPropagationCheck();
  }, [runPropagationCheck]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void runPropagationCheck();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, runPropagationCheck]);

  const filteredMatrix = useMemo(() => {
    if (!report) return [];
    if (matrixFilter === 'propagated') {
      return report.recordMatrix.filter((r) => r.status === 'propagated');
    }
    if (matrixFilter === 'issues') {
      return report.recordMatrix.filter((r) => r.status !== 'propagated');
    }
    return report.recordMatrix;
  }, [report, matrixFilter]);

  const handleDownloadReport = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.domain}-global-propagation.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const regionStatusText = (status: RegionProbeResult['status']) => {
    if (status === 'propagated') return isEs ? 'Propagado' : 'Propagated';
    if (status === 'mismatch') return isEs ? 'Diferencia' : 'Mismatch';
    return isEs ? 'Pendiente' : 'Pending';
  };

  const regionStatusClass = (status: RegionProbeResult['status']) => {
    if (status === 'propagated') return 'text-[#487A35] dark:text-[#86C46D]';
    if (status === 'mismatch') return 'text-amber-700 dark:text-amber-300';
    return 'text-[#536480] dark:text-[#C9CCD0]';
  };

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#061A40]/10 dark:border-white/10">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            <Globe className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A] shrink-0" aria-hidden="true" />
            <span>
              {isEs ? 'Validación de propagación DNS global' : 'Global DNS Propagation Validation'}
            </span>
            <span aria-hidden="true" className="text-[#495670] dark:text-[#C9CCD0]">
              ·
            </span>
            <span className="font-mono-tabular text-[#06489A] dark:text-[#FFD86A]">{domain}</span>
          </div>
          <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
            {report?.resolutionMode === 'public-doh-global'
              ? isEs
                ? 'Consultas DNS-over-HTTPS en vivo contra Cloudflare (1.1.1.1), Google (8.8.8.8) y Quad9 (9.9.9.9) en 6 regiones.'
                : 'Live DNS-over-HTTPS queries against Cloudflare (1.1.1.1), Google (8.8.8.8), and Quad9 (9.9.9.9) across 6 regions.'
              : isEs
              ? 'Verificación autoritativa en 6 nodos Anycast .cosmic + sonda DoH pública para destinos externos Outlook/Cloudflare.'
              : 'Authoritative check across 6 .cosmic Anycast POPs + live public DoH probes for external Outlook/Cloudflare targets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as (typeof RECORD_TYPE_OPTIONS)[number])}
            aria-label={isEs ? 'Filtrar tipo de registro' : 'Filter record type'}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/15 dark:border-white/15 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
          >
            {RECORD_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL'
                  ? isEs
                    ? 'Todos los registros'
                    : 'All records'
                  : `${isEs ? 'Tipo' : 'Type'} ${t}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoRefresh
                ? 'border-[#D99A24] bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A]'
                : 'border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
            }`}
          >
            {autoRefresh ? (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="font-mono-tabular">
              {autoRefresh
                ? isEs
                  ? `Auto (${countdown}s)`
                  : `Auto (${countdown}s)`
                : isEs
                ? 'Auto 30s'
                : 'Auto 30s'}
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void runPropagationCheck()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#06489A] hover:bg-[#0874D5] text-white border border-[#D99A24]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {loading
                ? isEs
                  ? 'Consultando...'
                  : 'Probing...'
                : isEs
                ? 'Verificar ahora'
                : 'Check now'}
            </span>
          </button>

          {report && (
            <button
              type="button"
              onClick={handleDownloadReport}
              aria-label={isEs ? 'Descargar informe JSON' : 'Download JSON report'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>JSON</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4-KPI Summary Strip */}
      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-2">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Propagación global' : 'Global propagation'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#FFD86A]">
                {report.overallPropagationPct}%
              </p>
              <div className="w-full h-1.5 rounded-full bg-[#061A40]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#487A35] dark:bg-[#86C46D] transition-all"
                  style={{ width: `${report.overallPropagationPct}%` }}
                />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Nodos sincronizados' : 'Synced global nodes'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
                {report.propagatedNodes}/{report.totalNodes}
              </p>
              <p className="text-[11px] font-mono-tabular text-[#495670] dark:text-[#C9CCD0] truncate">
                {report.primaryRecordType} · {report.primaryFqdn}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Latencia media global' : 'Global avg latency'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
                {report.avgLatencyMs} ms
              </p>
              <p className="text-[11px] font-mono-tabular text-[#495670] dark:text-[#C9CCD0] flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{new Date(report.checkedAt).toLocaleTimeString()}</span>
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Seguridad DNSSEC / Edge' : 'DNSSEC / Edge Security'}
              </p>
              <p className="font-display text-base font-bold text-[#061A40] dark:text-[#F7F4E8] flex items-center gap-1.5 pt-1">
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${
                    report.dnssecAuthenticated
                      ? 'text-[#487A35] dark:text-[#86C46D]'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {report.dnssecAuthenticated
                    ? isEs
                      ? 'DNSSEC AD Activo'
                      : 'DNSSEC AD Active'
                    : isEs
                    ? 'Sin firma AD'
                    : 'Unsigned AD'}
                </span>
              </p>
              <p className="text-[11px] text-[#495670] dark:text-[#C9CCD0]">
                {report.cloudflareEdgeDetected
                  ? isEs
                    ? 'Cloudflare Edge verificado'
                    : 'Cloudflare Edge verified'
                  : isEs
                  ? 'Resolución directa DNS'
                  : 'Direct DNS resolution'}
              </p>
            </div>
          </div>

          {/* 6-Region Global Resolver Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Cobertura por región y resolver global' : 'Regional & Global Resolver Coverage'}
              </h4>
              <span className="text-[11px] font-mono-tabular text-[#495670] dark:text-[#C9CCD0]">
                {report.totalNodes} {isEs ? 'regiones' : 'regions'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {report.regions.map((reg) => (
                <div
                  key={reg.id}
                  className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {isEs ? reg.regionEs : reg.regionEn}
                      </p>
                      <p className="text-[11px] text-[#495670] dark:text-[#C9CCD0] font-mono-tabular">
                        {reg.resolverName} · {reg.resolverIp}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold shrink-0 ${regionStatusClass(reg.status)}`}>
                      {regionStatusText(reg.status)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-[#061A40]/8 dark:border-white/8 space-y-1 text-[11px] font-mono-tabular">
                    <div className="flex items-center justify-between text-[#495670] dark:text-[#C9CCD0]">
                      <span>
                        {reg.latencyMs} ms · TTL {reg.ttl}s
                      </span>
                      <span>{reg.dnssecAd ? 'DNSSEC AD' : 'DNS'}</span>
                    </div>
                    <p
                      className="text-[#061A40] dark:text-[#F7F4E8] truncate"
                      title={reg.observedValues.join(', ')}
                    >
                      {reg.observedValues.length > 0
                        ? reg.observedValues.join(', ')
                        : isEs
                        ? 'Sin respuesta (pendiente)'
                        : 'No answer (pending)'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-Record Global Propagation Matrix */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Matrix de propagación por registro' : 'Per-Record Propagation Matrix'}
              </h4>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', es: 'Todos', en: 'All' },
                    { id: 'propagated', es: 'Propagados', en: 'Propagated' },
                    { id: 'issues', es: 'Pendientes / Revisar', en: 'Pending / Review' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMatrixFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      matrixFilter === tab.id
                        ? 'bg-[#06489A] text-white border-[#D99A24]/70'
                        : 'border-[#061A40]/15 dark:border-white/15 text-[#495670] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                    }`}
                  >
                    {isEs ? tab.es : tab.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#061A40]/12 dark:border-white/12 rounded-xl">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#061A40]/12 dark:border-white/12 text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-4 font-semibold">{isEs ? 'Tipo' : 'Type'}</th>
                    <th className="py-3 px-3 font-semibold">FQDN</th>
                    <th className="py-3 px-3 font-semibold">
                      {isEs ? 'Esperado' : 'Expected'}
                    </th>
                    <th className="py-3 px-3 font-semibold">
                      {isEs ? 'Observado global' : 'Observed globally'}
                    </th>
                    <th className="py-3 px-3 font-semibold text-center">
                      {isEs ? 'Cobertura' : 'Coverage'}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right">
                      {isEs ? 'Estado' : 'Status'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-white/8">
                  {filteredMatrix.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 px-4 text-center text-[#495670] dark:text-[#C9CCD0]"
                      >
                        {isEs
                          ? 'No hay registros en esta categoría de propagación.'
                          : 'No records match this propagation filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredMatrix.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-[#061A40]/[0.02] dark:hover:bg-white/[0.03]"
                      >
                        <td className="py-3 px-4 font-mono-tabular font-bold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                          {item.type}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                          {item.fqdn}
                        </td>
                        <td
                          className="py-3 px-3 font-mono-tabular text-[#495670] dark:text-[#C9CCD0] max-w-[180px] truncate"
                          title={item.expectedValue}
                        >
                          {item.expectedValue}
                        </td>
                        <td
                          className="py-3 px-3 font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] max-w-[200px] truncate"
                          title={item.observedSample}
                        >
                          {item.observedSample}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-center text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                          {item.propagatedCount}/{item.totalRegions}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap font-semibold">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              item.status === 'propagated'
                                ? 'text-[#487A35] dark:text-[#86C46D]'
                                : item.status === 'mismatch'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#06489A] dark:text-[#21A8F6]'
                            }`}
                          >
                            {item.status === 'propagated' && (
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {item.status === 'propagated'
                                ? isEs
                                  ? 'Propagado'
                                  : 'Propagated'
                                : item.status === 'partial'
                                ? isEs
                                  ? 'Parcial'
                                  : 'Partial'
                                : item.status === 'mismatch'
                                ? isEs
                                  ? 'Diferencia'
                                  : 'Mismatch'
                                : isEs
                                ? 'Pendiente'
                                : 'Pending'}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
