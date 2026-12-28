import {
  Boxes,
  Code2,
  CreditCard,
  FilePlus2,
  FolderPlus,
  Globe,
  HeartPulse,
  ImagePlus,
  Landmark,
  Layers,
  LayoutGrid,
  Mail,
  Megaphone,
  Network,
  Server,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wallet,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  AdminModuleId,
  CorporateDocument,
  CorporateProject,
  UserNotification,
} from '../../types';
import { BrandLogo } from '../ui/BrandLogo';
import { AmazonSpApiDashboardCard } from './AmazonSpApiLiveIndicator';
import { DnsWebhookDashboardMonitor } from './DnsWebhookStatusMonitor';
import { CosmicGrowthChart } from './CosmicGrowthChart';

interface DashboardOverviewProps {
  projects: CorporateProject[];
  documents: CorporateDocument[];
  notifications: UserNotification[];
  servicesCount: number;
  loading: boolean;
  onNavigateModule: (id: AdminModuleId) => void;
}

export function DashboardOverview({
  projects,
  documents,
  notifications,
  servicesCount,
  loading,
  onNavigateModule,
}: DashboardOverviewProps) {
  const { language, t } = useApp();
  const { profile } = useAuth();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const kpis = [
    { label: t('dash.kpi.projects'), value: projects.length, module: 'projects' as AdminModuleId },
    { label: t('dash.kpi.documents'), value: documents.length, module: 'documents' as AdminModuleId },
    { label: t('dash.kpi.services'), value: servicesCount, module: 'cms' as AdminModuleId },
    { label: t('dash.kpi.unread'), value: unreadCount, module: 'notifications' as AdminModuleId },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner with Official Logo Slot */}
      <section className="rounded-xl p-6 sm:p-8 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-4">
          <BrandLogo variant="full" showCorporation={false} />
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {t('dash.welcome')}, {profile?.displayName}
            </h2>
            <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0]">
              {BRAND.fullName} · {BRAND.corporation} · {BRAND.slogan[language]}
            </p>
          </div>
        </div>
      </section>

      {/* KPI Strip with Tabular Numerals */}
      <section aria-label="Indicadores">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {kpis.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigateModule(item.module)}
              className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24]/60 transition-corporate space-y-2 cursor-pointer"
            >
              <p className="text-xs font-medium text-[#536480] dark:text-[#C9CCD0]">{item.label}</p>
              <p className="font-mono-tabular text-3xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {loading ? '—' : item.value}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Recharts Historical Growth of .cosmic DNS Records & ICANN Queries */}
      <CosmicGrowthChart onNavigateDns={() => onNavigateModule('dns-records')} />

      {/* Real-Time Amazon SP-API Haute Perfumery Inventory Sync Card */}
      <AmazonSpApiDashboardCard onOpenPanel={() => onNavigateModule('ellohiwmcorporation-store')} />

      {/* Real-Time DNS Webhook Status Monitor (@ellohiwmuniversal.cosmic) */}
      <DnsWebhookDashboardMonitor onOpenLogs={() => onNavigateModule('dns-records')} />

      {/* Recent Projects Table + Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 rounded-xl surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {t('dash.recentProjects')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateModule('projects')}
              className="text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
            >
              {language === 'es' ? 'Ver todos' : 'View all'}
            </button>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-10 rounded-md bg-[#061A40]/6 dark:bg-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
              {t('common.empty')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">ID</th>
                    <th className="py-3 px-4 font-medium">
                      {language === 'es' ? 'Proyecto' : 'Project'}
                    </th>
                    <th className="py-3 px-4 font-medium">{t('common.division')}</th>
                    <th className="py-3 px-4 font-medium">{t('common.status')}</th>
                    <th className="py-3 px-6 font-medium text-right">
                      {language === 'es' ? 'Avance' : 'Progress'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {projects.slice(0, 5).map((prj) => (
                    <tr
                      key={prj.id}
                      className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                    >
                      <td className="py-3 px-6 font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                        {prj.code}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#061A40] dark:text-[#F7F4E8]">
                        {prj.name}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
                        {prj.division}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                        {t(`status.${prj.status}`)}
                      </td>
                      <td className="py-3 px-6 font-mono-tabular text-xs text-right text-[#061A40] dark:text-[#F7F4E8]">
                        {prj.progress}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 rounded-xl surface-card p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {t('dash.quickActions')}
          </h3>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateModule('wellness-ai')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#06489A] hover:bg-[#0874D5] border border-[#D99A24]/60 text-sm font-medium text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <HeartPulse className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{t('dash.openWellnessAi')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('store-marketing')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-[#D99A24]/50 hover:border-[#D99A24] bg-[#D99A24]/10 text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <span>{language === 'es' ? 'Tienda y Marketing' : 'Store & Marketing'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('projects')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24] text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
              <span>{t('dash.newProject')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('documents')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24] text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
              <span>{t('dash.newDocument')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('cms')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24] text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <span>{t('dash.editCorporate')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('settings')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24] text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <span>{t('dash.configureLogo')}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Unified EllohiwmCorporation Platform Hub */}
      <section className="rounded-xl surface-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
              {language === 'es'
                ? 'Plataforma EllohiwmCorporation'
                : 'EllohiwmCorporation Platform'}
            </p>
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {language === 'es'
                ? 'Dominios, Hosting, Correo, DNS, Pagos, Facturas y API'
                : 'Domains, Hosting, Email, DNS, Payments, Invoices & API'}
            </h3>
          </div>
          <span className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
            {BRAND.officialDomain}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              id: 'store-marketing' as AdminModuleId,
              icon: Store,
              titleEs: 'Tienda y Marketing',
              titleEn: 'Store & Marketing',
              metaEs: 'Pedidos · Campañas · Redes · SEO',
              metaEn: 'Orders · Campaigns · Social · SEO',
            },
            {
              id: 'ellohiwmcorporation-store' as AdminModuleId,
              icon: ShoppingBag,
              titleEs: 'Tienda, Pedidos, POS y Citas',
              titleEn: 'Store, Orders, POS & Booking',
              metaEs: 'Inventario · Cupones · Envíos',
              metaEn: 'Inventory · Coupons · Shipping',
            },
            {
              id: 'commerce-os' as AdminModuleId,
              icon: LayoutGrid,
              titleEs: 'Commerce & Corporate OS',
              titleEn: 'Commerce & Corporate OS',
              metaEs: '7 áreas · 59 pantallas · Pedidos',
              metaEn: '7 areas · 59 screens · Orders',
            },
            {
              id: 'unified-hub' as AdminModuleId,
              icon: Layers,
              titleEs: 'Centro Unificado',
              titleEn: 'Unified Hub',
              metaEs: 'EllohiwmCorporation · 13 módulos',
              metaEn: 'EllohiwmCorporation · 13 modules',
            },
            {
              id: 'ellohiwmcorporation-payments' as AdminModuleId,
              icon: Wallet,
              titleEs: 'Pagos y Balances',
              titleEn: 'Payments & Balances',
              metaEs: 'Cargos · Payouts · Radar',
              metaEn: 'Charges · Payouts · Radar',
            },
            {
              id: 'ellohiwmcorporation-financial-connections' as AdminModuleId,
              icon: Landmark,
              titleEs: 'Financial Connections',
              titleEn: 'Financial Connections',
              metaEs: 'Cuentas fca_ · Balances · Ownership',
              metaEn: 'fca_ accounts · Balances · Ownership',
            },
            {
              id: 'ellohiwmcorporation-commerce' as AdminModuleId,
              icon: ShoppingBag,
              titleEs: 'Comercio y Facturas',
              titleEn: 'Commerce & Invoices',
              metaEs: 'Catálogo · MRR · Checkout',
              metaEn: 'Catalog · MRR · Checkout',
            },
            {
              id: 'ellohiwmcorporation-developers' as AdminModuleId,
              icon: Code2,
              titleEs: 'API, Webhooks y Código',
              titleEn: 'API, Webhooks & Code',
              metaEs: 'TypeScript · Eventos · .env',
              metaEn: 'TypeScript · Events · .env',
            },
            {
              id: 'domains' as AdminModuleId,
              icon: Boxes,
              titleEs: 'Dominios y Productos',
              titleEn: 'Domains & Products',
              metaEs: '7 dominios y subdominios',
              metaEn: '7 domains & subdomains',
            },
            {
              id: 'hosting' as AdminModuleId,
              icon: Server,
              titleEs: 'Hosting y Sitios Web',
              titleEn: 'Hosting & Websites',
              metaEs: 'Página + KAI + 7 divisiones',
              metaEn: 'Page + KAI + 7 divisions',
            },
            {
              id: 'email' as AdminModuleId,
              icon: Mail,
              titleEs: 'Correo Corporativo',
              titleEn: 'Corporate Email',
              metaEs: '@ellohiwmuniversal.cosmic',
              metaEn: '@ellohiwmuniversal.cosmic',
            },
            {
              id: 'dns-records' as AdminModuleId,
              icon: Network,
              titleEs: 'Zona DNS',
              titleEn: 'DNS Zone',
              metaEs: 'A · CNAME · MX · SPF',
              metaEn: 'A · CNAME · MX · SPF',
            },
            {
              id: 'ssl-certificate' as AdminModuleId,
              icon: ShieldCheck,
              titleEs: 'Seguridad y SSL',
              titleEn: 'Security & SSL',
              metaEs: 'TLS 1.3 Wildcard activo',
              metaEn: 'TLS 1.3 Wildcard active',
            },
            {
              id: 'marketing' as AdminModuleId,
              icon: Megaphone,
              titleEs: 'Marketing y SEO',
              titleEn: 'Marketing & SEO',
              metaEs: 'Sitemap · Robots · UTM',
              metaEn: 'Sitemap · Robots · UTM',
            },
            {
              id: 'billing' as AdminModuleId,
              icon: CreditCard,
              titleEs: 'Renovaciones y Accesos',
              titleEn: 'Renewals & Delegates',
              metaEs: 'Suscripciones y delegados',
              metaEn: 'Renewals & delegates',
            },
            {
              id: 'cms' as AdminModuleId,
              icon: Globe,
              titleEs: 'Contenido Web (CMS)',
              titleEn: 'Web Content (CMS)',
              metaEs: 'Nosotros · Servicios · Contacto',
              metaEn: 'About · Services · Contact',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateModule(item.id)}
                className="text-left p-4 rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24] bg-white/60 dark:bg-[#041330]/60 transition-corporate cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] truncate">
                    {language === 'es' ? item.titleEs : item.titleEn}
                  </span>
                </div>
                <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4] truncate">
                  {language === 'es' ? item.metaEs : item.metaEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
