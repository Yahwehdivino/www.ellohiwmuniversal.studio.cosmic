import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Radio,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useApp } from '../../context/AppContext';
import {
  AmazonPerfumeryMapping,
  AmazonSpApiSnapshot,
  useAmazonSpApiStream,
} from '../../hooks/useAmazonSpApiStream';

const CREATION_IMAGES: Record<string, string> = {
  'lumiere-dor-extrait': BRAND.media.creationParfumLumiere,
  'zafiro-celeste-edp': BRAND.media.creationParfumCeleste,
  'souverain-oud-incienso': BRAND.media.creationParfumOud,
  'cofre-maison-imperial': BRAND.media.divisionDivineMaison,
};

function formatTime(iso: string | null, lang: 'es' | 'en'): string {
  if (!iso) return lang === 'es' ? 'Sin intentos' : 'No attempts';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString(lang === 'es' ? 'es-ES' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function deriveOverallTone(
  snapshot: AmazonSpApiSnapshot | null,
  syncInProgress: boolean
): 'syncing' | 'synced' | 'error' | 'awaiting' | 'idle' {
  if (syncInProgress) return 'syncing';
  if (!snapshot) return 'idle';
  if (snapshot.summary.errorCount > 0) return 'error';
  if (!snapshot.configured) return 'awaiting';
  if (snapshot.summary.syncedCount > 0) return 'synced';
  return 'idle';
}

interface AmazonSpApiHeaderIndicatorProps {
  onClick: () => void;
}

/**
 * Compact always-visible real-time Amazon SP-API indicator for the admin top bar.
 */
export function AmazonSpApiHeaderIndicator({ onClick }: AmazonSpApiHeaderIndicatorProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const { connState, snapshot, syncInProgress } = useAmazonSpApiStream();

  const tone = deriveOverallTone(snapshot, syncInProgress);
  const synced = snapshot?.summary.syncedCount ?? 0;
  const total = snapshot?.summary.totalSkus ?? 4;

  const badgeToneCls =
    tone === 'syncing'
      ? 'border-[#21A8F6]/50 bg-[#06489A]/12 text-[#06489A] dark:text-[#66C4FF]'
      : tone === 'synced'
      ? 'border-[#487A35]/45 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
      : tone === 'error'
      ? 'border-[#B8281A]/45 bg-[#B8281A]/12 text-[#B8281A] dark:text-[#F48A7E]'
      : tone === 'awaiting'
      ? 'border-[#D99A24]/45 bg-[#D99A24]/12 text-[#8A5510] dark:text-[#FFD86A]'
      : 'border-[#061A40]/15 bg-[#061A40]/5 text-[#2B3D5E] dark:border-[#C9CCD0]/20 dark:bg-white/5 dark:text-[#C9CCD0]';

  const dotCls =
    connState !== 'live'
      ? 'bg-[#D99A24] animate-pulse'
      : tone === 'syncing'
      ? 'bg-[#21A8F6] animate-pulse'
      : tone === 'synced'
      ? 'bg-[#487A35] dark:bg-[#86C46D]'
      : tone === 'error'
      ? 'bg-[#B8281A] dark:bg-[#F48A7E]'
      : 'bg-[#D99A24]';

  const label = (() => {
    if (syncInProgress) {
      return isEs ? 'SP-API · Sincronizando…' : 'SP-API · Syncing…';
    }
    if (!snapshot) {
      return connState === 'reconnecting'
        ? isEs
          ? 'SP-API · Reconectando'
          : 'SP-API · Reconnecting'
        : isEs
        ? 'SP-API · Conectando'
        : 'SP-API · Connecting';
    }
    if (tone === 'error') {
      return isEs
        ? `SP-API · ${snapshot.summary.errorCount} error`
        : `SP-API · ${snapshot.summary.errorCount} error`;
    }
    if (tone === 'awaiting') {
      return isEs ? 'SP-API · Pendiente API' : 'SP-API · API Pending';
    }
    if (tone === 'synced') {
      return `SP-API · ${synced}/${total} OK`;
    }
    return isEs ? `SP-API · ${synced}/${total} espera` : `SP-API · ${synced}/${total} idle`;
  })();

  const tooltip = isEs
    ? `Sincronización en tiempo real Amazon SP-API (Alta Perfumería) · Stream: ${connState === 'live' ? 'activo' : connState}`
    : `Real-time Amazon SP-API sync (Haute Perfumery) · Stream: ${connState}`;

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      aria-label={tooltip}
      className={`hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-medium transition-corporate hover:brightness-105 cursor-pointer whitespace-nowrap ${badgeToneCls}`}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

interface AmazonSpApiDashboardCardProps {
  onOpenPanel: () => void;
}

/**
 * Full real-time Haute Perfumery Amazon SP-API sync status card for DashboardOverview.
 */
export function AmazonSpApiDashboardCard({ onOpenPanel }: AmazonSpApiDashboardCardProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const { connState, snapshot, watchersCount, syncInProgress, triggerSyncNow } =
    useAmazonSpApiStream();
  const [quickNotice, setQuickNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );
  const [triggering, setTriggering] = useState(false);

  const mappings: AmazonPerfumeryMapping[] = snapshot?.mappings ?? [];
  const summary = snapshot?.summary;
  const activeMp = snapshot?.marketplaces.find((m) => m.id === snapshot.marketplaceId);
  const latestLog = snapshot?.logs?.[0];
  const tone = deriveOverallTone(snapshot, syncInProgress);

  const handleQuickSync = async () => {
    setTriggering(true);
    setQuickNotice(null);
    try {
      const result = await triggerSyncNow();
      if (result.status === 429) {
        setQuickNotice({
          kind: 'warn',
          text: isEs ? 'Límite de solicitudes alcanzado; espera un momento.' : 'Rate limit reached; please wait.',
        });
      } else if (result.code === 'SP_API_CREDENTIALS_MISSING') {
        setQuickNotice({
          kind: 'warn',
          text: isEs
            ? 'Faltan credenciales AMAZON_SP_API_* en el servidor para enviar stock en vivo.'
            : 'Missing AMAZON_SP_API_* server credentials for live stock pushes.',
        });
      } else if (result.ok) {
        setQuickNotice({
          kind: 'ok',
          text: isEs
            ? `Sincronización completada (${result.syncedCount ?? 0} fragancias actualizadas).`
            : `Sync completed (${result.syncedCount ?? 0} fragrances updated).`,
        });
      } else {
        setQuickNotice({
          kind: 'err',
          text: isEs
            ? 'La sincronización terminó con errores. Revisa el panel SP-API.'
            : 'Sync finished with errors. Check the SP-API panel.',
        });
      }
    } catch {
      setQuickNotice({
        kind: 'err',
        text: isEs ? 'No se pudo contactar el servicio SP-API.' : 'Could not reach the SP-API service.',
      });
    } finally {
      setTriggering(false);
    }
  };

  const statusMeta = (status: AmazonPerfumeryMapping['lastSyncStatus']) => {
    if (status === 'synced') {
      return {
        label: isEs ? 'Sincronizado' : 'Synced',
        cls: 'text-[#2E5420] dark:text-[#86C46D] border-[#487A35]/40 bg-[#487A35]/10',
        Icon: CheckCircle2,
      };
    }
    if (status === 'awaiting_credentials') {
      return {
        label: isEs ? 'Pendiente API' : 'API Pending',
        cls: 'text-[#8A5510] dark:text-[#FFD86A] border-[#D99A24]/40 bg-[#D99A24]/10',
        Icon: AlertCircle,
      };
    }
    if (status === 'error') {
      return {
        label: isEs ? 'Error' : 'Error',
        cls: 'text-[#B8281A] dark:text-[#F48A7E] border-[#B8281A]/40 bg-[#B8281A]/10',
        Icon: AlertCircle,
      };
    }
    return {
      label: isEs ? 'En espera' : 'Idle',
      cls: 'text-[#536480] dark:text-[#98A9C4] border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-[#061A40]/5 dark:bg-white/5',
      Icon: Clock,
    };
  };

  return (
    <section
      aria-label={isEs ? 'Sincronización Amazon SP-API en tiempo real' : 'Real-time Amazon SP-API sync'}
      className="rounded-xl p-6 surface-card-gold border border-[#D99A24]/40 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEs
                ? 'Amazon SP-API · Alta Perfumería (DIV-LUX)'
                : 'Amazon SP-API · Haute Perfumery (DIV-LUX)'}
            </span>
          </div>
          <h3 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Indicador en Tiempo Real de Sincronización de Inventario'
              : 'Real-Time Inventory Synchronization Status'}
          </h3>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            {activeMp
              ? `${isEs ? activeMp.labelEs : activeMp.labelEn} · ${snapshot?.spApiHost}`
              : snapshot?.spApiHost || 'sellingpartnerapi-na.amazon.com'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Live SSE Connection Indicator */}
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular font-medium ${
              connState === 'live'
                ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${connState === 'live' ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            <span>
              {connState === 'live'
                ? isEs
                  ? 'En vivo'
                  : 'Live'
                : connState === 'reconnecting'
                ? isEs
                  ? 'Reconectando'
                  : 'Reconnecting'
                : isEs
                ? 'Conectando'
                : 'Connecting'}
            </span>
          </span>

          {/* Active Watchers */}
          <span
            title={isEs ? 'Sesiones administrativas conectadas al flujo' : 'Connected admin sessions'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white/70 dark:bg-[#041330] text-[11px] font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0]"
          >
            <Users className="w-3 h-3" aria-hidden="true" />
            <span>{watchersCount}</span>
          </span>

          {/* Overall Credentials / Sync State */}
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular font-medium ${
              tone === 'synced'
                ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                : tone === 'syncing'
                ? 'border-[#21A8F6]/45 bg-[#06489A]/10 text-[#06489A] dark:text-[#66C4FF]'
                : tone === 'error'
                ? 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
                : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
            }`}
          >
            {tone === 'syncing' ? (
              <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
            ) : tone === 'synced' ? (
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-3 h-3" aria-hidden="true" />
            )}
            <span>
              {tone === 'syncing'
                ? isEs
                  ? 'Sincronizando…'
                  : 'Syncing…'
                : tone === 'synced'
                ? isEs
                  ? 'SP-API conectada'
                  : 'SP-API connected'
                : tone === 'error'
                ? isEs
                  ? 'Requiere revisión'
                  : 'Needs attention'
                : isEs
                ? 'Credenciales pendientes'
                : 'Credentials pending'}
            </span>
          </span>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg p-3.5 bg-white/75 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Fragancias sincronizadas' : 'Synced fragrances'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {summary ? `${summary.syncedCount}/${summary.totalSkus}` : '—'}
          </p>
        </div>

        <div className="rounded-lg p-3.5 bg-white/75 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Stock local / Amazon' : 'Local / Amazon stock'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {summary
              ? `${summary.totalLocalStock ?? '—'} / ${summary.totalAmazonStock ?? '—'}`
              : '—'}
          </p>
        </div>

        <div className="rounded-lg p-3.5 bg-white/75 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Programador automático' : 'Auto-sync scheduler'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold mt-1 text-[#061A40] dark:text-[#F7F4E8]">
            {snapshot?.schedulerRunning
              ? isEs
                ? `Activo · cada ${Math.round(snapshot.intervalSeconds / 60)} min`
                : `Active · every ${Math.round(snapshot.intervalSeconds / 60)}m`
              : snapshot?.autoSyncEnabled
              ? isEs
                ? 'Habilitado (pend. API)'
                : 'Enabled (API pending)'
              : isEs
              ? 'En pausa'
              : 'Paused'}
          </p>
        </div>

        <div className="rounded-lg p-3.5 bg-white/75 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Última comprobación' : 'Last sync attempt'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold mt-1 text-[#061A40] dark:text-[#F7F4E8]">
            {formatTime(snapshot?.lastSyncAttemptAt ?? summary?.lastSyncedAt ?? null, language)}
          </p>
        </div>
      </div>

      {/* 4 Haute Perfumery Collections Live Grid */}
      {mappings.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {mappings.map((item) => {
            const meta = statusMeta(item.lastSyncStatus);
            const StatusIcon = meta.Icon;
            const img = CREATION_IMAGES[item.creationId];

            return (
              <div
                key={item.creationId}
                className="rounded-lg p-3 bg-white/80 dark:bg-[#041330]/85 border border-[#061A40]/10 dark:border-[#C9CCD0]/14 flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {img && (
                    <img
                      src={img}
                      alt={isEs ? item.titleEs : item.titleEn}
                      className="w-10 h-10 rounded-md object-cover border border-[#D99A24]/30 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                      {isEs ? item.titleEs : item.titleEn}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] truncate">
                      {item.sku} · {item.fulfillment}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono-tabular pt-1 border-t border-[#061A40]/8 dark:border-[#C9CCD0]/10">
                  <span className="text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Local' : 'Local'}:{' '}
                    <strong className="text-[#061A40] dark:text-[#F7F4E8]">
                      {item.localStock ?? '—'}
                    </strong>
                  </span>
                  <span className="text-[#536480] dark:text-[#98A9C4]">
                    AMZ:{' '}
                    <strong className="text-[#061A40] dark:text-[#F7F4E8]">
                      {item.amazonStock ?? '—'}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular font-medium ${meta.cls}`}
                  >
                    <StatusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{meta.label}</span>
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4]">
                    {item.lastSyncedAt ? formatTime(item.lastSyncedAt, language) : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Optional inline feedback */}
      {quickNotice && (
        <div
          className={`rounded-lg px-3.5 py-2 text-xs border ${
            quickNotice.kind === 'ok'
              ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
              : quickNotice.kind === 'warn'
              ? 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
              : 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
          }`}
        >
          {quickNotice.text}
        </div>
      )}

      {/* Footer: latest event + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12">
        <p className="text-xs text-[#536480] dark:text-[#98A9C4] truncate">
          {latestLog ? (
            <>
              <span className="font-mono-tabular text-[11px] text-[#061A40] dark:text-[#F7F4E8]">
                [{formatTime(latestLog.timestamp, language)}]
              </span>{' '}
              {latestLog.message}
            </>
          ) : isEs ? (
            'Sin eventos recientes. Las actualizaciones de stock se transmiten al instante por SSE.'
          ) : (
            'No recent events yet. Stock updates stream instantaneously via SSE.'
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleQuickSync()}
            disabled={triggering || syncInProgress}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#06489A]/35 bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${triggering || syncInProgress ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isEs ? 'Sincronizar ahora' : 'Sync now'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPanel}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/25 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
          >
            <span>{isEs ? 'Abrir panel SP-API' : 'Open SP-API panel'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
