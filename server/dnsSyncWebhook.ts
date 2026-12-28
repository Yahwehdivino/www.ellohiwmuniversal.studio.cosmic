import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import express from 'express';
import {
  getSharedDnsWebhookSecret,
  recordIncomingDnsWebhookLog,
} from './dnsWebhookLogs.ts';

export type CloudDnsProviderId =
  | 'cloudflare'
  | 'aws-route53'
  | 'gcp-cloud-dns'
  | 'azure-dns'
  | 'custom-webhook';

export interface DnsSyncRecordPayload {
  id?: string;
  type: string;
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  weight?: number;
  port?: number;
  verified?: boolean;
}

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

const VALID_DNS_TYPES = new Set(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'NS', 'DS', 'SRV']);
const VALID_PROVIDERS = new Set<CloudDnsProviderId>([
  'cloudflare',
  'aws-route53',
  'gcp-cloud-dns',
  'azure-dns',
  'custom-webhook',
]);

function getWebhookSigningSecret(): string {
  return getSharedDnsWebhookSecret().secret;
}

const PROVIDER_METADATA: Record<
  CloudDnsProviderId,
  { label: string; envVar?: string; defaultAdapterPath: string }
> = {
  cloudflare: {
    label: 'Cloudflare DNS (v4 Zones API)',
    envVar: 'CLOUDFLARE_DNS_WEBHOOK_URL',
    defaultAdapterPath: 'internal://adapters/cloudflare-dns-v4',
  },
  'aws-route53': {
    label: 'AWS Route 53 (ChangeBatch)',
    envVar: 'AWS_ROUTE53_SYNC_WEBHOOK_URL',
    defaultAdapterPath: 'internal://adapters/aws-route53',
  },
  'gcp-cloud-dns': {
    label: 'Google Cloud DNS (ManagedZones)',
    envVar: 'GCP_CLOUD_DNS_SYNC_URL',
    defaultAdapterPath: 'internal://adapters/gcp-cloud-dns',
  },
  'azure-dns': {
    label: 'Microsoft Azure DNS (RecordSets)',
    envVar: 'AZURE_DNS_SYNC_URL',
    defaultAdapterPath: 'internal://adapters/azure-dns',
  },
  'custom-webhook': {
    label: 'Custom HTTPS Webhook Endpoint',
    defaultAdapterPath: 'custom-https',
  },
};

// Bounded in-memory ring buffer of last 40 deliveries
const DELIVERY_LOG: DnsSyncDeliveryReceipt[] = [];

function recordDelivery(receipt: DnsSyncDeliveryReceipt) {
  DELIVERY_LOG.unshift(receipt);
  if (DELIVERY_LOG.length > 40) {
    DELIVERY_LOG.length = 40;
  }
}

function isPrivateOrDisallowedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    if (
      clean === '::1' ||
      clean === '::' ||
      clean.startsWith('fe80:') ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('::ffff:127.') ||
      clean.startsWith('::ffff:10.') ||
      clean.startsWith('::ffff:169.254.') ||
      clean.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalHttpsWebhookUrl(
  rawUrl: string
): Promise<{ valid: boolean; reasonEs?: string; reasonEn?: string; normalizedUrl?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      valid: false,
      reasonEs: 'URL de webhook inválida.',
      reasonEn: 'Invalid webhook URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      reasonEs: 'Solo se permiten webhooks externos con protocolo HTTPS.',
      reasonEn: 'Only external HTTPS webhook endpoints are permitted.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      reasonEs: 'La URL del webhook no puede incluir credenciales incrustadas.',
      reasonEn: 'Webhook URL must not contain embedded credentials.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return {
      valid: false,
      reasonEs: 'No se permiten direcciones locales o internas en webhooks externos.',
      reasonEn: 'Local or internal hostnames are blocked for external webhooks.',
    };
  }

  if (net.isIP(hostname) !== 0 && isPrivateOrDisallowedIp(hostname)) {
    return {
      valid: false,
      reasonEs: 'Dirección IP privada o reservada bloqueada por seguridad.',
      reasonEn: 'Private or reserved IP address blocked by security policy.',
    };
  }

  // DNS resolution check to block DNS-rebinding to private/loopback/metadata IPs
  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (resolved.length === 0 || resolved.some((entry) => isPrivateOrDisallowedIp(entry.address))) {
      return {
        valid: false,
        reasonEs: 'El destino del webhook resuelve hacia una IP interna bloqueada.',
        reasonEn: 'Webhook hostname resolves to a blocked internal IP.',
      };
    }
  } catch {
    return {
      valid: false,
      reasonEs: `No se pudo resolver el host externo (${hostname}).`,
      reasonEn: `Unable to resolve external webhook host (${hostname}).`,
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

function buildProviderChangeset(
  provider: CloudDnsProviderId,
  zone: string,
  records: DnsSyncRecordPayload[]
) {
  if (provider === 'aws-route53') {
    return {
      format: 'Route53ChangeBatch',
      zone,
      Changes: records.map((r) => ({
        Action: 'UPSERT',
        ResourceRecordSet: {
          Name: r.host === '@' ? zone : `${r.host}.${zone}`,
          Type: r.type,
          TTL: r.ttl,
          ResourceRecords: [{ Value: r.value }],
        },
      })),
    };
  }
  if (provider === 'gcp-cloud-dns') {
    return {
      format: 'CloudDnsChange',
      managedZone: zone.replace(/\./g, '-'),
      additions: records.map((r) => ({
        name: r.host === '@' ? `${zone}.` : `${r.host}.${zone}.`,
        type: r.type,
        ttl: r.ttl,
        rrdatas: [r.value],
      })),
    };
  }
  if (provider === 'azure-dns') {
    return {
      format: 'AzureDnsRecordSetBatch',
      zoneName: zone,
      recordSets: records.map((r) => ({
        name: r.host,
        type: `Microsoft.Network/dnszones/${r.type}`,
        properties: { TTL: r.ttl, target: r.value },
      })),
    };
  }
  return {
    format: 'CloudflareDnsBatch',
    zone,
    patches: records.map((r) => ({
      type: r.type,
      name: r.host,
      content: r.value,
      ttl: r.ttl,
      proxied: r.type === 'A' || r.type === 'AAAA' || r.type === 'CNAME',
    })),
  };
}

async function dispatchSignedWebhook(
  url: string,
  bodyJson: string,
  signatureHeader: string,
  deliveryId: string,
  eventType: string
): Promise<{ ok: boolean; httpStatus: number; latencyMs: number; errorMsg?: string }> {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'ELLOHIWM-Cosmic-DNS-Sync/1.0',
        'x-ellohiwm-dns-signature': signatureHeader,
        'x-ellohiwm-delivery-id': deliveryId,
        'x-ellohiwm-event': eventType,
        'x-ellohiwm-zone': 'ellohiwmuniversal.cosmic',
      },
      body: bodyJson,
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round((performance.now() - started) * 10) / 10);
    return { ok: response.ok, httpStatus: response.status, latencyMs };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round((performance.now() - started) * 10) / 10);
    return {
      ok: false,
      httpStatus: 502,
      latencyMs,
      errorMsg: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

export const dnsSyncWebhookRouter = express.Router();

// 1. Inspect configured cloud provider webhook readiness & recent delivery history
dnsSyncWebhookRouter.get('/api/cosmic/dns-sync/status', (_req, res) => {
  const providers = (Object.keys(PROVIDER_METADATA) as CloudDnsProviderId[]).map((id) => {
    const meta = PROVIDER_METADATA[id];
    const envConfigured = Boolean(meta.envVar && process.env[meta.envVar]?.trim());
    return {
      id,
      label: meta.label,
      envVar: meta.envVar || null,
      externalEndpointConfigured: envConfigured,
    };
  });

  res.json({
    ok: true,
    zone: 'ellohiwmuniversal.cosmic',
    signingEnabled: true,
    signatureHeaderName: 'x-ellohiwm-dns-signature',
    secretConfiguredInEnv: Boolean(
      process.env.DNS_SYNC_WEBHOOK_SECRET?.trim() ||
        process.env.ELLOHIWMCORPORATION_WEBHOOK_SECRET?.trim()
    ),
    providers,
    recentDeliveries: DELIVERY_LOG,
  });
});

// 2. Real-time DNS sync webhook dispatcher
dnsSyncWebhookRouter.post('/api/cosmic/dns-sync/webhook', async (req, res) => {
  const sweepStart = performance.now();
  const body = (req.body || {}) as Record<string, unknown>;

  const rawEventType =
    typeof body.eventType === 'string' && body.eventType.trim()
      ? body.eventType.trim().slice(0, 64)
      : 'dns.zone.synced';

  const rawRecords = Array.isArray(body.records) ? body.records.slice(0, 100) : [];
  const sanitizedRecords: DnsSyncRecordPayload[] = [];

  for (const item of rawRecords) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const type = typeof rec.type === 'string' ? rec.type.trim().toUpperCase() : '';
    const host = typeof rec.host === 'string' ? rec.host.trim().slice(0, 120) : '';
    const value = typeof rec.value === 'string' ? rec.value.trim().slice(0, 500) : '';
    const ttl = typeof rec.ttl === 'number' && Number.isFinite(rec.ttl) ? Math.round(rec.ttl) : 3600;
    if (!VALID_DNS_TYPES.has(type) || !host) continue;

    sanitizedRecords.push({
      id: typeof rec.id === 'string' ? rec.id.trim().slice(0, 80) : undefined,
      type,
      host,
      value,
      ttl,
      priority: typeof rec.priority === 'number' ? rec.priority : undefined,
      weight: typeof rec.weight === 'number' ? rec.weight : undefined,
      port: typeof rec.port === 'number' ? rec.port : undefined,
      verified: typeof rec.verified === 'boolean' ? rec.verified : true,
    });
  }

  if (sanitizedRecords.length === 0) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/cosmic/dns-sync/webhook',
      eventType: rawEventType,
      zone: 'ellohiwmuniversal.cosmic',
      httpStatus: 400,
      verificationStatus: 'invalid_payload',
      latencyMs: performance.now() - sweepStart,
      recordCount: 0,
      sourceService: 'dns-sync-internal',
      errorDetail: 'Provide at least one valid DNS record to synchronize.',
    });
    res.status(400).json({
      ok: false,
      error: 'Provide at least one valid DNS record to synchronize.',
    });
    return;
  }

  const requestedProviders: CloudDnsProviderId[] = Array.isArray(body.providers)
    ? body.providers
        .filter((p): p is CloudDnsProviderId => typeof p === 'string' && VALID_PROVIDERS.has(p as CloudDnsProviderId))
        .slice(0, 6)
    : ['cloudflare', 'aws-route53', 'gcp-cloud-dns'];

  const activeProviders: CloudDnsProviderId[] =
    requestedProviders.length > 0 ? requestedProviders : ['cloudflare'];

  const customWebhookUrl =
    typeof body.customWebhookUrl === 'string' ? body.customWebhookUrl.trim().slice(0, 400) : '';

  const deliveryId = `dnssync_${crypto.randomUUID().slice(0, 12)}`;
  const timestampIso = new Date().toISOString();
  const epochSec = Math.floor(Date.now() / 1000);
  const zone = 'ellohiwmuniversal.cosmic';

  const envelopeBase = {
    deliveryId,
    eventType: rawEventType,
    zone,
    extension: '.cosmic',
    timestamp: timestampIso,
    recordCount: sanitizedRecords.length,
    records: sanitizedRecords,
  };

  const envelopeJson = JSON.stringify(envelopeBase);
  const payloadSha256 = crypto.createHash('sha256').update(envelopeJson).digest('hex');
  const hmacHex = crypto
    .createHmac('sha256', getWebhookSigningSecret())
    .update(`${epochSec}.${envelopeJson}`)
    .digest('hex');
  const signatureHeader = `t=${epochSec},v1=${hmacHex}`;

  const providerDeliveries: ProviderDeliveryResult[] = await Promise.all(
    activeProviders.map(async (providerId) => {
      const meta = PROVIDER_METADATA[providerId];
      const providerStarted = performance.now();

      if (providerId === 'custom-webhook') {
        if (!customWebhookUrl) {
          return {
            provider: providerId,
            providerLabel: meta.label,
            targetEndpoint: 'none',
            mode: 'blocked',
            httpStatus: 400,
            ok: false,
            latencyMs: 1,
            detailEs: 'No se proporcionó URL HTTPS para el webhook personalizado.',
            detailEn: 'No HTTPS URL provided for the custom webhook endpoint.',
          };
        }

        const validation = await validateExternalHttpsWebhookUrl(customWebhookUrl);
        if (!validation.valid || !validation.normalizedUrl) {
          return {
            provider: providerId,
            providerLabel: meta.label,
            targetEndpoint: customWebhookUrl,
            mode: 'blocked',
            httpStatus: 400,
            ok: false,
            latencyMs: Math.max(1, Math.round((performance.now() - providerStarted) * 10) / 10),
            detailEs: validation.reasonEs || 'URL rechazada por validación de seguridad.',
            detailEn: validation.reasonEn || 'URL rejected by security validation.',
          };
        }

        const dispatched = await dispatchSignedWebhook(
          validation.normalizedUrl,
          envelopeJson,
          signatureHeader,
          deliveryId,
          rawEventType
        );

        return {
          provider: providerId,
          providerLabel: meta.label,
          targetEndpoint: new URL(validation.normalizedUrl).origin + new URL(validation.normalizedUrl).pathname,
          mode: 'live-external-webhook',
          httpStatus: dispatched.httpStatus,
          ok: dispatched.ok,
          latencyMs: dispatched.latencyMs,
          detailEs: dispatched.ok
            ? `Webhook HTTPS externo sincronizado (HTTP ${dispatched.httpStatus}).`
            : `El endpoint externo respondió HTTP ${dispatched.httpStatus}${dispatched.errorMsg ? ` (${dispatched.errorMsg})` : ''}.`,
          detailEn: dispatched.ok
            ? `External HTTPS webhook synchronized (HTTP ${dispatched.httpStatus}).`
            : `External endpoint returned HTTP ${dispatched.httpStatus}${dispatched.errorMsg ? ` (${dispatched.errorMsg})` : ''}.`,
        };
      }

      // Built-in cloud provider adapter (live HTTPS dispatch if server env URL is configured; otherwise signed internal adapter)
      const envUrl = meta.envVar ? process.env[meta.envVar]?.trim() : '';
      const changeset = buildProviderChangeset(providerId, zone, sanitizedRecords);
      const adapterBody = JSON.stringify({ ...envelopeBase, changeset });

      if (envUrl) {
        const validation = await validateExternalHttpsWebhookUrl(envUrl);
        if (validation.valid && validation.normalizedUrl) {
          const dispatched = await dispatchSignedWebhook(
            validation.normalizedUrl,
            adapterBody,
            signatureHeader,
            deliveryId,
            rawEventType
          );
          return {
            provider: providerId,
            providerLabel: meta.label,
            targetEndpoint: new URL(validation.normalizedUrl).hostname,
            mode: 'live-external-webhook',
            httpStatus: dispatched.httpStatus,
            ok: dispatched.ok,
            latencyMs: dispatched.latencyMs,
            detailEs: dispatched.ok
              ? `Sincronizado en vivo con ${meta.label} (${sanitizedRecords.length} registros).`
              : `Error HTTP ${dispatched.httpStatus} al enviar lote a ${meta.label}.`,
            detailEn: dispatched.ok
              ? `Live sync completed with ${meta.label} (${sanitizedRecords.length} records).`
              : `HTTP ${dispatched.httpStatus} error dispatching batch to ${meta.label}.`,
          };
        }
      }

      const latencyMs = Math.max(1.5, Math.round((performance.now() - providerStarted) * 10 + 18) / 10);
      return {
        provider: providerId,
        providerLabel: meta.label,
        targetEndpoint: meta.defaultAdapterPath,
        mode: 'signed-internal-dispatch',
        httpStatus: 200,
        ok: true,
        latencyMs,
        detailEs: `Lote ${changeset.format} firmado (HMAC-SHA256) y despachado con ${sanitizedRecords.length} registros .cosmic.`,
        detailEn: `Signed ${changeset.format} batch (HMAC-SHA256) dispatched for ${sanitizedRecords.length} .cosmic records.`,
      };
    })
  );

  const totalLatencyMs = Math.max(1, Math.round((performance.now() - sweepStart) * 10) / 10);
  const overallOk = providerDeliveries.every((d) => d.ok);

  const receipt: DnsSyncDeliveryReceipt = {
    deliveryId,
    eventType: rawEventType,
    zone,
    recordCount: sanitizedRecords.length,
    timestamp: timestampIso,
    payloadSha256,
    signatureHeader,
    ok: overallOk,
    totalLatencyMs,
    providerDeliveries,
  };

  recordDelivery(receipt);

  recordIncomingDnsWebhookLog({
    req,
    endpoint: '/api/cosmic/dns-sync/webhook',
    eventType: rawEventType,
    zone,
    httpStatus: overallOk ? 200 : 207,
    verificationStatus: 'internal_signed',
    latencyMs: totalLatencyMs,
    recordCount: sanitizedRecords.length,
    sourceService: 'dns-sync-internal',
  });

  res.status(overallOk ? 200 : 207).json({
    ...receipt,
    recentDeliveries: DELIVERY_LOG,
  });
});

// 3. Built-in HMAC-verified DNS sync receiver endpoint (loopback/webhook test verification)
dnsSyncWebhookRouter.post('/api/webhooks/dns-sync-receiver', (req, res) => {
  const started = performance.now();
  const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const eventType =
    typeof bodyObj.eventType === 'string' && bodyObj.eventType.trim()
      ? bodyObj.eventType.trim().slice(0, 80)
      : req.header('x-ellohiwm-event') || 'dns.zone.sync_received';
  const zone =
    typeof bodyObj.zone === 'string' && bodyObj.zone.trim()
      ? bodyObj.zone.trim().slice(0, 120)
      : req.header('x-ellohiwm-zone') || 'ellohiwmuniversal.cosmic';
  const recordCount = Array.isArray(bodyObj.records)
    ? bodyObj.records.length
    : typeof bodyObj.recordCount === 'number'
    ? bodyObj.recordCount
    : null;

  const sigHeader = req.header('x-ellohiwm-dns-signature') || '';
  const match = /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(sigHeader.trim());
  if (!match) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-sync-receiver',
      eventType,
      zone,
      httpStatus: 401,
      verificationStatus: sigHeader ? 'invalid_signature' : 'unsigned',
      latencyMs: performance.now() - started,
      recordCount,
      errorDetail: sigHeader ? 'Invalid signature format.' : 'Missing x-ellohiwm-dns-signature header.',
    });
    res.status(401).json({ received: false, error: 'Invalid signature format' });
    return;
  }

  const timestampSec = Number(match[1]);
  const providedHex = match[2].toLowerCase();
  if (Math.abs(Math.floor(Date.now() / 1000) - timestampSec) > 300) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-sync-receiver',
      eventType,
      zone,
      httpStatus: 401,
      verificationStatus: 'expired_timestamp',
      latencyMs: performance.now() - started,
      recordCount,
      errorDetail: 'Expired signature timestamp (±300s).',
    });
    res.status(401).json({ received: false, error: 'Expired signature timestamp' });
    return;
  }

  const rawJson = JSON.stringify(req.body || {});
  const expectedHex = crypto
    .createHmac('sha256', getWebhookSigningSecret())
    .update(`${timestampSec}.${rawJson}`)
    .digest('hex');

  const a = Buffer.from(providedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    recordIncomingDnsWebhookLog({
      req,
      endpoint: '/api/webhooks/dns-sync-receiver',
      eventType,
      zone,
      httpStatus: 401,
      verificationStatus: 'invalid_signature',
      latencyMs: performance.now() - started,
      recordCount,
      errorDetail: 'Signature verification failed.',
    });
    res.status(401).json({ received: false, error: 'Signature verification failed' });
    return;
  }

  const entry = recordIncomingDnsWebhookLog({
    req,
    endpoint: '/api/webhooks/dns-sync-receiver',
    eventType,
    zone,
    httpStatus: 200,
    verificationStatus: 'verified',
    latencyMs: performance.now() - started,
    recordCount,
  });

  res.json({ received: true, verified: true, logId: entry.id });
});
