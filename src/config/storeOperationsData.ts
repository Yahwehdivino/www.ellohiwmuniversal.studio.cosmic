export type OrderChannel = 'online' | 'pos' | 'social' | 'mobile' | 'marketplace' | 'ecommerce';
export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'refunded'
  | 'cancelled';

export interface StoreOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  itemSummary: string;
  channel: OrderChannel;
  subtotalUsd: number;
  discountUsd: number;
  taxUsd: number;
  shippingUsd: number;
  totalUsd: number;
  status: OrderStatus;
  trackingNumber: string;
  divisionCode: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  variant: string;
  divisionCode: string;
  stockQty: number;
  lowStockThreshold: number;
  unitPriceUsd: number;
  updatedAt: string;
}

export type PosDeviceType = 'smart_terminal' | 'card_reader' | 'tap_to_pay' | 'qr_register' | 'virtual_terminal';

export interface PosDevice {
  id: string;
  label: string;
  deviceType: PosDeviceType;
  location: string;
  serialCode: string;
  status: 'online' | 'offline';
  createdAt: string;
}

export interface SalesChannel {
  id: string;
  name: string;
  channelType: 'online_store' | 'mobile_app' | 'marketplace' | 'social';
  handleOrUrl: string;
  enabled: boolean;
  lastSyncedAt: string;
  platformId?: string;
  region?: string;
  sellerAccountId?: string;
  syncInventory?: boolean;
  syncOrders?: boolean;
  syncPricing?: boolean;
  syncTracking?: boolean;
  lastFeedExportAt?: string;
}

export interface StoreCoupon {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrderUsd: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
}

export interface ShippingZone {
  id: string;
  zoneName: string;
  regions: string;
  method: 'flat' | 'free_threshold' | 'carrier';
  rateUsd: number;
  carrierName: string;
  enabled: boolean;
}

export interface TaxRateRule {
  id: string;
  region: string;
  ratePercent: number;
  appliesOnline: boolean;
  appliesPos: boolean;
  enabled: boolean;
}

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export interface StoreAppointment {
  id: string;
  clientName: string;
  clientEmail: string;
  serviceName: string;
  specialist: string;
  dateTime: string;
  durationMinutes: number;
  priceUsd: number;
  status: AppointmentStatus;
  notes: string;
}

export interface StoreOperationsState {
  orders: StoreOrder[];
  inventory: InventoryItem[];
  posDevices: PosDevice[];
  salesChannels: SalesChannel[];
  coupons: StoreCoupon[];
  shippingZones: ShippingZone[];
  taxRates: TaxRateRule[];
  appointments: StoreAppointment[];
}

export const STORE_OPS_STORAGE_KEY = 'ellohiwmcorporation_store_ops_v1';

export const DEFAULT_STORE_OPS_STATE: StoreOperationsState = {
  orders: [],
  inventory: [],
  posDevices: [],
  salesChannels: [],
  coupons: [],
  shippingZones: [],
  taxRates: [],
  appointments: [],
};

export function loadStoreOpsState(): StoreOperationsState {
  try {
    const raw = localStorage.getItem(STORE_OPS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_OPS_STATE;
    const parsed = JSON.parse(raw) as Partial<StoreOperationsState>;
    return {
      ...DEFAULT_STORE_OPS_STATE,
      ...parsed,
    };
  } catch {
    return DEFAULT_STORE_OPS_STATE;
  }
}

export function saveStoreOpsState(state: StoreOperationsState): void {
  try {
    localStorage.setItem(STORE_OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetStoreOpsState(): StoreOperationsState {
  try {
    localStorage.removeItem(STORE_OPS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_STORE_OPS_STATE;
}
