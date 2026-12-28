import { useEffect, useMemo, useState } from 'react';
import {
  Barcode,
  CalendarClock,
  CreditCard,
  Download,
  Globe,
  Minus,
  Package,
  Percent,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Store,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  AppointmentStatus,
  DEFAULT_STORE_OPS_STATE,
  InventoryItem,
  loadStoreOpsState,
  OrderChannel,
  OrderStatus,
  PosDevice,
  PosDeviceType,
  resetStoreOpsState,
  SalesChannel,
  saveStoreOpsState,
  ShippingZone,
  StoreAppointment,
  StoreCoupon,
  StoreOperationsState,
  StoreOrder,
  TaxRateRule,
} from '../../config/storeOperationsData';
import { exportRowsToCsv } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { SalesChannelsHub } from './SalesChannelsHub';

type StoreTab = 'orders' | 'inventory' | 'channels' | 'pos' | 'coupons' | 'shipping' | 'appointments';

const DIVISION_CODES = ['DIV-LUX', 'DIV-TECH', 'DIV-WELL', 'DIV-HOPE', 'DIV-CINE', 'DIV-CONST', 'DIV-COSM', 'CORP'];

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function EllohiwmStoreModule() {
  const { language } = useApp();
  const isEs = language === 'es';

  const [state, setState] = useState<StoreOperationsState>(() => loadStoreOpsState());
  const [tab, setTab] = useState<StoreTab>('orders');

  useEffect(() => {
    saveStoreOpsState(state);
  }, [state]);

  // Orders filters & form
  const [orderSearch, setOrderSearch] = useState('');
  const [orderChannelFilter, setOrderChannelFilter] = useState<'all' | OrderChannel>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [ordCustomer, setOrdCustomer] = useState('');
  const [ordEmail, setOrdEmail] = useState('');
  const [ordItems, setOrdItems] = useState('');
  const [ordChannel, setOrdChannel] = useState<OrderChannel>('online');
  const [ordDivision, setOrdDivision] = useState('DIV-LUX');
  const [ordSubtotal, setOrdSubtotal] = useState('');
  const [ordCouponCode, setOrdCouponCode] = useState('');
  const [ordShipping, setOrdShipping] = useState('0');
  const [ordTaxPct, setOrdTaxPct] = useState('0');

  // Inventory form
  const [invSearch, setInvSearch] = useState('');
  const [invName, setInvName] = useState('');
  const [invSku, setInvSku] = useState('');
  const [invBarcode, setInvBarcode] = useState('');
  const [invVariant, setInvVariant] = useState('');
  const [invDivision, setInvDivision] = useState('DIV-LUX');
  const [invQty, setInvQty] = useState('0');
  const [invThreshold, setInvThreshold] = useState('5');
  const [invPrice, setInvPrice] = useState('');

  // POS & Channels form
  const [devLabel, setDevLabel] = useState('');
  const [devType, setDevType] = useState<PosDeviceType>('smart_terminal');
  const [devLocation, setDevLocation] = useState('');
  const [devSerial, setDevSerial] = useState('');
  const [chanName, setChanName] = useState('');
  const [chanType, setChanType] = useState<SalesChannel['channelType']>('online_store');
  const [chanHandle, setChanHandle] = useState('');

  // Virtual Terminal quick sale
  const [vtCustomer, setVtCustomer] = useState('');
  const [vtConcept, setVtConcept] = useState('');
  const [vtAmount, setVtAmount] = useState('');

  // Coupons form
  const [cupCode, setCupCode] = useState('');
  const [cupType, setCupType] = useState<'percent' | 'fixed'>('percent');
  const [cupValue, setCupValue] = useState('');
  const [cupMinOrder, setCupMinOrder] = useState('0');
  const [cupLimit, setCupLimit] = useState('100');
  const [cupExpires, setCupExpires] = useState('');

  // Shipping & Tax forms
  const [shipZone, setShipZone] = useState('');
  const [shipRegions, setShipRegions] = useState('');
  const [shipMethod, setShipMethod] = useState<ShippingZone['method']>('flat');
  const [shipRate, setShipRate] = useState('');
  const [shipCarrier, setShipCarrier] = useState('');
  const [taxRegion, setTaxRegion] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [taxOnline, setTaxOnline] = useState(true);
  const [taxPos, setTaxPos] = useState(true);

  // Appointments form
  const [appClient, setAppClient] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appService, setAppService] = useState('');
  const [appSpecialist, setAppSpecialist] = useState('');
  const [appDateTime, setAppDateTime] = useState('');
  const [appDuration, setAppDuration] = useState('60');
  const [appPrice, setAppPrice] = useState('');
  const [appNotes, setAppNotes] = useState('');

  const kpis = useMemo(() => {
    const grossOrders = state.orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .reduce((sum, o) => sum + o.totalUsd, 0);
    const pendingOrders = state.orders.filter((o) => o.status === 'pending' || o.status === 'processing').length;
    const lowStock = state.inventory.filter((i) => i.stockQty <= i.lowStockThreshold).length;
    const activeCoupons = state.coupons.filter((c) => c.active).length;
    const upcomingAppointments = state.appointments.filter(
      (a) => a.status === 'scheduled' || a.status === 'confirmed'
    ).length;
    return { grossOrders, pendingOrders, lowStock, activeCoupons, upcomingAppointments };
  }, [state]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (orderChannelFilter !== 'all' && o.channel !== orderChannelFilter) return false;
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.itemSummary.toLowerCase().includes(q) ||
        o.trackingNumber.toLowerCase().includes(q)
      );
    });
  }, [state.orders, orderSearch, orderChannelFilter, orderStatusFilter]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return state.inventory;
    return state.inventory.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.barcode.toLowerCase().includes(q) ||
        i.variant.toLowerCase().includes(q)
    );
  }, [state.inventory, invSearch]);

  const handleResetLocal = () => {
    setState(resetStoreOpsState() || DEFAULT_STORE_OPS_STATE);
  };

  // --- Orders Handlers ---
  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const subtotal = Number(ordSubtotal);
    if (!ordCustomer.trim() || !ordItems.trim() || !Number.isFinite(subtotal) || subtotal <= 0) return;
    const shipping = Math.max(0, Number(ordShipping) || 0);
    const taxPct = Math.max(0, Number(ordTaxPct) || 0);
    let discount = 0;
    let appliedCouponId: string | null = null;
    if (ordCouponCode.trim()) {
      const codeUpper = ordCouponCode.trim().toUpperCase();
      const found = state.coupons.find(
        (c) =>
          c.active &&
          c.code.toUpperCase() === codeUpper &&
          subtotal >= c.minOrderUsd &&
          c.usedCount < c.usageLimit
      );
      if (found) {
        discount = found.discountType === 'percent' ? (subtotal * found.value) / 100 : found.value;
        discount = Math.min(subtotal, Math.round(discount * 100) / 100);
        appliedCouponId = found.id;
      }
    }
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(((taxable * taxPct) / 100) * 100) / 100;
    const total = Math.round((taxable + tax + shipping) * 100) / 100;
    const nextOrder: StoreOrder = {
      id: uid('ord'),
      orderNumber: `EC-${(1000 + state.orders.length + 1).toString()}`,
      customerName: ordCustomer.trim(),
      customerEmail: ordEmail.trim(),
      itemSummary: ordItems.trim(),
      channel: ordChannel,
      subtotalUsd: subtotal,
      discountUsd: discount,
      taxUsd: tax,
      shippingUsd: shipping,
      totalUsd: total,
      status: ordChannel === 'pos' ? 'delivered' : 'pending',
      trackingNumber: '',
      divisionCode: ordDivision,
      createdAt: todayStamp(),
    };
    setState((prev) => ({
      ...prev,
      orders: [nextOrder, ...prev.orders],
      coupons: appliedCouponId
        ? prev.coupons.map((c) =>
            c.id === appliedCouponId ? { ...c, usedCount: c.usedCount + 1 } : c
          )
        : prev.coupons,
    }));
    setOrdCustomer('');
    setOrdEmail('');
    setOrdItems('');
    setOrdSubtotal('');
    setOrdCouponCode('');
    setOrdShipping('0');
    setOrdTaxPct('0');
  };

  const handleOrderStatus = (id: string, status: OrderStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === id ? { ...o, status } : o)),
    }));
  };

  const handleOrderTracking = (id: string, trackingNumber: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === id ? { ...o, trackingNumber } : o)),
    }));
  };

  // --- Inventory Handlers ---
  const handleAddInventory = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(invPrice);
    if (!invName.trim() || !invSku.trim() || !Number.isFinite(price) || price < 0) return;
    const item: InventoryItem = {
      id: uid('inv'),
      name: invName.trim(),
      sku: invSku.trim().toUpperCase(),
      barcode: invBarcode.trim(),
      variant: invVariant.trim() || (isEs ? 'Estándar' : 'Standard'),
      divisionCode: invDivision,
      stockQty: Math.max(0, Math.floor(Number(invQty) || 0)),
      lowStockThreshold: Math.max(0, Math.floor(Number(invThreshold) || 5)),
      unitPriceUsd: price,
      updatedAt: todayStamp(),
    };
    setState((prev) => ({ ...prev, inventory: [item, ...prev.inventory] }));
    setInvName('');
    setInvSku('');
    setInvBarcode('');
    setInvVariant('');
    setInvQty('0');
    setInvPrice('');
  };

  const handleAdjustStock = (id: string, delta: number) => {
    const target = state.inventory.find((i) => i.id === id);
    const nextQty = target ? Math.max(0, target.stockQty + delta) : 0;
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) =>
        i.id === id ? { ...i, stockQty: Math.max(0, i.stockQty + delta), updatedAt: todayStamp() } : i
      ),
    }));
    if (target && target.divisionCode === 'DIV-LUX') {
      void fetch('/api/amazon-sp-api/sync-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trigger: 'inventory_change',
          updates: [{ sku: target.sku, quantity: nextQty }],
        }),
      }).catch(() => undefined);
    }
  };

  // --- POS & Channels Handlers ---
  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!devLabel.trim()) return;
    const device: PosDevice = {
      id: uid('pos'),
      label: devLabel.trim(),
      deviceType: devType,
      location: devLocation.trim() || (isEs ? 'Principal' : 'Main'),
      serialCode: devSerial.trim().toUpperCase() || `EC-${Date.now().toString().slice(-6)}`,
      status: 'online',
      createdAt: todayStamp(),
    };
    setState((prev) => ({ ...prev, posDevices: [device, ...prev.posDevices] }));
    setDevLabel('');
    setDevLocation('');
    setDevSerial('');
  };

  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chanName.trim()) return;
    const channel: SalesChannel = {
      id: uid('ch'),
      name: chanName.trim(),
      channelType: chanType,
      handleOrUrl: chanHandle.trim(),
      enabled: true,
      lastSyncedAt: todayStamp(),
    };
    setState((prev) => ({ ...prev, salesChannels: [channel, ...prev.salesChannels] }));
    setChanName('');
    setChanHandle('');
  };

  const handleVirtualTerminalSale = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(vtAmount);
    if (!vtCustomer.trim() || !vtConcept.trim() || !Number.isFinite(amount) || amount <= 0) return;
    const order: StoreOrder = {
      id: uid('ord'),
      orderNumber: `POS-${(1000 + state.orders.length + 1).toString()}`,
      customerName: vtCustomer.trim(),
      customerEmail: '',
      itemSummary: vtConcept.trim(),
      channel: 'pos',
      subtotalUsd: amount,
      discountUsd: 0,
      taxUsd: 0,
      shippingUsd: 0,
      totalUsd: amount,
      status: 'delivered',
      trackingNumber: 'IN-PERSON',
      divisionCode: 'CORP',
      createdAt: todayStamp(),
    };
    setState((prev) => ({ ...prev, orders: [order, ...prev.orders] }));
    setVtCustomer('');
    setVtConcept('');
    setVtAmount('');
    setTab('orders');
  };

  // --- Coupons Handlers ---
  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(cupValue);
    if (!cupCode.trim() || !Number.isFinite(val) || val <= 0) return;
    const coupon: StoreCoupon = {
      id: uid('cup'),
      code: cupCode.trim().toUpperCase(),
      discountType: cupType,
      value: cupType === 'percent' ? Math.min(100, val) : val,
      minOrderUsd: Math.max(0, Number(cupMinOrder) || 0),
      usageLimit: Math.max(1, Math.floor(Number(cupLimit) || 100)),
      usedCount: 0,
      expiresAt: cupExpires || '—',
      active: true,
    };
    setState((prev) => ({ ...prev, coupons: [coupon, ...prev.coupons] }));
    setCupCode('');
    setCupValue('');
    setCupExpires('');
  };

  // --- Shipping & Tax Handlers ---
  const handleAddShippingZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipZone.trim() || !shipRegions.trim()) return;
    const zone: ShippingZone = {
      id: uid('shp'),
      zoneName: shipZone.trim(),
      regions: shipRegions.trim(),
      method: shipMethod,
      rateUsd: Math.max(0, Number(shipRate) || 0),
      carrierName: shipCarrier.trim() || (isEs ? 'Estándar' : 'Standard'),
      enabled: true,
    };
    setState((prev) => ({ ...prev, shippingZones: [zone, ...prev.shippingZones] }));
    setShipZone('');
    setShipRegions('');
    setShipRate('');
    setShipCarrier('');
  };

  const handleAddTaxRate = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(taxRate);
    if (!taxRegion.trim() || !Number.isFinite(rate) || rate < 0) return;
    const rule: TaxRateRule = {
      id: uid('tax'),
      region: taxRegion.trim(),
      ratePercent: Math.min(100, rate),
      appliesOnline: taxOnline,
      appliesPos: taxPos,
      enabled: true,
    };
    setState((prev) => ({ ...prev, taxRates: [rule, ...prev.taxRates] }));
    setTaxRegion('');
    setTaxRate('');
  };

  // --- Appointments Handlers ---
  const handleAddAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appClient.trim() || !appService.trim() || !appDateTime) return;
    const appt: StoreAppointment = {
      id: uid('apt'),
      clientName: appClient.trim(),
      clientEmail: appEmail.trim(),
      serviceName: appService.trim(),
      specialist: appSpecialist.trim() || (isEs ? 'Por asignar' : 'Unassigned'),
      dateTime: appDateTime.replace('T', ' '),
      durationMinutes: Math.max(15, Math.floor(Number(appDuration) || 60)),
      priceUsd: Math.max(0, Number(appPrice) || 0),
      status: 'scheduled',
      notes: appNotes.trim(),
    };
    setState((prev) => ({ ...prev, appointments: [appt, ...prev.appointments] }));
    setAppClient('');
    setAppEmail('');
    setAppService('');
    setAppSpecialist('');
    setAppDateTime('');
    setAppPrice('');
    setAppNotes('');
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]';

  const statusOrderLabel = (s: OrderStatus) => {
    const map: Record<OrderStatus, [string, string]> = {
      pending: ['Pendiente', 'Pending'],
      processing: ['En preparación', 'Processing'],
      shipped: ['Enviado', 'Shipped'],
      delivered: ['Entregado', 'Delivered'],
      refunded: ['Reembolsado', 'Refunded'],
      cancelled: ['Cancelado', 'Cancelled'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  const channelLabel = (c: OrderChannel) => {
    const map: Record<OrderChannel, [string, string]> = {
      online: ['Tienda Online', 'Online Store'],
      marketplace: ['Marketplace (Amazon/eBay)', 'Marketplace (Amazon/eBay)'],
      ecommerce: ['E-Commerce (Shopify/Woo)', 'E-Commerce (Shopify/Woo)'],
      pos: ['POS Presencial', 'In-Person POS'],
      social: ['Redes Sociales', 'Social Channel'],
      mobile: ['App Móvil', 'Mobile App'],
    };
    return isEs ? map[c][0] : map[c][1];
  };

  const deviceTypeLabel = (t: PosDeviceType) => {
    const map: Record<PosDeviceType, [string, string]> = {
      smart_terminal: ['Terminal Inteligente', 'Smart Terminal'],
      card_reader: ['Lector de Tarjetas', 'Card Reader'],
      tap_to_pay: ['Tap to Pay (Móvil)', 'Tap to Pay (Mobile)'],
      qr_register: ['Caja Código QR', 'QR Register'],
      virtual_terminal: ['Terminal Virtual', 'Virtual Terminal'],
    };
    return isEs ? map[t][0] : map[t][1];
  };

  const apptStatusLabel = (s: AppointmentStatus) => {
    const map: Record<AppointmentStatus, [string, string]> = {
      scheduled: ['Programada', 'Scheduled'],
      confirmed: ['Confirmada', 'Confirmed'],
      completed: ['Completada', 'Completed'],
      cancelled: ['Cancelada', 'Cancelled'],
    };
    return isEs ? map[s][0] : map[s][1];
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Centro de Tienda Omnicanal · EllohiwmCorporation'
              : 'Omnichannel Store Hub · EllohiwmCorporation'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Pedidos, Inventario, POS, Cupones, Envíos, Impuestos y Citas'
              : 'Orders, Inventory, POS, Coupons, Shipping, Taxes & Appointments'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Gestione en un solo módulo el cumplimiento de pedidos multicanal, existencias y códigos de barras, terminales de punto de venta, promociones, tarifas de envío/impuestos y reservas de servicios.'
              : 'Manage omnichannel order fulfillment, inventory and barcodes, POS terminals and sales channels, promo codes, shipping/tax rules, and service appointments in one workspace.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetLocal}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
          <span>{isEs ? 'Vaciar base local' : 'Clear local database'}</span>
        </button>
      </section>

      <div className="rounded-lg px-4 py-3 border border-[#487A35]/30 dark:border-[#86C46D]/30 bg-[#487A35]/8 dark:bg-[#487A35]/15 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#487A35] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Tienda Omnicanal Independiente (www.ellohiwmuniversal.studio.cosmic): pedidos, inventario, POS, cupones, envíos, impuestos y citas operan bajo el sistema propio de EllohiwmCorporation, sin pasarelas de terceros ni dependencia de Stripe.'
            : 'Independent Omnichannel Store (www.ellohiwmuniversal.studio.cosmic): orders, inventory, POS, coupons, shipping, taxes, and appointments run under EllohiwmCorporation’s own system with zero third-party gateways or Stripe dependency.'}
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{isEs ? 'Ventas netas' : 'Store sales'}</p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            ${kpis.grossOrders.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{isEs ? 'Pedidos activos' : 'Open orders'}</p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {kpis.pendingOrders}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{isEs ? 'Alertas stock bajo' : 'Low-stock alerts'}</p>
          <p className="font-mono-tabular text-xl font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            {kpis.lowStock}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{isEs ? 'Cupones activos' : 'Active coupons'}</p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {kpis.activeCoupons}
          </p>
        </div>
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{isEs ? 'Citas próximas' : 'Upcoming bookings'}</p>
          <p className="font-mono-tabular text-xl font-semibold text-[#2E5420] dark:text-[#86C46D]">
            {kpis.upcomingAppointments}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        {(
          [
            { id: 'orders', icon: Package, es: 'Pedidos', en: 'Orders' },
            { id: 'inventory', icon: Barcode, es: 'Inventario y SKU', en: 'Inventory & SKU' },
            { id: 'channels', icon: Globe, es: 'Canales y Marketplaces', en: 'Channels & Marketplaces' },
            { id: 'pos', icon: Store, es: 'POS y Terminales', en: 'POS & Terminals' },
            { id: 'coupons', icon: Tag, es: 'Cupones y Descuentos', en: 'Coupons & Discounts' },
            { id: 'shipping', icon: Truck, es: 'Envíos e Impuestos', en: 'Shipping & Taxes' },
            { id: 'appointments', icon: CalendarClock, es: 'Citas y Reservas', en: 'Appointments' },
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

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateOrder} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Registrar nuevo pedido' : 'Create new order'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input value={ordCustomer} onChange={(e) => setOrdCustomer(e.target.value)} placeholder={isEs ? 'Nombre del cliente *' : 'Customer name *'} className={inputCls} required />
              <input type="email" value={ordEmail} onChange={(e) => setOrdEmail(e.target.value)} placeholder={isEs ? 'Correo electrónico' : 'Email address'} className={inputCls} />
              <input value={ordItems} onChange={(e) => setOrdItems(e.target.value)} placeholder={isEs ? 'Productos / resumen *' : 'Items summary *'} className={inputCls} required />
              <select value={ordChannel} onChange={(e) => setOrdChannel(e.target.value as OrderChannel)} className={inputCls}>
                <option value="online">{channelLabel('online')}</option>
                <option value="marketplace">{channelLabel('marketplace')}</option>
                <option value="ecommerce">{channelLabel('ecommerce')}</option>
                <option value="pos">{channelLabel('pos')}</option>
                <option value="social">{channelLabel('social')}</option>
                <option value="mobile">{channelLabel('mobile')}</option>
              </select>
              <select value={ordDivision} onChange={(e) => setOrdDivision(e.target.value)} className={inputCls}>
                {DIVISION_CODES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input type="number" step="0.01" min="0.01" value={ordSubtotal} onChange={(e) => setOrdSubtotal(e.target.value)} placeholder={isEs ? 'Subtotal USD *' : 'Subtotal USD *'} className={inputCls} required />
              <input value={ordCouponCode} onChange={(e) => setOrdCouponCode(e.target.value)} placeholder={isEs ? 'Cupón (opcional)' : 'Coupon code (optional)'} className={inputCls} />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="0.01" min="0" value={ordShipping} onChange={(e) => setOrdShipping(e.target.value)} placeholder={isEs ? 'Envío $' : 'Ship $'} className={inputCls} />
                <input type="number" step="0.01" min="0" value={ordTaxPct} onChange={(e) => setOrdTaxPct(e.target.value)} placeholder={isEs ? 'Tax %' : 'Tax %'} className={inputCls} />
              </div>
            </div>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Guardar pedido' : 'Save order'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-[#536480] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input type="search" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder={isEs ? 'Buscar pedido, cliente o guía...' : 'Search order, customer, tracking...'} className={`${inputCls} pl-9`} />
                </div>
                <select value={orderChannelFilter} onChange={(e) => setOrderChannelFilter(e.target.value as 'all' | OrderChannel)} className="min-h-[42px] px-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs">
                  <option value="all">{isEs ? 'Todos los canales' : 'All channels'}</option>
                  <option value="online">{channelLabel('online')}</option>
                  <option value="marketplace">{channelLabel('marketplace')}</option>
                  <option value="ecommerce">{channelLabel('ecommerce')}</option>
                  <option value="pos">{channelLabel('pos')}</option>
                  <option value="social">{channelLabel('social')}</option>
                  <option value="mobile">{channelLabel('mobile')}</option>
                </select>
                <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)} className="min-h-[42px] px-3 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs">
                  <option value="all">{isEs ? 'Todos los estados' : 'All statuses'}</option>
                  {(['pending', 'processing', 'shipped', 'delivered', 'refunded', 'cancelled'] as OrderStatus[]).map((s) => (
                    <option key={s} value={s}>{statusOrderLabel(s)}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'ellohiwmcorporation_pedidos.csv',
                    ['Pedido', 'Cliente', 'Canal', 'Division', 'Subtotal', 'Descuento', 'Impuesto', 'Envio', 'Total', 'Estado', 'Guia', 'Fecha'],
                    filteredOrders.map((o) => [o.orderNumber, o.customerName, o.channel, o.divisionCode, o.subtotalUsd, o.discountUsd, o.taxUsd, o.shippingUsd, o.totalUsd, o.status, o.trackingNumber, o.createdAt])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Pedido' : 'Order'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Cliente / Artículos' : 'Customer / Items'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Canal' : 'Channel'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Guía de envío' : 'Tracking'}</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-6 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'No hay pedidos registrados aún.' : 'No orders recorded yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                        <td className="py-3 px-6 font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                          {o.orderNumber}
                          <p className="text-[11px] font-normal text-[#536480]">{o.createdAt} · {o.divisionCode}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">{o.customerName}</p>
                          <p className="text-[#536480] dark:text-[#98A9C4]">{o.itemSummary}</p>
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">{channelLabel(o.channel)}</td>
                        <td className="py-3 px-4">
                          <input
                            value={o.trackingNumber}
                            onChange={(e) => handleOrderTracking(o.id, e.target.value)}
                            placeholder={isEs ? 'Número de guía' : 'Tracking #'}
                            className="w-36 px-2 py-1 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-transparent text-xs font-mono-tabular"
                          />
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-right whitespace-nowrap">
                          ${o.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-6">
                          <select
                            value={o.status}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                            className="min-h-[36px] px-2 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                          >
                            {(['pending', 'processing', 'shipped', 'delivered', 'refunded', 'cancelled'] as OrderStatus[]).map((s) => (
                              <option key={s} value={s}>{statusOrderLabel(s)}</option>
                            ))}
                          </select>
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

      {/* TAB 2: INVENTORY */}
      {tab === 'inventory' && (
        <div className="space-y-6">
          <form onSubmit={handleAddInventory} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Agregar producto o variante al inventario' : 'Add product or variant to inventory'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input value={invName} onChange={(e) => setInvName(e.target.value)} placeholder={isEs ? 'Nombre del producto *' : 'Product name *'} className={inputCls} required />
              <input value={invSku} onChange={(e) => setInvSku(e.target.value)} placeholder="SKU *" className={inputCls} required />
              <input value={invBarcode} onChange={(e) => setInvBarcode(e.target.value)} placeholder={isEs ? 'Código de barras (UPC/EAN)' : 'Barcode (UPC/EAN)'} className={inputCls} />
              <input value={invVariant} onChange={(e) => setInvVariant(e.target.value)} placeholder={isEs ? 'Variante (talla, color...)' : 'Variant (size, color...)'} className={inputCls} />
              <select value={invDivision} onChange={(e) => setInvDivision(e.target.value)} className={inputCls}>
                {DIVISION_CODES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input type="number" min="0" value={invQty} onChange={(e) => setInvQty(e.target.value)} placeholder={isEs ? 'Stock actual' : 'Stock qty'} className={inputCls} />
              <input type="number" min="0" value={invThreshold} onChange={(e) => setInvThreshold(e.target.value)} placeholder={isEs ? 'Alerta stock bajo' : 'Low-stock threshold'} className={inputCls} />
              <input type="number" step="0.01" min="0" value={invPrice} onChange={(e) => setInvPrice(e.target.value)} placeholder={isEs ? 'Precio USD *' : 'Unit price USD *'} className={inputCls} required />
            </div>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Registrar en inventario' : 'Add to inventory'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#536480] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input type="search" value={invSearch} onChange={(e) => setInvSearch(e.target.value)} placeholder={isEs ? 'Buscar SKU, código de barras o variante...' : 'Search SKU, barcode, or variant...'} className={`${inputCls} pl-9`} />
              </div>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'ellohiwmcorporation_inventario.csv',
                    ['Producto', 'SKU', 'Barcode', 'Variante', 'Division', 'Stock', 'AlertaMin', 'PrecioUSD'],
                    filteredInventory.map((i) => [i.name, i.sku, i.barcode, i.variant, i.divisionCode, i.stockQty, i.lowStockThreshold, i.unitPriceUsd])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Producto / Variante' : 'Product / Variant'}</th>
                    <th className="py-3 px-4 font-medium">SKU / Barcode</th>
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Precio' : 'Price'}</th>
                    <th className="py-3 px-4 font-medium text-center">{isEs ? 'Existencias' : 'Stock'}</th>
                    <th className="py-3 px-6 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'El inventario está vacío.' : 'Inventory is empty.'}
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => {
                      const isLow = item.stockQty <= item.lowStockThreshold;
                      return (
                        <tr key={item.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                          <td className="py-3 px-6 text-xs">
                            <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{item.name}</p>
                            <p className="text-[#536480] dark:text-[#98A9C4]">{item.variant} · {item.divisionCode}</p>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs">
                            <p>{item.sku}</p>
                            <p className="text-[11px] text-[#536480]">{item.barcode || '—'}</p>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-right">
                            ${item.unitPriceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-2">
                              <button type="button" aria-label={isEs ? 'Restar stock' : 'Decrease stock'} onClick={() => handleAdjustStock(item.id, -1)} className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer">
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <span className={`font-mono-tabular text-xs font-semibold min-w-[2.5rem] ${isLow ? 'text-red-700 dark:text-red-400' : 'text-[#2E5420] dark:text-[#86C46D]'}`}>
                                {item.stockQty}
                              </span>
                              <button type="button" aria-label={isEs ? 'Sumar stock' : 'Increase stock'} onClick={() => handleAdjustStock(item.id, 1)} className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer">
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                            {isLow && (
                              <p className="text-[10px] text-red-700 dark:text-red-400 mt-1">
                                {item.stockQty === 0 ? (isEs ? 'Agotado' : 'Out of stock') : (isEs ? 'Stock bajo' : 'Low stock')}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-6 text-right">
                            <button
                              type="button"
                              aria-label={isEs ? 'Eliminar producto' : 'Delete item'}
                              onClick={() => setState((prev) => ({ ...prev, inventory: prev.inventory.filter((x) => x.id !== item.id) }))}
                              className="w-9 h-9 inline-flex items-center justify-center rounded border border-red-500/30 text-red-600 dark:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2B: MARKETPLACE & E-COMMERCE SALES CHANNELS */}
      {tab === 'channels' && (
        <SalesChannelsHub
          channels={state.salesChannels}
          inventory={state.inventory}
          onChangeChannels={(updater) =>
            setState((prev) => ({
              ...prev,
              salesChannels: updater(prev.salesChannels),
            }))
          }
        />
      )}

      {/* TAB 3: POS & CHANNELS */}
      {tab === 'pos' && (
        <div className="space-y-6">
          {/* Quick Virtual Terminal */}
          <form onSubmit={handleVirtualTerminalSale} className="rounded-xl p-6 surface-card-gold space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Terminal Virtual (Registro rápido presencial)' : 'Virtual Terminal (Quick in-person sale)'}
              </h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input value={vtCustomer} onChange={(e) => setVtCustomer(e.target.value)} placeholder={isEs ? 'Cliente *' : 'Customer *'} className={inputCls} required />
              <input value={vtConcept} onChange={(e) => setVtConcept(e.target.value)} placeholder={isEs ? 'Concepto o SKU *' : 'Item or concept *'} className={inputCls} required />
              <input type="number" step="0.01" min="0.01" value={vtAmount} onChange={(e) => setVtAmount(e.target.value)} placeholder={isEs ? 'Monto USD *' : 'Amount USD *'} className={inputCls} required />
              <button type="submit" className="min-h-[42px] px-4 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
                {isEs ? 'Registrar venta POS' : 'Record POS sale'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Hardware Devices */}
            <section className="rounded-xl p-6 surface-card space-y-4">
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Terminales y Lectores POS' : 'POS Terminals & Card Readers'}
              </h4>
              <form onSubmit={handleAddDevice} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={devLabel} onChange={(e) => setDevLabel(e.target.value)} placeholder={isEs ? 'Nombre del dispositivo *' : 'Device label *'} className={inputCls} required />
                <select value={devType} onChange={(e) => setDevType(e.target.value as PosDeviceType)} className={inputCls}>
                  {(['smart_terminal', 'card_reader', 'tap_to_pay', 'qr_register', 'virtual_terminal'] as PosDeviceType[]).map((t) => (
                    <option key={t} value={t}>{deviceTypeLabel(t)}</option>
                  ))}
                </select>
                <input value={devLocation} onChange={(e) => setDevLocation(e.target.value)} placeholder={isEs ? 'Sede / ubicación' : 'Location'} className={inputCls} />
                <input value={devSerial} onChange={(e) => setDevSerial(e.target.value)} placeholder={isEs ? 'Número de serie' : 'Serial code'} className={inputCls} />
                <button type="submit" className="sm:col-span-2 min-h-[42px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
                  {isEs ? 'Vincular terminal POS' : 'Register POS device'}
                </button>
              </form>
              <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                {state.posDevices.length === 0 ? (
                  <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Sin dispositivos POS registrados.' : 'No POS devices registered.'}
                  </p>
                ) : (
                  state.posDevices.map((d) => (
                    <div key={d.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{d.label}</p>
                        <p className="text-[#536480] dark:text-[#98A9C4]">{deviceTypeLabel(d.deviceType)} · {d.location} · {d.serialCode}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            posDevices: prev.posDevices.map((x) =>
                              x.id === d.id ? { ...x, status: x.status === 'online' ? 'offline' : 'online' } : x
                            ),
                          }))
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                          d.status === 'online'
                            ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]'
                            : 'border-[#061A40]/15 text-[#536480]'
                        }`}
                      >
                        {d.status === 'online' ? (isEs ? 'En línea' : 'Online') : (isEs ? 'Desconectado' : 'Offline')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Sales Channels */}
            <section className="rounded-xl p-6 surface-card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Canales de Venta Conectados' : 'Connected Sales Channels'}
                </h4>
                <button
                  type="button"
                  onClick={() => setTab('channels')}
                  className="text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {isEs ? 'Ver Amazon, eBay y más →' : 'View Amazon, eBay & more →'}
                </button>
              </div>
              <form onSubmit={handleAddChannel} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={chanName} onChange={(e) => setChanName(e.target.value)} placeholder={isEs ? 'Nombre del canal *' : 'Channel name *'} className={inputCls} required />
                <select value={chanType} onChange={(e) => setChanType(e.target.value as SalesChannel['channelType'])} className={inputCls}>
                  <option value="online_store">{isEs ? 'Tienda Online' : 'Online Store'}</option>
                  <option value="mobile_app">{isEs ? 'App Móvil' : 'Mobile App'}</option>
                  <option value="marketplace">Marketplace</option>
                  <option value="social">{isEs ? 'Red Social' : 'Social Platform'}</option>
                </select>
                <input value={chanHandle} onChange={(e) => setChanHandle(e.target.value)} placeholder={isEs ? 'URL o usuario del canal' : 'Channel URL or handle'} className={`${inputCls} sm:col-span-2`} />
                <button type="submit" className="sm:col-span-2 min-h-[42px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
                  {isEs ? 'Agregar canal de venta' : 'Add sales channel'}
                </button>
              </form>
              <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                {state.salesChannels.length === 0 ? (
                  <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Sin canales de venta registrados.' : 'No sales channels added.'}
                  </p>
                ) : (
                  state.salesChannels.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{c.name}</p>
                        <p className="text-[#536480] dark:text-[#98A9C4]">{c.channelType} · {c.handleOrUrl || '—'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            salesChannels: prev.salesChannels.map((x) =>
                              x.id === c.id ? { ...x, enabled: !x.enabled } : x
                            ),
                          }))
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                          c.enabled
                            ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]'
                            : 'border-[#061A40]/15 text-[#536480]'
                        }`}
                      >
                        {c.enabled ? (isEs ? 'Activo' : 'Active') : (isEs ? 'Pausado' : 'Paused')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: COUPONS */}
      {tab === 'coupons' && (
        <div className="space-y-6">
          <form onSubmit={handleAddCoupon} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Crear cupón o promoción' : 'Create coupon or promo code'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <input value={cupCode} onChange={(e) => setCupCode(e.target.value)} placeholder={isEs ? 'Código *' : 'Code *'} className={inputCls} required />
              <select value={cupType} onChange={(e) => setCupType(e.target.value as 'percent' | 'fixed')} className={inputCls}>
                <option value="percent">{isEs ? 'Porcentaje (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{isEs ? 'Monto fijo ($)' : 'Fixed ($)'}</option>
              </select>
              <input type="number" step="0.01" min="0.01" value={cupValue} onChange={(e) => setCupValue(e.target.value)} placeholder={cupType === 'percent' ? '%' : 'USD'} className={inputCls} required />
              <input type="number" step="0.01" min="0" value={cupMinOrder} onChange={(e) => setCupMinOrder(e.target.value)} placeholder={isEs ? 'Pedido mín. $' : 'Min order $'} className={inputCls} />
              <input type="number" min="1" value={cupLimit} onChange={(e) => setCupLimit(e.target.value)} placeholder={isEs ? 'Límite usos' : 'Usage limit'} className={inputCls} />
              <input type="date" value={cupExpires} onChange={(e) => setCupExpires(e.target.value)} className={inputCls} />
            </div>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
              <Percent className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Guardar cupón' : 'Save coupon'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Código' : 'Code'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Descuento' : 'Discount'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Mínimo' : 'Min order'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Usos' : 'Usage'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Vence' : 'Expires'}</th>
                    <th className="py-3 px-6 font-medium text-right">{isEs ? 'Estado' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {state.coupons.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'No hay cupones registrados aún.' : 'No coupons created yet.'}
                      </td>
                    </tr>
                  ) : (
                    state.coupons.map((c) => (
                      <tr key={c.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                        <td className="py-3 px-6 font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A]">{c.code}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs">{c.discountType === 'percent' ? `${c.value}%` : `$${c.value} USD`}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs">${c.minOrderUsd}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs">{c.usedCount} / {c.usageLimit}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs">{c.expiresAt}</td>
                        <td className="py-3 px-6 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                coupons: prev.coupons.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)),
                              }))
                            }
                            className={`px-3 py-1 rounded text-xs font-medium border cursor-pointer ${
                              c.active ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]' : 'border-[#061A40]/15 text-[#536480]'
                            }`}
                          >
                            {c.active ? (isEs ? 'Activo' : 'Active') : (isEs ? 'Pausado' : 'Paused')}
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

      {/* TAB 5: SHIPPING & TAXES */}
      {tab === 'shipping' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Zonas y Tarifas de Envío' : 'Shipping Zones & Rates'}
            </h4>
            <form onSubmit={handleAddShippingZone} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={shipZone} onChange={(e) => setShipZone(e.target.value)} placeholder={isEs ? 'Nombre de zona *' : 'Zone name *'} className={inputCls} required />
              <input value={shipRegions} onChange={(e) => setShipRegions(e.target.value)} placeholder={isEs ? 'Regiones / países *' : 'Regions / countries *'} className={inputCls} required />
              <select value={shipMethod} onChange={(e) => setShipMethod(e.target.value as ShippingZone['method'])} className={inputCls}>
                <option value="flat">{isEs ? 'Tarifa plana' : 'Flat rate'}</option>
                <option value="free_threshold">{isEs ? 'Envío gratis por monto' : 'Free threshold'}</option>
                <option value="carrier">{isEs ? 'Por transportista' : 'Carrier calculated'}</option>
              </select>
              <input type="number" step="0.01" min="0" value={shipRate} onChange={(e) => setShipRate(e.target.value)} placeholder={isEs ? 'Tarifa USD' : 'Rate USD'} className={inputCls} />
              <input value={shipCarrier} onChange={(e) => setShipCarrier(e.target.value)} placeholder={isEs ? 'Transportista (DHL, UPS...)' : 'Carrier'} className={`${inputCls} sm:col-span-2`} />
              <button type="submit" className="sm:col-span-2 min-h-[42px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
                {isEs ? 'Agregar zona de envío' : 'Add shipping zone'}
              </button>
            </form>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.shippingZones.length === 0 ? (
                <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Sin zonas de envío configuradas.' : 'No shipping zones configured.'}
                </p>
              ) : (
                state.shippingZones.map((z) => (
                  <div key={z.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{z.zoneName} · ${z.rateUsd.toFixed(2)}</p>
                      <p className="text-[#536480] dark:text-[#98A9C4]">{z.regions} · {z.carrierName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          shippingZones: prev.shippingZones.map((x) => (x.id === z.id ? { ...x, enabled: !x.enabled } : x)),
                        }))
                      }
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                        z.enabled ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]' : 'border-[#061A40]/15 text-[#536480]'
                      }`}
                    >
                      {z.enabled ? (isEs ? 'Activa' : 'Active') : (isEs ? 'Pausada' : 'Paused')}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Impuestos sobre Ventas por Región' : 'Regional Sales Tax Rules'}
            </h4>
            <form onSubmit={handleAddTaxRate} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={taxRegion} onChange={(e) => setTaxRegion(e.target.value)} placeholder={isEs ? 'Estado / país *' : 'State / country *'} className={inputCls} required />
              <input type="number" step="0.01" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} placeholder={isEs ? 'Tasa % *' : 'Tax rate % *'} className={inputCls} required />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={taxOnline} onChange={(e) => setTaxOnline(e.target.checked)} />
                <span>{isEs ? 'Aplicar Online' : 'Apply Online'}</span>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={taxPos} onChange={(e) => setTaxPos(e.target.checked)} />
                <span>{isEs ? 'Aplicar POS' : 'Apply POS'}</span>
              </label>
              <button type="submit" className="sm:col-span-2 min-h-[42px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
                {isEs ? 'Agregar regla fiscal' : 'Add tax rule'}
              </button>
            </form>
            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {state.taxRates.length === 0 ? (
                <p className="py-6 text-xs text-center text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Sin reglas fiscales configuradas.' : 'No tax rules configured.'}
                </p>
              ) : (
                state.taxRates.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{r.region} · {r.ratePercent}%</p>
                      <p className="text-[#536480] dark:text-[#98A9C4]">
                        {[r.appliesOnline ? 'Online' : null, r.appliesPos ? 'POS' : null].filter(Boolean).join(' + ') || '—'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          taxRates: prev.taxRates.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)),
                        }))
                      }
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                        r.enabled ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D]' : 'border-[#061A40]/15 text-[#536480]'
                      }`}
                    >
                      {r.enabled ? (isEs ? 'Activa' : 'Active') : (isEs ? 'Pausada' : 'Paused')}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: APPOINTMENTS */}
      {tab === 'appointments' && (
        <div className="space-y-6">
          <form onSubmit={handleAddAppointment} className="rounded-xl p-6 surface-card space-y-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Agendar cita o reserva de servicio' : 'Schedule service appointment'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input value={appClient} onChange={(e) => setAppClient(e.target.value)} placeholder={isEs ? 'Cliente *' : 'Client name *'} className={inputCls} required />
              <input type="email" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} placeholder={isEs ? 'Correo electrónico' : 'Email'} className={inputCls} />
              <input value={appService} onChange={(e) => setAppService(e.target.value)} placeholder={isEs ? 'Servicio *' : 'Service *'} className={inputCls} required />
              <input value={appSpecialist} onChange={(e) => setAppSpecialist(e.target.value)} placeholder={isEs ? 'Especialista' : 'Specialist'} className={inputCls} />
              <input type="datetime-local" value={appDateTime} onChange={(e) => setAppDateTime(e.target.value)} className={inputCls} required />
              <input type="number" min="15" value={appDuration} onChange={(e) => setAppDuration(e.target.value)} placeholder={isEs ? 'Duración (min)' : 'Duration (min)'} className={inputCls} />
              <input type="number" step="0.01" min="0" value={appPrice} onChange={(e) => setAppPrice(e.target.value)} placeholder={isEs ? 'Tarifa USD' : 'Price USD'} className={inputCls} />
              <input value={appNotes} onChange={(e) => setAppNotes(e.target.value)} placeholder={isEs ? 'Notas' : 'Notes'} className={inputCls} />
            </div>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer">
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Agendar cita' : 'Book appointment'}</span>
            </button>
          </form>

          <section className="rounded-xl surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <th className="py-3 px-6 font-medium">{isEs ? 'Fecha y hora' : 'Date & time'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Cliente' : 'Client'}</th>
                    <th className="py-3 px-4 font-medium">{isEs ? 'Servicio / Especialista' : 'Service / Specialist'}</th>
                    <th className="py-3 px-4 font-medium text-right">{isEs ? 'Tarifa' : 'Price'}</th>
                    <th className="py-3 px-6 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                  {state.appointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-6 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'No hay citas registradas aún.' : 'No appointments scheduled yet.'}
                      </td>
                    </tr>
                  ) : (
                    state.appointments.map((a) => (
                      <tr key={a.id} className="hover:bg-[#061A40]/4 dark:hover:bg-white/4">
                        <td className="py-3 px-6 font-mono-tabular text-xs whitespace-nowrap">
                          {a.dateTime}
                          <p className="text-[11px] text-[#536480]">{a.durationMinutes} min</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">{a.clientName}</p>
                          <p className="text-[#536480] dark:text-[#98A9C4]">{a.clientEmail || '—'}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">{a.serviceName}</p>
                          <p className="text-[#536480] dark:text-[#98A9C4]">{a.specialist}</p>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right">${a.priceUsd.toFixed(2)}</td>
                        <td className="py-3 px-6">
                          <select
                            value={a.status}
                            onChange={(e) =>
                              setState((prev) => ({
                                ...prev,
                                appointments: prev.appointments.map((x) =>
                                  x.id === a.id ? { ...x, status: e.target.value as AppointmentStatus } : x
                                ),
                              }))
                            }
                            className="min-h-[36px] px-2 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs"
                          >
                            {(['scheduled', 'confirmed', 'completed', 'cancelled'] as AppointmentStatus[]).map((s) => (
                              <option key={s} value={s}>{apptStatusLabel(s)}</option>
                            ))}
                          </select>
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
    </div>
  );
}
