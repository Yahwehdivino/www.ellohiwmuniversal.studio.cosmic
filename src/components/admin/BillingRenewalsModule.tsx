import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { WONDERA_COMMERCE_TAB_KEY } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';

interface PlatformSubscription {
  id: string;
  productEs: string;
  productEn: string;
  category: 'domain' | 'hosting' | 'email' | 'security' | 'marketing';
  linkedModule: AdminModuleId;
  cycleEs: string;
  cycleEn: string;
  renewalDate: string;
  annualUsd: number;
  autoRenew: boolean;
  status: 'active' | 'renewing-soon';
  targetUrl?: string;
}

interface DelegateAccessEntry {
  id: string;
  name: string;
  email: string;
  scope: 'products-domains' | 'dns-only' | 'billing-only' | 'full-admin';
  grantedAt: string;
}

const SUBS_KEY = 'ellohiwmcorporation_subscriptions_v1';
const WONDERA_SUB_SEED_KEY = 'ellohiwmcorporation_subs_wondera_v1';
const DELEGATES_KEY = 'ellohiwmcorporation_delegates_v1';

const DEFAULT_SUBSCRIPTIONS: PlatformSubscription[] = [
  {
    id: 'sub-domain',
    productEs: 'Dominio Institucional www.ellohiwmuniversal.cosmic + Protección WHOIS',
    productEn: 'Institutional Domain www.ellohiwmuniversal.cosmic + WHOIS Privacy',
    category: 'domain',
    linkedModule: 'domains',
    cycleEs: 'Anual (5 años reservados)',
    cycleEn: 'Annual (5-year term)',
    renewalDate: '2027-03-18',
    annualUsd: 48,
    autoRenew: true,
    status: 'active',
  },
  {
    id: 'sub-hosting',
    productEs: 'Hosting Cloud Multidivisional (Página Principal + Capa KAI + 5 Divisiones)',
    productEn: 'Multidivisional Cloud Hosting (Main Page + KAI Layer + 5 Divisions)',
    category: 'hosting',
    linkedModule: 'hosting',
    cycleEs: 'Anual · CDN Global incluido',
    cycleEn: 'Annual · Global CDN included',
    renewalDate: '2027-01-15',
    annualUsd: 360,
    autoRenew: true,
    status: 'renewing-soon',
  },
  {
    id: 'sub-ssl',
    productEs: 'Certificado SSL Wildcard (*.ellohiwmuniversal.cosmic) + Escudo WAF',
    productEn: 'Wildcard SSL Certificate (*.ellohiwmuniversal.cosmic) + WAF Shield',
    category: 'security',
    linkedModule: 'ssl-certificate',
    cycleEs: 'Anual · Renovación gestionada',
    cycleEn: 'Annual · Managed renewal',
    renewalDate: '2027-02-01',
    annualUsd: 180,
    autoRenew: true,
    status: 'renewing-soon',
  },
  {
    id: 'sub-email',
    productEs: 'Suite de Correo Profesional Corporativo (7 Buzones @ellohiwmuniversal.cosmic)',
    productEn: 'Corporate Professional Email Suite (7 Mailboxes @ellohiwmuniversal.cosmic)',
    category: 'email',
    linkedModule: 'email',
    cycleEs: 'Anual · 50 GB / 10 GB',
    cycleEn: 'Annual · 50 GB / 10 GB',
    renewalDate: '2027-04-10',
    annualUsd: 294,
    autoRenew: true,
    status: 'active',
  },
  {
    id: 'sub-seo',
    productEs: 'Suite de Marketing Digital, Sitemap y SEO Multidivisional',
    productEn: 'Digital Marketing, Sitemap & Multidivisional SEO Suite',
    category: 'marketing',
    linkedModule: 'marketing',
    cycleEs: 'Anual',
    cycleEn: 'Annual',
    renewalDate: '2027-06-01',
    annualUsd: 144,
    autoRenew: false,
    status: 'active',
  },
  {
    id: 'sub-wondera',
    productEs: 'Wondera AI Create · Plan Comercial y Cobro Recurrente',
    productEn: 'Wondera AI Create · Commercial & Recurring Billing Plan',
    category: 'domain',
    linkedModule: 'ellohiwmcorporation-commerce',
    cycleEs: 'Mensual ($49/mes · $588 USD/año)',
    cycleEn: 'Monthly ($49/mo · $588 USD/yr)',
    renewalDate: '2027-12-26',
    annualUsd: 588,
    autoRenew: true,
    status: 'active',
    targetUrl: 'https://www.wondera.ai/create',
  },
];

const DEFAULT_DELEGATES: DelegateAccessEntry[] = [
  {
    id: 'del-1',
    name: BRAND.ceoAndGeo,
    email: BRAND.bootstrappedAdminEmail,
    scope: 'full-admin',
    grantedAt: '2026-01-10',
  },
  {
    id: 'del-2',
    name: 'Equipo Técnico EssenceTech',
    email: 'essencetech@ellohiwmuniversal.cosmic',
    scope: 'products-domains',
    grantedAt: '2026-06-14',
  },
];

function loadSubscriptions(): PlatformSubscription[] {
  try {
    const raw = localStorage.getItem(SUBS_KEY);
    if (!raw) {
      localStorage.setItem(WONDERA_SUB_SEED_KEY, '1');
      return DEFAULT_SUBSCRIPTIONS;
    }
    const parsed = JSON.parse(raw) as PlatformSubscription[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SUBSCRIPTIONS;

    if (!localStorage.getItem(WONDERA_SUB_SEED_KEY)) {
      const wonderaSub = DEFAULT_SUBSCRIPTIONS.find((s) => s.id === 'sub-wondera');
      if (wonderaSub && !parsed.some((s) => s.id === 'sub-wondera')) {
        parsed.push(wonderaSub);
      }
      localStorage.setItem(WONDERA_SUB_SEED_KEY, '1');
    }
    return parsed;
  } catch {
    return DEFAULT_SUBSCRIPTIONS;
  }
}

function loadDelegates(): DelegateAccessEntry[] {
  try {
    const raw = localStorage.getItem(DELEGATES_KEY);
    if (!raw) return DEFAULT_DELEGATES;
    const parsed = JSON.parse(raw) as DelegateAccessEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_DELEGATES;
  } catch {
    return DEFAULT_DELEGATES;
  }
}

interface BillingRenewalsModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

export function BillingRenewalsModule({ onNavigateModule }: BillingRenewalsModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [activeTab, setActiveTab] = useState<'renewals' | 'delegates'>('renewals');
  const [subscriptions, setSubscriptions] = useState<PlatformSubscription[]>(() =>
    loadSubscriptions()
  );
  const [delegates, setDelegates] = useState<DelegateAccessEntry[]>(() => loadDelegates());
  const [filterMode, setFilterMode] = useState<'all' | 'renewing-soon' | 'auto-on'>('all');

  const [delegateName, setDelegateName] = useState('');
  const [delegateEmail, setDelegateEmail] = useState('');
  const [delegateScope, setDelegateScope] =
    useState<DelegateAccessEntry['scope']>('products-domains');
  const [delegateError, setDelegateError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SUBS_KEY, JSON.stringify(subscriptions));
    } catch {
      // Ignore storage quota errors
    }
  }, [subscriptions]);

  useEffect(() => {
    try {
      localStorage.setItem(DELEGATES_KEY, JSON.stringify(delegates));
    } catch {
      // Ignore storage quota errors
    }
  }, [delegates]);

  const filteredSubs = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (filterMode === 'renewing-soon') return sub.status === 'renewing-soon';
      if (filterMode === 'auto-on') return sub.autoRenew;
      return true;
    });
  }, [subscriptions, filterMode]);

  const annualTotal = subscriptions.reduce((acc, s) => acc + s.annualUsd, 0);
  const autoRenewCount = subscriptions.filter((s) => s.autoRenew).length;
  const renewingSoonCount = subscriptions.filter((s) => s.status === 'renewing-soon').length;

  const toggleAutoRenew = (id: string) => {
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, autoRenew: !s.autoRenew } : s))
    );
  };

  const exportCsvStatement = () => {
    const header = 'ID,Producto,Categoria,Renovacion,Anual_USD,AutoRenovar\n';
    const rows = subscriptions
      .map(
        (s) =>
          `"${s.id}","${(isEs ? s.productEs : s.productEn).replace(/"/g, '""')}","${s.category}","${
            s.renewalDate
          }",${s.annualUsd},${s.autoRenew ? 'ON' : 'OFF'}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ellohiwm_renovaciones_productos.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddDelegate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = delegateEmail.trim().toLowerCase();
    if (!delegateName.trim() || !cleanEmail.includes('@')) {
      setDelegateError(
        isEs
          ? 'Ingrese un nombre y un correo electrónico válido para el acceso delegado.'
          : 'Enter a valid name and email address for delegate access.'
      );
      return;
    }
    if (delegates.some((d) => d.email.toLowerCase() === cleanEmail)) {
      setDelegateError(
        isEs
          ? 'Ese correo ya cuenta con un permiso delegado.'
          : 'That email already has a delegate permission.'
      );
      return;
    }

    const next: DelegateAccessEntry = {
      id: `del-${Date.now()}`,
      name: delegateName.trim(),
      email: cleanEmail,
      scope: delegateScope,
      grantedAt: new Date().toISOString().slice(0, 10),
    };
    setDelegates((prev) => [...prev, next]);
    setDelegateName('');
    setDelegateEmail('');
    setDelegateError(null);
  };

  const revokeDelegate = (id: string) => {
    setDelegates((prev) => prev.filter((d) => d.id !== id));
  };

  const scopeLabel = (scope: DelegateAccessEntry['scope']) => {
    switch (scope) {
      case 'full-admin':
        return isEs ? 'Control total (Productos y Facturación)' : 'Full Access (Products & Billing)';
      case 'products-domains':
        return isEs ? 'Productos, Dominios y Hosting' : 'Products, Domains & Hosting';
      case 'dns-only':
        return isEs ? 'Solo Zona DNS y SSL' : 'DNS Zone & SSL Only';
      case 'billing-only':
        return isEs ? 'Solo Facturación y Renovaciones' : 'Billing & Renewals Only';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Renovaciones, Facturación y Accesos Delegados · Registro Interno'
              : 'Renewals, Billing & Delegate Access · Internal Ledger'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Suscripciones de Infraestructura y Delegación de Cuenta'
              : 'Infrastructure Subscriptions & Account Delegation'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Supervise el ciclo de renovación de todos los módulos web de ELLOHIWM® y gestione accesos delegados para técnicos y administradores autorizados.'
              : 'Monitor renewal schedules across all ELLOHIWM® web infrastructure products and govern delegate permissions for authorized technicians and administrators.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateModule('ellohiwmcorporation-commerce')}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <CreditCard className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Abrir EllohiwmCorporation Commerce' : 'Open EllohiwmCorporation Commerce'}</span>
          </button>
          <button
            type="button"
            onClick={exportCsvStatement}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar resumen CSV' : 'Export CSV ledger'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('users')}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Directorio de Usuarios' : 'Users Directory'}</span>
          </button>
        </div>
      </section>

      {/* Transparent Local Prototype Notice */}
      <div className="rounded-lg px-4 py-3 border border-[#06489A]/25 dark:border-[#21A8F6]/25 bg-[#06489A]/6 dark:bg-[#06489A]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Registro administrativo local de demostración: las preferencias de renovación y delegación se guardan en el navegador para la planificación interna. No procesa cobros bancarios ni conecta con pasarelas externas.'
            : 'Local administrative planning ledger: renewal preferences and delegate permissions are saved locally in your browser. No external billing gateway or live payment charges are executed.'}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Presupuesto anual estimado' : 'Estimated annual budget'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            ${annualTotal.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Renovación automática' : 'Auto-renew active'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {autoRenewCount}/{subscriptions.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Próximos a renovar' : 'Renewing soon'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {renewingSoonCount}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Accesos delegados' : 'Active delegates'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {delegates.length}
          </p>
        </div>
      </div>

      {/* Section Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('renewals')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
              activeTab === 'renewals'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Renovaciones y Productos' : 'Renewals & Products'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('delegates')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
              activeTab === 'delegates'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Accesos Delegados' : 'Delegate Access'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setSubscriptions(DEFAULT_SUBSCRIPTIONS);
            setDelegates(DEFAULT_DELEGATES);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-xs text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isEs ? 'Restablecer' : 'Reset'}</span>
        </button>
      </div>

      {activeTab === 'renewals' ? (
        <section className="rounded-xl surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Productos Activos de la Plataforma' : 'Active Platform Products'}
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'renewing-soon', 'auto-on'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                    filterMode === mode
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                  }`}
                >
                  {mode === 'all'
                    ? isEs
                      ? 'Todos'
                      : 'All'
                    : mode === 'renewing-soon'
                    ? isEs
                      ? 'Próximos'
                      : 'Renewing soon'
                    : isEs
                    ? 'Auto-renovar ON'
                    : 'Auto-renew ON'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                  <th className="py-3 px-6 font-medium">{isEs ? 'Producto / Servicio' : 'Product / Service'}</th>
                  <th className="py-3 px-4 font-medium">{isEs ? 'Fecha de renovación' : 'Renewal date'}</th>
                  <th className="py-3 px-4 font-medium text-right">{isEs ? 'Estimado anual' : 'Annual est.'}</th>
                  <th className="py-3 px-4 font-medium text-center">{isEs ? 'Auto-renovar' : 'Auto-renew'}</th>
                  <th className="py-3 px-6 font-medium text-right">{isEs ? 'Módulo' : 'Module'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                {filteredSubs.map((sub) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                  >
                    <td className="py-3.5 px-6">
                      <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {isEs ? sub.productEs : sub.productEn}
                      </p>
                      <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? sub.cycleEs : sub.cycleEn}
                      </p>
                      {sub.targetUrl && (
                        <a
                          href={sub.targetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block font-mono-tabular text-[11px] text-[#06489A] dark:text-[#21A8F6] hover:underline mt-0.5"
                        >
                          {sub.targetUrl}
                        </a>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                      {sub.renewalDate}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-xs font-semibold text-right text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                      ${sub.annualUsd.toLocaleString('en-US')} USD
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleAutoRenew(sub.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                          sub.autoRenew
                            ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                            : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{sub.autoRenew ? 'ON' : 'OFF'}</span>
                      </button>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (sub.id === 'sub-wondera') {
                            try {
                              sessionStorage.setItem(WONDERA_COMMERCE_TAB_KEY, 'credits');
                            } catch {
                              // Ignore storage restrictions
                            }
                          }
                          onNavigateModule(sub.linkedModule);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                      >
                        <span>
                          {sub.id === 'sub-wondera'
                            ? isEs
                              ? 'Cobrar Créditos'
                              : 'Bill Credits'
                            : isEs
                              ? 'Administrar'
                              : 'Manage'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Invite Delegate Form */}
          <form
            onSubmit={handleAddDelegate}
            className="rounded-xl p-6 surface-card space-y-4"
          >
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Otorgar Acceso Delegado (Sin compartir contraseñas)'
                : 'Grant Delegate Access (Without sharing passwords)'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Nombre o equipo' : 'Name or team'}
                </label>
                <input
                  type="text"
                  value={delegateName}
                  onChange={(e) => setDelegateName(e.target.value)}
                  placeholder={isEs ? 'Ej. Especialista DNS' : 'e.g. DNS Specialist'}
                  className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Correo autorizado' : 'Authorized email'}
                </label>
                <input
                  type="email"
                  value={delegateEmail}
                  onChange={(e) => setDelegateEmail(e.target.value)}
                  placeholder="tecnico@ellohiwmuniversal.cosmic"
                  className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Nivel de acceso' : 'Access scope'}
                </label>
                <select
                  value={delegateScope}
                  onChange={(e) =>
                    setDelegateScope(e.target.value as DelegateAccessEntry['scope'])
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                >
                  <option value="products-domains">{scopeLabel('products-domains')}</option>
                  <option value="dns-only">{scopeLabel('dns-only')}</option>
                  <option value="billing-only">{scopeLabel('billing-only')}</option>
                  <option value="full-admin">{scopeLabel('full-admin')}</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Agregar delegado' : 'Add delegate'}</span>
              </button>
            </div>
            {delegateError && (
              <p className="text-xs text-red-600 dark:text-red-400">{delegateError}</p>
            )}
          </form>

          {/* Delegates List */}
          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {delegates.map((del) => (
                <div
                  key={del.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {del.name}
                    </p>
                    <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                      {del.email} · {scopeLabel(del.scope)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                      {del.grantedAt}
                    </span>
                    {del.id !== 'del-1' && (
                      <button
                        type="button"
                        onClick={() => revokeDelegate(del.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isEs ? 'Revocar' : 'Revoke'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
