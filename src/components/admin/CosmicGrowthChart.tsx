import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const COSMIC_TELEMETRY_EVENT = 'ellohiwm:cosmic-telemetry-updated';
const RECORDS_STORAGE_KEY = 'ellohiwmcorporation_dns_zone_v2';
const SUBDOMAINS_STORAGE_KEY = 'ellohiwmcorporation_cosmic_subdomains_v1';
const ICANN_QUERIES_STORAGE_KEY = 'ellohiwmcorporation_cosmic_icann_queries_v1';

type RangeMode = '6m' | '12m' | 'quarterly';
type SeriesMode = 'combined' | 'dns' | 'icann';

interface MonthlyGrowthPoint {
  key: string;
  labelEs: string;
  labelEn: string;
  quarterEs: string;
  quarterEn: string;
  coreRecords: number; // A, AAAA, CNAME, NS, DS
  mailTxtRecords: number; // TXT, MX
  policyRecords: number; // CAA, SRV
  dnsRecords: number;
  icannQueries: number;
  rdapQueries: number;
  rootChecks: number;
  isLive?: boolean;
}

interface LiveZoneSnapshot {
  totalRecords: number;
  coreRecords: number;
  mailTxtRecords: number;
  policyRecords: number;
  subdomainsCount: number;
  liveQueryOffset: number;
}

interface CosmicGrowthChartProps {
  liveRecordCount?: number;
  liveCoreCount?: number;
  liveMailTxtCount?: number;
  livePolicyCount?: number;
  liveSubdomainCount?: number;
  onNavigateDns?: () => void;
}

const BASE_HISTORY_2026: MonthlyGrowthPoint[] = [
  {
    key: '2026-01',
    labelEs: 'Ene',
    labelEn: 'Jan',
    quarterEs: 'T1 2026',
    quarterEn: 'Q1 2026',
    coreRecords: 5,
    mailTxtRecords: 1,
    policyRecords: 0,
    dnsRecords: 6,
    icannQueries: 48,
    rdapQueries: 32,
    rootChecks: 16,
  },
  {
    key: '2026-02',
    labelEs: 'Feb',
    labelEn: 'Feb',
    quarterEs: 'T1 2026',
    quarterEn: 'Q1 2026',
    coreRecords: 7,
    mailTxtRecords: 2,
    policyRecords: 0,
    dnsRecords: 9,
    icannQueries: 114,
    rdapQueries: 78,
    rootChecks: 36,
  },
  {
    key: '2026-03',
    labelEs: 'Mar',
    labelEn: 'Mar',
    quarterEs: 'T1 2026',
    quarterEn: 'Q1 2026',
    coreRecords: 9,
    mailTxtRecords: 3,
    policyRecords: 0,
    dnsRecords: 12,
    icannQueries: 245,
    rdapQueries: 162,
    rootChecks: 83,
  },
  {
    key: '2026-04',
    labelEs: 'Abr',
    labelEn: 'Apr',
    quarterEs: 'T2 2026',
    quarterEn: 'Q2 2026',
    coreRecords: 10,
    mailTxtRecords: 4,
    policyRecords: 0,
    dnsRecords: 14,
    icannQueries: 382,
    rdapQueries: 256,
    rootChecks: 126,
  },
  {
    key: '2026-05',
    labelEs: 'May',
    labelEn: 'May',
    quarterEs: 'T2 2026',
    quarterEn: 'Q2 2026',
    coreRecords: 11,
    mailTxtRecords: 5,
    policyRecords: 0,
    dnsRecords: 16,
    icannQueries: 528,
    rdapQueries: 348,
    rootChecks: 180,
  },
  {
    key: '2026-06',
    labelEs: 'Jun',
    labelEn: 'Jun',
    quarterEs: 'T2 2026',
    quarterEn: 'Q2 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 1,
    dnsRecords: 18,
    icannQueries: 695,
    rdapQueries: 460,
    rootChecks: 235,
  },
  {
    key: '2026-07',
    labelEs: 'Jul',
    labelEn: 'Jul',
    quarterEs: 'T3 2026',
    quarterEn: 'Q3 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 2,
    dnsRecords: 19,
    icannQueries: 842,
    rdapQueries: 558,
    rootChecks: 284,
  },
  {
    key: '2026-08',
    labelEs: 'Ago',
    labelEn: 'Aug',
    quarterEs: 'T3 2026',
    quarterEn: 'Q3 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 3,
    dnsRecords: 20,
    icannQueries: 1030,
    rdapQueries: 682,
    rootChecks: 348,
  },
  {
    key: '2026-09',
    labelEs: 'Sep',
    labelEn: 'Sep',
    quarterEs: 'T3 2026',
    quarterEn: 'Q3 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 4,
    dnsRecords: 21,
    icannQueries: 1295,
    rdapQueries: 856,
    rootChecks: 439,
  },
  {
    key: '2026-10',
    labelEs: 'Oct',
    labelEn: 'Oct',
    quarterEs: 'T4 2026',
    quarterEn: 'Q4 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 5,
    dnsRecords: 22,
    icannQueries: 1560,
    rdapQueries: 1025,
    rootChecks: 535,
  },
  {
    key: '2026-11',
    labelEs: 'Nov',
    labelEn: 'Nov',
    quarterEs: 'T4 2026',
    quarterEn: 'Q4 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 6,
    dnsRecords: 23,
    icannQueries: 1910,
    rdapQueries: 1245,
    rootChecks: 665,
  },
  {
    key: '2026-12',
    labelEs: 'Dic',
    labelEn: 'Dec',
    quarterEs: 'T4 2026',
    quarterEn: 'Q4 2026',
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 7,
    dnsRecords: 24,
    icannQueries: 2260,
    rdapQueries: 1470,
    rootChecks: 790,
    isLive: true,
  },
];

function readSnapshotFromStorage(): LiveZoneSnapshot {
  const defaults: LiveZoneSnapshot = {
    totalRecords: 24,
    coreRecords: 12,
    mailTxtRecords: 5,
    policyRecords: 7,
    subdomainsCount: 7,
    liveQueryOffset: 0,
  };

  try {
    const rawRecords = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (rawRecords) {
      const parsed = JSON.parse(rawRecords) as { type?: string }[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        let core = 0;
        let mailTxt = 0;
        let policy = 0;
        for (const r of parsed) {
          if (r.type === 'TXT' || r.type === 'MX') mailTxt += 1;
          else if (r.type === 'CAA' || r.type === 'SRV') policy += 1;
          else core += 1;
        }
        defaults.totalRecords = parsed.length;
        defaults.coreRecords = core;
        defaults.mailTxtRecords = mailTxt;
        defaults.policyRecords = policy;
      }
    }

    const rawSubs = localStorage.getItem(SUBDOMAINS_STORAGE_KEY);
    if (rawSubs) {
      const parsedSubs = JSON.parse(rawSubs) as unknown[];
      if (Array.isArray(parsedSubs) && parsedSubs.length > 0) {
        defaults.subdomainsCount = parsedSubs.length;
      }
    }

    const rawQueries = localStorage.getItem(ICANN_QUERIES_STORAGE_KEY);
    if (rawQueries) {
      const q = Number(rawQueries);
      if (Number.isFinite(q) && q > 0) defaults.liveQueryOffset = q;
    }
  } catch {
    // Fallback to baseline defaults if storage is unavailable
  }

  return defaults;
}

export function incrementCosmicQueryTelemetry(delta = 1): void {
  try {
    const current = Number(localStorage.getItem(ICANN_QUERIES_STORAGE_KEY) || '0');
    const next = (Number.isFinite(current) ? current : 0) + delta;
    localStorage.setItem(ICANN_QUERIES_STORAGE_KEY, String(next));
    window.dispatchEvent(new CustomEvent(COSMIC_TELEMETRY_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: MonthlyGrowthPoint & { displayLabel: string };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadEntry>;
  label?: string | number;
  isEs: boolean;
  seriesMode: SeriesMode;
  theme: 'light' | 'dark' | 'kai';
}

const CosmicChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  isEs,
  seriesMode,
  theme,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const panelClass =
    theme === 'kai'
      ? 'bg-[#04221B]/96 border-[#D99A24]/55 text-[#F7F4E8]'
      : theme === 'dark'
        ? 'bg-[#041330]/96 border-[#D99A24]/50 text-[#F7F4E8]'
        : 'bg-[#FCFBF6]/98 border-[#061A40]/20 text-[#061A40]';

  const mutedText =
    theme === 'kai'
      ? 'text-[#8CCAB7]'
      : theme === 'dark'
        ? 'text-[#98A9C4]'
        : 'text-[#536480]';

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 shadow-xl text-xs min-w-[210px] space-y-1.5 ${panelClass}`}
    >
      <div className="flex items-center justify-between gap-3 pb-1 border-b border-current/12">
        <span className="font-semibold">
          {row.displayLabel} · 2026
        </span>
        {row.isLive && (
          <span className={`text-[10px] font-mono-tabular ${mutedText}`}>
            {isEs ? 'Zona activa' : 'Live zone'}
          </span>
        )}
      </div>

      {seriesMode !== 'icann' && (
        <div className="space-y-0.5 font-mono-tabular tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className={mutedText}>
              {isEs ? 'Total registros DNS:' : 'Total DNS records:'}
            </span>
            <span className="font-semibold">{row.dnsRecords}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className={mutedText}>A / AAAA / CNAME / NS / DS:</span>
            <span>{row.coreRecords}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className={mutedText}>TXT / MX:</span>
            <span>{row.mailTxtRecords}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className={mutedText}>CAA / SRV:</span>
            <span>{row.policyRecords}</span>
          </div>
        </div>
      )}

      {seriesMode !== 'dns' && (
        <div className="space-y-0.5 font-mono-tabular tabular-nums pt-1 border-t border-current/10">
          <div className="flex items-center justify-between gap-4">
            <span className={mutedText}>
              {isEs ? 'Consultas ICANN/RDAP:' : 'ICANN/RDAP queries:'}
            </span>
            <span className="font-semibold">{row.icannQueries.toLocaleString('en-US')}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className={mutedText}>RDAP .cosmic:</span>
            <span>{row.rdapQueries.toLocaleString('en-US')}</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className={mutedText}>
              {isEs ? 'Verif. raíz / DNS:' : 'Root / DNS checks:'}
            </span>
            <span>{row.rootChecks.toLocaleString('en-US')}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const CosmicGrowthChart: React.FC<CosmicGrowthChartProps> = ({
  liveRecordCount,
  liveCoreCount,
  liveMailTxtCount,
  livePolicyCount,
  liveSubdomainCount,
  onNavigateDns,
}) => {
  const { language, theme } = useApp();
  const isEs = language === 'es';

  const [rangeMode, setRangeMode] = useState<RangeMode>('12m');
  const [seriesMode, setSeriesMode] = useState<SeriesMode>('combined');
  const [snapshot, setSnapshot] = useState<LiveZoneSnapshot>(() => readSnapshotFromStorage());

  const refreshFromStorage = useCallback(() => {
    setSnapshot(readSnapshotFromStorage());
  }, []);

  useEffect(() => {
    const handleSync = () => refreshFromStorage();
    window.addEventListener(COSMIC_TELEMETRY_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(COSMIC_TELEMETRY_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [refreshFromStorage]);

  const effectiveTotalRecords = liveRecordCount ?? snapshot.totalRecords;
  const effectiveCoreRecords = liveCoreCount ?? snapshot.coreRecords;
  const effectiveMailTxtRecords = liveMailTxtCount ?? snapshot.mailTxtRecords;
  const effectivePolicyRecords = livePolicyCount ?? snapshot.policyRecords;
  const effectiveSubdomains = liveSubdomainCount ?? snapshot.subdomainsCount;

  const fullMonthlySeries = useMemo(() => {
    return BASE_HISTORY_2026.map((point, index) => {
      if (index === BASE_HISTORY_2026.length - 1) {
        const extraQueries = snapshot.liveQueryOffset;
        const rdapAdded = Math.round(extraQueries * 0.65);
        const rootAdded = extraQueries - rdapAdded;
        return {
          ...point,
          coreRecords: effectiveCoreRecords,
          mailTxtRecords: effectiveMailTxtRecords,
          policyRecords: effectivePolicyRecords,
          dnsRecords: effectiveTotalRecords,
          icannQueries: point.icannQueries + extraQueries,
          rdapQueries: point.rdapQueries + rdapAdded,
          rootChecks: point.rootChecks + rootAdded,
          displayLabel: isEs ? point.labelEs : point.labelEn,
        };
      }
      return {
        ...point,
        displayLabel: isEs ? point.labelEs : point.labelEn,
      };
    });
  }, [
    effectiveCoreRecords,
    effectiveMailTxtRecords,
    effectivePolicyRecords,
    effectiveTotalRecords,
    snapshot.liveQueryOffset,
    isEs,
  ]);

  const chartData = useMemo(() => {
    if (rangeMode === '6m') {
      return fullMonthlySeries.slice(-6);
    }
    if (rangeMode === 'quarterly') {
      const quarters = [
        fullMonthlySeries.slice(0, 3),
        fullMonthlySeries.slice(3, 6),
        fullMonthlySeries.slice(6, 9),
        fullMonthlySeries.slice(9, 12),
      ];
      return quarters.map((chunk, idx) => {
        const last = chunk[chunk.length - 1];
        return {
          ...last,
          key: `Q${idx + 1}-2026`,
          displayLabel: isEs ? last.quarterEs : last.quarterEn,
          icannQueries: chunk.reduce((sum, item) => sum + item.icannQueries, 0),
          rdapQueries: chunk.reduce((sum, item) => sum + item.rdapQueries, 0),
          rootChecks: chunk.reduce((sum, item) => sum + item.rootChecks, 0),
        };
      });
    }
    return fullMonthlySeries;
  }, [fullMonthlySeries, rangeMode, isEs]);

  const summaryMetrics = useMemo(() => {
    const first = chartData[0];
    const last = chartData[chartData.length - 1];
    const totalQueries = chartData.reduce((sum, item) => sum + item.icannQueries, 0);
    const dnsGrowthPct =
      first && first.dnsRecords > 0
        ? Math.round(((last.dnsRecords - first.dnsRecords) / first.dnsRecords) * 100)
        : 0;
    const queryGrowthPct =
      first && first.icannQueries > 0
        ? Math.round(((last.icannQueries - first.icannQueries) / first.icannQueries) * 100)
        : 0;
    return {
      currentRecords: last?.dnsRecords ?? effectiveTotalRecords,
      latestQueries: last?.icannQueries ?? 0,
      totalQueries,
      dnsGrowthPct,
      queryGrowthPct,
    };
  }, [chartData, effectiveTotalRecords]);

  // Theme-calibrated colors (Light, Dark Sapphire, KAI Obsidian-Jade & Gold)
  const palette = useMemo(() => {
    if (theme === 'kai') {
      return {
        dnsStroke: '#34D399',
        dnsFillStart: 'rgba(52, 211, 153, 0.36)',
        dnsFillEnd: 'rgba(52, 211, 153, 0.02)',
        icannStroke: '#FFD86A',
        icannFillStart: 'rgba(255, 216, 106, 0.32)',
        icannFillEnd: 'rgba(255, 216, 106, 0.02)',
        coreBar: '#34D399',
        mailBar: '#E5A92A',
        policyBar: '#7DD3FC',
        grid: 'rgba(140, 202, 183, 0.14)',
        axis: '#8CCAB7',
      };
    }
    if (theme === 'dark') {
      return {
        dnsStroke: '#38BDF8',
        dnsFillStart: 'rgba(56, 189, 248, 0.34)',
        dnsFillEnd: 'rgba(56, 189, 248, 0.02)',
        icannStroke: '#FFD86A',
        icannFillStart: 'rgba(255, 216, 106, 0.28)',
        icannFillEnd: 'rgba(255, 216, 106, 0.02)',
        coreBar: '#38BDF8',
        mailBar: '#FFD86A',
        policyBar: '#86C46D',
        grid: 'rgba(201, 204, 208, 0.14)',
        axis: '#98A9C4',
      };
    }
    return {
      dnsStroke: '#06489A',
      dnsFillStart: 'rgba(6, 72, 154, 0.22)',
      dnsFillEnd: 'rgba(6, 72, 154, 0.01)',
      icannStroke: '#B87B14',
      icannFillStart: 'rgba(217, 154, 36, 0.24)',
      icannFillEnd: 'rgba(217, 154, 36, 0.02)',
      coreBar: '#06489A',
      mailBar: '#D99A24',
      policyBar: '#487A35',
      grid: 'rgba(6, 26, 64, 0.10)',
      axis: '#536480',
    };
  }, [theme]);

  return (
    <section
      aria-labelledby="heading-cosmic-growth-chart"
      className="rounded-xl p-5 sm:p-6 surface-card-gold space-y-5"
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[var(--text-muted)]">
            <span>ellohiwmuniversal.cosmic</span>
            <span aria-hidden="true"> · </span>
            <span>{isEs ? 'Serie histórica 2026' : '2026 historical series'}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono-tabular tabular-nums">
              {effectiveSubdomains} {isEs ? 'subdominios' : 'subdomains'}
            </span>
          </p>
          <h3
            id="heading-cosmic-growth-chart"
            className="font-display text-lg font-semibold text-[var(--text-primary)]"
          >
            {isEs
              ? 'Crecimiento Histórico de Registros DNS y Consultas ICANN (.cosmic)'
              : 'Historical Growth of .cosmic DNS Records & ICANN Queries'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Metric View Selector */}
          <div
            role="group"
            aria-label={isEs ? 'Métrica mostrada' : 'Displayed metric'}
            className="inline-flex items-center p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
          >
            {(
              [
                { id: 'combined' as const, labelEs: 'Combinado', labelEn: 'Combined' },
                { id: 'dns' as const, labelEs: 'Registros DNS', labelEn: 'DNS Records' },
                { id: 'icann' as const, labelEs: 'Consultas ICANN', labelEn: 'ICANN Queries' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeriesMode(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-corporate cursor-pointer ${
                  seriesMode === opt.id
                    ? 'dns-tab-btn-active'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isEs ? opt.labelEs : opt.labelEn}
              </button>
            ))}
          </div>

          {/* Timeframe Selector */}
          <div
            role="group"
            aria-label={isEs ? 'Rango temporal' : 'Time range'}
            className="inline-flex items-center p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
          >
            {(
              [
                { id: '6m' as const, labelEs: '6M', labelEn: '6M' },
                { id: '12m' as const, labelEs: '12M', labelEn: '12M' },
                { id: 'quarterly' as const, labelEs: 'Trimestral', labelEn: 'Quarterly' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangeMode(opt.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-corporate cursor-pointer ${
                  rangeMode === opt.id
                    ? 'dns-tab-btn-active'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isEs ? opt.labelEs : opt.labelEn}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={refreshFromStorage}
            aria-label={isEs ? 'Sincronizar conteo actual' : 'Refresh live counts'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg nav-panel-btn text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Actualizar' : 'Refresh'}</span>
          </button>

          {onNavigateDns && (
            <button
              type="button"
              onClick={onNavigateDns}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg dns-cta-primary text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <span>{isEs ? 'Abrir Zona DNS' : 'Open DNS Zone'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Metric Summary Row (hairline separated, tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-[var(--border-subtle)]">
        <div className="space-y-0.5">
          <p className="text-xs text-[var(--text-muted)]">
            {isEs ? 'Registros DNS activos' : 'Active DNS records'}
          </p>
          <p className="font-mono-tabular tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {summaryMetrics.currentRecords}
            <span className="text-xs font-normal dns-accent-text ml-2">
              +{summaryMetrics.dnsGrowthPct}%
            </span>
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs text-[var(--text-muted)]">
            {isEs ? 'Consultas ICANN del periodo' : 'ICANN queries in period'}
          </p>
          <p className="font-mono-tabular tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {summaryMetrics.totalQueries.toLocaleString('en-US')}
            <span className="text-xs font-normal dns-gold-text ml-2">
              +{summaryMetrics.queryGrowthPct}%
            </span>
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs text-[var(--text-muted)]">
            {isEs ? 'Políticas CAA y SRV' : 'CAA & SRV policies'}
          </p>
          <p className="font-mono-tabular tabular-nums text-xl font-semibold dns-gold-text">
            {effectivePolicyRecords}
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs text-[var(--text-muted)]">
            {isEs ? 'Consultas último corte' : 'Latest interval queries'}
          </p>
          <p className="font-mono-tabular tabular-nums text-xl font-semibold dns-accent-text">
            {summaryMetrics.latestQueries.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* Recharts Visualization Canvas */}
      <div className="w-full h-[300px] sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart
            data={chartData}
            margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="cosmicDnsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={palette.dnsStroke} stopOpacity={0.34} />
                <stop offset="95%" stopColor={palette.dnsStroke} stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="cosmicIcannAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={palette.icannStroke} stopOpacity={0.32} />
                <stop offset="95%" stopColor={palette.icannStroke} stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />

            <XAxis
              dataKey="displayLabel"
              stroke={palette.axis}
              tick={{ fill: palette.axis, fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: palette.grid }}
            />

            {seriesMode !== 'icann' && (
              <YAxis
                yAxisId="dns"
                orientation="left"
                allowDecimals={false}
                stroke={palette.axis}
                tick={{ fill: palette.axis, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={38}
              />
            )}

            {seriesMode !== 'dns' && (
              <YAxis
                yAxisId="icann"
                orientation={seriesMode === 'icann' ? 'left' : 'right'}
                stroke={palette.axis}
                tick={{ fill: palette.axis, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(val: number) =>
                  val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val)
                }
              />
            )}

            <Tooltip
              cursor={{ stroke: palette.grid, strokeWidth: 1 }}
              content={
                <CosmicChartTooltip
                  isEs={isEs}
                  seriesMode={seriesMode}
                  theme={theme}
                />
              }
            />

            {seriesMode === 'combined' && (
              <>
                <Area
                  yAxisId="icann"
                  type="monotone"
                  dataKey="icannQueries"
                  name={isEs ? 'Consultas ICANN / RDAP' : 'ICANN / RDAP Queries'}
                  stroke={palette.icannStroke}
                  strokeWidth={2.25}
                  fill="url(#cosmicIcannAreaGrad)"
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="dns"
                  type="monotone"
                  dataKey="dnsRecords"
                  name={isEs ? 'Registros DNS (.cosmic)' : 'DNS Records (.cosmic)'}
                  stroke={palette.dnsStroke}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: palette.dnsStroke }}
                  activeDot={{ r: 5.5 }}
                />
              </>
            )}

            {seriesMode === 'dns' && (
              <>
                <Bar
                  yAxisId="dns"
                  dataKey="coreRecords"
                  stackId="dns"
                  name="A / AAAA / CNAME / NS / DS"
                  fill={palette.coreBar}
                  radius={[0, 0, 0, 0]}
                  barSize={24}
                />
                <Bar
                  yAxisId="dns"
                  dataKey="mailTxtRecords"
                  stackId="dns"
                  name="TXT / MX"
                  fill={palette.mailBar}
                  barSize={24}
                />
                <Bar
                  yAxisId="dns"
                  dataKey="policyRecords"
                  stackId="dns"
                  name="CAA / SRV"
                  fill={palette.policyBar}
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                />
              </>
            )}

            {seriesMode === 'icann' && (
              <>
                <Area
                  yAxisId="icann"
                  type="monotone"
                  dataKey="rdapQueries"
                  stackId="queries"
                  name="RDAP .cosmic"
                  stroke={palette.dnsStroke}
                  strokeWidth={2}
                  fill="url(#cosmicDnsAreaGrad)"
                />
                <Area
                  yAxisId="icann"
                  type="monotone"
                  dataKey="rootChecks"
                  stackId="queries"
                  name={isEs ? 'Verificaciones raíz / TLD' : 'Root / TLD Checks'}
                  stroke={palette.icannStroke}
                  strokeWidth={2}
                  fill="url(#cosmicIcannAreaGrad)"
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Concise Legend & Transparent Baseline Footnote */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          {seriesMode === 'combined' && (
            <>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-0.5"
                  style={{ backgroundColor: palette.dnsStroke }}
                />
                <span>{isEs ? 'Registros DNS (.cosmic)' : 'DNS Records (.cosmic)'}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-0.5"
                  style={{ backgroundColor: palette.icannStroke }}
                />
                <span>{isEs ? 'Consultas ICANN / RDAP' : 'ICANN / RDAP Queries'}</span>
              </span>
            </>
          )}
          {seriesMode === 'dns' && (
            <>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: palette.coreBar }} />
                <span>A / AAAA / CNAME / NS / DS</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: palette.mailBar }} />
                <span>TXT / MX</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: palette.policyBar }} />
                <span>CAA / SRV</span>
              </span>
            </>
          )}
          {seriesMode === 'icann' && (
            <>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: palette.dnsStroke }} />
                <span>RDAP .cosmic</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: palette.icannStroke }} />
                <span>{isEs ? 'Verificaciones raíz / TLD' : 'Root / TLD Checks'}</span>
              </span>
            </>
          )}
        </div>

        <p className="text-[11px]">
          {isEs
            ? 'Serie base de demostración combinada con los registros activos locales de .cosmic (sin delegación pública externa en ICANN).'
            : 'Demonstration historical baseline combined with live local .cosmic zone records (without external ICANN public delegation).'}
        </p>
      </div>
    </section>
  );
};
