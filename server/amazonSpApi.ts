import express, { Request, Response } from 'express';
import crypto from 'crypto';

export type SpApiRegion = 'na' | 'eu' | 'fe';
export type FulfillmentMode = 'MFN' | 'FBA';

interface MarketplaceMeta {
  id: string;
  countryCode: string;
  labelEs: string;
  labelEn: string;
  region: SpApiRegion;
}

export interface PerfumerySkuMapping {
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

const SP_API_HOSTS: Record<SpApiRegion, string> = {
  na: 'sellingpartnerapi-na.amazon.com',
  eu: 'sellingpartnerapi-eu.amazon.com',
  fe: 'sellingpartnerapi-fe.amazon.com',
};

const LWA_TOKEN_URL = 'https://api.amazon.com/auth/o2/token';

export const AMAZON_MARKETPLACES: MarketplaceMeta[] = [
  { id: 'ATVPDKIKX0DER', countryCode: 'US', labelEs: 'Estados Unidos (amazon.com)', labelEn: 'United States (amazon.com)', region: 'na' },
  { id: 'A2EUQ1WTGCTBG2', countryCode: 'CA', labelEs: 'Canadá (amazon.ca)', labelEn: 'Canada (amazon.ca)', region: 'na' },
  { id: 'A1AM78C64UM0Y8', countryCode: 'MX', labelEs: 'México (amazon.com.mx)', labelEn: 'Mexico (amazon.com.mx)', region: 'na' },
  { id: 'A2Q3Y263D00KWC', countryCode: 'BR', labelEs: 'Brasil (amazon.com.br)', labelEn: 'Brazil (amazon.com.br)', region: 'na' },
  { id: 'A1RKKUPIHCS9HS', countryCode: 'ES', labelEs: 'España (amazon.es)', labelEn: 'Spain (amazon.es)', region: 'eu' },
  { id: 'A1F83G8C2ARO7P', countryCode: 'UK', labelEs: 'Reino Unido (amazon.co.uk)', labelEn: 'United Kingdom (amazon.co.uk)', region: 'eu' },
  { id: 'A13V1IB3VIYZZH', countryCode: 'FR', labelEs: 'Francia (amazon.fr)', labelEn: 'France (amazon.fr)', region: 'eu' },
  { id: 'A1PA6795UKMFR9', countryCode: 'DE', labelEs: 'Alemania (amazon.de)', labelEn: 'Germany (amazon.de)', region: 'eu' },
  { id: 'APJ6JRA9NG5V4', countryCode: 'IT', labelEs: 'Italia (amazon.it)', labelEn: 'Italy (amazon.it)', region: 'eu' },
  { id: 'A1VC38T7YXB528', countryCode: 'JP', labelEs: 'Japón (amazon.co.jp)', labelEn: 'Japan (amazon.co.jp)', region: 'fe' },
  { id: 'A39IBJ37TRP1C6', countryCode: 'AU', labelEs: 'Australia (amazon.com.au)', labelEn: 'Australia (amazon.com.au)', region: 'fe' },
];

const MARKETPLACE_BY_ID = new Map(AMAZON_MARKETPLACES.map((m) => [m.id, m]));
const SKU_REGEX = /^[A-Za-z0-9._-]{2,64}$/;
const ASIN_REGEX = /^(B[A-Z0-9]{9})?$/;
const SELLER_ID_REGEX = /^[A-Z0-9]{6,32}$/;
const REQUIRED_ENV_VARS = [
  'AMAZON_SP_API_CLIENT_ID',
  'AMAZON_SP_API_CLIENT_SECRET',
  'AMAZON_SP_API_REFRESH_TOKEN',
  'AMAZON_SP_API_SELLER_ID',
] as const;

const INITIAL_PERFUMERY_MAPPINGS: PerfumerySkuMapping[] = [
  {
    creationId: 'lumiere-dor-extrait',
    sku: 'ELH-LUX-LUMIERE-100',
    asin: '',
    titleEs: 'Lumière d’Or · Extrait de Parfum',
    titleEn: 'Lumière d’Or · Extrait de Parfum',
    formatEs: '100 ml · Extrait de Parfum (32%)',
    formatEn: '100 ml · Extrait de Parfum (32%)',
    fulfillment: 'MFN',
    localStock: null,
    amazonStock: null,
    autoSync: true,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastError: null,
  },
  {
    creationId: 'zafiro-celeste-edp',
    sku: 'ELH-LUX-ZAFIRO-100',
    asin: '',
    titleEs: 'Zafiro Celeste · Eau de Parfum',
    titleEn: 'Zafiro Celeste · Eau de Parfum',
    formatEs: '100 ml · Eau de Parfum',
    formatEn: '100 ml · Eau de Parfum',
    fulfillment: 'MFN',
    localStock: null,
    amazonStock: null,
    autoSync: true,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastError: null,
  },
  {
    creationId: 'souverain-oud-incienso',
    sku: 'ELH-LUX-OUD-075',
    asin: '',
    titleEs: 'Souverain Oud & Incienso',
    titleEn: 'Souverain Oud & Frankincense',
    formatEs: '75 ml · Elixir Nocturno',
    formatEn: '75 ml · Nocturnal Elixir',
    fulfillment: 'MFN',
    localStock: null,
    amazonStock: null,
    autoSync: true,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastError: null,
  },
  {
    creationId: 'cofre-maison-imperial',
    sku: 'ELH-LUX-TRILOGIA-003',
    asin: '',
    titleEs: 'Trilogía Imperial · Colección Maison',
    titleEn: 'Imperial Trilogy · Maison Collection',
    formatEs: 'Estuche de 3 frascos · Experiencia privada',
    formatEn: '3-Flacon Coffret · Private Experience',
    fulfillment: 'MFN',
    localStock: null,
    amazonStock: null,
    autoSync: true,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastError: null,
  },
];

// In-memory runtime configuration & token cache (credentials read strictly from process.env)
let activeRegion: SpApiRegion = (() => {
  const envRegion = (process.env.AMAZON_SP_API_REGION || '').trim().toLowerCase();
  return envRegion === 'eu' || envRegion === 'fe' ? envRegion : 'na';
})();

let activeMarketplaceId: string = (() => {
  const envMp = (process.env.AMAZON_SP_API_MARKETPLACE_ID || '').trim();
  return MARKETPLACE_BY_ID.has(envMp) ? envMp : 'ATVPDKIKX0DER';
})();

let autoSyncEnabled = false;
let intervalSeconds = 300;
let autoSyncTimer: ReturnType<typeof setInterval> | null = null;
let cachedAccessToken: { token: string; expiresAt: number } | null = null;
let mappings: PerfumerySkuMapping[] = INITIAL_PERFUMERY_MAPPINGS.map((m) => ({ ...m }));
const syncLogs: SyncLogEntry[] = [];

// Real-time SSE client registry (bounded to protect server resources)
const MAX_SSE_CLIENTS = 50;
interface SseClient {
  id: string;
  res: Response;
}
const sseClients = new Set<SseClient>();
let syncInProgress = false;
let syncTrigger: SyncLogEntry['trigger'] | null = null;
let lastSyncAttemptAt: string | null = null;

function computeSyncSummary() {
  let syncedCount = 0;
  let awaitingCount = 0;
  let errorCount = 0;
  let idleCount = 0;
  let autoSyncSkus = 0;
  let totalLocalStock = 0;
  let totalAmazonStock = 0;
  let hasLocalStock = false;
  let hasAmazonStock = false;
  let lastSyncedAt: string | null = null;

  for (const m of mappings) {
    if (m.lastSyncStatus === 'synced') syncedCount += 1;
    else if (m.lastSyncStatus === 'awaiting_credentials') awaitingCount += 1;
    else if (m.lastSyncStatus === 'error') errorCount += 1;
    else idleCount += 1;

    if (m.autoSync) autoSyncSkus += 1;
    if (typeof m.localStock === 'number') {
      totalLocalStock += m.localStock;
      hasLocalStock = true;
    }
    if (typeof m.amazonStock === 'number') {
      totalAmazonStock += m.amazonStock;
      hasAmazonStock = true;
    }
    if (m.lastSyncedAt && (!lastSyncedAt || m.lastSyncedAt > lastSyncedAt)) {
      lastSyncedAt = m.lastSyncedAt;
    }
  }

  return {
    totalSkus: mappings.length,
    syncedCount,
    awaitingCount,
    errorCount,
    idleCount,
    autoSyncSkus,
    totalLocalStock: hasLocalStock ? totalLocalStock : null,
    totalAmazonStock: hasAmazonStock ? totalAmazonStock : null,
    lastSyncedAt,
  };
}

function buildStatusPayload() {
  const missingEnvVars = getMissingEnvVars();
  return {
    ok: true,
    configured: missingEnvVars.length === 0,
    requiredEnvVars: [...REQUIRED_ENV_VARS],
    missingEnvVars,
    region: activeRegion,
    spApiHost: SP_API_HOSTS[activeRegion],
    marketplaceId: activeMarketplaceId,
    autoSyncEnabled,
    schedulerRunning: Boolean(autoSyncTimer),
    intervalSeconds,
    syncInProgress,
    syncTrigger,
    lastSyncAttemptAt,
    watchersCount: sseClients.size,
    summary: computeSyncSummary(),
    marketplaces: AMAZON_MARKETPLACES,
    mappings,
    logs: syncLogs.slice(0, 20),
    webhookPath: '/api/webhooks/marketplaces/amazon',
    checkedAt: new Date().toISOString(),
  };
}

function writeSseEvent(res: Response, event: string, data: unknown) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client socket closed unexpectedly; cleanup happens in close listener
  }
}

function broadcastEvent(event: string, data: unknown) {
  for (const client of sseClients) {
    writeSseEvent(client.res, event, data);
  }
}

function broadcastPresence() {
  broadcastEvent('presence', {
    watchersCount: sseClients.size,
    timestamp: new Date().toISOString(),
  });
}

function broadcastStatusUpdate(lastLog?: SyncLogEntry) {
  broadcastEvent('status:update', {
    ...buildStatusPayload(),
    ...(lastLog ? { lastLog } : {}),
  });
}

const sseHeartbeatTimer = setInterval(() => {
  for (const client of sseClients) {
    try {
      client.res.write(': keep-alive\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 25_000);
sseHeartbeatTimer.unref?.();

// Simple bounded per-IP rate limiter (12 mutations per 60 seconds)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 12;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [key, b] of rateBuckets.entries()) {
      if (b.resetAt <= now) rateBuckets.delete(key);
    }
  }
  const existing = rateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX) return false;
  existing.count += 1;
  return true;
}

function getMissingEnvVars(): string[] {
  return REQUIRED_ENV_VARS.filter((name) => !process.env[name]?.trim());
}

function appendLog(entry: Omit<SyncLogEntry, 'id' | 'timestamp'>): SyncLogEntry {
  const item: SyncLogEntry = {
    id: `sync_${crypto.randomBytes(5).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  syncLogs.unshift(item);
  if (syncLogs.length > 50) syncLogs.length = 50;
  return item;
}

async function getLwaAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAt - 60_000 > now) {
    return cachedAccessToken.token;
  }

  const clientId = process.env.AMAZON_SP_API_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.AMAZON_SP_API_CLIENT_SECRET?.trim() || '';
  const refreshToken = process.env.AMAZON_SP_API_REFRESH_TOKEN?.trim() || '';

  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const resp = await fetch(LWA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: form.toString(),
    signal: AbortSignal.timeout(10_000),
  });

  if (!resp.ok) {
    throw new Error(`LWA OAuth HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token || typeof data.access_token !== 'string') {
    throw new Error('LWA token response missing access_token');
  }
  const expiresInSec = typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600;
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: now + expiresInSec * 1000,
  };
  return data.access_token;
}

async function pushSkuQuantityToSpApi(
  accessToken: string,
  sellerId: string,
  region: SpApiRegion,
  marketplaceId: string,
  item: PerfumerySkuMapping
): Promise<{ ok: boolean; error?: string }> {
  const host = SP_API_HOSTS[region];
  const url = `https://${host}/listings/2021-08-01/items/${encodeURIComponent(sellerId)}/${encodeURIComponent(item.sku)}?marketplaceIds=${encodeURIComponent(marketplaceId)}`;

  const payload = {
    productType: 'FRAGRANCE',
    patches: [
      {
        op: 'replace',
        path: '/attributes/fulfillment_availability',
        value: [
          {
            fulfillment_channel_code: 'DEFAULT',
            quantity: item.localStock ?? 0,
          },
        ],
      },
    ],
  };

  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-amz-access-token': accessToken,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });

  if (!resp.ok) {
    return { ok: false, error: `SP-API HTTP ${resp.status}` };
  }
  return { ok: true };
}

async function runStockSync(
  trigger: 'manual' | 'auto_interval' | 'inventory_change',
  targetSkus?: string[]
): Promise<{
  ok: boolean;
  code: string;
  mode: 'live' | 'awaiting_credentials';
  missingEnvVars?: string[];
  syncedCount: number;
  failedCount: number;
  log: SyncLogEntry;
}> {
  const missingEnvVars = getMissingEnvVars();
  const candidates = mappings.filter((m) => {
    if (targetSkus && targetSkus.length > 0 && !targetSkus.includes(m.sku)) return false;
    if (trigger !== 'manual' && !m.autoSync) return false;
    if (m.fulfillment !== 'MFN') return false;
    return m.localStock !== null;
  });

  syncInProgress = true;
  syncTrigger = trigger;
  lastSyncAttemptAt = new Date().toISOString();
  broadcastEvent('sync:state', {
    syncInProgress: true,
    syncTrigger: trigger,
    startedAt: lastSyncAttemptAt,
  });

  try {
    if (missingEnvVars.length > 0) {
      const now = new Date().toISOString();
      candidates.forEach((m) => {
        m.lastSyncStatus = 'awaiting_credentials';
        m.lastError = `Faltan variables en servidor: ${missingEnvVars.join(', ')}`;
        m.lastSyncedAt = now;
      });
      const log = appendLog({
        trigger,
        status: 'awaiting_credentials',
        itemsProcessed: candidates.length,
        marketplaceId: activeMarketplaceId,
        message: `Credenciales Amazon SP-API pendientes en servidor (${missingEnvVars.join(', ')}).`,
      });
      return {
        ok: false,
        code: 'SP_API_CREDENTIALS_MISSING',
        mode: 'awaiting_credentials',
        missingEnvVars,
        syncedCount: 0,
        failedCount: 0,
        log,
      };
    }

    const sellerId = process.env.AMAZON_SP_API_SELLER_ID?.trim() || '';
    if (!SELLER_ID_REGEX.test(sellerId)) {
      const log = appendLog({
        trigger,
        status: 'error',
        itemsProcessed: 0,
        marketplaceId: activeMarketplaceId,
        message: 'AMAZON_SP_API_SELLER_ID no tiene un formato válido.',
      });
      return {
        ok: false,
        code: 'INVALID_SELLER_ID',
        mode: 'live',
        syncedCount: 0,
        failedCount: 0,
        log,
      };
    }

    if (candidates.length === 0) {
      const log = appendLog({
        trigger,
        status: 'synced',
        itemsProcessed: 0,
        marketplaceId: activeMarketplaceId,
        message: 'Sin SKUs MFN con stock local definido para enviar a Amazon.',
      });
      return {
        ok: true,
        code: 'NOTHING_TO_SYNC',
        mode: 'live',
        syncedCount: 0,
        failedCount: 0,
        log,
      };
    }

    let accessToken: string;
    try {
      accessToken = await getLwaAccessToken();
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 120) : 'LWA authentication error';
      const log = appendLog({
        trigger,
        status: 'error',
        itemsProcessed: 0,
        marketplaceId: activeMarketplaceId,
        message: `No se pudo obtener token LWA de Amazon: ${msg}`,
      });
      return {
        ok: false,
        code: 'LWA_AUTH_FAILED',
        mode: 'live',
        syncedCount: 0,
        failedCount: candidates.length,
        log,
      };
    }

    let syncedCount = 0;
    let failedCount = 0;
    const now = new Date().toISOString();

    for (const item of candidates) {
      try {
        const result = await pushSkuQuantityToSpApi(
          accessToken,
          sellerId,
          activeRegion,
          activeMarketplaceId,
          item
        );
        if (result.ok) {
          item.amazonStock = item.localStock;
          item.lastSyncStatus = 'synced';
          item.lastError = null;
          item.lastSyncedAt = now;
          syncedCount += 1;
        } else {
          item.lastSyncStatus = 'error';
          item.lastError = result.error || 'SP-API error';
          item.lastSyncedAt = now;
          failedCount += 1;
        }
      } catch (err) {
        item.lastSyncStatus = 'error';
        item.lastError = err instanceof Error ? err.message.slice(0, 120) : 'Network timeout';
        item.lastSyncedAt = now;
        failedCount += 1;
      }
    }

    const log = appendLog({
      trigger,
      status: failedCount === 0 ? 'synced' : syncedCount > 0 ? 'partial' : 'error',
      itemsProcessed: candidates.length,
      marketplaceId: activeMarketplaceId,
      message: `Sincronización Amazon SP-API completada: ${syncedCount} exitosos, ${failedCount} con error.`,
    });

    return {
      ok: failedCount === 0,
      code: failedCount === 0 ? 'SYNCED' : 'PARTIAL_FAILURE',
      mode: 'live',
      syncedCount,
      failedCount,
      log,
    };
  } finally {
    syncInProgress = false;
    syncTrigger = null;
    broadcastStatusUpdate(syncLogs[0]);
  }
}

function rescheduleAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
  if (!autoSyncEnabled || getMissingEnvVars().length > 0) {
    return;
  }
  autoSyncTimer = setInterval(() => {
    void runStockSync('auto_interval');
  }, intervalSeconds * 1000);
  autoSyncTimer.unref?.();
}

export const amazonSpApiRouter = express.Router();

amazonSpApiRouter.get('/api/amazon-sp-api/status', (_req: Request, res: Response) => {
  res.json(buildStatusPayload());
});

amazonSpApiRouter.get('/api/amazon-sp-api/stream', (req: Request, res: Response) => {
  if (sseClients.size >= MAX_SSE_CLIENTS) {
    res.status(503).json({
      ok: false,
      code: 'SSE_LIMIT_REACHED',
      error: 'Límite de conexiones en tiempo real alcanzado.',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write('retry: 5000\n\n');

  const client: SseClient = {
    id: `spapi_${crypto.randomBytes(6).toString('hex')}`,
    res,
  };
  sseClients.add(client);

  writeSseEvent(res, 'init', buildStatusPayload());
  broadcastPresence();

  req.on('close', () => {
    sseClients.delete(client);
    broadcastPresence();
  });
});

amazonSpApiRouter.put('/api/amazon-sp-api/config', (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'unknown')) {
    res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Demasiadas solicitudes.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Cuerpo JSON inválido.' });
    return;
  }

  if (body.region === 'na' || body.region === 'eu' || body.region === 'fe') {
    activeRegion = body.region;
  }

  if (typeof body.marketplaceId === 'string' && MARKETPLACE_BY_ID.has(body.marketplaceId)) {
    activeMarketplaceId = body.marketplaceId;
    const mp = MARKETPLACE_BY_ID.get(body.marketplaceId);
    if (mp) activeRegion = mp.region;
  }

  if (typeof body.autoSyncEnabled === 'boolean') {
    autoSyncEnabled = body.autoSyncEnabled;
  }

  if (typeof body.intervalSeconds === 'number' && Number.isFinite(body.intervalSeconds)) {
    intervalSeconds = Math.min(3600, Math.max(60, Math.floor(body.intervalSeconds)));
  }

  if (Array.isArray(body.mappings)) {
    const nextMappings: PerfumerySkuMapping[] = [];
    for (const raw of body.mappings.slice(0, 100)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const creationId = typeof item.creationId === 'string' ? item.creationId.trim().slice(0, 64) : '';
      const existing = mappings.find((m) => m.creationId === creationId);
      if (!existing) continue;

      const sku = typeof item.sku === 'string' ? item.sku.trim() : existing.sku;
      if (!SKU_REGEX.test(sku)) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_SKU',
          error: `SKU inválido: ${sku.slice(0, 32)}`,
        });
        return;
      }

      const asin = typeof item.asin === 'string' ? item.asin.trim().toUpperCase() : existing.asin;
      if (!ASIN_REGEX.test(asin)) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_ASIN',
          error: `ASIN inválido (debe empezar con B y tener 10 caracteres): ${asin.slice(0, 16)}`,
        });
        return;
      }

      const fulfillment: FulfillmentMode = item.fulfillment === 'FBA' ? 'FBA' : 'MFN';
      let localStock: number | null = existing.localStock;
      if (item.localStock === null) {
        localStock = null;
      } else if (typeof item.localStock === 'number' && Number.isFinite(item.localStock)) {
        localStock = Math.min(100_000, Math.max(0, Math.floor(item.localStock)));
      }

      const autoSync = typeof item.autoSync === 'boolean' ? item.autoSync : existing.autoSync;

      nextMappings.push({
        ...existing,
        sku,
        asin,
        fulfillment,
        localStock,
        autoSync,
      });
    }
    if (nextMappings.length === mappings.length) {
      mappings = nextMappings;
    }
  }

  rescheduleAutoSync();
  broadcastStatusUpdate();

  res.json({
    ok: true,
    configured: getMissingEnvVars().length === 0,
    region: activeRegion,
    spApiHost: SP_API_HOSTS[activeRegion],
    marketplaceId: activeMarketplaceId,
    autoSyncEnabled,
    schedulerRunning: Boolean(autoSyncTimer),
    intervalSeconds,
    summary: computeSyncSummary(),
    mappings,
  });
});

amazonSpApiRouter.post('/api/amazon-sp-api/sync-stock', async (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'unknown')) {
    res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Demasiadas solicitudes.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const triggerRaw = body.trigger;
  const trigger: 'manual' | 'inventory_change' =
    triggerRaw === 'inventory_change' ? 'inventory_change' : 'manual';

  // Optional inline stock updates for specific SKUs (e.g. triggered on inventory delta)
  const targetSkus: string[] = [];
  if (Array.isArray(body.updates)) {
    for (const raw of body.updates.slice(0, 50)) {
      if (!raw || typeof raw !== 'object') continue;
      const u = raw as Record<string, unknown>;
      const sku = typeof u.sku === 'string' ? u.sku.trim() : '';
      const qty = typeof u.quantity === 'number' && Number.isFinite(u.quantity)
        ? Math.min(100_000, Math.max(0, Math.floor(u.quantity)))
        : null;
      if (!SKU_REGEX.test(sku) || qty === null) continue;
      const match = mappings.find((m) => m.sku.toLowerCase() === sku.toLowerCase());
      if (match) {
        match.localStock = qty;
        targetSkus.push(match.sku);
      }
    }
  }

  if (trigger === 'inventory_change' && !autoSyncEnabled) {
    res.json({
      ok: true,
      code: 'AUTO_SYNC_DISABLED',
      mode: getMissingEnvVars().length === 0 ? 'live' : 'awaiting_credentials',
      syncedCount: 0,
      failedCount: 0,
      mappings,
    });
    return;
  }

  const result = await runStockSync(trigger, targetSkus.length > 0 ? targetSkus : undefined);
  res.json({
    ...result,
    mappings,
    logs: syncLogs.slice(0, 20),
  });
});

amazonSpApiRouter.post('/api/amazon-sp-api/pull-fba-inventory', async (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'unknown')) {
    res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Demasiadas solicitudes.' });
    return;
  }

  const missingEnvVars = getMissingEnvVars();
  syncInProgress = true;
  syncTrigger = 'fba_pull';
  lastSyncAttemptAt = new Date().toISOString();
  broadcastEvent('sync:state', {
    syncInProgress: true,
    syncTrigger: 'fba_pull',
    startedAt: lastSyncAttemptAt,
  });

  try {
    if (missingEnvVars.length > 0) {
      const log = appendLog({
        trigger: 'fba_pull',
        status: 'awaiting_credentials',
        itemsProcessed: 0,
        marketplaceId: activeMarketplaceId,
        message: `No se pudo consultar inventario FBA: faltan variables (${missingEnvVars.join(', ')}).`,
      });
      res.json({
        ok: false,
        code: 'SP_API_CREDENTIALS_MISSING',
        mode: 'awaiting_credentials',
        missingEnvVars,
        log,
        mappings,
        logs: syncLogs.slice(0, 20),
      });
      return;
    }

    const accessToken = await getLwaAccessToken();
    const skus = mappings.map((m) => m.sku).join(',');
    const host = SP_API_HOSTS[activeRegion];
    const url = `https://${host}/fba/inventory/v1/summaries?granularityType=Marketplace&granularityId=${encodeURIComponent(activeMarketplaceId)}&marketplaceIds=${encodeURIComponent(activeMarketplaceId)}&sellerSkus=${encodeURIComponent(skus)}`;

    const resp = await fetch(url, {
      method: 'GET',
      headers: { 'x-amz-access-token': accessToken },
      signal: AbortSignal.timeout(10_000),
    });

    if (!resp.ok) {
      const log = appendLog({
        trigger: 'fba_pull',
        status: 'error',
        itemsProcessed: 0,
        marketplaceId: activeMarketplaceId,
        message: `Error al consultar inventario FBA en SP-API (HTTP ${resp.status}).`,
      });
      res.status(502).json({
        ok: false,
        code: 'SP_API_ERROR',
        mode: 'live',
        log,
        mappings,
        logs: syncLogs.slice(0, 20),
      });
      return;
    }

    const data = (await resp.json()) as {
      payload?: {
        inventorySummaries?: {
          sellerSku?: string;
          inventoryDetails?: { fulfillableQuantity?: number };
          totalQuantity?: number;
        }[];
      };
    };

    const summaries = data.payload?.inventorySummaries || [];
    const now = new Date().toISOString();
    let updatedCount = 0;

    for (const s of summaries) {
      if (!s.sellerSku) continue;
      const target = mappings.find((m) => m.sku.toLowerCase() === s.sellerSku!.toLowerCase());
      if (!target) continue;
      const qty =
        typeof s.inventoryDetails?.fulfillableQuantity === 'number'
          ? s.inventoryDetails.fulfillableQuantity
          : typeof s.totalQuantity === 'number'
          ? s.totalQuantity
          : null;
      if (qty !== null) {
        target.amazonStock = qty;
        target.lastSyncStatus = 'synced';
        target.lastError = null;
        target.lastSyncedAt = now;
        updatedCount += 1;
      }
    }

    const log = appendLog({
      trigger: 'fba_pull',
      status: 'synced',
      itemsProcessed: updatedCount,
      marketplaceId: activeMarketplaceId,
      message: `Inventario FBA actualizado desde Amazon SP-API (${updatedCount} fragancias).`,
    });

    res.json({
      ok: true,
      code: 'FBA_PULLED',
      mode: 'live',
      updatedCount,
      log,
      mappings,
      logs: syncLogs.slice(0, 20),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 120) : 'Network error';
    const log = appendLog({
      trigger: 'fba_pull',
      status: 'error',
      itemsProcessed: 0,
      marketplaceId: activeMarketplaceId,
      message: `Error de red al consultar Amazon FBA: ${msg}`,
    });
    res.status(502).json({
      ok: false,
      code: 'NETWORK_ERROR',
      mode: 'live',
      log,
      mappings,
      logs: syncLogs.slice(0, 20),
    });
  } finally {
    syncInProgress = false;
    syncTrigger = null;
    broadcastStatusUpdate(syncLogs[0]);
  }
});
