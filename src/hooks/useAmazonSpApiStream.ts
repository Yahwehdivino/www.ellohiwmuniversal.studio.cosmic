import { useCallback, useEffect, useState } from 'react';

export type FulfillmentMode = 'MFN' | 'FBA';
export type SpApiConnectionState = 'connecting' | 'live' | 'reconnecting';
export type SpApiTrigger = 'manual' | 'auto_interval' | 'inventory_change' | 'fba_pull';

export interface AmazonMarketplaceMeta {
  id: string;
  countryCode: string;
  labelEs: string;
  labelEn: string;
  region: 'na' | 'eu' | 'fe';
}

export interface AmazonPerfumeryMapping {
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

export interface AmazonSyncLogEntry {
  id: string;
  timestamp: string;
  trigger: SpApiTrigger;
  status: 'synced' | 'partial' | 'awaiting_credentials' | 'error';
  itemsProcessed: number;
  marketplaceId: string;
  message: string;
}

export interface AmazonSpApiSummary {
  totalSkus: number;
  syncedCount: number;
  awaitingCount: number;
  errorCount: number;
  idleCount: number;
  autoSyncSkus: number;
  totalLocalStock: number | null;
  totalAmazonStock: number | null;
  lastSyncedAt: string | null;
}

export interface AmazonSpApiSnapshot {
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
  syncInProgress: boolean;
  syncTrigger: SpApiTrigger | null;
  lastSyncAttemptAt: string | null;
  watchersCount: number;
  summary: AmazonSpApiSummary;
  marketplaces: AmazonMarketplaceMeta[];
  mappings: AmazonPerfumeryMapping[];
  logs: AmazonSyncLogEntry[];
  webhookPath: string;
  checkedAt: string;
  lastLog?: AmazonSyncLogEntry;
}

interface StreamStoreState {
  connState: SpApiConnectionState;
  snapshot: AmazonSpApiSnapshot | null;
  watchersCount: number;
  syncInProgress: boolean;
  syncTrigger: SpApiTrigger | null;
  lastEventAt: string | null;
}

type Listener = (state: StreamStoreState) => void;

const store: StreamStoreState = {
  connState: 'connecting',
  snapshot: null,
  watchersCount: 0,
  syncInProgress: false,
  syncTrigger: null,
  lastEventAt: null,
};

const listeners = new Set<Listener>();
let activeSource: EventSource | null = null;
let subscriberCount = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let closeGraceTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  const copy: StreamStoreState = { ...store };
  for (const listener of listeners) {
    listener(copy);
  }
}

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function applySnapshot(data: AmazonSpApiSnapshot) {
  store.snapshot = data;
  store.watchersCount = typeof data.watchersCount === 'number' ? data.watchersCount : store.watchersCount;
  store.syncInProgress = Boolean(data.syncInProgress);
  store.syncTrigger = data.syncTrigger ?? null;
  store.lastEventAt = new Date().toISOString();
  notify();
}

function connectStream() {
  if (activeSource || subscriberCount <= 0 || typeof EventSource === 'undefined') return;

  store.connState = store.snapshot ? 'reconnecting' : 'connecting';
  notify();

  const es = new EventSource('/api/amazon-sp-api/stream');
  activeSource = es;

  es.onopen = () => {
    store.connState = 'live';
    notify();
  };

  es.addEventListener('init', (evt) => {
    const data = parseJson<AmazonSpApiSnapshot>((evt as MessageEvent).data);
    if (data) {
      store.connState = 'live';
      applySnapshot(data);
    }
  });

  es.addEventListener('status:update', (evt) => {
    const data = parseJson<AmazonSpApiSnapshot>((evt as MessageEvent).data);
    if (data) {
      store.connState = 'live';
      applySnapshot(data);
    }
  });

  es.addEventListener('sync:state', (evt) => {
    const data = parseJson<{
      syncInProgress?: boolean;
      syncTrigger?: SpApiTrigger | null;
      startedAt?: string;
    }>((evt as MessageEvent).data);
    if (data) {
      store.syncInProgress = Boolean(data.syncInProgress);
      store.syncTrigger = data.syncTrigger ?? null;
      store.lastEventAt = data.startedAt || new Date().toISOString();
      notify();
    }
  });

  es.addEventListener('presence', (evt) => {
    const data = parseJson<{ watchersCount?: number }>((evt as MessageEvent).data);
    if (data && typeof data.watchersCount === 'number') {
      store.watchersCount = data.watchersCount;
      notify();
    }
  });

  es.onerror = () => {
    if (activeSource !== es) return;
    es.close();
    activeSource = null;
    if (subscriberCount <= 0) return;

    store.connState = 'reconnecting';
    notify();

    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectStream();
    }, 4000);
  };
}

function disconnectStreamIfIdle() {
  if (subscriberCount > 0) return;
  if (closeGraceTimer) clearTimeout(closeGraceTimer);
  closeGraceTimer = setTimeout(() => {
    closeGraceTimer = null;
    if (subscriberCount > 0) return;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeSource) {
      activeSource.close();
      activeSource = null;
    }
    store.connState = 'connecting';
  }, 1000);
}

/**
 * Shared, ref-counted SSE hook for real-time Amazon SP-API haute perfumery
 * inventory synchronization across all admin panel views.
 */
export function useAmazonSpApiStream() {
  const [state, setState] = useState<StreamStoreState>(() => ({ ...store }));

  useEffect(() => {
    const listener: Listener = (next) => setState(next);
    listeners.add(listener);
    subscriberCount += 1;

    if (closeGraceTimer) {
      clearTimeout(closeGraceTimer);
      closeGraceTimer = null;
    }
    connectStream();

    return () => {
      listeners.delete(listener);
      subscriberCount = Math.max(0, subscriberCount - 1);
      disconnectStreamIfIdle();
    };
  }, []);

  const triggerSyncNow = useCallback(async () => {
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
    };
    return { status: res.status, ...data };
  }, []);

  return {
    ...state,
    triggerSyncNow,
  };
}
