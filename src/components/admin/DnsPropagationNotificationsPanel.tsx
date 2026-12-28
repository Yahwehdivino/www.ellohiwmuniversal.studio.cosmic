import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Info,
  Loader2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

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

interface ResolverObservation {
  resolverId: 'cloudflare' | 'google' | 'cloudflare_secondary';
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

interface RecordPropagationState {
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

interface PropagationNotification {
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

interface WatcherSettings {
  autoWatch: boolean;
  intervalSec: number;
  notifyOnlyChanges: boolean;
}

interface PropagationSummary {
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

interface SnapshotPayload {
  zone: string;
  zoneLabel: string;
  watchersCount: number;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  settings: WatcherSettings;
  summary: PropagationSummary;
  records: RecordPropagationState[];
  notifications: PropagationNotification[];
}

interface DnsPropagationNotificationsPanelProps {
  records?: MonitoredDnsInput[];
  onUnreadCountChange?: (count: number) => void;
}

const DEFAULT_SUMMARY: PropagationSummary = {
  total: 0,
  rootApexTotal: 0,
  propagated: 0,
  authoritativeOnly: 0,
  pendingDelegation: 0,
  issues: 0,
  unreadCount: 0,
  avgLatencyMs: 0,
  readinessPct: 0,
};

const INTERVAL_OPTIONS = [30, 60, 120, 300] as const;

export function DnsPropagationNotificationsPanel({
  records: customRecords,
  onUnreadCountChange,
}: DnsPropagationNotificationsPanelProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [connState, setConnState] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [watchersCount, setWatchersCount] = useState(0);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [nextCheckAt, setNextCheckAt] = useState<string | null>(null);
  const [settings, setSettings] = useState<WatcherSettings>({
    autoWatch: true,
    intervalSec: 60,
    notifyOnlyChanges: false,
  });
  const [summary, setSummary] = useState<PropagationSummary>(DEFAULT_SUMMARY);
  const [recordStates, setRecordStates] = useState<RecordPropagationState[]>([]);
  const [notifications, setNotifications] = useState<PropagationNotification[]>([]);

  const [recordFilter, setRecordFilter] = useState<'all' | 'root' | 'issues' | 'propagated'>('all');
  const [noteFilter, setNoteFilter] = useState<'all' | 'unread' | 'root'>('all');
  const [checking, setChecking] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

  const browserAlertsRef = useRef(false);
  const isEsRef = useRef(isEs);
  const initialSyncedRef = useRef(false);

  useEffect(() => {
    browserAlertsRef.current = browserAlertsEnabled;
  }, [browserAlertsEnabled]);

  useEffect(() => {
    isEsRef.current = isEs;
  }, [isEs]);

  const applySnapshot = useCallback((snap: SnapshotPayload) => {
    setWatchersCount(snap.watchersCount ?? 0);
    setLastCheckedAt(snap.lastCheckedAt ?? null);
    setNextCheckAt(snap.nextCheckAt ?? null);
    if (snap.settings) setSettings(snap.settings);
    if (snap.summary) setSummary(snap.summary);
    if (Array.isArray(snap.records)) setRecordStates(snap.records);
    if (Array.isArray(snap.notifications)) {
      setNotifications(snap.notifications);
    }
    initialSyncedRef.current = true;
  }, []);

  // Notify parent module of live unread count
  useEffect(() => {
    onUnreadCountChange?.(notifications.filter((n) => !n.read).length);
  }, [notifications, onUnreadCountChange]);

  // Connect to authoritative server-side SSE stream
  useEffect(() => {
    const es = new EventSource('/api/cosmic/propagation-stream');

    es.onopen = () => {
      setConnState('live');
      setErrorMsg(null);
    };

    es.onerror = () => {
      setConnState('reconnecting');
    };

    es.addEventListener('init', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as SnapshotPayload;
        applySnapshot(payload);
        setConnState('live');
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('presence', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { watchersCount?: number };
        if (typeof data.watchersCount === 'number') {
          setWatchersCount(data.watchersCount);
        }
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('check:update', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          lastCheckedAt?: string;
          nextCheckAt?: string | null;
          summary?: PropagationSummary;
          records?: RecordPropagationState[];
        };
        if (data.lastCheckedAt) setLastCheckedAt(data.lastCheckedAt);
        setNextCheckAt(data.nextCheckAt ?? null);
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.records)) setRecordStates(data.records);
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('notification:created', (evt) => {
      try {
        const note = JSON.parse((evt as MessageEvent).data) as PropagationNotification;
        setNotifications((prev) => {
          // Idempotent guard against duplicates on reconnect
          if (prev.some((item) => item.id === note.id)) return prev;
          return [note, ...prev].slice(0, 100);
        });

        if (
          initialSyncedRef.current &&
          browserAlertsRef.current &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(isEsRef.current ? note.titleEs : note.titleEn, {
              body: isEsRef.current ? note.messageEs : note.messageEn,
              tag: note.id,
            });
          } catch {
            // Browser may suppress notifications in embedded frames
          }
        }
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('notification:updated', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          id?: string;
          read?: boolean;
          unreadCount?: number;
        };
        if (!data.id) return;
        setNotifications((prev) =>
          prev.map((n) => (n.id === data.id ? { ...n, read: Boolean(data.read) } : n))
        );
        if (typeof data.unreadCount === 'number') {
          setSummary((prev) => ({ ...prev, unreadCount: data.unreadCount! }));
        }
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('notifications:all-read', () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setSummary((prev) => ({ ...prev, unreadCount: 0 }));
    });

    es.addEventListener('notification:deleted', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          id?: string;
          unreadCount?: number;
        };
        if (!data.id) return;
        setNotifications((prev) => prev.filter((n) => n.id !== data.id));
        if (typeof data.unreadCount === 'number') {
          setSummary((prev) => ({ ...prev, unreadCount: data.unreadCount! }));
        }
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('notifications:cleared', () => {
      setNotifications([]);
      setSummary((prev) => ({ ...prev, unreadCount: 0 }));
    });

    es.addEventListener('settings:updated', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          settings?: WatcherSettings;
          nextCheckAt?: string | null;
        };
        if (data.settings) setSettings(data.settings);
        setNextCheckAt(data.nextCheckAt ?? null);
      } catch {
        // Ignore malformed event
      }
    });

    return () => {
      es.close();
    };
  }, [applySnapshot]);

  const handleRunManualCheck = async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const payload =
        customRecords && customRecords.length > 0
          ? {
              records: customRecords.map((r) => ({
                id: r.id,
                type: r.type,
                host: r.host,
                value: r.value,
                ttl: r.ttl,
              })),
            }
          : {};
      const res = await fetch('/api/cosmic/propagation-notifications/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as SnapshotPayload & { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.error ||
            (isEs
              ? 'No se pudo completar la verificación DNS.'
              : 'Could not complete the DNS check.')
        );
        return;
      }
      applySnapshot(data);
    } catch {
      setErrorMsg(
        isEs
          ? 'Error de red al verificar la propagación DNS.'
          : 'Network error checking DNS propagation.'
      );
    } finally {
      setChecking(false);
    }
  };

  const handleUpdateSettings = async (patch: Partial<WatcherSettings>) => {
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/cosmic/propagation-notifications/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: WatcherSettings;
        nextCheckAt?: string | null;
      };
      if (res.ok && data.ok && data.settings) {
        setSettings(data.settings);
        setNextCheckAt(data.nextCheckAt ?? null);
      }
    } catch {
      // Ignore transient error
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleBrowserAlerts = async () => {
    if (browserAlertsEnabled) {
      setBrowserAlertsEnabled(false);
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setErrorMsg(
        isEs
          ? 'Este navegador no soporta notificaciones de escritorio.'
          : 'This browser does not support desktop notifications.'
      );
      return;
    }
    if (Notification.permission === 'granted') {
      setBrowserAlertsEnabled(true);
      return;
    }
    if (Notification.permission === 'denied') {
      setErrorMsg(
        isEs
          ? 'Las notificaciones del navegador están bloqueadas en la configuración del sitio.'
          : 'Browser notifications are blocked in site settings.'
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserAlertsEnabled(perm === 'granted');
    } catch {
      setBrowserAlertsEnabled(false);
    }
  };

  const handleToggleRead = async (note: PropagationNotification) => {
    try {
      await fetch(`/api/cosmic/propagation-notifications/${encodeURIComponent(note.id)}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: !note.read }),
      });
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/cosmic/propagation-notifications/mark-all-read', { method: 'POST' });
    } catch {
      // Ignore transient error
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await fetch(`/api/cosmic/propagation-notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      // Ignore transient error
    }
  };

  const handleClearAllNotes = async () => {
    try {
      await fetch('/api/cosmic/propagation-notifications', { method: 'DELETE' });
    } catch {
      // Ignore transient error
    }
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            zone: 'ellohiwmuniversal.cosmic',
            exportedAt: new Date().toISOString(),
            summary,
            records: recordStates,
            notifications,
          },
          null,
          2
        ),
      ],
      { type: 'application/json;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ellohiwmuniversal-cosmic-dns-alerts.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredRecords = useMemo(() => {
    if (recordFilter === 'root') return recordStates.filter((r) => r.isRootApex);
    if (recordFilter === 'propagated') return recordStates.filter((r) => r.status === 'propagated');
    if (recordFilter === 'issues') {
      return recordStates.filter(
        (r) =>
          r.status === 'invalid' ||
          r.status === 'mismatch' ||
          r.status === 'partial' ||
          r.status === 'pending_delegation'
      );
    }
    return recordStates;
  }, [recordStates, recordFilter]);

  const filteredNotes = useMemo(() => {
    if (noteFilter === 'unread') return notifications.filter((n) => !n.read);
    if (noteFilter === 'root') return notifications.filter((n) => n.isRootApex);
    return notifications;
  }, [notifications, noteFilter]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const statusMeta = (status: PropagationStatus) => {
    switch (status) {
      case 'propagated':
        return {
          label: isEs ? 'Propagado (DoH vivo)' : 'Propagated (Live DoH)',
          cls: 'border-[#487A35]/40 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]',
        };
      case 'authoritative_only':
        return {
          label: isEs ? 'Zona interna válida' : 'Internal zone valid',
          cls: 'border-[#06489A]/35 bg-[#06489A]/10 text-[#06489A] dark:text-[#21A8F6]',
        };
      case 'pending_delegation':
        return {
          label: isEs ? 'Sin delegación ICANN' : 'Awaiting ICANN root',
          cls: 'border-[#D99A24]/50 bg-[#D99A24]/14 text-[#8A5510] dark:text-[#FFD86A]',
        };
      case 'partial':
        return {
          label: isEs ? 'Propagación parcial' : 'Partial propagation',
          cls: 'border-[#D99A24]/50 bg-[#D99A24]/14 text-[#8A5510] dark:text-[#FFD86A]',
        };
      case 'mismatch':
      case 'invalid':
        return {
          label: isEs ? 'Requiere revisión' : 'Needs review',
          cls: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
        };
    }
  };

  const severityIcon = (severity: NotificationSeverity) => {
    switch (severity) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0 mt-0.5" aria-hidden="true" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />;
      default:
        return <Info className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0 mt-0.5" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Stream Header & Controls */}
      <section className="rounded-xl p-6 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Radio
                className={`w-4 h-4 ${
                  connState === 'live'
                    ? 'text-[#2E5420] dark:text-[#86C46D]'
                    : 'text-[#8A5510] dark:text-[#FFD86A]'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                {isEs
                  ? 'Monitor en tiempo real (SSE) · @ellohiwmuniversal.cosmic'
                  : 'Real-time stream (SSE) · @ellohiwmuniversal.cosmic'}
              </span>
              <span className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {connState === 'live'
                  ? isEs
                    ? '· Conectado'
                    : '· Connected'
                  : connState === 'reconnecting'
                  ? isEs
                    ? '· Reconectando...'
                    : '· Reconnecting...'
                  : isEs
                  ? '· Conectando...'
                  : '· Connecting...'}
              </span>
            </div>
            <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Notificaciones de Propagación DNS en Tiempo Real'
                : 'Real-Time DNS Propagation Notifications'}
            </h4>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl leading-relaxed">
              {isEs
                ? 'Transmisión en vivo desde el servidor con consultas DNS-over-HTTPS reales hacia Cloudflare (1.1.1.1 / 1.0.0.1) y Google (8.8.8.8). Detecta cambios en los registros raíz (@) y subregistros de ellohiwmuniversal.cosmic.'
                : 'Live server-pushed stream executing real DNS-over-HTTPS checks against Cloudflare (1.1.1.1 / 1.0.0.1) and Google (8.8.8.8). Detects status changes on root (@) and subrecords for ellohiwmuniversal.cosmic.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleBrowserAlerts()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap ${
                browserAlertsEnabled
                  ? 'border-[#487A35]/50 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
                  : 'border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
              }`}
            >
              {browserAlertsEnabled ? (
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {browserAlertsEnabled
                  ? isEs
                    ? 'Alertas activas'
                    : 'Alerts on'
                  : isEs
                  ? 'Alertas navegador'
                  : 'Browser alerts'}
              </span>
            </button>

            <button
              type="button"
              disabled={checking}
              onClick={() => void handleRunManualCheck()}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/70 cursor-pointer whitespace-nowrap"
            >
              {checking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFD86A]" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              )}
              <span>
                {checking
                  ? isEs
                    ? 'Verificando...'
                    : 'Checking...'
                  : isEs
                  ? 'Verificar ahora'
                  : 'Check now'}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[#061A40]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#2B3D5E] dark:text-[#C9CCD0]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoWatch}
                disabled={savingSettings}
                onChange={(e) => void handleUpdateSettings({ autoWatch: e.target.checked })}
                className="rounded border-[#061A40]/30 accent-[#06489A]"
              />
              <span>{isEs ? 'Monitoreo automático del servidor' : 'Server auto-watch'}</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifyOnlyChanges}
                disabled={savingSettings}
                onChange={(e) => void handleUpdateSettings({ notifyOnlyChanges: e.target.checked })}
                className="rounded border-[#061A40]/30 accent-[#06489A]"
              />
              <span>{isEs ? 'Alertar solo si hay cambios' : 'Notify on changes only'}</span>
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span>{isEs ? 'Intervalo:' : 'Interval:'}</span>
              <select
                value={settings.intervalSec}
                disabled={savingSettings}
                onChange={(e) =>
                  void handleUpdateSettings({ intervalSec: Number(e.target.value) })
                }
                aria-label={isEs ? 'Intervalo de verificación' : 'Check interval'}
                className="px-2 py-1 rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#041330] font-mono-tabular text-xs text-[#061A40] dark:text-[#F7F4E8]"
              >
                {INTERVAL_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec < 60 ? `${sec}s` : `${sec / 60}m`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              {watchersCount} {isEs ? 'en vivo' : 'watching'}
            </span>
            {lastCheckedAt && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {isEs ? 'Última:' : 'Last:'} {new Date(lastCheckedAt).toLocaleTimeString()}
              </span>
            )}
            {nextCheckAt && settings.autoWatch && (
              <span>
                {isEs ? 'Próxima:' : 'Next:'} {new Date(nextCheckAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg px-4 py-3 border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Disponibilidad zona .cosmic' : '.cosmic Zone readiness'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#FFD86A]">
            {summary.readinessPct}%
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {summary.rootApexTotal} {isEs ? 'registros raíz (@)' : 'root (@) records'}
          </p>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'DoH público resuelto' : 'Live public DoH'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {summary.propagated}/{summary.total}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {summary.authoritativeOnly + summary.pendingDelegation}{' '}
            {isEs ? 'esperando raíz ICANN' : 'awaiting ICANN root'}
          </p>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Alertas sin leer' : 'Unread alerts'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
            {unreadCount}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {notifications.length} {isEs ? 'eventos totales' : 'total events'}
          </p>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Latencia media DoH' : 'Avg DoH latency'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {summary.avgLatencyMs} ms
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            Cloudflare · Google · 1.0.0.1
          </p>
        </div>
      </div>

      {/* Real-Time Notifications Feed */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Flujo de notificaciones en vivo'
                : 'Live notifications feed'}
            </h5>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'Sincronizado en tiempo real entre todas las pestañas abiertas.'
                : 'Synchronized in real time across all open tabs.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', es: 'Todas', en: 'All' },
                { id: 'unread', es: `Sin leer (${unreadCount})`, en: `Unread (${unreadCount})` },
                { id: 'root', es: 'Raíz (@)', en: 'Root (@)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={noteFilter === f.id}
                onClick={() => setNoteFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                  noteFilter === f.id
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {isEs ? f.es : f.en}
              </button>
            ))}

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEs ? 'Marcar leídas' : 'Mark all read'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>JSON</span>
            </button>

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearAllNotes()}
                aria-label={isEs ? 'Limpiar historial' : 'Clear history'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#536480] hover:text-red-500 hover:border-red-500/40 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEs ? 'Limpiar' : 'Clear'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10 max-h-[380px] overflow-y-auto">
          {filteredNotes.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'No hay notificaciones en esta vista. Pulsa «Verificar ahora» para ejecutar un sondeo DNS en vivo.'
                : 'No notifications in this view. Click "Check now" to run a live DNS probe.'}
            </div>
          ) : (
            filteredNotes.map((note) => (
              <article
                key={note.id}
                className={`px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  note.read ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {severityIcon(note.severity)}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                      <span className="font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                        {note.recordType}
                      </span>
                      <span>·</span>
                      <span>{new Date(note.createdAt).toLocaleTimeString()}</span>
                      {note.latencyMs > 0 && (
                        <>
                          <span>·</span>
                          <span>{note.latencyMs} ms</span>
                        </>
                      )}
                      {!note.read && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-[#06489A] dark:text-[#21A8F6]">
                            {isEs ? 'Nueva' : 'New'}
                          </span>
                        </>
                      )}
                    </div>
                    <h6 className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs ? note.titleEs : note.titleEn}
                    </h6>
                    <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] leading-relaxed">
                      {isEs ? note.messageEs : note.messageEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleRead(note)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {note.read
                        ? isEs
                          ? 'No leída'
                          : 'Unread'
                        : isEs
                        ? 'Leída'
                        : 'Read'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteNote(note.id)}
                    aria-label={isEs ? 'Eliminar notificación' : 'Delete notification'}
                    className="p-1.5 rounded-md text-[#536480] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Monitored DNS Records Status Table */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
            <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Estado por registro DNS (@ellohiwmuniversal.cosmic)'
                : 'Per-record DNS status (@ellohiwmuniversal.cosmic)'}
            </h5>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', es: 'Todos', en: 'All' },
                { id: 'root', es: 'Raíz (@)', en: 'Root (@)' },
                { id: 'propagated', es: 'DoH resueltos', en: 'DoH resolved' },
                { id: 'issues', es: 'Pendientes / Revisar', en: 'Pending / Review' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={recordFilter === f.id}
                onClick={() => setRecordFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                  recordFilter === f.id
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {isEs ? f.es : f.en}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-6 font-medium">{isEs ? 'Tipo' : 'Type'}</th>
                <th className="py-3 px-3 font-medium">Host / FQDN</th>
                <th className="py-3 px-3 font-medium">{isEs ? 'Valor esperado' : 'Expected value'}</th>
                <th className="py-3 px-3 font-medium">Resolvers DoH</th>
                <th className="py-3 px-3 font-medium">{isEs ? 'Latencia' : 'Latency'}</th>
                <th className="py-3 px-6 font-medium text-right">{isEs ? 'Estado' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-6 text-center text-[#536480] dark:text-[#C9CCD0]">
                    {isEs
                      ? 'Esperando el primer sondeo de registros DNS...'
                      : 'Waiting for initial DNS record probe...'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const badge = statusMeta(rec.status);
                  const okResolvers = rec.observations.filter((o) => o.ok).length;
                  return (
                    <tr key={`${rec.id}-${rec.type}`} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                      <td className="py-3 px-6 font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                        {rec.type}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                        <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          {rec.host === '@' ? '@' : rec.host}
                        </span>
                        <span className="block text-[11px] text-[#536480] dark:text-[#98A9C4]">
                          {rec.fqdn}
                        </span>
                      </td>
                      <td
                        className="py-3 px-3 font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0] max-w-[240px] truncate"
                        title={rec.expectedValue}
                      >
                        {rec.expectedValue}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[#536480] dark:text-[#C9CCD0]">
                        {rec.observations.length > 0
                          ? `${okResolvers}/${rec.observations.length} OK`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[#536480] dark:text-[#C9CCD0]">
                        {rec.latencyMs > 0 ? `${rec.latencyMs} ms` : '—'}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <span
                          title={isEs ? rec.detailEs : rec.detailEn}
                          className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Honest Scope Note */}
      <div className="rounded-xl p-4 surface-card flex items-start gap-2.5 text-xs text-[#536480] dark:text-[#C9CCD0]">
        <ShieldCheck className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          {isEs
            ? 'Transparencia de verificación: los destinos públicos de Microsoft Outlook (MX/SPF/Autodiscover) y el dominio raíz @ellohiwmuniversal.cosmic se consultan en vivo vía DNS-over-HTTPS (Cloudflare 1.1.1.1 / 1.0.0.1 y Google 8.8.8.8). Como .cosmic aún no es un TLD delegado en la raíz pública de ICANN, los resolvers públicos devuelven NXDOMAIN para el ápice hasta su delegación externa, mientras la sintaxis, TTL y firma DNSSEC interna permanecen monitoreados.'
            : 'Verification transparency: public Microsoft Outlook targets (MX/SPF/Autodiscover) and the root @ellohiwmuniversal.cosmic domain are probed live via DNS-over-HTTPS (Cloudflare 1.1.1.1 / 1.0.0.1 and Google 8.8.8.8). Because .cosmic is not yet delegated in the public ICANN root, public resolvers return NXDOMAIN for the apex until external delegation completes, while internal syntax, TTL, and DNSSEC anchor checks stay continuously monitored.'}
        </p>
      </div>
    </div>
  );
}
