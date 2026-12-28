import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Download,
  Globe,
  Mail,
  Megaphone,
  Package,
  Plus,
  RotateCcw,
  SearchCheck,
  Share2,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  BroadcastStatus,
  CampaignChannel,
  CampaignStatus,
  EmailBroadcast,
  loadMarketingOpsState,
  MarketingCampaign,
  MarketingOperationsState,
  resetMarketingOpsState,
  saveMarketingOpsState,
  SocialPlatform,
  SocialPost,
  SocialPostStatus,
} from '../../config/marketingData';
import { loadStoreOpsState, saveStoreOpsState, StoreOperationsState } from '../../config/storeOperationsData';
import { exportRowsToCsv } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';
import { EllohiwmStoreModule } from './EllohiwmStoreModule';
import { MarketingSeoModule } from './MarketingSeoModule';
import { SalesChannelsHub } from './SalesChannelsHub';

export type StoreMarketingTab = 'overview' | 'store' | 'channels' | 'campaigns' | 'social' | 'email' | 'seo';

const DIVISION_CODES = [
  'DIV-LUX',
  'DIV-TECH',
  'DIV-WELL',
  'DIV-HOPE',
  'DIV-CINE',
  'DIV-CONST',
  'DIV-COSM',
  'CORP',
];

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

interface StoreAndMarketingModuleProps {
  initialTab?: StoreMarketingTab;
  inquiriesCount: number;
  onNavigateModule: (id: AdminModuleId) => void;
}

export function StoreAndMarketingModule({
  initialTab = 'overview',
  inquiriesCount,
  onNavigateModule,
}: StoreAndMarketingModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [tab, setTab] = useState<StoreMarketingTab>(initialTab);
  const [marketing, setMarketing] = useState<MarketingOperationsState>(() =>
    loadMarketingOpsState()
  );
  const [storeSnapshot, setStoreSnapshot] = useState<StoreOperationsState>(() =>
    loadStoreOpsState()
  );
  const [notice, setNotice] = useState<string | null>(null);

  // Sync marketing state to localStorage
  useEffect(() => {
    saveMarketingOpsState(marketing);
  }, [marketing]);

  // Refresh Store snapshot whenever switching tabs so coupons/orders stay current
  useEffect(() => {
    setStoreSnapshot(loadStoreOpsState());
  }, [tab]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  // --- Campaign form state ---
  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState<CampaignChannel>('social');
  const [campDivision, setCampDivision] = useState('DIV-LUX');
  const [campBudget, setCampBudget] = useState('');
  const [campSpend, setCampSpend] = useState('0');
  const [campRevenue, setCampRevenue] = useState('0');
  const [campConversions, setCampConversions] = useState('0');
  const [campCoupon, setCampCoupon] = useState('');
  const [campStart, setCampStart] = useState(todayStamp());
  const [campEnd, setCampEnd] = useState('');
  const [campNotes, setCampNotes] = useState('');
  const [campStatusFilter, setCampStatusFilter] = useState<'all' | CampaignStatus>('all');

  // --- Social post form state ---
  const [socPlatform, setSocPlatform] = useState<SocialPlatform>('instagram');
  const [socDivision, setSocDivision] = useState('DIV-LUX');
  const [socTitle, setSocTitle] = useState('');
  const [socCaption, setSocCaption] = useState('');
  const [socDate, setSocDate] = useState(todayStamp());
  const [socUrl, setSocUrl] = useState('');

  // --- Email broadcast form state ---
  const [mailSubject, setMailSubject] = useState('');
  const [mailSegment, setMailSegment] = useState('');
  const [mailDivision, setMailDivision] = useState('CORP');
  const [mailRecipients, setMailRecipients] = useState('0');
  const [mailCoupon, setMailCoupon] = useState('');
  const [mailDate, setMailDate] = useState(todayStamp());
  const [mailPreview, setMailPreview] = useState('');

  const activeCoupons = useMemo(
    () => storeSnapshot.coupons.filter((c) => c.active),
    [storeSnapshot.coupons]
  );

  const kpis = useMemo(() => {
    const storeSales = storeSnapshot.orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .reduce((sum, o) => sum + o.totalUsd, 0);
    const openOrders = storeSnapshot.orders.filter(
      (o) => o.status === 'pending' || o.status === 'processing'
    ).length;
    const lowStock = storeSnapshot.inventory.filter(
      (i) => i.stockQty <= i.lowStockThreshold
    ).length;
    const upcomingAppointments = storeSnapshot.appointments.filter(
      (a) => a.status === 'scheduled' || a.status === 'confirmed'
    ).length;

    const totalBudget = marketing.campaigns.reduce((s, c) => s + c.budgetUsd, 0);
    const totalSpend = marketing.campaigns.reduce((s, c) => s + c.spendUsd, 0);
    const totalRevenue = marketing.campaigns.reduce((s, c) => s + c.revenueUsd, 0);
    const activeCampaigns = marketing.campaigns.filter((c) => c.status === 'active').length;
    const roas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

    return {
      storeSales,
      openOrders,
      lowStock,
      upcomingAppointments,
      activeCouponsCount: activeCoupons.length,
      totalBudget,
      totalSpend,
      totalRevenue,
      activeCampaigns,
      roas,
      socialCount: marketing.socialPosts.length,
      broadcastCount: marketing.emailBroadcasts.length,
    };
  }, [storeSnapshot, marketing, activeCoupons.length]);

  const filteredCampaigns = useMemo(() => {
    if (campStatusFilter === 'all') return marketing.campaigns;
    return marketing.campaigns.filter((c) => c.status === campStatusFilter);
  }, [marketing.campaigns, campStatusFilter]);

  const handleResetMarketing = () => {
    setMarketing(resetMarketingOpsState());
    showNotice(
      isEs
        ? 'Datos locales de campañas, redes y boletines reiniciados.'
        : 'Local campaigns, social posts, and email broadcasts cleared.'
    );
  };

  const handleAddCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    const next: MarketingCampaign = {
      id: uid('cmp'),
      name: campName.trim(),
      channel: campChannel,
      divisionCode: campDivision,
      budgetUsd: Math.max(0, Number(campBudget) || 0),
      spendUsd: Math.max(0, Number(campSpend) || 0),
      conversions: Math.max(0, Math.floor(Number(campConversions) || 0)),
      revenueUsd: Math.max(0, Number(campRevenue) || 0),
      linkedCouponCode: campCoupon.trim().toUpperCase(),
      status: 'active',
      startDate: campStart || todayStamp(),
      endDate: campEnd || '—',
      notes: campNotes.trim(),
    };
    setMarketing((prev) => ({ ...prev, campaigns: [next, ...prev.campaigns] }));
    setCampName('');
    setCampBudget('');
    setCampSpend('0');
    setCampRevenue('0');
    setCampConversions('0');
    setCampCoupon('');
    setCampEnd('');
    setCampNotes('');
    showNotice(isEs ? 'Campaña creada y guardada.' : 'Campaign created and saved.');
  };

  const handleAddSocialPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socTitle.trim()) return;
    const next: SocialPost = {
      id: uid('soc'),
      platform: socPlatform,
      divisionCode: socDivision,
      title: socTitle.trim(),
      caption: socCaption.trim(),
      scheduledDate: socDate || todayStamp(),
      status: 'scheduled',
      targetUrl: socUrl.trim(),
    };
    setMarketing((prev) => ({ ...prev, socialPosts: [next, ...prev.socialPosts] }));
    setSocTitle('');
    setSocCaption('');
    setSocUrl('');
    showNotice(isEs ? 'Publicación agregada al calendario.' : 'Post added to social calendar.');
  };

  const handleAddBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailSubject.trim() || !mailSegment.trim()) return;
    const next: EmailBroadcast = {
      id: uid('eml'),
      subject: mailSubject.trim(),
      audienceSegment: mailSegment.trim(),
      divisionCode: mailDivision,
      recipientsCount: Math.max(0, Math.floor(Number(mailRecipients) || 0)),
      linkedCouponCode: mailCoupon.trim().toUpperCase(),
      scheduledDate: mailDate || todayStamp(),
      status: 'draft',
      bodyPreview: mailPreview.trim(),
    };
    setMarketing((prev) => ({
      ...prev,
      emailBroadcasts: [next, ...prev.emailBroadcasts],
    }));
    setMailSubject('');
    setMailSegment('');
    setMailRecipients('0');
    setMailCoupon('');
    setMailPreview('');
    showNotice(isEs ? 'Borrador de correo marketing guardado.' : 'Email broadcast draft saved.');
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]';

  const channelLabel = (c: CampaignChannel) => {
    const map: Record<CampaignChannel, [string, string]> = {
      email: ['Correo Marketing', 'Email Marketing'],
      social: ['Redes Sociales', 'Social Media'],
      search: ['Buscadores (SEM/SEO)', 'Search (SEM/SEO)'],
      display: ['Publicidad Display', 'Display Ads'],
      event: ['Evento / Lanzamiento', 'Event / Launch'],
    };
    return isEs ? map[c][0] : map[c][1];
  };

  const campStatusLabel = (s: CampaignStatus) => {
    const map: Record<CampaignStatus, [string, string]> = {
      draft: ['Borrador', 'Draft'],
      active: ['Activa', 'Active'],
      paused: ['Pausada', 'Paused'],
      completed: ['Finalizada', 'Completed'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  const socialStatusLabel = (s: SocialPostStatus) => {
    const map: Record<SocialPostStatus, [string, string]> = {
      draft: ['Borrador', 'Draft'],
      scheduled: ['Programada', 'Scheduled'],
      published: ['Publicada', 'Published'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  const broadcastStatusLabel = (s: BroadcastStatus) => {
    const map: Record<BroadcastStatus, [string, string]> = {
      draft: ['Borrador', 'Draft'],
      scheduled: ['Programado', 'Scheduled'],
      sent: ['Enviado', 'Sent'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  const tabs: { id: StoreMarketingTab; icon: typeof Store; es: string; en: string }[] = [
    { id: 'overview', icon: BarChart3, es: 'Resumen', en: 'Overview' },
    { id: 'store', icon: Store, es: 'Tienda y POS', en: 'Store & POS' },
    { id: 'channels', icon: Globe, es: 'Canales y Marketplaces', en: 'Channels & Marketplaces' },
    { id: 'campaigns', icon: Megaphone, es: 'Campañas', en: 'Campaigns' },
    { id: 'social', icon: Share2, es: 'Redes Sociales', en: 'Social Media' },
    { id: 'email', icon: Mail, es: 'Correo y Boletines', en: 'Email Marketing' },
    { id: 'seo', icon: SearchCheck, es: 'SEO y UTM', en: 'SEO & UTM' },
  ];

  return (
    <div className="space-y-6">
      {/* Unified Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Acceso Privado · Centro Integrado de Tienda y Marketing'
              : 'Private Access · Integrated Store & Marketing Hub'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Ventas Omnicanal, Campañas, Redes Sociales, Correo y SEO'
              : 'Omnichannel Sales, Campaigns, Social Media, Email & SEO'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Gestione en un solo espacio la tienda corporativa (pedidos, inventario, POS, cupones, envíos y citas) junto con campañas de marketing, calendario social, boletines por correo y posicionamiento SEO.'
              : 'Manage your corporate store (orders, inventory, POS, coupons, shipping, and appointments) alongside marketing campaigns, social media calendar, email broadcasts, and SEO in one workspace.'}
          </p>
        </div>

        {(tab === 'campaigns' || tab === 'social' || tab === 'email') && (
          <button
            type="button"
            onClick={handleResetMarketing}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Limpiar marketing local' : 'Clear local marketing'}</span>
          </button>
        )}
      </section>

      {/* Main Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                active
                  ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                  : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FFD86A]' : ''}`} aria-hidden="true" />
              <span>{isEs ? item.es : item.en}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-lg px-4 py-2.5 border border-[#487A35]/40 bg-[#487A35]/10 text-xs font-medium text-[#2E5420] dark:text-[#86C46D]"
        >
          {notice}
        </div>
      )}

      {/* TAB 1: UNIFIED OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl p-5 surface-card space-y-1.5">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Ventas en tienda' : 'Store sales'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                ${kpis.storeSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                {kpis.openOrders} {isEs ? 'pedidos activos' : 'open orders'}
              </p>
            </div>
            <div className="rounded-xl p-5 surface-card space-y-1.5">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Cupones activos' : 'Active coupons'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                {kpis.activeCouponsCount}
              </p>
              <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                {kpis.lowStock} {isEs ? 'alertas de stock' : 'low-stock alerts'}
              </p>
            </div>
            <div className="rounded-xl p-5 surface-card space-y-1.5">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Campañas activas' : 'Active campaigns'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {kpis.activeCampaigns}
              </p>
              <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                ROAS {kpis.roas.toFixed(2)}x · ${kpis.totalSpend.toFixed(0)} {isEs ? 'invertido' : 'spent'}
              </p>
            </div>
            <div className="rounded-xl p-5 surface-card space-y-1.5">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Publicaciones / Correos' : 'Social / Broadcasts'}
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
                {kpis.socialCount} / {kpis.broadcastCount}
              </p>
              <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                {inquiriesCount} {isEs ? 'consultas recibidas' : 'captured inquiries'}
              </p>
            </div>
          </div>

          {/* Quick Jump Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'store' as StoreMarketingTab,
                icon: Store,
                titleEs: 'Tienda Online y POS',
                titleEn: 'Online Store & POS',
                descEs: 'Administre pedidos, SKU, inventario, terminales POS, cupones, envíos, impuestos y citas.',
                descEn: 'Manage orders, SKU inventory, POS terminals, coupons, shipping, taxes, and bookings.',
              },
              {
                id: 'channels' as StoreMarketingTab,
                icon: Globe,
                titleEs: 'Amazon, eBay y Marketplaces',
                titleEn: 'Amazon, eBay & Marketplaces',
                descEs: 'Integre 18 plataformas: Amazon, eBay, Shopify, WooCommerce, Mercado Libre, Etsy, Walmart y TikTok Shop.',
                descEn: 'Connect 18 platforms: Amazon, eBay, Shopify, WooCommerce, Mercado Libre, Etsy, Walmart & TikTok Shop.',
              },
              {
                id: 'campaigns' as StoreMarketingTab,
                icon: Megaphone,
                titleEs: 'Campañas de Marketing',
                titleEn: 'Marketing Campaigns',
                descEs: 'Planifique presupuestos, vincule cupones de la tienda y mida conversiones y retorno (ROAS).',
                descEn: 'Plan budgets, attach store coupons, and track conversions and return on ad spend.',
              },
              {
                id: 'social' as StoreMarketingTab,
                icon: Share2,
                titleEs: 'Calendario de Redes Sociales',
                titleEn: 'Social Media Calendar',
                descEs: 'Programe contenidos por división en Instagram, LinkedIn, TikTok, Facebook, X y YouTube.',
                descEn: 'Schedule divisional content across Instagram, LinkedIn, TikTok, Facebook, X, and YouTube.',
              },
              {
                id: 'email' as StoreMarketingTab,
                icon: Mail,
                titleEs: 'Correo Marketing y Boletines',
                titleEn: 'Email Marketing & Broadcasts',
                descEs: 'Prepare comunicados, lanzamientos de productos y promociones con cupones integrados.',
                descEn: 'Draft newsletters, product launches, and promotions with linked store coupons.',
              },
              {
                id: 'seo' as StoreMarketingTab,
                icon: SearchCheck,
                titleEs: 'SEO, Sitemap y Enlaces UTM',
                titleEn: 'SEO, Sitemap & UTM Studio',
                descEs: 'Configure indexación, genere sitemap.xml/robots.txt y cree enlaces rastreables por campaña.',
                descEn: 'Configure indexability, export sitemap.xml/robots.txt, and build tracked UTM links.',
              },
              {
                id: 'store' as StoreMarketingTab,
                icon: Package,
                titleEs: 'Catálogo, Facturas y Checkout',
                titleEn: 'Catalog, Invoices & Checkout',
                descEs: 'Acceso directo al módulo comercial de enlaces de pago, suscripciones y facturas.',
                descEn: 'Jump directly to payment links, recurring subscriptions, and corporate invoicing.',
                externalModule: 'ellohiwmcorporation-commerce' as AdminModuleId,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.titleEs}
                  type="button"
                  onClick={() =>
                    card.externalModule
                      ? onNavigateModule(card.externalModule)
                      : setTab(card.id)
                  }
                  className="text-left rounded-xl p-5 surface-card hover:border-[#D99A24] transition-corporate cursor-pointer space-y-2.5 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#06489A]/10 dark:bg-[#06489A]/35 text-[#06489A] dark:text-[#FFD86A]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] group-hover:text-[#D99A24] transition-corporate" />
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {isEs ? card.titleEs : card.titleEn}
                  </h4>
                  <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                    {isEs ? card.descEs : card.descEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Live Snapshot Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl p-6 surface-card space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Últimos pedidos de la tienda' : 'Recent store orders'}
                </h4>
                <button
                  type="button"
                  onClick={() => setTab('store')}
                  className="text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                >
                  {isEs ? 'Abrir tienda' : 'Open store'}
                </button>
              </div>
              {storeSnapshot.orders.length === 0 ? (
                <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                  {isEs
                    ? 'Sin pedidos registrados aún. Cree el primero en la pestaña Tienda y POS.'
                    : 'No orders recorded yet. Create the first one inside Store & POS.'}
                </p>
              ) : (
                <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {storeSnapshot.orders.slice(0, 5).map((o) => (
                    <div key={o.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                          {o.orderNumber} · {o.customerName}
                        </p>
                        <p className="text-[#536480] dark:text-[#98A9C4] truncate">{o.itemSummary}</p>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                        ${o.totalUsd.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl p-6 surface-card space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Campañas de marketing recientes' : 'Recent marketing campaigns'}
                </h4>
                <button
                  type="button"
                  onClick={() => setTab('campaigns')}
                  className="text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                >
                  {isEs ? 'Ver campañas' : 'View campaigns'}
                </button>
              </div>
              {marketing.campaigns.length === 0 ? (
                <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                  {isEs
                    ? 'Aún no hay campañas activas. Lance la primera desde la pestaña Campañas.'
                    : 'No campaigns yet. Launch your first one in the Campaigns tab.'}
                </p>
              ) : (
                <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {marketing.campaigns.slice(0, 5).map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                          {c.name}
                        </p>
                        <p className="text-[#536480] dark:text-[#98A9C4] truncate">
                          {channelLabel(c.channel)} · {c.divisionCode}
                          {c.linkedCouponCode ? ` · ${c.linkedCouponCode}` : ''}
                        </p>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#06489A] dark:text-[#21A8F6] shrink-0">
                        {campStatusLabel(c.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: EMBEDDED STORE & POS */}
      {tab === 'store' && <EllohiwmStoreModule />}

      {/* TAB 2B: MARKETPLACES & E-COMMERCE SALES CHANNELS */}
      {tab === 'channels' && (
        <SalesChannelsHub
          channels={storeSnapshot.salesChannels}
          inventory={storeSnapshot.inventory}
          onChangeChannels={(updater) => {
            setStoreSnapshot((prev) => {
              const next: StoreOperationsState = {
                ...prev,
                salesChannels: updater(prev.salesChannels),
              };
              saveStoreOpsState(next);
              return next;
            });
          }}
        />
      )}

      {/* TAB 3: MARKETING CAMPAIGNS */}
      {tab === 'campaigns' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Presupuesto total' : 'Total budget'}
              </p>
              <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                ${kpis.totalBudget.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Inversión ejecutada' : 'Total spend'}
              </p>
              <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                ${kpis.totalSpend.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Ingresos atribuidos' : 'Attributed revenue'}
              </p>
              <p className="font-mono-tabular text-xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
                ${kpis.totalRevenue.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl p-4 surface-card space-y-1">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">ROAS</p>
              <p className="font-mono-tabular text-xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                {kpis.roas.toFixed(2)}x
              </p>
            </div>
          </div>

          <form onSubmit={handleAddCampaign} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Crear campaña de marketing' : 'Create marketing campaign'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder={isEs ? 'Nombre de campaña *' : 'Campaign name *'}
                className={inputCls}
                required
              />
              <select
                value={campChannel}
                onChange={(e) => setCampChannel(e.target.value as CampaignChannel)}
                className={inputCls}
              >
                {(['social', 'email', 'search', 'display', 'event'] as CampaignChannel[]).map((ch) => (
                  <option key={ch} value={ch}>
                    {channelLabel(ch)}
                  </option>
                ))}
              </select>
              <select
                value={campDivision}
                onChange={(e) => setCampDivision(e.target.value)}
                className={inputCls}
              >
                {DIVISION_CODES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <div className="relative">
                <input
                  list="store-coupons-list"
                  value={campCoupon}
                  onChange={(e) => setCampCoupon(e.target.value)}
                  placeholder={isEs ? 'Cupón vinculado (opcional)' : 'Linked store coupon'}
                  className={inputCls}
                />
                <datalist id="store-coupons-list">
                  {activeCoupons.map((c) => (
                    <option key={c.id} value={c.code} />
                  ))}
                </datalist>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={campBudget}
                onChange={(e) => setCampBudget(e.target.value)}
                placeholder={isEs ? 'Presupuesto USD' : 'Budget USD'}
                className={inputCls}
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={campSpend}
                onChange={(e) => setCampSpend(e.target.value)}
                placeholder={isEs ? 'Gastado USD' : 'Spend USD'}
                className={inputCls}
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={campRevenue}
                onChange={(e) => setCampRevenue(e.target.value)}
                placeholder={isEs ? 'Ingresos USD' : 'Revenue USD'}
                className={inputCls}
              />
              <input
                type="number"
                min="0"
                value={campConversions}
                onChange={(e) => setCampConversions(e.target.value)}
                placeholder={isEs ? 'Conversiones' : 'Conversions'}
                className={inputCls}
              />
              <input
                type="date"
                value={campStart}
                onChange={(e) => setCampStart(e.target.value)}
                className={inputCls}
              />
              <input
                type="date"
                value={campEnd}
                onChange={(e) => setCampEnd(e.target.value)}
                className={inputCls}
              />
              <input
                value={campNotes}
                onChange={(e) => setCampNotes(e.target.value)}
                placeholder={isEs ? 'Objetivo o notas' : 'Objective or notes'}
                className={`${inputCls} md:col-span-2`}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Guardar campaña' : 'Save campaign'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={campStatusFilter}
                  onChange={(e) => setCampStatusFilter(e.target.value as 'all' | CampaignStatus)}
                  className="min-h-[40px] px-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                >
                  <option value="all">{isEs ? 'Todos los estados' : 'All statuses'}</option>
                  {(['draft', 'active', 'paused', 'completed'] as CampaignStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {campStatusLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'ellohiwmcorporation_campanas.csv',
                    ['Campana', 'Canal', 'Division', 'Cupon', 'Presupuesto', 'Gastado', 'Ingresos', 'Conversiones', 'Estado', 'Inicio', 'Fin'],
                    filteredCampaigns.map((c) => [
                      c.name,
                      c.channel,
                      c.divisionCode,
                      c.linkedCouponCode,
                      c.budgetUsd,
                      c.spendUsd,
                      c.revenueUsd,
                      c.conversions,
                      c.status,
                      c.startDate,
                      c.endDate,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Campaña / Canal' : 'Campaign / Channel'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Cupón' : 'Coupon'}</th>
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Presupuesto' : 'Budget'}</th>
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Gasto / Ingreso' : 'Spend / Rev'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                    <th className="py-3 px-6 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {filteredCampaigns.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'No hay campañas registradas aún.' : 'No campaigns recorded yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredCampaigns.map((c) => (
                      <tr key={c.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                        <td className="py-3 px-6 text-xs">
                          <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{c.name}</p>
                          <p className="text-[#536480] dark:text-[#98A9C4]">
                            {channelLabel(c.channel)} · {c.divisionCode} · {c.startDate} → {c.endDate}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono-tabular">
                          {c.linkedCouponCode ? (
                            <span className="inline-flex items-center gap-1 text-[#8A5510] dark:text-[#FFD86A]">
                              <Tag className="w-3 h-3" aria-hidden="true" />
                              {c.linkedCouponCode}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right">
                          ${c.budgetUsd.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right">
                          <span>${c.spendUsd.toFixed(2)}</span>
                          <span className="text-[#536480]"> / </span>
                          <span className="text-[#2E5420] dark:text-[#86C46D]">
                            ${c.revenueUsd.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={c.status}
                            onChange={(e) =>
                              setMarketing((prev) => ({
                                ...prev,
                                campaigns: prev.campaigns.map((x) =>
                                  x.id === c.id ? { ...x, status: e.target.value as CampaignStatus } : x
                                ),
                              }))
                            }
                            className="min-h-[36px] px-2 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                          >
                            {(['draft', 'active', 'paused', 'completed'] as CampaignStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {campStatusLabel(s)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-6 text-right">
                          <button
                            type="button"
                            aria-label={isEs ? 'Eliminar campaña' : 'Delete campaign'}
                            onClick={() =>
                              setMarketing((prev) => ({
                                ...prev,
                                campaigns: prev.campaigns.filter((x) => x.id !== c.id),
                              }))
                            }
                            className="w-9 h-9 inline-flex items-center justify-center rounded border border-red-500/30 text-red-600 dark:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: SOCIAL MEDIA CALENDAR */}
      {tab === 'social' && (
        <div className="space-y-6">
          <form onSubmit={handleAddSocialPost} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Programar publicación en redes sociales' : 'Schedule social media post'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                value={socPlatform}
                onChange={(e) => setSocPlatform(e.target.value as SocialPlatform)}
                className={inputCls}
              >
                <option value="instagram">Instagram</option>
                <option value="linkedin">LinkedIn</option>
                <option value="facebook">Facebook</option>
                <option value="tiktok">TikTok</option>
                <option value="x">X (Twitter)</option>
                <option value="youtube">YouTube</option>
              </select>
              <select
                value={socDivision}
                onChange={(e) => setSocDivision(e.target.value)}
                className={inputCls}
              >
                {DIVISION_CODES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={socDate}
                onChange={(e) => setSocDate(e.target.value)}
                className={inputCls}
              />
              <input
                value={socUrl}
                onChange={(e) => setSocUrl(e.target.value)}
                placeholder={isEs ? 'URL destino / UTM' : 'Target / UTM URL'}
                className={inputCls}
              />
              <input
                value={socTitle}
                onChange={(e) => setSocTitle(e.target.value)}
                placeholder={isEs ? 'Título de la publicación *' : 'Post title *'}
                className={`${inputCls} md:col-span-2`}
                required
              />
              <input
                value={socCaption}
                onChange={(e) => setSocCaption(e.target.value)}
                placeholder={isEs ? 'Texto o copy principal' : 'Caption / copy'}
                className={`${inputCls} md:col-span-2`}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Agregar al calendario' : 'Add to calendar'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex items-center justify-between gap-3">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Calendario Editorial' : 'Editorial Calendar'}
              </h4>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'ellohiwmcorporation_redes_sociales.csv',
                    ['Plataforma', 'Division', 'Fecha', 'Titulo', 'Copy', 'URL', 'Estado'],
                    marketing.socialPosts.map((p) => [
                      p.platform,
                      p.divisionCode,
                      p.scheduledDate,
                      p.title,
                      p.caption,
                      p.targetUrl,
                      p.status,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {marketing.socialPosts.length === 0 ? (
                <p className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'No hay publicaciones programadas aún.' : 'No social posts scheduled yet.'}
                </p>
              ) : (
                marketing.socialPosts.map((p) => (
                  <div key={p.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                        {p.platform} · {p.divisionCode} · {p.scheduledDate}
                      </p>
                      <h5 className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {p.title}
                      </h5>
                      {p.caption && (
                        <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{p.caption}</p>
                      )}
                      {p.targetUrl && (
                        <p className="text-[11px] font-mono-tabular text-[#06489A] dark:text-[#21A8F6] truncate">
                          {p.targetUrl}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={p.status}
                        onChange={(e) =>
                          setMarketing((prev) => ({
                            ...prev,
                            socialPosts: prev.socialPosts.map((x) =>
                              x.id === p.id ? { ...x, status: e.target.value as SocialPostStatus } : x
                            ),
                          }))
                        }
                        className="min-h-[38px] px-2.5 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                      >
                        {(['draft', 'scheduled', 'published'] as SocialPostStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {socialStatusLabel(s)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={isEs ? 'Eliminar publicación' : 'Delete post'}
                        onClick={() =>
                          setMarketing((prev) => ({
                            ...prev,
                            socialPosts: prev.socialPosts.filter((x) => x.id !== p.id),
                          }))
                        }
                        className="w-9 h-9 inline-flex items-center justify-center rounded border border-red-500/30 text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: EMAIL MARKETING BROADCASTS */}
      {tab === 'email' && (
        <div className="space-y-6">
          <form onSubmit={handleAddBroadcast} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Crear campaña de correo / boletín' : 'Create email campaign / newsletter'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder={isEs ? 'Asunto del correo *' : 'Email subject *'}
                className={inputCls}
                required
              />
              <input
                value={mailSegment}
                onChange={(e) => setMailSegment(e.target.value)}
                placeholder={isEs ? 'Segmento / audiencia *' : 'Audience segment *'}
                className={inputCls}
                required
              />
              <select
                value={mailDivision}
                onChange={(e) => setMailDivision(e.target.value)}
                className={inputCls}
              >
                {DIVISION_CODES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                value={mailRecipients}
                onChange={(e) => setMailRecipients(e.target.value)}
                placeholder={isEs ? 'Destinatarios estimados' : 'Estimated recipients'}
                className={inputCls}
              />
              <input
                list="store-coupons-mail-list"
                value={mailCoupon}
                onChange={(e) => setMailCoupon(e.target.value)}
                placeholder={isEs ? 'Cupón de tienda (opcional)' : 'Store coupon (optional)'}
                className={inputCls}
              />
              <datalist id="store-coupons-mail-list">
                {activeCoupons.map((c) => (
                  <option key={c.id} value={c.code} />
                ))}
              </datalist>
              <input
                type="date"
                value={mailDate}
                onChange={(e) => setMailDate(e.target.value)}
                className={inputCls}
              />
              <textarea
                rows={3}
                value={mailPreview}
                onChange={(e) => setMailPreview(e.target.value)}
                placeholder={isEs ? 'Vista previa del mensaje promocional o comunicado...' : 'Preview copy of the promotional message...'}
                className={`${inputCls} md:col-span-2 lg:col-span-3`}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              <Mail className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Guardar boletín' : 'Save broadcast'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex items-center justify-between gap-3">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Boletines y Envíos Programados' : 'Scheduled Broadcasts'}
              </h4>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'ellohiwmcorporation_boletines.csv',
                    ['Asunto', 'Segmento', 'Division', 'Destinatarios', 'Cupon', 'Fecha', 'Estado'],
                    marketing.emailBroadcasts.map((b) => [
                      b.subject,
                      b.audienceSegment,
                      b.divisionCode,
                      b.recipientsCount,
                      b.linkedCouponCode,
                      b.scheduledDate,
                      b.status,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {marketing.emailBroadcasts.length === 0 ? (
                <p className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'No hay boletines creados aún.' : 'No email broadcasts created yet.'}
                </p>
              ) : (
                marketing.emailBroadcasts.map((b) => (
                  <div key={b.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                        {b.divisionCode} · {b.audienceSegment} · {b.recipientsCount}{' '}
                        {isEs ? 'dest.' : 'rcpt.'} · {b.scheduledDate}
                        {b.linkedCouponCode ? ` · ${b.linkedCouponCode}` : ''}
                      </p>
                      <h5 className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {b.subject}
                      </h5>
                      {b.bodyPreview && (
                        <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{b.bodyPreview}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={b.status}
                        onChange={(e) =>
                          setMarketing((prev) => ({
                            ...prev,
                            emailBroadcasts: prev.emailBroadcasts.map((x) =>
                              x.id === b.id ? { ...x, status: e.target.value as BroadcastStatus } : x
                            ),
                          }))
                        }
                        className="min-h-[38px] px-2.5 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                      >
                        {(['draft', 'scheduled', 'sent'] as BroadcastStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {broadcastStatusLabel(s)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={isEs ? 'Eliminar boletín' : 'Delete broadcast'}
                        onClick={() =>
                          setMarketing((prev) => ({
                            ...prev,
                            emailBroadcasts: prev.emailBroadcasts.filter((x) => x.id !== b.id),
                          }))
                        }
                        className="w-9 h-9 inline-flex items-center justify-center rounded border border-red-500/30 text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: EMBEDDED SEO & UTM */}
      {tab === 'seo' && (
        <MarketingSeoModule
          inquiriesCount={inquiriesCount}
          onNavigateModule={onNavigateModule}
        />
      )}
    </div>
  );
}
