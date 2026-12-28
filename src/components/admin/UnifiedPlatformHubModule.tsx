import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Boxes,
  Code2,
  CreditCard,
  Globe,
  Landmark,
  Layers,
  Mail,
  Network,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import {
  PlatformProvider,
  UNIFIED_SERVICE_CATALOG,
  WONDERA_COMMERCE_TAB_KEY,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';
import { AdminModuleId } from '../../types';

interface UnifiedPlatformHubModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

const ARCHITECTURE_FLOW = [
  {
    step: '01',
    providerEs: 'EllohiwmCorporation · Identidad',
    providerEn: 'EllohiwmCorporation · Identity',
    titleEs: 'Dominios y Zona DNS',
    titleEn: 'Domains & DNS Zone',
    detailEs: 'Enruta .cosmic, subdominios divisionales y registros TXT de verificación.',
    detailEn: 'Routes .cosmic, divisional subdomains, and payment verification TXT records.',
    module: 'domains' as AdminModuleId,
  },
  {
    step: '02',
    providerEs: 'EllohiwmCorporation · Seguridad',
    providerEn: 'EllohiwmCorporation · Security',
    titleEs: 'Hosting Cloud y TLS 1.3',
    titleEn: 'Cloud Hosting & TLS 1.3',
    detailEs: 'Protege los entornos web y los endpoints de webhooks con SSL Wildcard.',
    detailEn: 'Protects web properties and webhook endpoints with Wildcard SSL.',
    module: 'ssl-certificate' as AdminModuleId,
  },
  {
    step: '03',
    providerEs: 'EllohiwmCorporation · Comercio',
    providerEn: 'EllohiwmCorporation · Commerce',
    titleEs: 'Catálogo, Checkout y MRR',
    titleEn: 'Catalog, Checkout & MRR',
    detailEs: 'Unifica productos de ELLOHIWM y renovaciones web en enlaces y facturas.',
    detailEn: 'Unifies ELLOHIWM offerings and web renewals into links and invoices.',
    module: 'ellohiwmcorporation-commerce' as AdminModuleId,
  },
  {
    step: '04',
    providerEs: 'EllohiwmCorporation · Tesorería',
    providerEn: 'EllohiwmCorporation · Treasury',
    titleEs: 'Pagos, Balances y Radar',
    titleEn: 'Payments, Balances & Radar',
    detailEs: 'Controla cargos, reembolsos, reglas 3DS/CVC y transferencias programadas.',
    detailEn: 'Tracks charges, refunds, 3DS/CVC risk rules, and scheduled payouts.',
    module: 'ellohiwmcorporation-payments' as AdminModuleId,
  },
  {
    step: '05',
    providerEs: 'Puente · API',
    providerEn: 'Bridge · API',
    titleEs: 'Webhooks y Código Unificado',
    titleEn: 'Webhooks & Unified Code',
    detailEs: 'Sincroniza eventos payment_intent/invoice con aprovisionamiento DNS y hosting.',
    detailEn: 'Syncs payment_intent/invoice events with DNS and hosting provisioning.',
    module: 'ellohiwmcorporation-developers' as AdminModuleId,
  },
];

export function UnifiedPlatformHubModule({
  onNavigateModule,
}: UnifiedPlatformHubModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const { state, resetAll } = useUnifiedPlatform();

  const [providerFilter, setProviderFilter] = useState<'all' | PlatformProvider>('all');
  const [query, setQuery] = useState('');

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return UNIFIED_SERVICE_CATALOG.filter((item) => {
      if (providerFilter !== 'all' && item.provider !== providerFilter) return false;
      if (!q) return true;
      const haystack = [
        item.titleEs,
        item.titleEn,
        item.categoryEs,
        item.categoryEn,
        item.summaryEs,
        item.summaryEn,
        item.capabilitiesEs.join(' '),
        item.capabilitiesEn.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [providerFilter, query]);

  const grossVolume = useMemo(
    () =>
      state.transactions
        .filter((t) => t.status === 'succeeded' || t.status === 'pending')
        .reduce((acc, t) => acc + t.amountUsd, 0),
    [state.transactions]
  );

  const mrr = useMemo(
    () =>
      state.subscriptions
        .filter((s) => s.status === 'active')
        .reduce((acc, s) => acc + (s.interval === 'month' ? s.amountUsd : s.amountUsd / 12), 0),
    [state.subscriptions]
  );

  const webCount = UNIFIED_SERVICE_CATALOG.filter((s) => s.provider === 'ellohiwmcorporation_web').length;
  const payCount = UNIFIED_SERVICE_CATALOG.filter((s) => s.provider === 'ellohiwmcorporation_pay').length;

  const providerLabel = (p: PlatformProvider) => {
    if (p === 'ellohiwmcorporation_web') return isEs ? 'EllohiwmCorporation · Infraestructura' : 'EllohiwmCorporation · Infrastructure';
    if (p === 'ellohiwmcorporation_pay') return isEs ? 'EllohiwmCorporation · Pagos y API' : 'EllohiwmCorporation · Payments & API';
    return isEs ? 'Puente Unificado' : 'Unified Bridge';
  };

  const renderIcon = (module: AdminModuleId) => {
    switch (module) {
      case 'domains':
        return <Boxes className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
      case 'hosting':
        return <Server className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
      case 'email':
        return <Mail className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
      case 'dns-records':
        return <Network className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
      case 'ssl-certificate':
        return <ShieldCheck className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D]" aria-hidden="true" />;
      case 'ellohiwmcorporation-payments':
        return <Wallet className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />;
      case 'ellohiwmcorporation-financial-connections':
        return <Landmark className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />;
      case 'ellohiwmcorporation-commerce':
        return <ShoppingBag className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />;
      case 'ellohiwmcorporation-developers':
        return <Code2 className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />;
      case 'billing':
        return <CreditCard className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
      default:
        return <Globe className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Unified Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? `Plataforma EllohiwmCorporation · ${BRAND.officialDomain}`
              : `EllohiwmCorporation Platform · ${BRAND.officialDomain}`}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Unificación de Infraestructura Web, Comercio y Pagos'
              : 'Unified Web Infrastructure, Commerce & Payments'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Reúne en una sola consola administrativa la estructura de dominios, hosting, correo, DNS, SSL y SEO de EllohiwmCorporation junto con pagos, balances, suscripciones, facturas, enlaces de checkout, radar antifraude y webhooks.'
              : 'Brings EllohiwmCorporation’s domain, hosting, email, DNS, SSL, and SEO console together with payments, balances, subscriptions, invoicing, checkout links, fraud radar, and webhook workbench in one workspace.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-payments')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
          >
            <Wallet className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Abrir Pagos' : 'Open Payments'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-developers')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap"
          >
            <Code2 className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Integraciones y webhooks' : 'Integrations & webhooks'}</span>
          </button>
        </div>
      </section>

      {/* Independent Company Domain & Separated Surface Disclosure */}
      <div className="rounded-lg px-4 py-3 border border-[#487A35]/35 bg-[#487A35]/8 dark:bg-[#487A35]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? `Arquitectura 100% Independiente sobre ${BRAND.officialDomain}: los pagos, facturas, créditos, enlaces /pay/:slug y webhooks operan mediante procedimientos propios en servidor sin dependencia externa, manteniendo separada la Información de la Página Web (/sitio) de la Administración del Sistema (/admin).`
            : `100% Independent Architecture on ${BRAND.officialDomain}: payments, invoices, credits, /pay/:slug links, and webhooks run through proprietary server procedures with zero external gateway dependency, keeping Public Website Info (/sitio) strictly separated from System Administration (/admin).`}
        </span>
      </div>

      {/* Combined KPI Strip */}
      <section aria-label={isEs ? 'Indicadores unificados' : 'Unified metrics'}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-payments')}
            className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24] transition-corporate cursor-pointer space-y-1.5"
          >
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs ? 'Volumen bruto registrado' : 'Recorded gross volume'}
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              ${grossVolume.toLocaleString('en-US')}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-commerce')}
            className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24] transition-corporate cursor-pointer space-y-1.5"
          >
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs ? 'MRR recurrente estimado' : 'Estimated monthly MRR'}
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              ${Math.round(mrr).toLocaleString('en-US')}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('domains')}
            className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24] transition-corporate cursor-pointer space-y-1.5"
          >
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs ? 'Servicios Web activos' : 'Web modules'}
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
              {webCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-developers')}
            className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24] transition-corporate cursor-pointer space-y-1.5"
          >
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs ? 'Módulos Pagos · Eventos' : 'Payments modules · Events'}
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
              {payCount} · {state.webhookEvents.length}
            </p>
          </button>
        </div>
      </section>

      {/* End-to-End Platform Architecture Flow */}
      <section className="rounded-xl surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Flujo de Arquitectura Integrada (EllohiwmCorporation)'
                : 'Integrated Architecture Flow (EllohiwmCorporation)'}
            </h4>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'Seleccione cualquier etapa para abrir su consola operativa correspondiente.'
                : 'Select any stage to open its operational module.'}
            </p>
          </div>
          <Layers className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {ARCHITECTURE_FLOW.map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => onNavigateModule(item.module)}
              className="text-left p-4 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/16 hover:border-[#D99A24] bg-white/70 dark:bg-[#041330]/70 transition-corporate cursor-pointer flex flex-col justify-between gap-3 min-h-[130px]"
            >
              <div className="space-y-1.5">
                <p className="font-mono-tabular text-[11px] text-[#8A5510] dark:text-[#FFD86A]">
                  {item.step} · {isEs ? item.providerEs : item.providerEn}
                </p>
                <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? item.titleEs : item.titleEn}
                </p>
                <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                  {isEs ? item.detailEs : item.detailEn}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#06489A] dark:text-[#21A8F6]">
                <span>{isEs ? 'Abrir' : 'Open'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Unified Service Matrix with Search & Filter */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-5 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? `Catálogo Unificado de Servicios (${UNIFIED_SERVICE_CATALOG.length} Módulos Operativos)`
                  : `Unified Services Catalog (${UNIFIED_SERVICE_CATALOG.length} Operational Modules)`}
              </h4>
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs
                  ? `${filteredServices.length} de ${UNIFIED_SERVICE_CATALOG.length} servicios mostrados`
                  : `${filteredServices.length} of ${UNIFIED_SERVICE_CATALOG.length} services displayed`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setProviderFilter('all');
                resetAll();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEs ? 'Vaciar base local' : 'Clear local database'}</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={isEs ? 'Buscar servicios unificados' : 'Search unified services'}
                placeholder={
                  isEs
                    ? 'Buscar dominio, DNS, checkout, facturas, webhooks...'
                    : 'Search domain, DNS, checkout, invoices, webhooks...'
                }
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={isEs ? 'Filtrar por plataforma' : 'Filter by platform'}
            >
              {(
                [
                  { id: 'all', es: 'Todos', en: 'All' },
                  { id: 'ellohiwmcorporation_web', es: 'EllohiwmCorporation Web', en: 'EllohiwmCorporation Web' },
                  { id: 'ellohiwmcorporation_pay', es: 'EllohiwmCorporation Pagos', en: 'EllohiwmCorporation Payments' },
                  { id: 'bridge', es: 'Puente', en: 'Bridge' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={providerFilter === tab.id}
                  onClick={() => setProviderFilter(tab.id)}
                  className={`px-3.5 py-2 min-h-[44px] rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
                    providerFilter === tab.id
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                  }`}
                >
                  {isEs ? tab.es : tab.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12">
          {filteredServices.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'No hay servicios que coincidan con su búsqueda.'
                : 'No services match your search.'}
            </div>
          ) : (
            filteredServices.map((item) => (
              <div
                key={item.id}
                className="px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#061A40]/3 dark:hover:bg-white/3 transition-corporate"
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#536480] dark:text-[#98A9C4]">
                    {renderIcon(item.linkedModule)}
                    <span className="font-mono-tabular font-medium text-[#8A5510] dark:text-[#FFD86A]">
                      {providerLabel(item.provider)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{isEs ? item.categoryEs : item.categoryEn}</span>
                  </div>
                  <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {isEs ? item.titleEs : item.titleEn}
                  </h5>
                  <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0]">
                    {isEs ? item.summaryEs : item.summaryEn}
                  </p>
                  <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                    {(isEs ? item.capabilitiesEs : item.capabilitiesEn).join(' · ')}
                  </p>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.id === 'ec-pay-credits') {
                        try {
                          sessionStorage.setItem(WONDERA_COMMERCE_TAB_KEY, 'credits');
                        } catch {
                          // Ignore storage restrictions
                        }
                      }
                      onNavigateModule(item.linkedModule);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#06489A] dark:text-[#21A8F6] transition-corporate cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {item.id === 'ec-pay-credits'
                        ? isEs
                          ? 'Cobrar créditos'
                          : 'Bill credits'
                        : isEs
                          ? 'Administrar módulo'
                          : 'Manage module'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
