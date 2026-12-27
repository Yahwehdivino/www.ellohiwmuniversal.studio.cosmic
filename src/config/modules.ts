import { AdminModuleId, UserRole } from '../types';

export interface AdminModuleDefinition {
  id: AdminModuleId;
  labelKey: string;
  descriptionKey: string;
  iconName:
    | 'LayoutDashboard'
    | 'HeartPulse'
    | 'Users'
    | 'FolderKanban'
    | 'FileText'
    | 'Globe'
    | 'Bell'
    | 'UserCircle'
    | 'Settings'
    | 'ShieldCheck'
    | 'Boxes'
    | 'Server'
    | 'Mail'
    | 'Megaphone'
    | 'CreditCard'
    | 'Network'
    | 'Layers'
    | 'Wallet'
    | 'ShoppingBag'
    | 'Code2'
    | 'Landmark'
    | 'Store';
  minRole: UserRole;
  section: 'core' | 'infrastructure' | 'payments' | 'governance' | 'account';
}

/**
 * Extensible Module Registry for ELLOHIWM® UNIVERSAL ESSENCE CORPORATION.
 * Integrates corporate operations with EllohiwmCorporation web administration architecture
 * (Domains & Products, Hosting, Professional Email, DNS, SSL Security, Marketing/SEO, Billing).
 */
export const ADMIN_MODULE_REGISTRY: AdminModuleDefinition[] = [
  {
    id: 'dashboard',
    labelKey: 'admin.nav.dashboard',
    descriptionKey: 'admin.desc.dashboard',
    iconName: 'LayoutDashboard',
    minRole: 'member',
    section: 'core',
  },
  {
    id: 'unified-hub',
    labelKey: 'admin.nav.unifiedHub',
    descriptionKey: 'admin.desc.unifiedHub',
    iconName: 'Layers',
    minRole: 'member',
    section: 'core',
  },
  {
    id: 'wellness-ai',
    labelKey: 'admin.nav.wellnessAi',
    descriptionKey: 'admin.desc.wellnessAi',
    iconName: 'HeartPulse',
    minRole: 'member',
    section: 'core',
  },
  {
    id: 'projects',
    labelKey: 'admin.nav.projects',
    descriptionKey: 'admin.desc.projects',
    iconName: 'FolderKanban',
    minRole: 'member',
    section: 'core',
  },
  {
    id: 'documents',
    labelKey: 'admin.nav.documents',
    descriptionKey: 'admin.desc.documents',
    iconName: 'FileText',
    minRole: 'member',
    section: 'core',
  },
  // EllohiwmCorporation Web Administration & Products Structure
  {
    id: 'domains',
    labelKey: 'admin.nav.domains',
    descriptionKey: 'admin.desc.domains',
    iconName: 'Boxes',
    minRole: 'editor',
    section: 'infrastructure',
  },
  {
    id: 'hosting',
    labelKey: 'admin.nav.hosting',
    descriptionKey: 'admin.desc.hosting',
    iconName: 'Server',
    minRole: 'editor',
    section: 'infrastructure',
  },
  {
    id: 'email',
    labelKey: 'admin.nav.email',
    descriptionKey: 'admin.desc.email',
    iconName: 'Mail',
    minRole: 'admin',
    section: 'infrastructure',
  },
  {
    id: 'dns-records',
    labelKey: 'admin.nav.dns',
    descriptionKey: 'admin.desc.dns',
    iconName: 'Network',
    minRole: 'admin',
    section: 'infrastructure',
  },
  {
    id: 'ssl-certificate',
    labelKey: 'admin.nav.ssl',
    descriptionKey: 'admin.desc.ssl',
    iconName: 'ShieldCheck',
    minRole: 'admin',
    section: 'infrastructure',
  },
  {
    id: 'marketing',
    labelKey: 'admin.nav.marketing',
    descriptionKey: 'admin.desc.marketing',
    iconName: 'Megaphone',
    minRole: 'editor',
    section: 'infrastructure',
  },
  // EllohiwmCorporation Payments, Commerce & Developers Structure
  {
    id: 'ellohiwmcorporation-payments',
    labelKey: 'admin.nav.ellohiwmPayments',
    descriptionKey: 'admin.desc.ellohiwmPayments',
    iconName: 'Wallet',
    minRole: 'admin',
    section: 'payments',
  },
  {
    id: 'ellohiwmcorporation-financial-connections',
    labelKey: 'admin.nav.ellohiwmFinancialConnections',
    descriptionKey: 'admin.desc.ellohiwmFinancialConnections',
    iconName: 'Landmark',
    minRole: 'admin',
    section: 'payments',
  },
  {
    id: 'ellohiwmcorporation-commerce',
    labelKey: 'admin.nav.ellohiwmCommerce',
    descriptionKey: 'admin.desc.ellohiwmCommerce',
    iconName: 'ShoppingBag',
    minRole: 'editor',
    section: 'payments',
  },
  {
    id: 'ellohiwmcorporation-store',
    labelKey: 'admin.nav.ellohiwmStore',
    descriptionKey: 'admin.desc.ellohiwmStore',
    iconName: 'Store',
    minRole: 'editor',
    section: 'payments',
  },
  {
    id: 'ellohiwmcorporation-developers',
    labelKey: 'admin.nav.ellohiwmDevelopers',
    descriptionKey: 'admin.desc.ellohiwmDevelopers',
    iconName: 'Code2',
    minRole: 'admin',
    section: 'payments',
  },
  // Governance & Content
  {
    id: 'cms',
    labelKey: 'admin.nav.cms',
    descriptionKey: 'admin.desc.cms',
    iconName: 'Globe',
    minRole: 'editor',
    section: 'governance',
  },
  {
    id: 'users',
    labelKey: 'admin.nav.users',
    descriptionKey: 'admin.desc.users',
    iconName: 'Users',
    minRole: 'admin',
    section: 'governance',
  },
  {
    id: 'billing',
    labelKey: 'admin.nav.billing',
    descriptionKey: 'admin.desc.billing',
    iconName: 'CreditCard',
    minRole: 'admin',
    section: 'account',
  },
  {
    id: 'notifications',
    labelKey: 'admin.nav.notifications',
    descriptionKey: 'admin.desc.notifications',
    iconName: 'Bell',
    minRole: 'member',
    section: 'account',
  },
  {
    id: 'profile',
    labelKey: 'admin.nav.profile',
    descriptionKey: 'admin.desc.profile',
    iconName: 'UserCircle',
    minRole: 'member',
    section: 'account',
  },
  {
    id: 'settings',
    labelKey: 'admin.nav.settings',
    descriptionKey: 'admin.desc.settings',
    iconName: 'Settings',
    minRole: 'member',
    section: 'account',
  },
];

const ROLE_WEIGHT: Record<UserRole, number> = {
  member: 1,
  editor: 2,
  admin: 3,
};

export function hasModuleAccess(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_WEIGHT[userRole] >= ROLE_WEIGHT[minRole];
}
