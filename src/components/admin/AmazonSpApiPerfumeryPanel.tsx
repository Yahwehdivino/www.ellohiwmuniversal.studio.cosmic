import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CloudDownload,
  Radio,
  RefreshCw,
  Save,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { InventoryItem } from '../../config/storeOperationsData';
import { useApp } from '../../context/AppContext';
import { useAmazonSpApiStream } from '../../hooks/useAmazonSpApiStream';

type FulfillmentMode = 'MFN' | 'FBA';

interface MarketplaceMeta {
  id: string;
  countryCode: string;
  labelEs: string;
  labelEn: string;
  region: 'na' | 'eu' | 'fe';
}

interface PerfumerySkuMapping {
  creationId: string;
  sku: string;
  asin: string;
  titleEs: string;
  titleEn: string;
  formatEs: string;
  formatEn: string;
  fulfillment: FulfillmentMode;
  localStock: number | null;
  amazonStock: number | null;
  autoSync: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: 'idle' | 'synced' | 'awaiting_credentials' | 'error';
  lastError: string | null;
}

interface SyncLogEntry {
  id: string;
  timestamp: string;
  trigger: 'manual' | 'auto_interval' | 'inventory_change' | 'fba_pull';
  status: 'synced' | 'partial' | 'awaiting_credentials' | 'error';
  itemsProcessed: number;
  marketplaceId: string;
  message: string;
}

interface SpApiStatusResponse {
  ok: boolean;
  configured: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  region: 'na' | 'eu' | 'fe';
  spApiHost: string;
  marketplaceId: string;
  autoSyncEnabled: boolean;
  schedulerRunning: boolean;
  intervalSeconds: number;
  marketplaces: MarketplaceMeta[];
  mappings: PerfumerySkuMapping[];
  logs: SyncLogEntry[];
}

const CREATION_IMAGES: Record<string, string> = {
  'lumiere-dor-extrait': BRAND.media.creationParfumLumiere,
  'zafiro-celeste-edp': BRAND.media.creationParfumCeleste,
  'souverain-oud-incienso': BRAND.media.creationParfumOud,
  'cofre-maison-imperial': BRAND.media.divisionDivineMaison,
};

interface AmazonSpApiPerfumeryPanelProps {
  inventory: InventoryItem[];
}

export function AmazonSpApiPerfumeryPanel({ inventory }: AmazonSpApiPerfumeryPanelProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pullingFba, setPullingFba] = useState(false);

  const [configured, setConfigured] = useState(false);
  const [missingEnvVars, setMissingEnvVars] = useState<string[]>([]);
  const [spApiHost, setSpApiHost] = useState('sellingpartnerapi-na.amazon.com');
  const [marketplaceId, setMarketplaceId] = useState('ATVPDKIKX0DER');
  const [marketplaces, setMarketplaces] = useState<MarketplaceMeta[]>([]);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);
  const [schedulerRunning, setSchedulerRunning] = useState(false);
  const [intervalSeconds, setIntervalSeconds] = useState(300);
  const [mappings, setMappings] = useState<PerfumerySkuMapping[]>([]);
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const {
    connState: streamState,
    snapshot: liveSnapshot,
    watchersCount,
    syncInProgress: streamSyncInProgress,
  } = useAmazonSpApiStream();

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/amazon-sp-api/status');
      if (!res.ok) return;
      const data = (await res.json()) as SpApiStatusResponse;
      setConfigured(Boolean(data.configured));
      setMissingEnvVars(Array.isArray(data.missingEnvVars) ? data.missingEnvVars : []);
      setSpApiHost(data.spApiHost || 'sellingpartnerapi-na.amazon.com');
      setMarketplaceId(data.marketplaceId || 'ATVPDKIKX0DER');
      setMarketplaces(Array.isArray(data.marketplaces) ? data.marketplaces : []);
      setAutoSyncEnabled(Boolean(data.autoSyncEnabled));
      setSchedulerRunning(Boolean(data.schedulerRunning));
      setIntervalSeconds(typeof data.intervalSeconds === 'number' ? data.intervalSeconds : 300);
      setMappings(Array.isArray(data.mappings) ? data.mappings : []);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      setHasUnsavedEdits(false);
    } catch {
      setNotice({
        kind: 'err',
        text: isEs
          ? 'No se pudo contactar el servicio backend de Amazon SP-API.'
          : 'Could not reach the Amazon SP-API backend service.',
      });
    } finally {
      setLoading(false);
    }
  }, [isEs]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // Apply live SSE updates without overwriting unsaved user form edits
  useEffect(() => {
    if (!liveSnapshot) return;
    setConfigured(Boolean(liveSnapshot.configured));
    setMissingEnvVars(Array.isArray(liveSnapshot.missingEnvVars) ? liveSnapshot.missingEnvVars : []);
    setSpApiHost(liveSnapshot.spApiHost || 'sellingpartnerapi-na.amazon.com');
    setSchedulerRunning(Boolean(liveSnapshot.schedulerRunning));
    if (Array.isArray(liveSnapshot.marketplaces) && liveSnapshot.marketplaces.length > 0) {
      setMarketplaces(liveSnapshot.marketplaces);
    }
    if (Array.isArray(liveSnapshot.logs)) {
      setLogs(liveSnapshot.logs);
    }
    if (!hasUnsavedEdits) {
      setMarketplaceId(liveSnapshot.marketplaceId || 'ATVPDKIKX0DER');
      setAutoSyncEnabled(Boolean(liveSnapshot.autoSyncEnabled));
      setIntervalSeconds(
        typeof liveSnapshot.intervalSeconds === 'number' ? liveSnapshot.intervalSeconds : 300
      );
      setMappings(Array.isArray(liveSnapshot.mappings) ? liveSnapshot.mappings : []);
    } else if (Array.isArray(liveSnapshot.mappings)) {
      // Merge only server-owned sync status fields while preserving user edits
      setMappings((prev) =>
        prev.map((local) => {
          const remote = liveSnapshot.mappings.find((r) => r.creationId === local.creationId);
          if (!remote) return local;
          return {
            ...local,
            amazonStock: remote.amazonStock,
            lastSyncedAt: remote.lastSyncedAt,
            lastSyncStatus: remote.lastSyncStatus,
            lastError: remote.lastError,
          };
        })
      );
    }
  }, [liveSnapshot, hasUnsavedEdits]);

  const showNotice = (kind: 'ok' | 'warn' | 'err', text: string) => {
    setNotice({ kind, text });
  };

  const updateMappingField = <K extends keyof PerfumerySkuMapping>(
    creationId: string,
    field: K,
    value: PerfumerySkuMapping[K]
  ) => {
    setHasUnsavedEdits(true);
    setMappings((prev) =>
      prev.map((m) => (m.creationId === creationId ? { ...m, [field]: value } : m))
    );
  };

  const handleImportFromInventory = () => {
    let matched = 0;
    setMappings((prev) =>
      prev.map((m) => {
        const inv = inventory.find((i) => i.sku.toLowerCase() === m.sku.toLowerCase());
        if (!inv) return m;
        matched += 1;
        return { ...m, localStock: inv.stockQty };
      })
    );
    if (matched > 0) setHasUnsavedEdits(true);
    showNotice(
      matched > 0 ? 'ok' : 'warn',
      matched > 0
        ? isEs
          ? `Stock importado desde Inventario para ${matched} fragancia(s). Guarda y sincroniza con Amazon.`
          : `Imported stock from Store Inventory for ${matched} fragrance(s). Save and sync with Amazon.`
        : isEs
        ? 'No se encontraron coincidencias por SKU en el Inventario de la tienda. Asegúrate de usar los mismos SKU.'
        : 'No matching SKUs found in Store Inventory. Make sure SKU codes match.'
    );
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/amazon-sp-api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          marketplaceId,
          autoSyncEnabled,
          intervalSeconds,
          mappings: mappings.map((m) => ({
            creationId: m.creationId,
            sku: m.sku,
            asin: m.asin,
            fulfillment: m.fulfillment,
            localStock: m.localStock,
            autoSync: m.autoSync,
          })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        configured?: boolean;
        schedulerRunning?: boolean;
        mappings?: PerfumerySkuMapping[];
      };
      if (!res.ok || !data.ok) {
        showNotice('err', data.error || (isEs ? 'Error al guardar configuración.' : 'Failed to save configuration.'));
        return;
      }
      if (Array.isArray(data.mappings)) setMappings(data.mappings);
      setSchedulerRunning(Boolean(data.schedulerRunning));
      setHasUnsavedEdits(false);
      showNotice(
        'ok',
        isEs
          ? 'Configuración de Amazon SP-API guardada correctamente.'
          : 'Amazon SP-API configuration saved.'
      );
    } catch {
      showNotice('err', isEs ? 'Error de red al guardar.' : 'Network error while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      // Save latest edits first so server pushes current SKU/stock values
      const saveRes = await fetch('/api/amazon-sp-api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          marketplaceId,
          autoSyncEnabled,
          intervalSeconds,
          mappings: mappings.map((m) => ({
            creationId: m.creationId,
            sku: m.sku,
            asin: m.asin,
            fulfillment: m.fulfillment,
            localStock: m.localStock,
            autoSync: m.autoSync,
          })),
        }),
      });
      if (!saveRes.ok) {
        const errData = (await saveRes.json()) as { error?: string };
        showNotice('err', errData.error || (isEs ? 'Error validando SKU o ASIN.' : 'SKU/ASIN validation error.'));
        return;
      }

      const res = await fetch('/api/amazon-sp-api/sync-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger: 'manual' }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        missingEnvVars?: string[];
        syncedCount?: number;
        failedCount?: number;
        mappings?: PerfumerySkuMapping[];
        logs?: SyncLogEntry[];
      };
      if (Array.isArray(data.mappings)) setMappings(data.mappings);
      if (Array.isArray(data.logs)) setLogs(data.logs);
      setHasUnsavedEdits(false);

      if (data.code === 'SP_API_CREDENTIALS_MISSING') {
        showNotice(
          'warn',
          isEs
            ? `Credenciales pendientes en servidor: ${(data.missingEnvVars || []).join(', ')}. Agrégalas en Settings > Secrets para activar envíos en vivo a Amazon SP-API.`
            : `Server credentials pending: ${(data.missingEnvVars || []).join(', ')}. Add them in Settings > Secrets to enable live Amazon SP-API pushes.`
        );
      } else if (data.ok) {
        showNotice(
          'ok',
          isEs
            ? `Stock sincronizado en vivo con Amazon SP-API (${data.syncedCount ?? 0} fragancias actualizadas).`
            : `Stock synced live with Amazon SP-API (${data.syncedCount ?? 0} fragrances updated).`
        );
      } else {
        showNotice(
          'err',
          isEs
            ? `Sincronización completada con errores: ${data.syncedCount ?? 0} OK, ${data.failedCount ?? 0} fallidos.`
            : `Sync completed with errors: ${data.syncedCount ?? 0} OK, ${data.failedCount ?? 0} failed.`
        );
      }
    } catch {
      showNotice('err', isEs ? 'Error de red durante la sincronización.' : 'Network error during sync.');
    } finally {
      setSyncing(false);
    }
  };

  const handlePullFba = async () => {
    setPullingFba(true);
    try {
      const res = await fetch('/api/amazon-sp-api/pull-fba-inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        updatedCount?: number;
        missingEnvVars?: string[];
        mappings?: PerfumerySkuMapping[];
        logs?: SyncLogEntry[];
      };
      if (Array.isArray(data.mappings)) setMappings(data.mappings);
      if (Array.isArray(data.logs)) setLogs(data.logs);

      if (data.code === 'SP_API_CREDENTIALS_MISSING') {
        showNotice(
          'warn',
          isEs
            ? `Consulta FBA en espera: configura ${(data.missingEnvVars || []).join(', ')} en el servidor.`
            : `FBA pull awaiting server credentials: ${(data.missingEnvVars || []).join(', ')}.`
        );
      } else if (data.ok) {
        showNotice(
          'ok',
          isEs
            ? `Inventario FBA consultado (${data.updatedCount ?? 0} fragancias actualizadas).`
            : `FBA inventory pulled (${data.updatedCount ?? 0} fragrances updated).`
        );
      } else {
        showNotice('err', isEs ? 'No se pudo obtener inventario FBA.' : 'Could not pull FBA inventory.');
      }
    } catch {
      showNotice('err', isEs ? 'Error de red al consultar FBA.' : 'Network error pulling FBA inventory.');
    } finally {
      setPullingFba(false);
    }
  };

  const statusText = (s: PerfumerySkuMapping['lastSyncStatus']) => {
    const map = {
      idle: ['En espera', 'Idle'],
      synced: ['Sincronizado', 'Synced'],
      awaiting_credentials: ['Pendiente API', 'API Pending'],
      error: ['Error', 'Error'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  const triggerLabel = (t: SyncLogEntry['trigger']) => {
    const map = {
      manual: ['Manual', 'Manual'],
      auto_interval: ['Auto (intervalo)', 'Auto (interval)'],
      inventory_change: ['Cambio de stock', 'Stock change'],
      fba_pull: ['Consulta FBA', 'FBA pull'],
    };
    return isEs ? map[t][0] : map[t][1];
  };

  const inputCls =
    'w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]';

  return (
    <section className="rounded-xl p-6 surface-card-gold space-y-5 border border-[#D99A24]/45">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isEs
                ? 'Amazon SP-API · Alta Perfumería (DIV-LUX)'
                : 'Amazon SP-API · Haute Perfumery (DIV-LUX)'}
            </span>
          </div>
          <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Sincronización Automática de Stock en Tiempo Real'
              : 'Real-Time Automated Stock Synchronization'}
          </h4>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Vincula las cuatro colecciones de alta perfumería de ELLOHIWM DIVINE MAISON FASHION con Amazon Listings Items API (MFN) y FBA Inventory API mediante LWA OAuth2 en el servidor.'
              : 'Connect all four ELLOHIWM DIVINE MAISON FASHION haute perfumery creations to Amazon Listings Items API (MFN) and FBA Inventory API using server-side LWA OAuth2.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono-tabular font-medium border ${
              streamState === 'live'
                ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${streamState === 'live' ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            <span>
              {streamSyncInProgress
                ? isEs
                  ? 'Sincronizando…'
                  : 'Syncing…'
                : streamState === 'live'
                ? isEs
                  ? 'Tiempo real activo'
                  : 'Live stream'
                : streamState === 'reconnecting'
                ? isEs
                  ? 'Reconectando…'
                  : 'Reconnecting…'
                : isEs
                ? 'Conectando…'
                : 'Connecting…'}
            </span>
          </span>

          <span
            title={isEs ? 'Sesiones conectadas en vivo' : 'Connected live sessions'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono-tabular border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white/70 dark:bg-[#041330] text-[#2B3D5E] dark:text-[#C9CCD0]"
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{watchersCount}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono-tabular font-medium border ${
              configured
                ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                : 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
            }`}
          >
            {configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
            <span>
              {configured
                ? isEs
                  ? 'SP-API conectada'
                  : 'SP-API connected'
                : isEs
                ? 'Credenciales pendientes'
                : 'Credentials pending'}
            </span>
          </span>
        </div>
      </div>

      {/* Missing Credentials Notice */}
      {!loading && !configured && (
        <div className="rounded-lg px-4 py-3 bg-[#061A40]/5 dark:bg-white/5 border border-[#D99A24]/30 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] space-y-1">
          <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Las credenciales permanecen exclusivamente en el servidor (Settings > Secrets):'
              : 'Credentials remain strictly server-side (Settings > Secrets):'}
          </p>
          <p className="font-mono-tabular text-[11px] break-all">
            {missingEnvVars.join(' · ')}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs
              ? `Endpoint regional activo: ${spApiHost} · Token OAuth LWA: api.amazon.com/auth/o2/token`
              : `Active regional endpoint: ${spApiHost} · LWA OAuth token: api.amazon.com/auth/o2/token`}
          </p>
        </div>
      )}

      {/* Global Scheduler & Marketplace Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-1">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
            {isEs ? 'Marketplace Amazon' : 'Amazon Marketplace'}
          </span>
          <select
            value={marketplaceId}
            onChange={(e) => {
              setHasUnsavedEdits(true);
              setMarketplaceId(e.target.value);
            }}
            className={inputCls}
          >
            {marketplaces.map((mp) => (
              <option key={mp.id} value={mp.id}>
                {isEs ? mp.labelEs : mp.labelEn}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
            {isEs ? 'Intervalo automático' : 'Auto-sync interval'}
          </span>
          <select
            value={intervalSeconds}
            onChange={(e) => {
              setHasUnsavedEdits(true);
              setIntervalSeconds(Number(e.target.value));
            }}
            className={inputCls}
          >
            <option value={60}>{isEs ? 'Cada 1 minuto' : 'Every 1 minute'}</option>
            <option value={300}>{isEs ? 'Cada 5 minutos' : 'Every 5 minutes'}</option>
            <option value={900}>{isEs ? 'Cada 15 minutos' : 'Every 15 minutes'}</option>
            <option value={1800}>{isEs ? 'Cada 30 minutos' : 'Every 30 minutes'}</option>
            <option value={3600}>{isEs ? 'Cada 1 hora' : 'Every 1 hour'}</option>
          </select>
        </label>

        <div className="flex items-end">
          <label className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white/70 dark:bg-[#041330]/70 flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#061A40] dark:text-[#F7F4E8]">
              <Zap className={`w-3.5 h-3.5 ${autoSyncEnabled ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-[#536480]'}`} />
              {isEs ? 'Auto-sync tiempo real' : 'Real-time auto-sync'}
            </span>
            <input
              type="checkbox"
              checked={autoSyncEnabled}
              onChange={(e) => {
                setHasUnsavedEdits(true);
                setAutoSyncEnabled(e.target.checked);
              }}
            />
          </label>
        </div>

        <div className="flex items-end">
          <p className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#061A40]/5 dark:bg-white/5 text-[11px] font-mono-tabular text-[#536480] dark:text-[#C9CCD0] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {schedulerRunning
                ? isEs
                  ? `Activo (${intervalSeconds}s)`
                  : `Running (${intervalSeconds}s)`
                : isEs
                ? 'Programador en espera'
                : 'Scheduler idle'}
            </span>
          </p>
        </div>
      </div>

      {/* Fragrance Collections SKU Table */}
      <div className="rounded-xl bg-white/80 dark:bg-[#041330]/80 border border-[#061A40]/12 dark:border-white/10 overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#061A40]/10 dark:border-white/10 text-[#536480] dark:text-[#C9CCD0]">
              <th className="py-3 px-4 font-medium">{isEs ? 'Fragancia' : 'Fragrance'}</th>
              <th className="py-3 px-3 font-medium">SKU Amazon</th>
              <th className="py-3 px-3 font-medium">ASIN</th>
              <th className="py-3 px-3 font-medium">{isEs ? 'Canal' : 'Mode'}</th>
              <th className="py-3 px-3 font-medium">{isEs ? 'Stock local' : 'Local stock'}</th>
              <th className="py-3 px-3 font-medium">{isEs ? 'Stock AMZ' : 'AMZ stock'}</th>
              <th className="py-3 px-3 font-medium text-center">Auto</th>
              <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#061A40]/8 dark:divide-white/8">
            {mappings.map((m) => (
              <tr key={m.creationId}>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <img
                      src={CREATION_IMAGES[m.creationId] || BRAND.media.hauteParfumerieCrest}
                      alt={isEs ? m.titleEs : m.titleEn}
                      className="w-10 h-10 rounded-lg object-cover border border-[#D99A24]/30 shrink-0"
                    />
                    <div>
                      <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {isEs ? m.titleEs : m.titleEn}
                      </p>
                      <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? m.formatEs : m.formatEn}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <input
                    value={m.sku}
                    onChange={(e) => updateMappingField(m.creationId, 'sku', e.target.value)}
                    className={`${inputCls} font-mono-tabular w-44`}
                    aria-label={`SKU ${m.titleEs}`}
                  />
                </td>
                <td className="py-3 px-3">
                  <input
                    value={m.asin}
                    onChange={(e) =>
                      updateMappingField(m.creationId, 'asin', e.target.value.toUpperCase())
                    }
                    placeholder="B0XXXXXXXX"
                    className={`${inputCls} font-mono-tabular w-32`}
                    aria-label={`ASIN ${m.titleEs}`}
                  />
                </td>
                <td className="py-3 px-3">
                  <select
                    value={m.fulfillment}
                    onChange={(e) =>
                      updateMappingField(m.creationId, 'fulfillment', e.target.value as FulfillmentMode)
                    }
                    className={`${inputCls} w-20`}
                    aria-label={`Fulfillment ${m.titleEs}`}
                  >
                    <option value="MFN">MFN</option>
                    <option value="FBA">FBA</option>
                  </select>
                </td>
                <td className="py-3 px-3">
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    value={m.localStock === null ? '' : m.localStock}
                    onChange={(e) =>
                      updateMappingField(
                        m.creationId,
                        'localStock',
                        e.target.value === '' ? null : Math.max(0, Math.floor(Number(e.target.value)))
                      )
                    }
                    placeholder="—"
                    className={`${inputCls} font-mono-tabular w-24`}
                    aria-label={`Stock ${m.titleEs}`}
                  />
                </td>
                <td className="py-3 px-3 font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {m.amazonStock === null ? '—' : m.amazonStock}
                </td>
                <td className="py-3 px-3 text-center">
                  <input
                    type="checkbox"
                    checked={m.autoSync}
                    onChange={(e) => updateMappingField(m.creationId, 'autoSync', e.target.checked)}
                    aria-label={`Auto sync ${m.titleEs}`}
                  />
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`font-mono-tabular text-[11px] font-medium ${
                      m.lastSyncStatus === 'synced'
                        ? 'text-[#2E5420] dark:text-[#86C46D]'
                        : m.lastSyncStatus === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#8A5510] dark:text-[#FFD86A]'
                    }`}
                    title={m.lastError || undefined}
                  >
                    {statusText(m.lastSyncStatus)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleImportFromInventory}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isEs ? 'Cargar stock de Inventario' : 'Import from Inventory'}</span>
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveConfig()}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" />
          <span>{isEs ? 'Guardar configuración' : 'Save settings'}</span>
        </button>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSyncNow()}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer disabled:opacity-60"
        >
          <Zap className={`w-3.5 h-3.5 text-[#FFD86A] ${syncing ? 'animate-pulse' : ''}`} />
          <span>
            {syncing
              ? isEs
                ? 'Sincronizando...'
                : 'Syncing...'
              : isEs
              ? 'Sincronizar stock ahora (SP-API)'
              : 'Sync stock now (SP-API)'}
          </span>
        </button>
        <button
          type="button"
          disabled={pullingFba}
          onClick={() => void handlePullFba()}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium cursor-pointer disabled:opacity-60"
        >
          <CloudDownload className={`w-3.5 h-3.5 ${pullingFba ? 'animate-pulse' : ''}`} />
          <span>{isEs ? 'Consultar stock FBA' : 'Pull FBA stock'}</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-lg px-4 py-2.5 text-xs font-medium border ${
            notice.kind === 'ok'
              ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
              : notice.kind === 'warn'
              ? 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]'
              : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Sync Activity Log */}
      {logs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#061A40]/10 dark:border-white/10">
          <h5 className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs ? 'Registro reciente de sincronización' : 'Recent sync activity'}
          </h5>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="px-3 py-2 rounded-lg bg-white/60 dark:bg-[#041330]/60 border border-[#061A40]/8 dark:border-white/8 text-[11px] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-[#2B3D5E] dark:text-[#C9CCD0]">
                  <strong className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">
                    {triggerLabel(entry.trigger)}
                  </strong>{' '}
                  · {entry.message}
                </span>
                <span className="font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                  {entry.timestamp.replace('T', ' ').slice(0, 19)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
