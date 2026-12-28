import { AdminModuleId, AdminWorkspace, UserRole } from '../types';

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
    | 'Store'
    | 'LayoutGrid'
    | 'Cloud'
    | 'Smartphone';
  minRole: UserRole;
  section: 'core' | 'store-marketing' | 'infrastructure' | 'payments' | 'governance' | 'account';
  workspace: AdminWorkspace;
}

/**
 * Extensible Module Registry for ELLOHIWM® UNIVERSAL ESSENCE CORPORATION.
 * Strictly separates:
 *  - workspace: 'system' (Independent Payments, Commerce, Treasury, API, Users, Projects, Governance)
 *  - workspace: 'web'    (Public Website Content CMS, SEO/Marketing, .cosmic Domains, Hosting, DNS, SSL, Email)
 */
export const ADMIN_MODULE_REGISTRY: AdminModuleDefinition[] = [
  // SYSTEM ADMINISTRATION WORKSPACE
  {
    id: 'dashboard',
    labelKey: 'admin.nav.dashboard',
    descriptionKey: 'admin.desc.dashboard',
    iconName: 'LayoutDashboard',
    minRole: 'member',
    section: 'core',
    workspace: 'system',
  },
  {
    id: 'commerce-os',
    labelKey: 'admin.nav.commerceOs',
    descriptionKey: 'admin.desc.commerceOs',
    iconName: 'LayoutGrid',
    minRole: 'member',
    section: 'core',
    workspace: 'system',
  },
  {
    id: 'unified-hub',
    labelKey: 'admin.nav.unifiedHub',
    descriptionKey: 'admin.desc.unifiedHub',
    iconName: 'Layers',
    minRole: 'member',
    section: 'core',
    workspace: 'system',
  },
  {
    id: 'store-marketing',
    labelKey: 'admin.nav.storeMarketing',
    descriptionKey: 'admin.desc.storeMarketing',
    iconName: 'Store',
    minRole: 'member',
    section: 'store-marketing',
    workspace: 'system',
  },
  {
    id: 'ellohiwmcorporation-payments',
    labelKey: 'admin.nav.ellohiwmPayments',
    descriptionKey: 'admin.desc.ellohiwmPayments',
    iconName: 'Wallet',
    minRole: 'admin',
    section: 'payments',
    workspace: 'system',
  },
  {
    id: 'ellohiwmcorporation-financial-connections',
    labelKey: 'admin.nav.ellohiwmFinancialConnections',
    descriptionKey: 'admin.desc.ellohiwmFinancialConnections',
    iconName: 'Landmark',
    minRole: 'admin',
    section: 'payments',
    workspace: 'system',
  },
  {
    id: 'ellohiwmcorporation-commerce',
    labelKey: 'admin.nav.ellohiwmCommerce',
    descriptionKey: 'admin.desc.ellohiwmCommerce',
    iconName: 'ShoppingBag',
    minRole: 'editor',
    section: 'payments',
    workspace: 'system',
  },
  {
    id: 'ellohiwmcorporation-store',
    labelKey: 'admin.nav.ellohiwmStore',
    descriptionKey: 'admin.desc.ellohiwmStore',
    iconName: 'ShoppingBag',
    minRole: 'member',
    section: 'store-marketing',
    workspace: 'system',
  },
  {
    id: 'ellohiwmcorporation-developers',
    labelKey: 'admin.nav.ellohiwmDevelopers',
    descriptionKey: 'admin.desc.ellohiwmDevelopers',
    iconName: 'Code2',
    minRole: 'admin',
    section: 'payments',
    workspace: 'system',
  },
  {
    id: 'billing',
    labelKey: 'admin.nav.billing',
    descriptionKey: 'admin.desc.billing',
    iconName: 'CreditCard',
    minRole: 'admin',
    section: 'payments',
    workspace: 'system',
  },
  {
    id: 'users',
    labelKey: 'admin.nav.users',
    descriptionKey: 'admin.desc.users',
    iconName: 'Users',
    minRole: 'admin',
    section: 'governance',
    workspace: 'system',
  },
  {
    id: 'projects',
    labelKey: 'admin.nav.projects',
    descriptionKey: 'admin.desc.projects',
    iconName: 'FolderKanban',
    minRole: 'member',
    section: 'governance',
    workspace: 'system',
  },
  {
    id: 'documents',
    labelKey: 'admin.nav.documents',
    descriptionKey: 'admin.desc.documents',
    iconName: 'FileText',
    minRole: 'member',
    section: 'governance',
    workspace: 'system',
  },
  {
    id: 'wellness-ai',
    labelKey: 'admin.nav.wellnessAi',
    descriptionKey: 'admin.desc.wellnessAi',
    iconName: 'HeartPulse',
    minRole: 'member',
    section: 'core',
    workspace: 'system',
  },
  {
    id: 'essencetech-app-cloud',
    labelKey: 'admin.nav.essenceAppCloud',
    descriptionKey: 'admin.desc.essenceAppCloud',
    iconName: 'Smartphone',
    minRole: 'member',
    section: 'core',
    workspace: 'system',
  },
  {
    id: 'notifications',
    labelKey: 'admin.nav.notifications',
    descriptionKey: 'admin.desc.notifications',
    iconName: 'Bell',
    minRole: 'member',
    section: 'account',
    workspace: 'system',
  },
  {
    id: 'profile',
    labelKey: 'admin.nav.profile',
    descriptionKey: 'admin.desc.profile',
    iconName: 'UserCircle',
    minRole: 'member',
    section: 'account',
    workspace: 'system',
  },
  {
    id: 'settings',
    labelKey: 'admin.nav.settings',
    descriptionKey: 'admin.desc.settings',
    iconName: 'Settings',
    minRole: 'member',
    section: 'account',
    workspace: 'system',
  },

  // PUBLIC WEBSITE INFORMATION & WEB PRESENCE WORKSPACE
  {
    id: 'cms',
    labelKey: 'admin.nav.cms',
    descriptionKey: 'admin.desc.cms',
    iconName: 'Globe',
    minRole: 'editor',
    section: 'governance',
    workspace: 'web',
  },
  {
    id: 'marketing',
    labelKey: 'admin.nav.marketing',
    descriptionKey: 'admin.desc.marketing',
    iconName: 'Megaphone',
    minRole: 'editor',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'domains',
    labelKey: 'admin.nav.domains',
    descriptionKey: 'admin.desc.domains',
    iconName: 'Boxes',
    minRole: 'editor',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'hosting',
    labelKey: 'admin.nav.hosting',
    descriptionKey: 'admin.desc.hosting',
    iconName: 'Server',
    minRole: 'editor',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'dns-records',
    labelKey: 'admin.nav.dns',
    descriptionKey: 'admin.desc.dns',
    iconName: 'Network',
    minRole: 'admin',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'cloudflare-route53-dns',
    labelKey: 'admin.nav.cloudflareRoute53',
    descriptionKey: 'admin.desc.cloudflareRoute53',
    iconName: 'Cloud',
    minRole: 'admin',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'ssl-certificate',
    labelKey: 'admin.nav.ssl',
    descriptionKey: 'admin.desc.ssl',
    iconName: 'ShieldCheck',
    minRole: 'admin',
    section: 'infrastructure',
    workspace: 'web',
  },
  {
    id: 'email',
    labelKey: 'admin.nav.email',
    descriptionKey: 'admin.desc.email',
    iconName: 'Mail',
    minRole: 'admin',
    section: 'infrastructure',
    workspace: 'web',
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
