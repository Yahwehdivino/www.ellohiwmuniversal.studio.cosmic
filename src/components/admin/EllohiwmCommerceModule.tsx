import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import {
  BillingInterval,
  exportRowsToCsv,
  InvoiceStatus,
  PaymentLinkConfig,
  EllohiwmInvoice,
  EllohiwmProduct,
  EllohiwmTransaction,
  UnifiedWebhookEvent,
  WONDERA_COMMERCE_TAB_KEY,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';
import { WonderaCreditsBillingPanel } from './WonderaCreditsBillingPanel';

type CommerceTab = 'products' | 'credits' | 'subscriptions' | 'invoices' | 'links';

const DIVISION_CODES = ['DIV-LUX', 'DIV-TECH', 'DIV-WELL', 'DIV-HOPE', 'DIV-CINE', 'DIV-CONST', 'DIV-COSM', 'CORP'];

export function EllohiwmCommerceModule() {
  const { language, openCheckout } = useApp();
  const isEs = language === 'es';
  const { state, updateState } = useUnifiedPlatform();

  const [tab, setTab] = useState<CommerceTab>(() => {
    try {
      const requested = sessionStorage.getItem(WONDERA_COMMERCE_TAB_KEY);
      if (requested === 'credits') {
        sessionStorage.removeItem(WONDERA_COMMERCE_TAB_KEY);
        return 'credits';
      }
    } catch {
      // Ignore storage restrictions
    }
    return 'products';
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewLink, setPreviewLink] = useState<PaymentLinkConfig | null>(null);

  useEffect(() => {
    try {
      const requested = sessionStorage.getItem(WONDERA_COMMERCE_TAB_KEY);
      if (requested === 'credits') {
        sessionStorage.removeItem(WONDERA_COMMERCE_TAB_KEY);
        setTab('credits');
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  // Add product form
  const [prodName, setProdName] = useState('');
  const [prodAmount, setProdAmount] = useState('120');
  const [prodInterval, setProdInterval] = useState<BillingInterval>('one_time');
  const [prodDivision, setProdDivision] = useState('DIV-LUX');
  const [prodUrl, setProdUrl] = useState('');

  // Add invoice form
  const [invCustomerId, setInvCustomerId] = useState(state.customers[0]?.id || '');
  const [invProductId, setInvProductId] = useState(state.products[0]?.id || '');

  // Add payment link form
  const [linkProductId, setLinkProductId] = useState(state.products[0]?.id || '');
  const [linkSlug, setLinkSlug] = useState('');
  const [linkCurrency, setLinkCurrency] = useState<'USD' | 'EUR'>('USD');

  const mrr = useMemo(
    () =>
      state.subscriptions
        .filter((s) => s.status === 'active')
        .reduce((acc, s) => acc + (s.interval === 'month' ? s.amountUsd : s.amountUsd / 12), 0),
    [state.subscriptions]
  );

  const openInvoicesTotal = useMemo(
    () =>
      state.invoices
        .filter((inv) => inv.status === 'open')
        .reduce((acc, inv) => acc + inv.amountUsd, 0),
    [state.invoices]
  );

  const intervalLabel = (interval: BillingInterval) => {
    if (interval === 'month') return isEs ? 'Mensual' : 'Monthly';
    if (interval === 'year') return isEs ? 'Anual' : 'Annual';
    return isEs ? 'Pago único' : 'One-time';
  };

  const buildPaymentUrl = (link: PaymentLinkConfig) =>
    `https://${BRAND.officialDomain}/pay/${encodeURIComponent(link.slug)}?div=${encodeURIComponent(
      link.divisionCode
    )}&currency=${link.currency}&amount=${link.amountUsd}`;

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(prodAmount);
    if (!prodName.trim() || !Number.isFinite(amount) || amount <= 0) return;
    const cleanUrl = prodUrl.trim();
    const safeUrl = cleanUrl.toLowerCase().startsWith('https://') ? cleanUrl : undefined;
    try {
      const res = await fetch('/api/ellohiwm-pay/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: prodName.trim(),
          unitAmountUsd: amount,
          interval: prodInterval,
          divisionCode: prodDivision,
          linkedUrl: safeUrl,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; product?: EllohiwmProduct };
      if (res.ok && data.ok && data.product) {
        updateState((prev) => ({ ...prev, products: [data.product!, ...prev.products] }));
        setProdName('');
        setProdUrl('');
      }
    } catch {
      // Ignore transient network errors
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cus = state.customers.find((c) => c.id === invCustomerId) || state.customers[0];
    const prod = state.products.find((p) => p.id === invProductId) || state.products[0];
    if (!cus || !prod) return;
    try {
      const res = await fetch('/api/ellohiwm-pay/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: cus.id,
          customerName: cus.name,
          productName: isEs ? prod.nameEs : prod.nameEn,
          amountUsd: prod.unitAmountUsd,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; invoice?: EllohiwmInvoice };
      if (res.ok && data.ok && data.invoice) {
        updateState((prev) => ({ ...prev, invoices: [data.invoice!, ...prev.invoices] }));
      }
    } catch {
      // Ignore transient network errors
    }
  };

  const handleCollectInvoice = async (inv: EllohiwmInvoice) => {
    try {
      const cus = state.customers.find((c) => c.id === inv.customerId);
      const res = await fetch(`/api/ellohiwm-pay/invoices/${encodeURIComponent(inv.id)}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountUsd: inv.amountUsd,
          customerId: inv.customerId,
          customerName: inv.customerName,
          customerEmail: cus?.email || 'facturacion@ellohiwmuniversal.cosmic',
          productName: inv.productName,
          invoiceNumber: inv.number,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        transaction?: EllohiwmTransaction;
        webhookEvent?: UnifiedWebhookEvent;
      };
      if (res.ok && data.ok) {
        updateState((prev) => ({
          ...prev,
          invoices: prev.invoices.map((item) =>
            item.id === inv.id ? { ...item, status: 'paid' } : item
          ),
          transactions: data.transaction ? [data.transaction, ...prev.transactions] : prev.transactions,
          webhookEvents: data.webhookEvent
            ? [data.webhookEvent, ...prev.webhookEvents]
            : prev.webhookEvents,
        }));
      }
    } catch {
      // Ignore transient errors
    }
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = state.products.find((p) => p.id === linkProductId) || state.products[0];
    if (!prod) return;
    try {
      const res = await fetch('/api/ellohiwm-pay/payment-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prod.id,
          productName: isEs ? prod.nameEs : prod.nameEn,
          divisionCode: prod.divisionCode,
          amountUsd: prod.unitAmountUsd,
          currency: linkCurrency,
          interval: prod.interval,
          slug: linkSlug.trim(),
          linkedUrl: prod.linkedUrl,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; paymentLink?: PaymentLinkConfig };
      if (res.ok && data.ok && data.paymentLink) {
        updateState((prev) => ({
          ...prev,
          paymentLinks: [
            data.paymentLink!,
            ...prev.paymentLinks.filter((l) => l.slug !== data.paymentLink!.slug),
          ],
        }));
        setLinkSlug('');
      }
    } catch {
      // Ignore transient errors
    }
  };

  const invoiceStatusText = (st: InvoiceStatus) => {
    if (st === 'paid') return isEs ? 'Pagada' : 'Paid';
    if (st === 'open') return isEs ? 'Abierta' : 'Open';
    if (st === 'draft') return isEs ? 'Borrador' : 'Draft';
    return isEs ? 'Anulada' : 'Void';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'EllohiwmCorporation · Comercio Unificado'
              : 'EllohiwmCorporation · Unified Commerce'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Catálogo, Suscripciones, Facturas y Enlaces de Pago'
              : 'Catalog, Subscriptions, Invoices & Payment Links'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Administre en un solo lugar las ofertas de las siete divisiones de ELLOHIWM® y las renovaciones técnicas de EllohiwmCorporation con cálculo automático de MRR/ARR y enlaces de cobro.'
              : 'Manage ELLOHIWM’s seven divisional offerings alongside EllohiwmCorporation infrastructure renewals with live MRR/ARR tracking, invoices, and checkout links.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportRowsToCsv(
              'ellohiwmcorporation_catalogo.csv',
              ['ID', 'Producto', 'Division', 'Origen', 'Precio_USD', 'Ciclo', 'Activo'],
              state.products.map((p) => [
                p.id,
                isEs ? p.nameEs : p.nameEn,
                p.divisionCode,
                p.source,
                p.unitAmountUsd,
                p.interval,
                p.active ? 'SI' : 'NO',
              ])
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
          <span>{isEs ? 'Exportar catálogo CSV' : 'Export catalog CSV'}</span>
        </button>
      </section>

      <div className="rounded-lg px-4 py-3 border border-[#487A35]/35 bg-[#487A35]/8 dark:bg-[#487A35]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? `Comercio y Facturación 100% Independientes bajo ${BRAND.officialDomain}: los productos, suscripciones, facturas, créditos Wondera AI y enlaces /pay/:slug operan con el motor propio del servidor sin dependencia de pasarelas externas.`
            : `100% Independent Commerce & Invoicing on ${BRAND.officialDomain}: products, subscriptions, invoices, Wondera AI credits, and /pay/:slug links run on the company's own server engine without third-party gateways.`}
        </span>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">MRR</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            ${Math.round(mrr).toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">ARR</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            ${Math.round(mrr * 12).toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Facturas abiertas' : 'Open invoices'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            ${openInvoicesTotal.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Enlaces activos' : 'Active links'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#06489A] dark:text-[#21A8F6]">
            {state.paymentLinks.filter((l) => l.active).length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {(
          [
            { id: 'products', icon: ShoppingBag, es: 'Productos y Precios', en: 'Products & Prices' },
            { id: 'credits', icon: Coins, es: 'Créditos Wondera AI', en: 'Wondera AI Credits' },
            { id: 'subscriptions', icon: RefreshCw, es: 'Suscripciones y MRR', en: 'Subscriptions & MRR' },
            { id: 'invoices', icon: FileText, es: 'Facturas (Invoices)', en: 'Invoices' },
            { id: 'links', icon: Link2, es: 'Enlaces de Pago', en: 'Payment Links' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const pendingCreditsCount =
            item.id === 'credits'
              ? (state.creditOrders || []).filter((o) => o.status === 'pending_charge').length
              : 0;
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
              {pendingCreditsCount > 0 && (
                <span className="font-mono-tabular px-1.5 py-0.5 rounded bg-[#D99A24]/25 text-[#FFD86A] text-[10px]">
                  {pendingCreditsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'credits' && <WonderaCreditsBillingPanel />}

      {tab === 'products' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddProduct(e)} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Crear producto o plan unificado' : 'Create unified product or plan'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <input
                type="text"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder={isEs ? 'Nombre del producto' : 'Product name'}
                aria-label={isEs ? 'Nombre del producto' : 'Product name'}
                className="md:col-span-2 min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
              <input
                type="number"
                min="1"
                value={prodAmount}
                onChange={(e) => setProdAmount(e.target.value)}
                aria-label={isEs ? 'Precio en USD' : 'Price in USD'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
              <select
                value={prodInterval}
                onChange={(e) => setProdInterval(e.target.value as BillingInterval)}
                aria-label={isEs ? 'Frecuencia de cobro' : 'Billing interval'}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="one_time">{intervalLabel('one_time')}</option>
                <option value="month">{intervalLabel('month')}</option>
                <option value="year">{intervalLabel('year')}</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Agregar' : 'Add'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={prodUrl}
                onChange={(e) => setProdUrl(e.target.value)}
                placeholder={isEs ? 'Dominio o URL HTTPS vinculada (opcional, ej. https://www.wondera.ai/create)' : 'Linked HTTPS domain/URL (optional)'}
                aria-label={isEs ? 'URL del dominio vinculada' : 'Linked domain URL'}
                className="flex-1 min-w-[240px] min-h-[40px] px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
              <span className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'División:' : 'Division:'}
              </span>
              {DIVISION_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={prodDivision === code}
                  onClick={() => setProdDivision(code)}
                  className={`px-2.5 py-1 min-h-[34px] rounded-md text-xs font-mono-tabular border cursor-pointer ${
                    prodDivision === code
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.products.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin productos registrados.' : 'No products recorded.'}
                </div>
              ) : (
                state.products.map((prod) => (
                <div key={prod.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs ? prod.nameEs : prod.nameEn}
                    </p>
                    <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                      <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">{prod.divisionCode}</span> · {prod.source.toUpperCase()} · {isEs ? prod.descriptionEs : prod.descriptionEn}
                    </p>
                    {prod.linkedUrl && (
                      <a
                        href={prod.linkedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#06489A] dark:text-[#21A8F6] hover:underline pt-0.5"
                      >
                        <span>{prod.linkedUrl}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      ${prod.unitAmountUsd} USD / {intervalLabel(prod.interval)}
                    </span>
                    <button
                      type="button"
                      aria-pressed={prod.active}
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          products: prev.products.map((p) =>
                            p.id === prod.id ? { ...p, active: !p.active } : p
                          ),
                        }))
                      }
                      className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer ${
                        prod.active
                          ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                          : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                      }`}
                    >
                      {prod.active ? (isEs ? 'Activo' : 'Active') : isEs ? 'Archivado' : 'Archived'}
                    </button>
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'subscriptions' && (
        <section className="rounded-xl surface-card overflow-hidden">
          <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
            {state.subscriptions.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Sin suscripciones activas.' : 'No subscriptions recorded.'}
              </div>
            ) : (
              state.subscriptions.map((sub) => (
              <div key={sub.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {sub.customerName} — {sub.productName}
                  </p>
                  <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4]">
                    {sub.id} · ${sub.amountUsd} USD / {sub.interval === 'month' ? (isEs ? 'mes' : 'mo') : isEs ? 'año' : 'yr'} · {isEs ? 'Renueva:' : 'Renews:'} {sub.currentPeriodEnd}
                    {sub.linkedDomain ? ` · ${sub.linkedDomain}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(['active', 'paused', 'canceled'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={sub.status === st}
                      onClick={() => {
                        void fetch(`/api/ellohiwm-pay/subscriptions/${encodeURIComponent(sub.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ status: st }),
                        }).catch(() => {});
                        updateState((prev) => ({
                          ...prev,
                          subscriptions: prev.subscriptions.map((item) =>
                            item.id === sub.id ? { ...item, status: st } : item
                          ),
                        }));
                      }}
                      className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer ${
                        sub.status === st
                          ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                          : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                      }`}
                    >
                      {st === 'active'
                        ? isEs ? 'Activa' : 'Active'
                        : st === 'paused'
                        ? isEs ? 'Pausada' : 'Paused'
                        : isEs ? 'Cancelada' : 'Canceled'}
                    </button>
                  ))}
                </div>
              </div>
            ))
            )}
          </div>
        </section>
      )}

      {tab === 'invoices' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleCreateInvoice(e)} className="rounded-xl p-6 surface-card flex flex-col md:flex-row items-stretch md:items-end gap-3">
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Cliente' : 'Customer'}
              </label>
              <select
                value={invCustomerId}
                onChange={(e) => setInvCustomerId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Concepto / Producto' : 'Line item / Product'}
              </label>
              <select
                value={invProductId}
                onChange={(e) => setInvProductId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isEs ? p.nameEs : p.nameEn} (${p.unitAmountUsd})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={state.customers.length === 0 || state.products.length === 0}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-[#06489A] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Emitir factura' : 'Create invoice'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.invoices.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin facturas emitidas.' : 'No invoices recorded.'}
                </div>
              ) : (
                state.invoices.map((inv) => (
                <div key={inv.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">{inv.number}</span> · {inv.customerName}
                    </p>
                    <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                      {inv.productName} · <span className="font-mono-tabular">${inv.amountUsd.toLocaleString('en-US')} USD</span> · {isEs ? 'Vence:' : 'Due:'} {inv.dueDate}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {inv.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => void handleCollectInvoice(inv)}
                        className="px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium bg-[#487A35] hover:bg-[#3B682A] text-white border border-[#86C46D]/50 cursor-pointer"
                      >
                        {isEs ? 'Cobrar ahora' : 'Collect now'}
                      </button>
                    )}
                    {(['draft', 'open', 'paid', 'void'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={inv.status === st}
                        onClick={() => {
                          void fetch(`/api/ellohiwm-pay/invoices/${encodeURIComponent(inv.id)}/status`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: st }),
                          }).catch(() => {});
                          updateState((prev) => ({
                            ...prev,
                            invoices: prev.invoices.map((item) =>
                              item.id === inv.id ? { ...item, status: st } : item
                            ),
                          }));
                        }}
                        className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer ${
                          inv.status === st
                            ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                            : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        {invoiceStatusText(st)}
                      </button>
                    ))}
                  </div>
                </div>
              ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'links' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleCreateLink(e)} className="rounded-xl p-6 surface-card grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <select
              value={linkProductId}
              onChange={(e) => setLinkProductId(e.target.value)}
              aria-label={isEs ? 'Producto para enlace' : 'Product for payment link'}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {isEs ? p.nameEs : p.nameEn}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={linkSlug}
              onChange={(e) => setLinkSlug(e.target.value)}
              placeholder={isEs ? 'slug-del-enlace' : 'payment-link-slug'}
              aria-label={isEs ? 'Slug de URL' : 'URL slug'}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
            <select
              value={linkCurrency}
              onChange={(e) => setLinkCurrency(e.target.value as 'USD' | 'EUR')}
              aria-label={isEs ? 'Moneda' : 'Currency'}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <button
              type="submit"
              disabled={state.products.length === 0}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#06489A] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Crear enlace' : 'Create link'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.paymentLinks.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'Sin enlaces de pago creados.' : 'No payment links created.'}
                </div>
              ) : (
                state.paymentLinks.map((link) => {
                const url = buildPaymentUrl(link);
                return (
                  <div key={link.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {link.productName} · <span className="font-mono-tabular">{link.amountUsd} {link.currency}</span>
                      </p>
                      <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] truncate">
                        {url}
                      </p>
                      {link.linkedUrl && (
                        <a
                          href={link.linkedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#06489A] dark:text-[#21A8F6] hover:underline"
                        >
                          <span>{link.linkedUrl}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(link.id, url)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                      >
                        {copiedId === link.id ? (
                          <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedId === link.id ? (isEs ? 'Copiado' : 'Copied') : isEs ? 'Copiar URL' : 'Copy URL'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCheckout(link.slug)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-md bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
                        <span>{isEs ? 'Abrir Checkout Propio' : 'Open Native Checkout'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewLink(link)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                      >
                        <span>{isEs ? 'Resumen' : 'Summary'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
              )}
            </div>
          </section>
        </div>
      )}

      {/* Checkout Link Preview Modal */}
      {previewLink && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Vista previa de Checkout' : 'Checkout preview'}
        >
          <div className="w-full max-w-md rounded-xl surface-card-gold p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
                  {BRAND.shortName} · {previewLink.divisionCode}
                </p>
                <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {previewLink.productName}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLink(null)}
                aria-label={isEs ? 'Cerrar vista previa' : 'Close preview'}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-mono-tabular text-3xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              ${previewLink.amountUsd} <span className="text-sm font-normal text-[#536480] dark:text-[#C9CCD0]">{previewLink.currency} · {intervalLabel(previewLink.interval)}</span>
            </p>
            {previewLink.linkedUrl && (
              <div className="rounded-lg p-3 bg-[#061A40]/5 dark:bg-white/5 border border-[#061A40]/10 dark:border-white/10 space-y-1">
                <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Dominio / destino de cobro vinculado:' : 'Linked billing domain / target:'}
                </p>
                <a
                  href={previewLink.linkedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline break-all"
                >
                  <span>{previewLink.linkedUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? `Checkout propio e independiente sobre ${BRAND.officialDomain}/pay/${previewLink.slug} con evaluación Radar y recibo HMAC-SHA256.`
                : `Independent native checkout on ${BRAND.officialDomain}/pay/${previewLink.slug} with Radar check and HMAC-SHA256 receipt.`}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetSlug = previewLink.slug;
                  setPreviewLink(null);
                  openCheckout(targetSlug);
                }}
                className="flex-1 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                {isEs ? 'Ir a pagar ahora' : 'Open checkout now'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewLink(null)}
                className="px-4 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-sm text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer"
              >
                {isEs ? 'Cerrar' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
