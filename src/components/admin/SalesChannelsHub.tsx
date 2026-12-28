import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Store,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import {
  exportInventoryFeedForPlatform,
  MARKETPLACE_PLATFORMS,
  MarketplaceCategory,
  MarketplacePlatformSpec,
} from '../../config/marketplaceCatalog';
import { InventoryItem, SalesChannel } from '../../config/storeOperationsData';
import { useApp } from '../../context/AppContext';
import { AmazonSpApiPerfumeryPanel } from './AmazonSpApiPerfumeryPanel';

interface ServerPlatformStatus {
  id: string;
  configured: boolean;
  missingEnvVars: string[];
  webhookPath: string;
}

interface SalesChannelsHubProps {
  channels: SalesChannel[];
  inventory: InventoryItem[];
  onChangeChannels: (updater: (prev: SalesChannel[]) => SalesChannel[]) => void;
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function SalesChannelsHub({
  channels,
  inventory,
  onChangeChannels,
}: SalesChannelsHubProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [categoryFilter, setCategoryFilter] = useState<'all' | MarketplaceCategory>('all');
  const [search, setSearch] = useState('');
  const [serverStatus, setServerStatus] = useState<Record<string, ServerPlatformStatus>>({});
  const [checkingApi, setCheckingApi] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Configure modal/panel state
  const [editingPlatform, setEditingPlatform] = useState<MarketplacePlatformSpec | null>(null);
  const [cfgUrl, setCfgUrl] = useState('');
  const [cfgSellerId, setCfgSellerId] = useState('');
  const [cfgRegion, setCfgRegion] = useState('US');
  const [cfgSyncInventory, setCfgSyncInventory] = useState(true);
  const [cfgSyncOrders, setCfgSyncOrders] = useState(true);
  const [cfgSyncPricing, setCfgSyncPricing] = useState(true);
  const [cfgSyncTracking, setCfgSyncTracking] = useState(true);

  // Custom channel quick form
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState<SalesChannel['channelType']>('online_store');
  const [customUrl, setCustomUrl] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const fetchServerStatus = useCallback(async () => {
    setCheckingApi(true);
    try {
      const res = await fetch('/api/store/channels-status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        platforms?: ServerPlatformStatus[];
      };
      if (Array.isArray(data.platforms)) {
        const map: Record<string, ServerPlatformStatus> = {};
        data.platforms.forEach((p) => {
          map[p.id] = p;
        });
        setServerStatus(map);
      }
    } catch {
      // Keep UI usable when offline
    } finally {
      setCheckingApi(false);
    }
  }, []);

  useEffect(() => {
    void fetchServerStatus();
  }, [fetchServerStatus]);

  const channelByPlatformId = useMemo(() => {
    const map: Record<string, SalesChannel> = {};
    channels.forEach((c) => {
      if (c.platformId) map[c.platformId] = c;
    });
    return map;
  }, [channels]);

  const filteredPlatforms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MARKETPLACE_PLATFORMS.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.protocol.toLowerCase().includes(q) ||
        p.descriptionEs.toLowerCase().includes(q) ||
        p.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, search]);

  const stats = useMemo(() => {
    const connectedCount = channels.filter((c) => c.enabled).length;
    const configuredApiCount = Object.values(serverStatus).filter((s) => s.configured).length;
    return {
      totalCatalog: MARKETPLACE_PLATFORMS.length,
      connectedCount,
      configuredApiCount,
    };
  }, [channels, serverStatus]);

  const openConfig = (platform: MarketplacePlatformSpec) => {
    const existing = channelByPlatformId[platform.id];
    setEditingPlatform(platform);
    setCfgUrl(existing?.handleOrUrl || '');
    setCfgSellerId(existing?.sellerAccountId || '');
    setCfgRegion(existing?.region || platform.regions[0] || 'US');
    setCfgSyncInventory(existing?.syncInventory ?? true);
    setCfgSyncOrders(existing?.syncOrders ?? platform.syncFeatures.includes('orders'));
    setCfgSyncPricing(existing?.syncPricing ?? platform.syncFeatures.includes('pricing'));
    setCfgSyncTracking(existing?.syncTracking ?? platform.syncFeatures.includes('tracking'));
  };

  const handleSavePlatform = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlatform) return;
    const existing = channelByPlatformId[editingPlatform.id];
    const nextChannel: SalesChannel = {
      id: existing?.id || uid('ch'),
      name: editingPlatform.name,
      channelType: editingPlatform.channelType,
      handleOrUrl: cfgUrl.trim() || editingPlatform.sellerPortalUrl,
      enabled: true,
      lastSyncedAt: todayStamp(),
      platformId: editingPlatform.id,
      region: cfgRegion,
      sellerAccountId: cfgSellerId.trim(),
      syncInventory: cfgSyncInventory,
      syncOrders: cfgSyncOrders,
      syncPricing: cfgSyncPricing,
      syncTracking: cfgSyncTracking,
    };
    onChangeChannels((prev) => {
      const idx = prev.findIndex((c) => c.platformId === editingPlatform.id);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? nextChannel : c));
      }
      return [nextChannel, ...prev];
    });
    showNotice(
      isEs
        ? `${editingPlatform.name} activado en tus Canales de Venta.`
        : `${editingPlatform.name} activated in your Sales Channels.`
    );
    setEditingPlatform(null);
  };

  const handleExportFeed = (platform: MarketplacePlatformSpec) => {
    if (inventory.length === 0) {
      showNotice(
        isEs
          ? `Agrega al menos 1 producto en Inventario y SKU para generar el feed de ${platform.name}.`
          : `Add at least 1 product in Inventory & SKU to export the ${platform.name} feed.`
      );
      return;
    }
    const { filename, rowCount } = exportInventoryFeedForPlatform(platform, inventory);
    onChangeChannels((prev) =>
      prev.map((c) =>
        c.platformId === platform.id ? { ...c, lastFeedExportAt: todayStamp(), lastSyncedAt: todayStamp() } : c
      )
    );
    showNotice(
      isEs
        ? `Feed exportado: ${filename} (${rowCount} productos).`
        : `Feed exported: ${filename} (${rowCount} products).`
    );
  };

  const handleCopyWebhook = (platformId: string) => {
    const url = `${window.location.origin}/api/webhooks/marketplaces/${platformId}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(platformId);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleAddCustomChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const channel: SalesChannel = {
      id: uid('ch'),
      name: customName.trim(),
      channelType: customType,
      handleOrUrl: customUrl.trim(),
      enabled: true,
      lastSyncedAt: todayStamp(),
    };
    onChangeChannels((prev) => [channel, ...prev]);
    setCustomName('');
    setCustomUrl('');
    showNotice(isEs ? 'Canal personalizado agregado.' : 'Custom channel added.');
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]';

  const categoryLabel = (c: MarketplaceCategory) => {
    const map: Record<MarketplaceCategory, [string, string]> = {
      marketplace: ['Marketplaces', 'Marketplaces'],
      ecommerce: ['Plataformas E-Commerce', 'E-Commerce Platforms'],
      social: ['Social Commerce', 'Social Commerce'],
      feed: ['Google / Feeds', 'Google / Feeds'],
    };
    return isEs ? map[c][0] : map[c][1];
  };

  const syncFeatureLabel = (f: 'inventory' | 'orders' | 'pricing' | 'tracking') => {
    const map = {
      inventory: ['Inventario', 'Inventory'],
      orders: ['Pedidos', 'Orders'],
      pricing: ['Precios', 'Pricing'],
      tracking: ['Guías', 'Tracking'],
    };
    return isEs ? map[f][0] : map[f][1];
  };

  return (
    <div className="space-y-6">
      {/* Real-Time Amazon SP-API Haute Perfumery Sync */}
      <AmazonSpApiPerfumeryPanel inventory={inventory} />

      {/* Header KPIs */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Integración Omnicanal · Marketplaces y E-Commerce'
              : 'Omnichannel Integration · Marketplaces & E-Commerce'}
          </p>
          <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Amazon, eBay, Shopify, WooCommerce, Mercado Libre, Etsy y más'
              : 'Amazon, eBay, Shopify, WooCommerce, Mercado Libre, Etsy & more'}
          </h4>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Activa y configura tus cuentas de vendedor, exporta feeds de catálogo (TSV, CSV y XML) directamente desde tu inventario y consulta el estado de las credenciales API en el servidor.'
              : 'Activate and configure seller accounts, export catalog feeds (TSV, CSV, and XML) directly from your inventory, and check server-side API credential readiness.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchServerStatus()}
          disabled={checkingApi}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] ${checkingApi ? 'animate-spin' : ''}`} />
          <span>{isEs ? 'Verificar APIs del servidor' : 'Check server APIs'}</span>
        </button>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Plataformas disponibles' : 'Supported platforms'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {stats.totalCatalog}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Canales activos' : 'Active channels'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {stats.connectedCount}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'APIs con credenciales en servidor' : 'APIs configured on server'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {stats.configuredApiCount} / {stats.totalCatalog}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-lg px-4 py-2.5 border border-[#487A35]/40 bg-[#487A35]/10 text-xs font-medium text-[#2E5420] dark:text-[#86C46D]"
        >
          {notice}
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'marketplace', 'ecommerce', 'social', 'feed'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                  : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
              }`}
            >
              {cat === 'all' ? (isEs ? 'Todas' : 'All') : categoryLabel(cat)}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] md:w-72">
          <Search className="w-4 h-4 text-[#536480] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEs ? 'Buscar Amazon, eBay, Shopify...' : 'Search Amazon, eBay, Shopify...'}
            className={`${inputCls} pl-9`}
          />
        </div>
      </div>

      {/* Inline Configuration Panel */}
      {editingPlatform && (
        <form
          onSubmit={handleSavePlatform}
          className="rounded-xl p-6 surface-card-gold border border-[#D99A24]/60 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="w-10 h-10 rounded-lg text-white font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0"
                style={{ backgroundColor: editingPlatform.accentColor }}
              >
                {editingPlatform.shortCode}
              </span>
              <div>
                <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? `Configurar ${editingPlatform.name}` : `Configure ${editingPlatform.name}`}
                </h5>
                <p className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                  {editingPlatform.protocol} · Webhook: /api/webhooks/marketplaces/{editingPlatform.id}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingPlatform(null)}
              aria-label={isEs ? 'Cerrar' : 'Close'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#061A40]/15 dark:border-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'URL de tienda o usuario' : 'Storefront URL or handle'}
              </span>
              <input
                value={cfgUrl}
                onChange={(e) => setCfgUrl(e.target.value)}
                placeholder={editingPlatform.sellerPortalUrl}
                className={inputCls}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'ID de Vendedor / Tienda (Merchant ID)' : 'Seller / Store ID'}
              </span>
              <input
                value={cfgSellerId}
                onChange={(e) => setCfgSellerId(e.target.value)}
                placeholder={isEs ? 'Ej. A1B2C3D4E5' : 'e.g. A1B2C3D4E5'}
                className={inputCls}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Región / Marketplace' : 'Region / Marketplace'}
              </span>
              <select value={cfgRegion} onChange={(e) => setCfgRegion(e.target.value)} className={inputCls}>
                {editingPlatform.regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgSyncInventory}
                onChange={(e) => setCfgSyncInventory(e.target.checked)}
              />
              <span>{isEs ? 'Sincronizar inventario' : 'Sync inventory'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgSyncOrders}
                onChange={(e) => setCfgSyncOrders(e.target.checked)}
              />
              <span>{isEs ? 'Importar pedidos' : 'Import orders'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgSyncPricing}
                onChange={(e) => setCfgSyncPricing(e.target.checked)}
              />
              <span>{isEs ? 'Sincronizar precios' : 'Sync pricing'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgSyncTracking}
                onChange={(e) => setCfgSyncTracking(e.target.checked)}
              />
              <span>{isEs ? 'Enviar guías de rastreo' : 'Push tracking'}</span>
            </label>
          </div>

          <div className="rounded-lg p-3 bg-[#061A40]/5 dark:bg-white/5 text-[11px] text-[#536480] dark:text-[#C9CCD0] space-y-1">
            <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Variables de entorno requeridas en el servidor para sincronización API en vivo:'
                : 'Required server environment variables for live API sync:'}
            </p>
            <p className="font-mono-tabular break-all">
              {editingPlatform.requiredEnvVars.join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingPlatform(null)}
              className="px-4 py-2 min-h-[42px] rounded-lg border border-[#061A40]/15 dark:border-white/15 text-xs font-medium cursor-pointer"
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              <Check className="w-4 h-4 text-[#FFD86A]" />
              <span>{isEs ? 'Guardar y activar canal' : 'Save & activate channel'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Platforms Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredPlatforms.map((platform) => {
          const connected = channelByPlatformId[platform.id];
          const srv = serverStatus[platform.id];
          const isApiReady = Boolean(srv?.configured);

          return (
            <article
              key={platform.id}
              className={`rounded-xl p-5 surface-card flex flex-col justify-between gap-4 border ${
                connected?.enabled
                  ? 'border-[#487A35]/45 dark:border-[#86C46D]/45'
                  : 'border-[#061A40]/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-lg text-white font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: platform.accentColor }}
                    >
                      {platform.shortCode}
                    </span>
                    <div className="min-w-0">
                      <h5 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {platform.name}
                      </h5>
                      <p className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4] truncate">
                        {platform.protocol}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono-tabular font-semibold uppercase tracking-wider shrink-0 ${
                      connected?.enabled
                        ? 'text-[#2E5420] dark:text-[#86C46D]'
                        : 'text-[#536480] dark:text-[#98A9C4]'
                    }`}
                  >
                    {connected?.enabled
                      ? isEs
                        ? 'Activo'
                        : 'Active'
                      : isEs
                      ? 'Disponible'
                      : 'Available'}
                  </span>
                </div>

                <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                  {isEs ? platform.descriptionEs : platform.descriptionEn}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#536480] dark:text-[#98A9C4]">
                  <span className="font-mono-tabular">
                    {isEs ? 'Regiones:' : 'Regions:'} {platform.regions.slice(0, 4).join(', ')}
                    {platform.regions.length > 4 ? ` +${platform.regions.length - 4}` : ''}
                  </span>
                  <span>·</span>
                  <span>
                    {platform.syncFeatures.map(syncFeatureLabel).join(' / ')}
                  </span>
                </div>

                <p
                  className={`text-[11px] font-mono-tabular ${
                    isApiReady
                      ? 'text-[#2E5420] dark:text-[#86C46D]'
                      : 'text-[#8A5510] dark:text-[#FFD86A]'
                  }`}
                >
                  {isApiReady
                    ? isEs
                      ? 'Credenciales API detectadas en servidor'
                      : 'Server API credentials detected'
                    : isEs
                    ? 'Feed listo · API pendiente en Secrets'
                    : 'Feed ready · API keys pending in Secrets'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#061A40]/8 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => openConfig(platform)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 text-[#FFD86A]" />
                  <span>
                    {connected
                      ? isEs
                        ? 'Configurar'
                        : 'Configure'
                      : isEs
                      ? 'Integrar'
                      : 'Connect'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportFeed(platform)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium cursor-pointer"
                  title={isEs ? 'Exportar catálogo desde Inventario' : 'Export catalog from Inventory'}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Feed</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyWebhook(platform.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs cursor-pointer"
                  title={isEs ? 'Copiar URL de Webhook' : 'Copy Webhook URL'}
                >
                  {copiedId === platform.id ? (
                    <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" />
                  ) : (
                    <Webhook className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={platform.sellerPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs ml-auto"
                  title={isEs ? 'Abrir portal oficial del vendedor' : 'Open official seller portal'}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {/* Configured & Custom Channels Table */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Canales de Venta Conectados' : 'Connected Sales Channels'}
            </h4>
          </div>
          <span className="text-xs font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
            {channels.length} {isEs ? 'registrados' : 'registered'}
          </span>
        </div>

        {/* Add Custom Channel Row */}
        <form
          onSubmit={handleAddCustomChannel}
          className="px-6 py-4 border-b border-[#061A40]/8 dark:border-[#C9CCD0]/10 grid grid-cols-1 md:grid-cols-4 gap-2.5"
        >
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={isEs ? 'Otro canal personalizado *' : 'Other custom channel *'}
            className={inputCls}
            required
          />
          <select
            value={customType}
            onChange={(e) => setCustomType(e.target.value as SalesChannel['channelType'])}
            className={inputCls}
          >
            <option value="marketplace">Marketplace</option>
            <option value="online_store">{isEs ? 'Tienda Online' : 'Online Store'}</option>
            <option value="mobile_app">{isEs ? 'App Móvil' : 'Mobile App'}</option>
            <option value="social">{isEs ? 'Red Social' : 'Social'}</option>
          </select>
          <input
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder={isEs ? 'URL o usuario' : 'URL or handle'}
            className={inputCls}
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#FFD86A]" />
            <span>{isEs ? 'Agregar canal' : 'Add channel'}</span>
          </button>
        </form>

        <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
          {channels.length === 0 ? (
            <p className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
              {isEs
                ? 'Aún no has activado ningún canal. Haz clic en "Integrar" en Amazon, eBay, Shopify u otra plataforma de arriba.'
                : 'No channels activated yet. Click "Connect" on Amazon, eBay, Shopify, or any platform above.'}
            </p>
          ) : (
            channels.map((ch) => {
              const spec = MARKETPLACE_PLATFORMS.find((p) => p.id === ch.platformId);
              return (
                <div
                  key={ch.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {spec ? (
                      <span
                        className="w-9 h-9 rounded-lg text-white font-mono-tabular text-[10px] font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: spec.accentColor }}
                      >
                        {spec.shortCode}
                      </span>
                    ) : (
                      <span className="w-9 h-9 rounded-lg bg-[#06489A]/15 text-[#06489A] dark:text-[#FFD86A] flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {ch.name}
                        {ch.region ? ` · ${ch.region}` : ''}
                      </p>
                      <p className="text-[#536480] dark:text-[#98A9C4] truncate">
                        {ch.sellerAccountId ? `ID: ${ch.sellerAccountId} · ` : ''}
                        {ch.handleOrUrl || '—'} · {isEs ? 'Últ. act.:' : 'Updated:'} {ch.lastSyncedAt}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {spec && (
                      <button
                        type="button"
                        onClick={() => handleExportFeed(spec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Feed</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeChannels((prev) =>
                          prev.map((x) => (x.id === ch.id ? { ...x, enabled: !x.enabled } : x))
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border font-medium cursor-pointer ${
                        ch.enabled
                          ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]'
                          : 'border-[#061A40]/15 text-[#536480]'
                      }`}
                    >
                      {ch.enabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>
                        {ch.enabled
                          ? isEs
                            ? 'Activo'
                            : 'Active'
                          : isEs
                          ? 'Pausado'
                          : 'Paused'}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={isEs ? 'Eliminar canal' : 'Remove channel'}
                      onClick={() =>
                        onChangeChannels((prev) => prev.filter((x) => x.id !== ch.id))
                      }
                      className="w-8 h-8 inline-flex items-center justify-center rounded border border-red-500/30 text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
