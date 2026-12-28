import { useCallback, useEffect, useState } from 'react';

export type DnsWebhookConnState = 'connecting' | 'live' | 'reconnecting';
export type DnsWebhookHealth = 'healthy' | 'warning' | 'degraded' | 'idle';

export type DnsWebhookVerificationStatus =
  | 'verified'
  | 'unsigned'
  | 'invalid_signature'
  | 'expired_timestamp'
  | 'invalid_payload'
  | 'internal_signed';

export interface DnsWebhookLogPreview {
  id: string;
  seq: number;
  timestamp: string;
  endpoint: string;
  method: string;
  sourceService: string;
  eventType: string;
  zone: string;
  httpStatus: number;
  verificationStatus: DnsWebhookVerificationStatus;
  latencyMs: number;
  recordCount: number | null;
  errorDetail?: string;
}

export interface DnsWebhookSummary {
  total: number;
  verifiedCount: number;
  unsignedCount: number;
  rejectedCount: number;
  avgLatencyMs: number;
  lastReceivedAt: string | null;
}

export interface DnsWebhookEndpointMeta {
  path: string;
  method: string;
  labelEs: string;
  labelEn: string;
}

interface StreamState {
  connState: DnsWebhookConnState;
  zone: string;
  zoneLabel: string;
  watchersCount: number;
  secretConfiguredInEnv: boolean;
  endpoints: DnsWebhookEndpointMeta[];
  summary: DnsWebhookSummary;
  recentLogs: DnsWebhookLogPreview[];
  lastEventAt: string | null;
}

const EMPTY_SUMMARY: DnsWebhookSummary = {
  total: 0,
  verifiedCount: 0,
  unsignedCount: 0,
  rejectedCount: 0,
  avgLatencyMs: 0,
  lastReceivedAt: null,
};

const MAX_RECENT_LOGS = 8;

const store: StreamState = {
  connState: 'connecting',
  zone: 'ellohiwmuniversal.cosmic',
  zoneLabel: '@ellohiwmuniversal.cosmic',
  watchersCount: 0,
  secretConfiguredInEnv: false,
  endpoints: [],
  summary: EMPTY_SUMMARY,
  recentLogs: [],
  lastEventAt: null,
};

type Listener = (next: StreamState) => void;
const listeners = new Set<Listener>();
let activeSource: EventSource | null = null;
let subscriberCount = 0;

function notify() {
  const snapshot: StreamState = {
    ...store,
    summary: { ...store.summary },
    recentLogs: [...store.recentLogs],
    endpoints: [...store.endpoints],
  };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function handleInitPayload(raw: unknown) {
  if (!raw || typeof raw !== 'object') return;
  const data = raw as Partial<StreamState> & { logs?: DnsWebhookLogPreview[] };
  if (typeof data.zone === 'string') store.zone = data.zone;
  if (typeof data.zoneLabel === 'string') store.zoneLabel = data.zoneLabel;
  if (typeof data.watchersCount === 'number') store.watchersCount = data.watchersCount;
  if (typeof data.secretConfiguredInEnv === 'boolean') {
    store.secretConfiguredInEnv = data.secretConfiguredInEnv;
  }
  if (Array.isArray(data.endpoints)) store.endpoints = data.endpoints;
  if (data.summary && typeof data.summary === 'object') {
    store.summary = { ...EMPTY_SUMMARY, ...data.summary };
  }
  if (Array.isArray(data.logs)) {
    store.recentLogs = data.logs.slice(0, MAX_RECENT_LOGS);
  }
  store.lastEventAt = new Date().toISOString();
  notify();
}

function ensureStreamConnected() {
  if (activeSource || typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return;
  }

  store.connState = 'connecting';
  notify();

  const source = new EventSource('/api/cosmic/webhook-logs/stream');
  activeSource = source;

  source.addEventListener('open', () => {
    store.connState = 'live';
    notify();
  });

  source.addEventListener('init', (ev) => {
    store.connState = 'live';
    try {
      handleInitPayload(JSON.parse((ev as MessageEvent<string>).data));
    } catch {
      notify();
    }
  });

  source.addEventListener('presence', (ev) => {
    try {
      const data = JSON.parse((ev as MessageEvent<string>).data) as { watchersCount?: number };
      if (typeof data.watchersCount === 'number') {
        store.watchersCount = data.watchersCount;
        notify();
      }
    } catch {
      // Ignore malformed presence message
    }
  });

  source.addEventListener('log:created', (ev) => {
    store.connState = 'live';
    try {
      const data = JSON.parse((ev as MessageEvent<string>).data) as {
        entry?: DnsWebhookLogPreview;
        summary?: DnsWebhookSummary;
      };
      if (data.summary) {
        store.summary = { ...EMPTY_SUMMARY, ...data.summary };
      }
      if (data.entry) {
        store.recentLogs = [data.entry, ...store.recentLogs.filter((l) => l.id !== data.entry!.id)].slice(
          0,
          MAX_RECENT_LOGS
        );
      }
      store.lastEventAt = new Date().toISOString();
      notify();
    } catch {
      // Ignore malformed log event
    }
  });

  source.addEventListener('logs:cleared', (ev) => {
    try {
      const data = JSON.parse((ev as MessageEvent<string>).data) as { summary?: DnsWebhookSummary };
      store.summary = data.summary ? { ...EMPTY_SUMMARY, ...data.summary } : EMPTY_SUMMARY;
      store.recentLogs = [];
      store.lastEventAt = new Date().toISOString();
      notify();
    } catch {
      store.summary = EMPTY_SUMMARY;
      store.recentLogs = [];
      notify();
    }
  });

  source.onerror = () => {
    store.connState = 'reconnecting';
    notify();
  };
}

function releaseStreamIfUnused() {
  if (subscriberCount <= 0 && activeSource) {
    activeSource.close();
    activeSource = null;
  }
}

export function deriveWebhookHealth(
  summary: DnsWebhookSummary,
  recentLogs: DnsWebhookLogPreview[]
): DnsWebhookHealth {
  if (summary.total === 0) return 'idle';
  const recentWindow = recentLogs.slice(0, 5);
  const hasRecentRejected = recentWindow.some(
    (l) =>
      l.verificationStatus === 'invalid_signature' ||
      l.verificationStatus === 'expired_timestamp' ||
      l.verificationStatus === 'invalid_payload' ||
      l.httpStatus >= 400
  );
  if (hasRecentRejected || summary.rejectedCount > 0) return 'degraded';
  if (summary.unsignedCount > 0) return 'warning';
  return 'healthy';
}

export function useDnsWebhookStream() {
  const [state, setState] = useState<StreamState>(() => ({
    ...store,
    summary: { ...store.summary },
    recentLogs: [...store.recentLogs],
    endpoints: [...store.endpoints],
  }));

  useEffect(() => {
    subscriberCount += 1;
    listeners.add(setState);
    ensureStreamConnected();
    setState({
      ...store,
      summary: { ...store.summary },
      recentLogs: [...store.recentLogs],
      endpoints: [...store.endpoints],
    });

    return () => {
      listeners.delete(setState);
      subscriberCount = Math.max(0, subscriberCount - 1);
      releaseStreamIfUnused();
    };
  }, []);

  const sendSignedProbe = useCallback(
    async (
      endpoint:
        | '/api/webhooks/dns-propagation'
        | '/api/webhooks/dns-sync-receiver' = '/api/webhooks/dns-propagation'
    ) => {
      const res = await fetch('/api/cosmic/webhook-logs/send-signed-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      return data;
    },
    []
  );

  const health = deriveWebhookHealth(state.summary, state.recentLogs);

  return {
    ...state,
    health,
    sendSignedProbe,
  };
}
