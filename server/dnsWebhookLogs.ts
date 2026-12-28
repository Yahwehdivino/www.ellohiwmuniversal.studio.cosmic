import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';

export const MONITORED_WEBHOOK_ZONE = 'ellohiwmuniversal.cosmic';
const MAX_LOGS = 200;
const MAX_SSE_CLIENTS = 50;
const MAX_PREVIEW_CHARS = 4096;
const HEARTBEAT_INTERVAL_MS = 25_000;

export type WebhookVerificationStatus =
  | 'verified'
  | 'unsigned'
  | 'invalid_signature'
  | 'expired_timestamp'
  | 'invalid_payload'
  | 'internal_signed';

export type WebhookSourceService =
  | 'cloudflare'
  | 'aws-route53'
  | 'gcp-cloud-dns'
  | 'azure-dns'
  | 'propagation-monitor'
  | 'dns-sync-internal'
  | 'external';

export interface IncomingWebhookLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  endpoint: string;
  method: string;
  sourceService: WebhookSourceService;
  eventType: string;
  zone: string;
  httpStatus: number;
  verificationStatus: WebhookVerificationStatus;
  latencyMs: number;
  sourceIp: string;
  payloadSizeBytes: number;
  payloadSha256: string;
  recordCount: number | null;
  headers: Record<string, string>;
  payloadPreview: string;
  errorDetail?: string;
}

export interface WebhookLogsSummary {
  total: number;
  verifiedCount: number;
  unsignedCount: number;
  rejectedCount: number;
  avgLatencyMs: number;
  lastReceivedAt: string | null;
}

interface SseClient {
  id: string;
  res: Response;
}

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getSharedDnsWebhookSecret(): { secret: string; configuredInEnv: boolean } {
  const envSecret =
    process.env.DNS_SYNC_WEBHOOK_SECRET?.trim() ||
    process.env.ELLOHIWMCORPORATION_WEBHOOK_SECRET?.trim() ||
    '';
  if (envSecret) {
    return { secret: envSecret, configuredInEnv: true };
  }
  return { secret: RUNTIME_FALLBACK_SECRET, configuredInEnv: false };
}

const logs: IncomingWebhookLogEntry[] = [];
let logSeq = 0;
const sseClients = new Set<SseClient>();
let heartbeatTimer: NodeJS.Timeout | null = null;

// Bounded per-IP rate limiter for incoming webhooks & manual test endpoint
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_WEBHOOKS = 60;
const RATE_MAX_TESTS = 12;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucketKey: string, maxRequests: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > 1000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

const SENSITIVE_HEADER_KEYS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'cf-webhook-auth',
  'x-hub-signature-256',
  'x-ellohiwm-dns-signature',
]);

const ALLOWED_HEADER_KEYS = [
  'content-type',
  'user-agent',
  'x-ellohiwm-event',
  'x-ellohiwm-zone',
  'x-ellohiwm-delivery-id',
  'x-ellohiwm-dns-signature',
  'cf-webhook-auth',
  'x-hub-signature-256',
  'x-amz-sns-message-type',
  'x-goog-channel-id',
  'x-goog-resource-state',
  'x-forwarded-for',
  'x-api-key',
  'authorization',
];

function redactHeaderValue(key: string, value: string): string {
  const lower = key.toLowerCase();
  if (!SENSITIVE_HEADER_KEYS.has(lower)) {
    return value.replace(/[\r\n]+/g, ' ').slice(0, 180);
  }
  if (lower === 'x-ellohiwm-dns-signature') {
    const m = /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(value.trim());
    if (m) return `t=${m[1]},v1=${m[2].slice(0, 8)}…[REDACTED]`;
  }
  const clean = value.trim();
  if (clean.length <= 8) return '[REDACTED]';
  return `${clean.slice(0, 4)}…[REDACTED]`;
}

export function extractSanitizedHeaders(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ALLOWED_HEADER_KEYS) {
    const raw = req.header(key);
    if (typeof raw === 'string' && raw.trim()) {
      out[key] = redactHeaderValue(key, raw);
    }
  }
  return out;
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

function maskIp(rawIp: string | undefined): string {
  const clean = (rawIp || 'unknown').split(',')[0].trim();
  if (clean === '::1' || clean === '127.0.0.1' || clean === '::ffff:127.0.0.1') {
    return '127.0.0.1 (loopback)';
  }
  return clean.slice(0, 64);
}

export function detectSourceService(req: Request, body: Record<string, unknown>): WebhookSourceService {
  const ua = (req.header('user-agent') || '').toLowerCase();
  const bodySource = typeof body.source === 'string' ? body.source.toLowerCase() : '';
  const provider = typeof body.provider === 'string' ? body.provider.toLowerCase() : '';
  const combined = `${ua} ${bodySource} ${provider}`;

  if (req.header('cf-webhook-auth') || combined.includes('cloudflare')) return 'cloudflare';
  if (req.header('x-amz-sns-message-type') || combined.includes('route53') || combined.includes('aws')) {
    return 'aws-route53';
  }
  if (req.header('x-goog-channel-id') || combined.includes('gcp') || combined.includes('google cloud')) {
    return 'gcp-cloud-dns';
  }
  if (combined.includes('azure')) return 'azure-dns';
  if (combined.includes('propagation')) return 'propagation-monitor';
  if (combined.includes('ellohiwm-cosmic-dns-sync')) return 'dns-sync-internal';
  return 'external';
}

function redactPayloadKeys(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactPayloadKeys(item, depth + 1));
  }
  const obj = value as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj).slice(0, 40)) {
    if (/(secret|token|password|apikey|api_key|private_key|authorization)/i.test(k)) {
      safe[k] = '[REDACTED]';
    } else {
      safe[k] = redactPayloadKeys(v, depth + 1);
    }
  }
  return safe;
}

function buildPayloadPreview(rawBody: unknown): {
  preview: string;
  sizeBytes: number;
  sha256: string;
} {
  let rawJson = '{}';
  try {
    rawJson = JSON.stringify(rawBody ?? {});
  } catch {
    rawJson = '{}';
  }
  const sizeBytes = Buffer.byteLength(rawJson, 'utf8');
  const sha256 = crypto.createHash('sha256').update(rawJson).digest('hex');

  let safePretty = '{}';
  try {
    safePretty = JSON.stringify(redactPayloadKeys(rawBody ?? {}), null, 2);
  } catch {
    safePretty = '{}';
  }
  const preview =
    safePretty.length > MAX_PREVIEW_CHARS
      ? `${safePretty.slice(0, MAX_PREVIEW_CHARS)}\n… [truncado a ${MAX_PREVIEW_CHARS} bytes]`
      : safePretty;

  return { preview, sizeBytes, sha256 };
}

function computeSummary(): WebhookLogsSummary {
  const total = logs.length;
  let verifiedCount = 0;
  let unsignedCount = 0;
  let rejectedCount = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const item of logs) {
    if (item.verificationStatus === 'verified' || item.verificationStatus === 'internal_signed') {
      verifiedCount += 1;
    } else if (item.verificationStatus === 'unsigned') {
      unsignedCount += 1;
    } else {
      rejectedCount += 1;
    }
    if (item.latencyMs > 0) {
      latencySum += item.latencyMs;
      latencyCount += 1;
    }
  }

  return {
    total,
    verifiedCount,
    unsignedCount,
    rejectedCount,
    avgLatencyMs: latencyCount > 0 ? Math.round((latencySum / latencyCount) * 10) / 10 : 0,
    lastReceivedAt: logs[0]?.timestamp ?? null,
  };
}

function sendSseEvent(client: SseClient, event: string, data: unknown, id?: string): void {
  try {
    if (id) client.res.write(`id: ${id}\n`);
    client.res.write(`event: ${event}\n`);
    client.res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch {
    sseClients.delete(client);
  }
}

function broadcast(event: string, data: unknown, id?: string): void {
  for (const client of Array.from(sseClients)) {
    sendSseEvent(client, event, data, id);
  }
}

function ensureHeartbeat(): void {
  if (heartbeatTimer) return;
  heartbeatTimer = setInterval(() => {
    if (sseClients.size === 0) {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      return;
    }
    for (const client of Array.from(sseClients)) {
      try {
        client.res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        sseClients.delete(client);
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref?.();
}

function buildSnapshotPayload() {
  return {
    zone: MONITORED_WEBHOOK_ZONE,
    zoneLabel: `@${MONITORED_WEBHOOK_ZONE}`,
    watchersCount: sseClients.size,
    secretConfiguredInEnv: getSharedDnsWebhookSecret().configuredInEnv,
    endpoints: [
      {
        path: '/api/webhooks/dns-propagation',
        method: 'POST',
        labelEs: 'Receptor de eventos de propagación DNS',
        labelEn: 'DNS propagation events receiver',
      },
      {
        path: '/api/webhooks/dns-sync-receiver',
        method: 'POST',
        labelEs: 'Receptor HMAC de sincronización de zona',
        labelEn: 'HMAC-verified zone sync receiver',
      },
      {
        path: '/api/cosmic/dns-sync/webhook',
        method: 'POST',
        labelEs: 'Despachador de sincronización Cloud DNS',
        labelEn: 'Cloud DNS sync dispatcher',
      },
    ],
    summary: computeSummary(),
    logs,
  };
}

export interface RecordIncomingWebhookInput {
  req: Request;
  endpoint: string;
  eventType: string;
  zone?: string;
  httpStatus: number;
  verificationStatus: WebhookVerificationStatus;
  latencyMs: number;
  recordCount?: number | null;
  errorDetail?: string;
  sourceService?: WebhookSourceService;
  bodyOverride?: unknown;
}

export function recordIncomingDnsWebhookLog(
  input: RecordIncomingWebhookInput
): IncomingWebhookLogEntry {
  const bodyObj =
    input.bodyOverride !== undefined
      ? input.bodyOverride
      : input.req.body && typeof input.req.body === 'object'
      ? input.req.body
      : {};
  const bodyRecord = (bodyObj && typeof bodyObj === 'object' ? bodyObj : {}) as Record<string, unknown>;
  const { preview, sizeBytes, sha256 } = buildPayloadPreview(bodyObj);

  logSeq += 1;
  const entry: IncomingWebhookLogEntry = {
    id: `whlog_${logSeq}_${crypto.randomBytes(4).toString('hex')}`,
    seq: logSeq,
    timestamp: new Date().toISOString(),
    endpoint: sanitizeText(input.endpoint, 120, '/api/webhooks/dns-propagation'),
    method: sanitizeText(input.req.method, 10, 'POST').toUpperCase(),
    sourceService: input.sourceService || detectSourceService(input.req, bodyRecord),
    eventType: sanitizeText(input.eventType, 80, 'dns.event'),
    zone: sanitizeText(input.zone, 120, MONITORED_WEBHOOK_ZONE),
    httpStatus: input.httpStatus,
    verificationStatus: input.verificationStatus,
    latencyMs: Math.max(0.1, Math.round(input.latencyMs * 10) / 10),
    sourceIp: maskIp(input.req.ip || input.req.header('x-forwarded-for')),
    payloadSizeBytes: sizeBytes,
    payloadSha256: sha256,
    recordCount: typeof input.recordCount === 'number' && Number.isFinite(input.recordCount)
      ? Math.max(0, Math.floor(input.recordCount))
      : null,
    headers: extractSanitizedHeaders(input.req),
    payloadPreview: preview,
    ...(input.errorDetail ? { errorDetail: sanitizeText(input.errorDetail, 240) } : {}),
  };

  logs.unshift(entry);
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS;
  }

  broadcast(
    'log:created',
    {
      entry,
      summary: computeSummary(),
    },
    entry.id
  );

  return entry;
}

export const dnsWebhookLogsRouter = express.Router();

// 1. Real-time SSE stream of incoming DNS & propagation webhook requests
dnsWebhookLogsRouter.get('/api/cosmic/webhook-logs/stream', (req, res) => {
  if (sseClients.size >= MAX_SSE_CLIENTS) {
    res.status(503).json({
      ok: false,
      error: 'Límite máximo de conexiones de logs en tiempo real alcanzado.',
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
    id: `whsse_${crypto.randomBytes(5).toString('hex')}`,
    res,
  };
  sseClients.add(client);

  sendSseEvent(client, 'init', buildSnapshotPayload());
  broadcast('presence', { watchersCount: sseClients.size });
  ensureHeartbeat();

  req.on('close', () => {
    sseClients.delete(client);
    broadcast('presence', { watchersCount: sseClients.size });
  });
});

// 2. REST snapshot
dnsWebhookLogsRouter.get('/api/cosmic/webhook-logs', (_req, res) => {
  res.json({ ok: true, ...buildSnapshotPayload() });
});

// 3. Clear log buffer
dnsWebhookLogsRouter.delete('/api/cosmic/webhook-logs', (req, res) => {
  if (!checkRateLimit(`clear:${req.ip || 'unknown'}`, RATE_MAX_TESTS)) {
    res.status(429).json({ ok: false, error: 'Demasiadas solicitudes.' });
    return;
  }
  logs.length = 0;
  broadcast('logs:cleared', { summary: computeSummary() });
  res.json({ ok: true, summary: computeSummary() });
});

// 4. Dedicated incoming webhook receiver for DNS & propagation services
dnsWebhookLogsRouter.post('/api/webhooks/dns-propagation', (req, res) => {
  const started = performance.now();
  const clientKey = `wh:${req.ip || 'unknown'}`;
  if (!checkRateLimit(clientKey, RATE_MAX_WEBHOOKS)) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-propagation',
      eventType: sanitizeText(req.header('x-ellohiwm-event'), 80, 'dns.propagation.rate_limited'),
      zone: sanitizeText(req.header('x-ellohiwm-zone'), 120, MONITORED_WEBHOOK_ZONE),
      httpStatus: 429,
      verificationStatus: 'invalid_payload',
      latencyMs: performance.now() - started,
      errorDetail: 'Rate limit exceeded (60 req/min).',
    });
    res.status(429).json({ received: false, error: 'Rate limit exceeded' });
    return;
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-propagation',
      eventType: sanitizeText(req.header('x-ellohiwm-event'), 80, 'dns.propagation.invalid'),
      zone: sanitizeText(req.header('x-ellohiwm-zone'), 120, MONITORED_WEBHOOK_ZONE),
      httpStatus: 400,
      verificationStatus: 'invalid_payload',
      latencyMs: performance.now() - started,
      errorDetail: 'Expected a JSON object body.',
    });
    res.status(400).json({ received: false, error: 'Expected JSON object payload' });
    return;
  }

  const rec = body as Record<string, unknown>;
  const eventType = sanitizeText(
    rec.eventType || rec.event || req.header('x-ellohiwm-event'),
    80,
    'dns.propagation.update'
  );
  const zone = sanitizeText(
    rec.zone || rec.domain || req.header('x-ellohiwm-zone'),
    120,
    MONITORED_WEBHOOK_ZONE
  );
  const recordCount = Array.isArray(rec.records)
    ? rec.records.length
    : typeof rec.recordCount === 'number' && Number.isFinite(rec.recordCount)
    ? Math.max(0, Math.floor(rec.recordCount))
    : null;

  const sigHeader = (req.header('x-ellohiwm-dns-signature') || '').trim();
  const { secret, configuredInEnv } = getSharedDnsWebhookSecret();

  if (sigHeader) {
    const match = /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(sigHeader);
    if (!match) {
      recordIncomingDnsWebhookLog({
        req,
        endpoint: '/api/webhooks/dns-propagation',
        eventType,
        zone,
        httpStatus: 401,
        verificationStatus: 'invalid_signature',
        latencyMs: performance.now() - started,
        recordCount,
        errorDetail: 'Malformed x-ellohiwm-dns-signature header.',
      });
      res.status(401).json({ received: false, error: 'Invalid signature format' });
      return;
    }

    const timestampSec = Number(match[1]);
    const providedHex = match[2].toLowerCase();
    if (Math.abs(Math.floor(Date.now() / 1000) - timestampSec) > 300) {
      recordIncomingDnsWebhookLog({
        req,
        endpoint: '/api/webhooks/dns-propagation',
        eventType,
        zone,
        httpStatus: 401,
        verificationStatus: 'expired_timestamp',
        latencyMs: performance.now() - started,
        recordCount,
        errorDetail: 'Signature timestamp outside ±300s replay window.',
      });
      res.status(401).json({ received: false, error: 'Expired signature timestamp' });
      return;
    }

    const rawJson = JSON.stringify(body);
    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(`${timestampSec}.${rawJson}`)
      .digest('hex');

    const a = Buffer.from(providedHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      recordIncomingDnsWebhookLog({
        req,
        endpoint: '/api/webhooks/dns-propagation',
        eventType,
        zone,
        httpStatus: 401,
        verificationStatus: 'invalid_signature',
        latencyMs: performance.now() - started,
        recordCount,
        errorDetail: 'HMAC-SHA256 signature verification failed.',
      });
      res.status(401).json({ received: false, error: 'Signature verification failed' });
      return;
    }

    const entry = recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-propagation',
      eventType,
      zone,
      httpStatus: 200,
      verificationStatus: 'verified',
      latencyMs: performance.now() - started,
      recordCount,
    });
    res.json({ received: true, verified: true, logId: entry.id, zone });
    return;
  }

  // Unsigned request: enforce signature strictly when DNS_SYNC_WEBHOOK_SECRET is configured in env
  if (configuredInEnv) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-propagation',
      eventType,
      zone,
      httpStatus: 401,
      verificationStatus: 'unsigned',
      latencyMs: performance.now() - started,
      recordCount,
      errorDetail: 'Missing x-ellohiwm-dns-signature header while webhook secret is configured.',
    });
    res.status(401).json({
      received: false,
      verified: false,
      error: 'Signature required (x-ellohiwm-dns-signature)',
    });
    return;
  }

  const entry = recordIncomingDnsWebhookLog({
    req,
    endpoint: '/api/webhooks/dns-propagation',
    eventType,
    zone,
    httpStatus: 200,
    verificationStatus: 'unsigned',
    latencyMs: performance.now() - started,
    recordCount,
  });
  res.json({
    received: true,
    verified: false,
    warning: 'Accepted unsigned in dev mode because DNS_SYNC_WEBHOOK_SECRET is not set.',
    logId: entry.id,
    zone,
  });
});

// 5. Real loopback HMAC-signed verification probe (hits the actual receiver endpoint)
dnsWebhookLogsRouter.post('/api/cosmic/webhook-logs/send-signed-test', async (req, res) => {
  if (!checkRateLimit(`test:${req.ip || 'unknown'}`, RATE_MAX_TESTS)) {
    res.status(429).json({ ok: false, error: 'Demasiadas pruebas por minuto.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const targetEndpoint =
    body.endpoint === '/api/webhooks/dns-sync-receiver'
      ? '/api/webhooks/dns-sync-receiver'
      : '/api/webhooks/dns-propagation';

  const port = Number(process.env.PORT) || 3000;
  const epochSec = Math.floor(Date.now() / 1000);
  const deliveryId = `probe_${crypto.randomUUID().slice(0, 10)}`;
  const payload = {
    deliveryId,
    eventType:
      targetEndpoint === '/api/webhooks/dns-sync-receiver'
        ? 'dns.zone.sync_verification'
        : 'dns.propagation.probe_verified',
    source: 'propagation-monitor',
    zone: MONITORED_WEBHOOK_ZONE,
    extension: '.cosmic',
    timestamp: new Date().toISOString(),
    recordCount: 1,
    records: [
      {
        type: 'A',
        host: '@',
        fqdn: MONITORED_WEBHOOK_ZONE,
        status: 'pending_delegation',
        resolver: 'Cloudflare (1.1.1.1) / Google (8.8.8.8)',
      },
    ],
  };

  const rawJson = JSON.stringify(payload);
  const { secret } = getSharedDnsWebhookSecret();
  const sigHex = crypto.createHmac('sha256', secret).update(`${epochSec}.${rawJson}`).digest('hex');
  const signatureHeader = `t=${epochSec},v1=${sigHex}`;

  try {
    const resp = await fetch(`http://127.0.0.1:${port}${targetEndpoint}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'ELLOHIWM-Propagation-Probe/1.0',
        'x-ellohiwm-event': payload.eventType,
        'x-ellohiwm-zone': MONITORED_WEBHOOK_ZONE,
        'x-ellohiwm-delivery-id': deliveryId,
        'x-ellohiwm-dns-signature': signatureHeader,
      },
      body: rawJson,
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json().catch(() => ({}));
    res.status(resp.status).json({
      ok: resp.ok,
      targetEndpoint,
      deliveryId,
      response: data,
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 140) : 'Loopback probe failed',
    });
  }
});
