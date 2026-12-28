import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Layers,
  Play,
  Search,
  ShieldAlert,
  Webhook,
} from 'lucide-react';
import {
  API_ENDPOINT_DOCS,
  ApiEndpointDoc,
  buildFullDocumentationMarkdown,
} from '../../config/systemDocumentation';
import {
  INTEGRATION_MODULES,
  PlatformProvider,
  UnifiedWebhookEvent,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';

type DevTab = 'integrations' | 'docs' | 'webhooks' | 'keys';

const API_GROUPS: { id: 'all' | ApiEndpointDoc['group']; es: string; en: string }[] = [
  { id: 'all', es: 'Todos', en: 'All' },
  { id: 'independent-pay', es: 'Pagos & Checkout', en: 'Payments & Checkout' },
  { id: 'financial-connections', es: 'Tesorería Bancaria', en: 'Banking' },
  { id: 'credits-billing', es: 'Créditos Wondera', en: 'Wondera Credits' },
  { id: 'cosmic-dns', es: 'Dominio .cosmic & DNS', en: '.cosmic & DNS' },
  { id: 'public-web', es: 'Web Pública', en: 'Public Web' },
  { id: 'webhooks-health', es: 'Webhooks & Salud', en: 'Webhooks & Health' },
];

const KEY_TEMPLATES = [
  {
    name: 'ELLOHIWMCORPORATION_PUBLISHABLE_KEY',
    scope: 'Client / Vite (VITE_ELLOHIWMCORPORATION_PUBLISHABLE_KEY)',
    provider: 'ellohiwmcorporation_pay' as PlatformProvider,
  },
  {
    name: 'ELLOHIWMCORPORATION_SECRET_KEY',
    scope: 'Server-only (.env)',
    provider: 'ellohiwmcorporation_pay' as PlatformProvider,
  },
  {
    name: 'ELLOHIWMCORPORATION_WEBHOOK_SECRET',
    scope: 'Server-only (.env)',
    provider: 'ellohiwmcorporation_pay' as PlatformProvider,
  },
  {
    name: 'ELLOHIWMCORPORATION_DNS_API_KEY',
    scope: 'Server-only (.env)',
    provider: 'ellohiwmcorporation_web' as PlatformProvider,
  },
  {
    name: 'ELLOHIWMCORPORATION_DNS_API_SECRET',
    scope: 'Server-only (.env)',
    provider: 'ellohiwmcorporation_web' as PlatformProvider,
  },
];

export function EllohiwmDevelopersModule() {
  const { language } = useApp();
  const isEs = language === 'es';
  const { state, updateState } = useUnifiedPlatform();

  const [tab, setTab] = useState<DevTab>('integrations');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    state.webhookEvents[0]?.id || null
  );

  const activeEvent =
    state.webhookEvents.find((e) => e.id === selectedEventId) || state.webhookEvents[0] || null;

  const [dispatching, setDispatching] = useState(false);
  const [apiSearch, setApiSearch] = useState('');
  const [apiGroup, setApiGroup] = useState<'all' | ApiEndpointDoc['group']>('all');
  const [copiedEndpointId, setCopiedEndpointId] = useState<string | null>(null);

  const filteredEndpoints = useMemo(() => {
    const q = apiSearch.trim().toLowerCase();
    return API_ENDPOINT_DOCS.filter((ep) => {
      const matchesGroup = apiGroup === 'all' || ep.group === apiGroup;
      if (!matchesGroup) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q) ||
        ep.summaryEs.toLowerCase().includes(q) ||
        ep.summaryEn.toLowerCase().includes(q)
      );
    });
  }, [apiSearch, apiGroup]);

  const handleCopyCurl = async (ep: ApiEndpointDoc) => {
    const baseUrl = 'https://www.ellohiwmuniversal.studio.cosmic';
    const cmd =
      ep.method === 'GET'
        ? `curl -sS "${baseUrl}${ep.path}"`
        : `curl -sS -X ${ep.method} "${baseUrl}${ep.path}" \\\n  -H "Content-Type: application/json" \\\n  -d '${ep.requestExample || '{}'}'`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedEndpointId(ep.id);
      window.setTimeout(
        () => setCopiedEndpointId((prev) => (prev === ep.id ? null : prev)),
        2000
      );
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadDocs = () => {
    const md = buildFullDocumentationMarkdown(language);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isEs
      ? 'DOCUMENTACION_API_ELLOHIWM.md'
      : 'ELLOHIWM_API_DOCUMENTATION.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSimulateEvent = async (provider: 'ellohiwmcorporation_pay' | 'ellohiwmcorporation_web') => {
    setDispatching(true);
    try {
      const res = await fetch('/api/ellohiwm-pay/webhooks/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          type:
            provider === 'ellohiwmcorporation_pay'
              ? 'checkout.session.completed'
              : 'hosting.cache.purged',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        event?: UnifiedWebhookEvent;
      };
      if (res.ok && data.ok && data.event) {
        updateState((prev) => ({
          ...prev,
          webhookEvents: [data.event!, ...prev.webhookEvents],
        }));
        setSelectedEventId(data.event.id);
        setTab('webhooks');
      }
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Centro de Integraciones · EllohiwmCorporation'
              : 'Integration Center · EllohiwmCorporation'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Servicios Integrados, Webhooks y Configuración'
              : 'Integrated Services, Webhooks & Configuration'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Supervise los módulos activos en el servidor que conectan la gestión de dominios/DNS de EllohiwmCorporation con Checkout, suscripciones y webhooks, sin exponer código fuente ni credenciales en la interfaz.'
              : 'Monitor active server modules connecting EllohiwmCorporation domain/DNS management with Checkout, subscriptions, and webhooks without exposing source code or credentials in the interface.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={dispatching}
            onClick={() => void handleSimulateEvent('ellohiwmcorporation_pay')}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg bg-[#06489A] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Firmar y despachar Webhook Pagos' : 'Sign & dispatch Payments Webhook'}</span>
          </button>
          <button
            type="button"
            disabled={dispatching}
            onClick={() => void handleSimulateEvent('ellohiwmcorporation_web')}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] disabled:opacity-50 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
            <span>{isEs ? 'Firmar y despachar Webhook Web' : 'Sign & dispatch Web Webhook'}</span>
          </button>
        </div>
      </section>

      <div className="rounded-lg px-4 py-3 border border-[#06489A]/25 dark:border-[#21A8F6]/25 bg-[#06489A]/6 dark:bg-[#06489A]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Por seguridad, nunca ingrese claves secretas reales en el navegador. La lógica de integración reside directamente en los archivos del servidor y lee sus credenciales desde variables de entorno.'
            : 'For security, never paste real secret keys into the browser. Integration logic lives directly in server modules and reads credentials from environment variables.'}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {(
          [
            { id: 'integrations', icon: Layers, es: 'Módulos integrados', en: 'Integrated modules' },
            { id: 'docs', icon: BookOpen, es: `Documentación API (${API_ENDPOINT_DOCS.length})`, en: `API Documentation (${API_ENDPOINT_DOCS.length})` },
            { id: 'webhooks', icon: Webhook, es: 'Webhooks y Eventos', en: 'Webhooks & Events' },
            { id: 'keys', icon: KeyRound, es: 'Variables requeridas', en: 'Required variables' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                  : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEs ? item.es : item.en}</span>
            </button>
          );
        })}
      </div>

      {tab === 'integrations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {INTEGRATION_MODULES.map((mod) => (
            <article key={mod.id} className="rounded-xl p-5 surface-card flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {isEs ? mod.titleEs : mod.titleEn}
                  </h4>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5420] dark:text-[#86C46D] shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEs ? mod.statusEs : mod.statusEn}</span>
                  </span>
                </div>
                <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                  {isEs ? mod.descriptionEs : mod.descriptionEn}
                </p>
              </div>
              <div className="pt-3 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Ubicación del módulo' : 'Module location'}
                </span>
                <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A] truncate">
                  {mod.fileName}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'docs' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536480] dark:text-[#C9CCD0]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={apiSearch}
                onChange={(e) => setApiSearch(e.target.value)}
                placeholder={
                  isEs
                    ? 'Filtrar endpoint (/api/ellohiwm-pay, /api/fc, /api/public...)'
                    : 'Filter endpoint (/api/ellohiwm-pay, /api/fc, /api/public...)'
                }
                aria-label={isEs ? 'Buscar endpoint API' : 'Search API endpoint'}
                className="w-full rounded-lg pl-10 pr-3.5 py-2 text-sm bg-[#FCFBF6] dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-[#C9CCD0]/22 focus:border-[#0874D5] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadDocs}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Descargar Manual Completo (.md)' : 'Download Full Manual (.md)'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {API_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setApiGroup(g.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                  apiGroup === g.id
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/14 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                }`}
              >
                {isEs ? g.es : g.en}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredEndpoints.map((ep) => (
              <article
                key={ep.id}
                className="rounded-xl p-5 surface-card space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={`font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded border ${
                        ep.method === 'GET'
                          ? 'bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D] border-[#487A35]/35'
                          : ep.method === 'PATCH'
                            ? 'bg-[#D99A24]/14 text-[#8A5510] dark:text-[#FFD86A] border-[#D99A24]/40'
                            : 'bg-[#06489A]/12 text-[#06489A] dark:text-[#21A8F6] border-[#06489A]/35'
                      }`}
                    >
                      {ep.method}
                    </span>
                    <code className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] break-all">
                      {ep.path}
                    </code>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded border border-[#061A40]/14 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]">
                      {ep.surface}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyCurl(ep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#061A40]/16 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer shrink-0 self-start md:self-auto"
                  >
                    {copiedEndpointId === ep.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                        <span>{isEs ? 'cURL copiado' : 'cURL copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" />
                        <span>{isEs ? 'Copiar cURL' : 'Copy cURL'}</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] leading-relaxed">
                  {isEs ? ep.summaryEs : ep.summaryEn}
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                  {ep.requestExample && (
                    <div className="rounded-lg p-3 bg-[#041330] text-[#E6ECF5] border border-[#D99A24]/25">
                      <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#FFD86A] mb-1">
                        {isEs ? 'Ejemplo de cuerpo JSON' : 'JSON Request Payload'}
                      </p>
                      <code className="font-mono-tabular text-[11px] break-all">
                        {ep.requestExample}
                      </code>
                    </div>
                  )}
                  <div className="rounded-lg p-3 bg-[#EFECE0]/70 dark:bg-[#041330]/70 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
                    <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A] mb-1">
                      {isEs ? 'Respuesta del servidor' : 'Server Response'}
                    </p>
                    <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
                      {isEs ? ep.responseSummaryEs : ep.responseSummaryEn}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'webhooks' && (
        <div className="space-y-6">
          {/* Endpoints */}
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Endpoints registrados' : 'Registered endpoints'}
              </h4>
            </div>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.webhookEndpoints.map((ep) => (
                <div key={ep.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] break-all">
                      {ep.url}
                    </p>
                    <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                      {ep.provider.toUpperCase()} · {ep.events.join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={ep.enabled}
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        webhookEndpoints: prev.webhookEndpoints.map((item) =>
                          item.id === ep.id ? { ...item, enabled: !item.enabled } : item
                        ),
                      }))
                    }
                    className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer shrink-0 ${
                      ep.enabled
                        ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                        : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {ep.enabled ? (isEs ? 'Activo' : 'Enabled') : isEs ? 'Pausado' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Event Stream + Structured Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 rounded-xl surface-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Registro unificado de eventos' : 'Unified event log'}
                </h4>
              </div>
              <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10 max-h-[360px] overflow-y-auto">
                {state.webhookEvents.length === 0 ? (
                  <p className="px-6 py-8 text-xs text-[#536480] dark:text-[#98A9C4]">
                    {isEs
                      ? 'No hay eventos registrados aún. Use los botones superiores para generar una prueba.'
                      : 'No events recorded yet. Use the buttons above to generate a test event.'}
                  </p>
                ) : (
                  state.webhookEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEventId(ev.id)}
                      className={`w-full text-left px-6 py-3.5 transition-corporate cursor-pointer space-y-0.5 ${
                        activeEvent?.id === ev.id
                          ? 'bg-[#06489A]/10 dark:bg-[#06489A]/35'
                          : 'hover:bg-[#061A40]/4 dark:hover:bg-white/4'
                      }`}
                    >
                      <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#FFD86A]">
                        {ev.type} · HTTP {ev.httpStatus}
                      </p>
                      <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">{ev.summary}</p>
                      <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                        {ev.provider.toUpperCase()} · {ev.createdAt}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="lg:col-span-6 rounded-xl surface-card overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Detalle del evento seleccionado' : 'Selected event details'}
                </h4>
              </div>
              {activeEvent ? (
                <dl className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10 text-xs">
                  <div className="px-6 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Identificador' : 'Event ID'}</dt>
                    <dd className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {activeEvent.id}
                    </dd>
                  </div>
                  <div className="px-6 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Tipo' : 'Type'}</dt>
                    <dd className="font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                      {activeEvent.type}
                    </dd>
                  </div>
                  <div className="px-6 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Servicio' : 'Provider'}</dt>
                    <dd className="text-[#061A40] dark:text-[#F7F4E8]">
                      {activeEvent.provider.toUpperCase()}
                    </dd>
                  </div>
                  <div className="px-6 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Respuesta HTTP' : 'HTTP Status'}</dt>
                    <dd className="font-mono-tabular font-semibold text-[#2E5420] dark:text-[#86C46D]">
                      {activeEvent.httpStatus}
                    </dd>
                  </div>
                  <div className="px-6 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Fecha' : 'Timestamp'}</dt>
                    <dd className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
                      {activeEvent.createdAt}
                    </dd>
                  </div>
                  <div className="px-6 py-3 space-y-1">
                    <dt className="text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Resumen' : 'Summary'}</dt>
                    <dd className="text-[#061A40] dark:text-[#F7F4E8]">{activeEvent.summary}</dd>
                  </div>
                </dl>
              ) : (
                <p className="px-6 py-8 text-xs text-[#536480] dark:text-[#98A9C4]">
                  {isEs
                    ? 'Seleccione un evento para consultar su resumen.'
                    : 'Select an event to inspect its summary.'}
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'keys' && (
        <section className="rounded-xl surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Variables de entorno requeridas en servidor'
                : 'Required server environment variables'}
            </h4>
          </div>
          <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
            {KEY_TEMPLATES.map((k) => (
              <div key={k.name} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#FFD86A]">
                    {k.name}
                  </p>
                  <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                    {k.provider.toUpperCase()} · {k.scope}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#536480] dark:text-[#C9CCD0] shrink-0">
                  {isEs ? 'Configurar en entorno privado' : 'Configure in private environment'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
