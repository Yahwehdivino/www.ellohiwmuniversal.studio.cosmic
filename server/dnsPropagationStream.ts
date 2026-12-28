import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express, { type Response } from 'express';

export const MONITORED_ZONE = 'ellohiwmuniversal.cosmic';
const OFFICIAL_EXTENSION = '.cosmic';
const MAX_SSE_CLIENTS = 50;
const MAX_NOTIFICATIONS = 100;
const MIN_INTERVAL_SEC = 30;
const MAX_INTERVAL_SEC = 300;
const CHECK_COOLDOWN_MS = 2000;
const HEARTBEAT_INTERVAL_MS = 25000;

const VALID_DNS_TYPES = new Set(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'NS', 'DS', 'SRV']);

// Strict static DoH allowlist (zero user-supplied URLs / zero SSRF)
const STATIC_DOH_RESOLVERS = {
  cloudflare: {
    id: 'cloudflare',
    label: 'Cloudflare (1.1.1.1)',
    ip: '1.1.1.1',
    url: 'https://cloudflare-dns.com/dns-query',
  },
  google: {
    id: 'google',
    label: 'Google (8.8.8.8)',
    ip: '8.8.8.8',
    url: 'https://dns.google/resolve',
  },
  cloudflare_secondary: {
    id: 'cloudflare_secondary',
    label: 'Cloudflare (1.0.0.1)',
    ip: '1.0.0.1',
    url: 'https://1.0.0.1/dns-query',
  },
} as const;

type DohResolverKey = keyof typeof STATIC_DOH_RESOLVERS;

const PUBLIC_TARGET_ALLOWLIST = new Set([
  'autodiscover.outlook.com',
  'outlook.office365.com',
  'smtp.office365.com',
  'spf.protection.outlook.com',
]);

const DEFAULT_MONITORED_RECORDS: MonitoredDnsInput[] = [
  { id: 'apex-ns-1', type: 'NS', host: '@', value: 'ns1.ellohiwncorporation.cosmic.', ttl: 86400 },
  { id: 'apex-ns-2', type: 'NS', host: '@', value: 'ns2.ellohiwmuniversal.cosmic.', ttl: 86400 },
  { id: 'apex-a', type: 'A', host: '@', value: '34.149.182.90', ttl: 3600 },
  { id: 'apex-aaaa', type: 'AAAA', host: '@', value: '2600:1901:0:b2e2::', ttl: 3600 },
  { id: 'apex-mx-outlook', type: 'MX', host: '@', value: '0 ellohiwmuniversal-cosmic.mail.protection.outlook.com.', ttl: 3600 },
  { id: 'apex-txt-spf', type: 'TXT', host: '@', value: 'v=spf1 include:spf.protection.outlook.com mx a ~all', ttl: 3600 },
  { id: 'apex-ds', type: 'DS', host: '@', value: '41827 13 2 7E94C21D5B8A30F1E6C4D2A9B7F5013892C4E6A1F8B3D2C5E7A9012468BDF135', ttl: 86400 },
  { id: 'apex-caa', type: 'CAA', host: '@', value: '0 issue "letsencrypt.org"', ttl: 86400 },
  { id: 'sub-www', type: 'CNAME', host: 'www', value: 'ellohiwmuniversal.cosmic.', ttl: 3600 },
  { id: 'sub-mail', type: 'A', host: 'mail', value: '34.149.182.90', ttl: 3600 },
  { id: 'sub-autodiscover', type: 'CNAME', host: 'autodiscover', value: 'autodiscover.outlook.com.', ttl: 3600 },
  { id: 'sub-dmarc', type: 'TXT', host: '_dmarc', value: 'v=DMARC1; p=quarantine; rua=mailto:direccion@ellohiwmuniversal.cosmic', ttl: 3600 },
  { id: 'sub-dkim-1', type: 'CNAME', host: 'selector1._domainkey', value: 'selector1-ellohiwmuniversal-cosmic._domainkey.ellohiwm.onmicrosoft.com.', ttl: 3600 },
  { id: 'sub-srv-imaps', type: 'SRV', host: '_imaps._tcp', value: '10 1 993 outlook.office365.com.', ttl: 3600 },
  { id: 'sub-srv-smtp', type: 'SRV', host: '_submission._tcp', value: '10 1 587 smtp.office365.com.', ttl: 3600 },
];

export type PropagationStatus =
  | 'propagated'
  | 'authoritative_only'
  | 'partial'
  | 'mismatch'
  | 'pending_delegation'
  | 'invalid';

export type NotificationSeverity = 'success' | 'info' | 'warning' | 'error';

export interface MonitoredDnsInput {
  id: string;
  type: string;
  host: string;
  value: string;
  ttl: number;
}

export interface ResolverObservation {
  resolverId: DohResolverKey;
  resolverLabel: string;
  resolverIp: string;
  ok: boolean;
  rcode: number;
  latencyMs: number;
  ttl: number | null;
  dnssecAd: boolean;
  answers: string[];
  targetQueried: string;
}

export interface RecordPropagationState {
  id: string;
  type: string;
  host: string;
  fqdn: string;
  isRootApex: boolean;
  expectedValue: string;
  ttl: number;
  status: PropagationStatus;
  publicDohStatus: 'resolved' | 'nxdomain' | 'error' | 'not_applicable';
  internalZoneValid: boolean;
  latencyMs: number;
  checkedAt: string;
  observations: ResolverObservation[];
  detailEs: string;
  detailEn: string;
}

export interface PropagationNotification {
  id: string;
  seq: number;
  recordId: string;
  recordType: string;
  host: string;
  fqdn: string;
  isRootApex: boolean;
  severity: NotificationSeverity;
  status: PropagationStatus;
  previousStatus?: PropagationStatus;
  titleEs: string;
  titleEn: string;
  messageEs: string;
  messageEn: string;
  latencyMs: number;
  createdAt: string;
  read: boolean;
  source: 'auto_watch' | 'manual_check' | 'status_change';
}

export interface WatcherSettings {
  autoWatch: boolean;
  intervalSec: number;
  notifyOnlyChanges: boolean;
}

export interface PropagationSummary {
  total: number;
  rootApexTotal: number;
  propagated: number;
  authoritativeOnly: number;
  pendingDelegation: number;
  issues: number;
  unreadCount: number;
  avgLatencyMs: number;
  readinessPct: number;
}

// Server-authoritative state
let notificationSeq = 0;
let lastCheckStartedAt = 0;
let lastCheckedAt: string | null = null;
let nextCheckAt: string | null = null;
let activeCheckPromise: Promise<void> | null = null;
let watcherTimer: NodeJS.Timeout | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;

let activeMonitoredRecords: MonitoredDnsInput[] = [...DEFAULT_MONITORED_RECORDS];
let latestRecordStates: RecordPropagationState[] = [];
const previousStatusByKey = new Map<string, PropagationStatus>();
const notifications: PropagationNotification[] = [];

const settings: WatcherSettings = {
  autoWatch: true,
  intervalSec: 60,
  notifyOnlyChanges: false,
};

interface SseClient {
  id: string;
  res: Response;
  connectedAt: string;
}

const sseClients = new Set<SseClient>();

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

function buildFqdn(host: string): string {
  const clean = host.trim().toLowerCase().replace(/\.$/, '');
  if (!clean || clean === '@') return MONITORED_ZONE;
  if (clean === MONITORED_ZONE || clean.endsWith(`.${MONITORED_ZONE}`)) return clean;
  if (clean.endsWith(OFFICIAL_EXTENSION)) return clean;
  return `${clean}.${MONITORED_ZONE}`;
}

function isValidHostToken(host: string): boolean {
  const clean = host.trim().toLowerCase().replace(/\.$/, '');
  if (clean === '@') return true;
  if (clean.length === 0 || clean.length > 180) return false;
  return /^[a-z0-9_](?:[a-z0-9._-]{0,178}[a-z0-9_])?$/.test(clean);
}

function extractPublicTarget(value: string): string | null {
  const lower = value.toLowerCase();
  for (const allowed of PUBLIC_TARGET_ALLOWLIST) {
    if (lower.includes(allowed)) return allowed;
  }
  return null;
}

function validateRecordSyntax(rec: MonitoredDnsInput): { valid: boolean; reasonEs: string; reasonEn: string } {
  const val = rec.value.trim();
  if (!val) {
    return {
      valid: false,
      reasonEs: 'Valor del registro vacío.',
      reasonEn: 'Record value is empty.',
    };
  }
  if (rec.type === 'A' && !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(val)) {
    return {
      valid: false,
      reasonEs: 'Formato IPv4 inválido para registro A.',
      reasonEn: 'Invalid IPv4 format for A record.',
    };
  }
  if (rec.type === 'AAAA' && !val.includes(':')) {
    return {
      valid: false,
      reasonEs: 'Formato IPv6 inválido para registro AAAA.',
      reasonEn: 'Invalid IPv6 format for AAAA record.',
    };
  }
  if (rec.type === 'DS') {
    const parts = val.split(/\s+/);
    const keyTag = Number(parts[0]);
    const alg = Number(parts[1]);
    const digestType = Number(parts[2]);
    const digest = (parts[3] || '').toUpperCase();
    if (!Number.isInteger(keyTag) || keyTag < 1 || ![8, 13, 14].includes(alg) || digestType !== 2 || !/^[A-F0-9]{64}$/.test(digest)) {
      return {
        valid: false,
        reasonEs: 'Ancla DNSSEC DS incompleta o inválida.',
        reasonEn: 'Incomplete or invalid DNSSEC DS anchor.',
      };
    }
  }
  if (rec.ttl < 60 || rec.ttl > 604800) {
    return {
      valid: false,
      reasonEs: `TTL (${rec.ttl}s) fuera de rango recomendado (60–604800s).`,
      reasonEn: `TTL (${rec.ttl}s) outside recommended range (60–604800s).`,
    };
  }
  return { valid: true, reasonEs: '', reasonEn: '' };
}

async function queryDohResolver(
  resolverKey: DohResolverKey,
  fqdn: string,
  recordType: string
): Promise<ResolverObservation> {
  const resolver = STATIC_DOH_RESOLVERS[resolverKey];
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);

  try {
    const params = new URLSearchParams({ name: fqdn, type: recordType });
    const response = await fetch(`${resolver.url}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    if (!response.ok) {
      return {
        resolverId: resolverKey,
        resolverLabel: resolver.label,
        resolverIp: resolver.ip,
        ok: false,
        rcode: -1,
        latencyMs,
        ttl: null,
        dnssecAd: false,
        answers: [],
        targetQueried: fqdn,
      };
    }

    const data = (await response.json()) as {
      Status?: number;
      AD?: boolean;
      Answer?: { TTL?: number; data?: string }[];
    };
    const answers = Array.isArray(data.Answer)
      ? data.Answer.map((a) => String(a.data ?? '').replace(/^"|"$/g, '').trim()).filter(Boolean).slice(0, 5)
      : [];
    const firstTtl =
      Array.isArray(data.Answer) && typeof data.Answer[0]?.TTL === 'number'
        ? data.Answer[0].TTL
        : null;

    return {
      resolverId: resolverKey,
      resolverLabel: resolver.label,
      resolverIp: resolver.ip,
      ok: data.Status === 0 && answers.length > 0,
      rcode: typeof data.Status === 'number' ? data.Status : -1,
      latencyMs,
      ttl: firstTtl,
      dnssecAd: Boolean(data.AD),
      answers,
      targetQueried: fqdn,
    };
  } catch {
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    return {
      resolverId: resolverKey,
      resolverLabel: resolver.label,
      resolverIp: resolver.ip,
      ok: false,
      rcode: -1,
      latencyMs,
      ttl: null,
      dnssecAd: false,
      answers: [],
      targetQueried: fqdn,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function probeSystemDnsApex(): Promise<{ resolved: boolean; errorCode?: string }> {
  try {
    const timeout = new Promise<never>((_r, reject) => setTimeout(() => reject(new Error('ETIMEOUT')), 1200));
    await Promise.race([dns.resolveAny(MONITORED_ZONE), timeout]);
    return { resolved: true };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : 'ENOTFOUND';
    return { resolved: false, errorCode: code };
  }
}

function computeSummary(): PropagationSummary {
  const total = latestRecordStates.length;
  const rootApexTotal = latestRecordStates.filter((r) => r.isRootApex).length;
  const propagated = latestRecordStates.filter((r) => r.status === 'propagated').length;
  const authoritativeOnly = latestRecordStates.filter((r) => r.status === 'authoritative_only').length;
  const pendingDelegation = latestRecordStates.filter((r) => r.status === 'pending_delegation').length;
  const issues = latestRecordStates.filter(
    (r) => r.status === 'invalid' || r.status === 'mismatch' || r.status === 'partial'
  ).length;
  const unreadCount = notifications.filter((n) => !n.read).length;
  const latencies = latestRecordStates.map((r) => r.latencyMs).filter((n) => n > 0);
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
      : 0;
  const readinessPct =
    total > 0 ? Math.round(((propagated + authoritativeOnly + pendingDelegation * 0.5) / total) * 100) : 0;

  return {
    total,
    rootApexTotal,
    propagated,
    authoritativeOnly,
    pendingDelegation,
    issues,
    unreadCount,
    avgLatencyMs,
    readinessPct,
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

function pushNotification(
  input: Omit<PropagationNotification, 'id' | 'seq' | 'createdAt' | 'read'>
): PropagationNotification {
  notificationSeq += 1;
  const nowIso = new Date().toISOString();
  const id = `dns-ntf-${notificationSeq}-${input.recordType.toLowerCase()}-${input.host.replace(/[^a-z0-9]/gi, '_')}-${input.status}`;
  const note: PropagationNotification = {
    ...input,
    id,
    seq: notificationSeq,
    createdAt: nowIso,
    read: false,
  };
  notifications.unshift(note);
  if (notifications.length > MAX_NOTIFICATIONS) {
    notifications.length = MAX_NOTIFICATIONS;
  }
  broadcast('notification:created', note, note.id);
  return note;
}

function buildSnapshotPayload() {
  return {
    zone: MONITORED_ZONE,
    zoneLabel: `@${MONITORED_ZONE}`,
    watchersCount: sseClients.size,
    lastCheckedAt,
    nextCheckAt,
    settings: { ...settings },
    summary: computeSummary(),
    records: latestRecordStates,
    notifications,
  };
}

function rescheduleServerWatcher(): void {
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }
  if (!settings.autoWatch || sseClients.size === 0) {
    nextCheckAt = null;
    return;
  }
  const intervalMs = settings.intervalSec * 1000;
  nextCheckAt = new Date(Date.now() + intervalMs).toISOString();
  watcherTimer = setInterval(() => {
    if (sseClients.size === 0) {
      rescheduleServerWatcher();
      return;
    }
    nextCheckAt = new Date(Date.now() + intervalMs).toISOString();
    void executePropagationSweep('auto_watch');
  }, intervalMs);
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
}

async function executePropagationSweep(
  source: 'auto_watch' | 'manual_check',
  forceFullLog = false
): Promise<void> {
  if (activeCheckPromise) {
    return activeCheckPromise;
  }

  activeCheckPromise = (async () => {
    lastCheckStartedAt = Date.now();
    const dohCache = new Map<string, ResolverObservation>();
    const resolverKeys: DohResolverKey[] = ['cloudflare', 'google', 'cloudflare_secondary'];

    const probeCached = async (resolverKey: DohResolverKey, fqdn: string, type: string) => {
      const key = `${resolverKey}::${fqdn}::${type}`;
      const hit = dohCache.get(key);
      if (hit) return hit;
      const outcome = await queryDohResolver(resolverKey, fqdn, type);
      dohCache.set(key, outcome);
      return outcome;
    };

    // 1. Live apex check across all 3 public DoH resolvers + Node DNS
    const [apexSystemCheck] = await Promise.all([
      probeSystemDnsApex(),
      ...resolverKeys.map((rk) => probeCached(rk, MONITORED_ZONE, 'A')),
      ...resolverKeys.map((rk) => probeCached(rk, MONITORED_ZONE, 'NS')),
    ]);

    // 2. Live public DoH checks for allowlisted external Microsoft Outlook dependencies
    const externalTargets = new Set<string>();
    for (const rec of activeMonitoredRecords) {
      const ext = extractPublicTarget(rec.value);
      if (ext) externalTargets.add(ext);
    }
    await Promise.all(
      Array.from(externalTargets).flatMap((target) => {
        const queryType = target === 'spf.protection.outlook.com' ? 'TXT' : 'A';
        return resolverKeys.map((rk) => probeCached(rk, target, queryType));
      })
    );

    const nowIso = new Date().toISOString();
    const nextStates: RecordPropagationState[] = [];
    let statusChanges = 0;

    for (const rec of activeMonitoredRecords) {
      const fqdn = buildFqdn(rec.host);
      const isRootApex = rec.host.trim() === '@' || fqdn === MONITORED_ZONE;
      const syntax = validateRecordSyntax(rec);
      const extTarget = extractPublicTarget(rec.value);

      let observations: ResolverObservation[] = [];
      let status: PropagationStatus;
      let publicDohStatus: RecordPropagationState['publicDohStatus'] = 'nxdomain';
      let detailEs = '';
      let detailEn = '';

      if (!syntax.valid) {
        status = 'invalid';
        publicDohStatus = 'not_applicable';
        detailEs = syntax.reasonEs;
        detailEn = syntax.reasonEn;
      } else if (extTarget) {
        const queryType = extTarget === 'spf.protection.outlook.com' ? 'TXT' : 'A';
        observations = resolverKeys.map(
          (rk) => dohCache.get(`${rk}::${extTarget}::${queryType}`)!
        );
        const okCount = observations.filter((o) => o.ok).length;
        if (okCount === resolverKeys.length) {
          status = 'propagated';
          publicDohStatus = 'resolved';
          detailEs = `Destino público (${extTarget}) resuelto en vivo por Cloudflare (1.1.1.1 / 1.0.0.1) y Google (8.8.8.8) (${okCount}/3).`;
          detailEn = `Public target (${extTarget}) resolved live by Cloudflare (1.1.1.1 / 1.0.0.1) and Google (8.8.8.8) (${okCount}/3).`;
        } else if (okCount > 0) {
          status = 'partial';
          publicDohStatus = 'resolved';
          detailEs = `Destino público (${extTarget}) resuelto parcialmente (${okCount}/3 resolvers DoH).`;
          detailEn = `Public target (${extTarget}) partially resolved (${okCount}/3 DoH resolvers).`;
        } else {
          status = 'mismatch';
          publicDohStatus = 'error';
          detailEs = `El destino externo (${extTarget}) no respondió en los resolvers DoH públicos.`;
          detailEn = `External target (${extTarget}) did not answer on public DoH resolvers.`;
        }
      } else if (isRootApex && (rec.type === 'A' || rec.type === 'NS')) {
        observations = resolverKeys.map((rk) => dohCache.get(`${rk}::${MONITORED_ZONE}::${rec.type}`)!);
        const okCount = observations.filter((o) => o.ok).length;
        if (okCount === resolverKeys.length || apexSystemCheck.resolved) {
          status = 'propagated';
          publicDohStatus = 'resolved';
          detailEs = `Registro raíz @${MONITORED_ZONE} (${rec.type}) resuelto públicamente (${okCount}/3 resolvers DoH).`;
          detailEn = `Root @${MONITORED_ZONE} (${rec.type}) record resolved publicly (${okCount}/3 DoH resolvers).`;
        } else if (okCount > 0) {
          status = 'partial';
          publicDohStatus = 'resolved';
          detailEs = `Propagación parcial del registro raíz @${MONITORED_ZONE} (${okCount}/3 resolvers DoH).`;
          detailEn = `Partial propagation on root @${MONITORED_ZONE} (${okCount}/3 DoH resolvers).`;
        } else {
          status = 'pending_delegation';
          publicDohStatus = 'nxdomain';
          detailEs = `Configuración válida en zona interna .cosmic. Los resolvers públicos devuelven NXDOMAIN (${apexSystemCheck.errorCode || 'sin delegación ICANN'}): .cosmic aún no está delegado en la raíz pública.`;
          detailEn = `Valid in internal .cosmic zone. Public resolvers returned NXDOMAIN (${apexSystemCheck.errorCode || 'not delegated'}): .cosmic is not yet delegated in ICANN public root.`;
        }
      } else {
        observations = resolverKeys.map((rk) => dohCache.get(`${rk}::${MONITORED_ZONE}::NS`)!);
        status = 'authoritative_only';
        publicDohStatus = observations.some((o) => o.ok) ? 'resolved' : 'nxdomain';
        detailEs = `Sintaxis y TTL válidos en zona autoritativa interna .cosmic (esperando delegación pública de ${MONITORED_ZONE}).`;
        detailEn = `Syntax and TTL valid in internal authoritative .cosmic zone (awaiting public delegation of ${MONITORED_ZONE}).`;
      }

      const latencies = observations.map((o) => o.latencyMs).filter((n) => n > 0);
      const latencyMs =
        latencies.length > 0
          ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
          : 0;

      const stateKey = `${rec.id}::${rec.type}::${fqdn}`;
      const previousStatus = previousStatusByKey.get(stateKey);
      previousStatusByKey.set(stateKey, status);

      nextStates.push({
        id: rec.id,
        type: rec.type,
        host: rec.host,
        fqdn,
        isRootApex,
        expectedValue: rec.value,
        ttl: rec.ttl,
        status,
        publicDohStatus,
        internalZoneValid: syntax.valid,
        latencyMs,
        checkedAt: nowIso,
        observations,
        detailEs,
        detailEn,
      });

      if (previousStatus !== undefined && previousStatus !== status) {
        statusChanges += 1;
        const severity: NotificationSeverity =
          status === 'propagated'
            ? 'success'
            : status === 'invalid' || status === 'mismatch'
            ? 'error'
            : 'warning';
        pushNotification({
          recordId: rec.id,
          recordType: rec.type,
          host: rec.host,
          fqdn,
          isRootApex,
          severity,
          status,
          previousStatus,
          titleEs: `Cambio en ${rec.type} (${rec.host === '@' ? `@${MONITORED_ZONE}` : fqdn})`,
          titleEn: `Change in ${rec.type} (${rec.host === '@' ? `@${MONITORED_ZONE}` : fqdn})`,
          messageEs: detailEs,
          messageEn: detailEn,
          latencyMs,
          source: 'status_change',
        });
      }
    }

    latestRecordStates = nextStates;
    lastCheckedAt = nowIso;
    if (settings.autoWatch && sseClients.size > 0) {
      nextCheckAt = new Date(Date.now() + settings.intervalSec * 1000).toISOString();
    }

    const summary = computeSummary();

    // Emit summary notification on manual checks, initial sweep, or when not restricted to changes-only
    if (
      forceFullLog ||
      source === 'manual_check' ||
      (!settings.notifyOnlyChanges && statusChanges === 0)
    ) {
      const hasIssues = summary.issues > 0;
      pushNotification({
        recordId: 'zone-sweep',
        recordType: 'ZONE',
        host: '@',
        fqdn: MONITORED_ZONE,
        isRootApex: true,
        severity: hasIssues ? 'warning' : 'info',
        status: summary.propagated === summary.total ? 'propagated' : summary.pendingDelegation > 0 ? 'pending_delegation' : 'authoritative_only',
        titleEs:
          source === 'manual_check'
            ? `Verificación en vivo completada · @${MONITORED_ZONE}`
            : `Monitoreo automático · @${MONITORED_ZONE}`,
        titleEn:
          source === 'manual_check'
            ? `Live verification completed · @${MONITORED_ZONE}`
            : `Automatic check · @${MONITORED_ZONE}`,
        messageEs: `${summary.total} registros evaluados: ${summary.propagated} resueltos en DoH público (destinos Outlook), ${summary.authoritativeOnly + summary.pendingDelegation} válidos en zona interna .cosmic (NXDOMAIN en raíz pública) y ${summary.issues} con revisión.`,
        messageEn: `${summary.total} records checked: ${summary.propagated} resolved via public DoH (Outlook targets), ${summary.authoritativeOnly + summary.pendingDelegation} valid in internal .cosmic zone (NXDOMAIN on public root), and ${summary.issues} needing review.`,
        latencyMs: summary.avgLatencyMs,
        source,
      });
    }

    broadcast('check:update', {
      zone: MONITORED_ZONE,
      lastCheckedAt,
      nextCheckAt,
      summary,
      records: latestRecordStates,
    });
  })().finally(() => {
    activeCheckPromise = null;
  });

  return activeCheckPromise;
}

function sanitizeIncomingRecords(raw: unknown): MonitoredDnsInput[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: MonitoredDnsInput[] = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const type = typeof rec.type === 'string' ? rec.type.trim().toUpperCase() : '';
    const host = sanitizeText(rec.host, 180);
    const value = sanitizeText(rec.value, 500);
    const ttl = typeof rec.ttl === 'number' && Number.isFinite(rec.ttl) ? Math.round(rec.ttl) : 3600;
    if (!VALID_DNS_TYPES.has(type) || !isValidHostToken(host) || !value) continue;
    cleaned.push({
      id: sanitizeText(rec.id, 80, `${type.toLowerCase()}-${host.replace(/[^a-z0-9]/gi, '_')}-${cleaned.length}`),
      type,
      host,
      value,
      ttl,
    });
  }
  return cleaned;
}

export const dnsPropagationStreamRouter = express.Router();

// 1. Real-time Server-Sent Events (SSE) stream
dnsPropagationStreamRouter.get('/api/cosmic/propagation-stream', (req, res) => {
  if (sseClients.size >= MAX_SSE_CLIENTS) {
    res.status(503).json({
      ok: false,
      error: 'Límite máximo de conexiones de notificaciones en tiempo real alcanzado.',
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
    id: `sse_${crypto.randomBytes(4).toString('hex')}`,
    res,
    connectedAt: new Date().toISOString(),
  };
  sseClients.add(client);

  sendSseEvent(client, 'init', buildSnapshotPayload());
  broadcast('presence', { watchersCount: sseClients.size });
  ensureHeartbeat();
  rescheduleServerWatcher();

  // Trigger an initial live check automatically if none has run yet
  if (latestRecordStates.length === 0 && !activeCheckPromise) {
    void executePropagationSweep('auto_watch', true);
  }

  req.on('close', () => {
    sseClients.delete(client);
    broadcast('presence', { watchersCount: sseClients.size });
    if (sseClients.size === 0) {
      rescheduleServerWatcher();
    }
  });
});

// 2. Snapshot REST endpoint
dnsPropagationStreamRouter.get('/api/cosmic/propagation-notifications', async (_req, res) => {
  if (latestRecordStates.length === 0) {
    await executePropagationSweep('auto_watch', true);
  }
  res.json({ ok: true, ...buildSnapshotPayload() });
});

// 3. Trigger live propagation verification sweep & broadcast notifications
dnsPropagationStreamRouter.post('/api/cosmic/propagation-notifications/check', async (req, res) => {
  const now = Date.now();
  if (now - lastCheckStartedAt < CHECK_COOLDOWN_MS && latestRecordStates.length > 0) {
    res.json({
      ok: true,
      throttled: true,
      ...buildSnapshotPayload(),
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const customRecords = sanitizeIncomingRecords(body.records);
  if (customRecords.length > 0) {
    activeMonitoredRecords = customRecords;
  }

  await executePropagationSweep('manual_check', true);
  res.json({ ok: true, ...buildSnapshotPayload() });
});

// 4. Update watcher settings (server-authoritative, broadcast to all clients)
dnsPropagationStreamRouter.patch('/api/cosmic/propagation-notifications/settings', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  if (typeof body.autoWatch === 'boolean') {
    settings.autoWatch = body.autoWatch;
  }
  if (typeof body.notifyOnlyChanges === 'boolean') {
    settings.notifyOnlyChanges = body.notifyOnlyChanges;
  }
  if (typeof body.intervalSec === 'number' && Number.isFinite(body.intervalSec)) {
    settings.intervalSec = Math.max(
      MIN_INTERVAL_SEC,
      Math.min(MAX_INTERVAL_SEC, Math.round(body.intervalSec))
    );
  }
  rescheduleServerWatcher();
  broadcast('settings:updated', { settings: { ...settings }, nextCheckAt });
  res.json({ ok: true, settings: { ...settings }, nextCheckAt });
});

// 5. Mark single notification read/unread (idempotent)
dnsPropagationStreamRouter.patch('/api/cosmic/propagation-notifications/:id/read', (req, res) => {
  const id = sanitizeText(req.params.id, 160);
  const note = notifications.find((n) => n.id === id);
  if (!note) {
    res.status(404).json({ ok: false, error: 'Notificación no encontrada.' });
    return;
  }
  const readVal = (req.body as Record<string, unknown>)?.read;
  note.read = typeof readVal === 'boolean' ? readVal : !note.read;
  const summary = computeSummary();
  broadcast('notification:updated', { id: note.id, read: note.read, unreadCount: summary.unreadCount });
  res.json({ ok: true, notification: note, unreadCount: summary.unreadCount });
});

// 6. Mark all read
dnsPropagationStreamRouter.post('/api/cosmic/propagation-notifications/mark-all-read', (_req, res) => {
  for (const n of notifications) {
    n.read = true;
  }
  broadcast('notifications:all-read', { unreadCount: 0 });
  res.json({ ok: true, unreadCount: 0 });
});

// 7. Delete single notification (idempotent no-op if already removed)
dnsPropagationStreamRouter.delete('/api/cosmic/propagation-notifications/:id', (req, res) => {
  const id = sanitizeText(req.params.id, 160);
  const idx = notifications.findIndex((n) => n.id === id);
  if (idx >= 0) {
    notifications.splice(idx, 1);
  }
  const summary = computeSummary();
  broadcast('notification:deleted', { id, unreadCount: summary.unreadCount });
  res.json({ ok: true, id, unreadCount: summary.unreadCount });
});

// 8. Clear notification history
dnsPropagationStreamRouter.delete('/api/cosmic/propagation-notifications', (_req, res) => {
  notifications.length = 0;
  broadcast('notifications:cleared', { unreadCount: 0 });
  res.json({ ok: true, unreadCount: 0 });
});
