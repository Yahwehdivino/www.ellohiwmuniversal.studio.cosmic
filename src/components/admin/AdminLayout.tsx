import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Code2,
  CreditCard,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  HeartPulse,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Moon,
  Network,
  Server,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Sun,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { BillingRenewalsModule } from './BillingRenewalsModule';
import { CorporateEmailModule } from './CorporateEmailModule';
import { DnsRecordsModule } from './DnsRecordsModule';
import { DomainsHubModule } from './DomainsHubModule';
import { FinancialConnectionsModule } from './FinancialConnectionsModule';
import { HostingWebsitesModule } from './HostingWebsitesModule';
import { MarketingSeoModule } from './MarketingSeoModule';
import { EllohiwmCommerceModule } from './EllohiwmCommerceModule';
import { EllohiwmDevelopersModule } from './EllohiwmDevelopersModule';
import { EllohiwmPaymentsModule } from './EllohiwmPaymentsModule';
import { EllohiwmStoreModule } from './EllohiwmStoreModule';
import { StoreAndMarketingModule } from './StoreAndMarketingModule';
import { UnifiedPlatformHubModule } from './UnifiedPlatformHubModule';
import { CommerceCorporateOsModule } from './CommerceCorporateOsModule';
import { DEMO_USERS } from '../../config/demoData';
import { ADMIN_MODULE_REGISTRY, hasModuleAccess } from '../../config/modules';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  fetchContactInquiries,
  fetchDocuments,
  fetchNotifications,
  fetchProjects,
  fetchUsers,
} from '../../services/dataService';
import {
  AdminModuleId,
  AdminWorkspace,
  ContactInquiry,
  CorporateDocument,
  CorporateProject,
  UserNotification,
  UserProfile,
} from '../../types';
import { BrandLogo } from '../ui/BrandLogo';
import { WellnessAssistantWidget } from '../ui/WellnessAssistantWidget';
import { CmsAndInboxModule } from './CmsAndInboxModule';
import { DashboardOverview } from './DashboardOverview';
import { DocumentsModule } from './DocumentsModule';
import { NotificationsModule } from './NotificationsModule';
import { ProfileModule } from './ProfileModule';
import { ProjectsModule } from './ProjectsModule';
import { SettingsModule } from './SettingsModule';
import { SslCertificateModule } from './SslCertificateModule';
import { AmazonSpApiHeaderIndicator } from './AmazonSpApiLiveIndicator';
import { DnsWebhookHeaderIndicator } from './DnsWebhookStatusMonitor';
import { EssenceAppCloudModule } from './EssenceAppCloudModule';
import { OfflineIndicator, PWAInstallButton } from '../ui/PWAInstallButton';
import { UsersModule } from './UsersModule';

const MODULE_ICONS = {
  LayoutDashboard,
  HeartPulse,
  Users,
  FolderKanban,
  FileText,
  Globe,
  Bell,
  UserCircle,
  Settings,
  ShieldCheck,
  Boxes,
  Server,
  Mail,
  Megaphone,
  CreditCard,
  Network,
  Layers,
  Wallet,
  ShoppingBag,
  Cloud,
  Code2,
  Landmark,
  Store,
  LayoutGrid,
  Smartphone,
};

export function AdminLayout() {
  const {
    language,
    setLanguage,
    theme,
    toggleTheme,
    setView,
    activeModule,
    setActiveModule,
    publicServices,
    refreshPublicData,
    t,
  } = useApp();
  const {
    profile,
    authReady,
    isDemoSession,
    isAdmin,
    signInWithGoogle,
    signOutSession,
  } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [projects, setProjects] = useState<CorporateProject[]>([]);
  const [documents, setDocuments] = useState<CorporateDocument[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);

  const loadWorkspaceData = useCallback(async () => {
    if (isDemoSession) {
      setProjects([]);
      setDocuments([]);
      setUsers(DEMO_USERS);
      setNotifications([]);
      setInquiries([]);
      setLoading(false);
      return;
    }

    if (!authReady || !profile) return;
    setLoading(true);
    try {
      const [prjList, docList, usrList, ntfList, inqList] = await Promise.all([
        fetchProjects(isAdmin).catch(() => []),
        fetchDocuments(isAdmin).catch(() => []),
        fetchUsers(isAdmin).catch(() => []),
        fetchNotifications(isAdmin).catch(() => []),
        isAdmin ? fetchContactInquiries().catch(() => []) : Promise.resolve([]),
      ]);
      setProjects(prjList);
      setDocuments(docList);
      setUsers(usrList);
      setNotifications(ntfList);
      setInquiries(inqList);
      await refreshPublicData();
    } finally {
      setLoading(false);
    }
  }, [authReady, isAdmin, isDemoSession, profile, refreshPublicData]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const userRole = profile?.role || 'member';
  const allowedModules = ADMIN_MODULE_REGISTRY.filter((m) =>
    hasModuleAccess(userRole, m.minRole)
  );
  const currentModDef =
    allowedModules.find((m) => m.id === activeModule) || allowedModules[0];

  const [workspace, setWorkspace] = useState<AdminWorkspace>(() => currentModDef.workspace);

  useEffect(() => {
    setWorkspace(currentModDef.workspace);
  }, [currentModDef.workspace]);

  const workspaceModules = allowedModules.filter((m) => m.workspace === workspace);
  const hasWebModules = allowedModules.some((m) => m.workspace === 'web');

  const handleSwitchWorkspace = (nextWs: AdminWorkspace) => {
    setWorkspace(nextWs);
    const firstInWs = allowedModules.find((m) => m.workspace === nextWs);
    if (firstInWs && currentModDef.workspace !== nextWs) {
      setActiveModule(firstInWs.id);
    }
    setMobileMenuOpen(false);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSelectModule = (id: AdminModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const renderWorkspaceSwitcher = (isCompact: boolean) => {
    if (!hasWebModules) return null;
    if (isCompact) {
      return (
        <div className="px-2 pt-3 pb-1 flex flex-col gap-1 border-b border-white/10">
          <button
            type="button"
            onClick={() => handleSwitchWorkspace('system')}
            title={language === 'es' ? 'Administración del Sistema' : 'System Administration'}
            aria-pressed={workspace === 'system'}
            className={`w-full h-10 rounded-lg flex items-center justify-center cursor-pointer border ${
              workspace === 'system'
                ? 'bg-[#06489A] text-[#FFD86A] border-[#D99A24]/70'
                : 'text-[#C9CCD0] border-transparent hover:bg-white/8'
            }`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleSwitchWorkspace('web')}
            title={language === 'es' ? 'Información de la Página Web' : 'Public Website Information'}
            aria-pressed={workspace === 'web'}
            className={`w-full h-10 rounded-lg flex items-center justify-center cursor-pointer border ${
              workspace === 'web'
                ? 'bg-[#06489A] text-[#FFD86A] border-[#D99A24]/70'
                : 'text-[#C9CCD0] border-transparent hover:bg-white/8'
            }`}
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      );
    }
    return (
      <div className="px-3 pt-3 pb-3 border-b border-white/10 space-y-1.5">
        <p className="px-1 text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#98A9C4]">
          {language === 'es' ? 'Entorno Separado' : 'Isolated Workspace'}
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            aria-pressed={workspace === 'system'}
            onClick={() => handleSwitchWorkspace('system')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate text-left ${
              workspace === 'system'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/70'
                : 'border-white/10 text-[#C9CCD0] hover:bg-white/8'
            }`}
          >
            <Layers className={`w-4 h-4 shrink-0 ${workspace === 'system' ? 'text-[#FFD86A]' : 'text-[#98A9C4]'}`} aria-hidden="true" />
            <span className="truncate">
              {language === 'es' ? 'Administración del Sistema' : 'System Administration'}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={workspace === 'web'}
            onClick={() => handleSwitchWorkspace('web')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border cursor-pointer transition-corporate text-left ${
              workspace === 'web'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/70'
                : 'border-white/10 text-[#C9CCD0] hover:bg-white/8'
            }`}
          >
            <Globe className={`w-4 h-4 shrink-0 ${workspace === 'web' ? 'text-[#FFD86A]' : 'text-[#98A9C4]'}`} aria-hidden="true" />
            <span className="truncate">
              {language === 'es' ? 'Información Página Web' : 'Public Website Info'}
            </span>
          </button>
        </div>
      </div>
    );
  };

  const renderSidebarNav = (isCompact: boolean) => {
    const sections: {
      key: 'core' | 'store-marketing' | 'infrastructure' | 'payments' | 'governance' | 'account';
      title: string;
    }[] =
      workspace === 'web'
        ? [
            {
              key: 'governance',
              title: language === 'es' ? 'Contenido Público (Web)' : 'Public Content (Web)',
            },
            {
              key: 'infrastructure',
              title: language === 'es' ? 'Dominio .cosmic, DNS y Web' : '.cosmic Domain, DNS & Web',
            },
          ]
        : [
            { key: 'core', title: t('admin.section.core') },
            { key: 'store-marketing', title: t('admin.section.storeMarketing') },
            {
              key: 'payments',
              title: language === 'es' ? 'Pagos y Tesorería Independiente' : 'Independent Payments & Treasury',
            },
            { key: 'governance', title: t('admin.section.governance') },
            { key: 'account', title: t('admin.section.account') },
          ];

    return (
      <>
        {renderWorkspaceSwitcher(isCompact)}
        <nav aria-label="Menú administrativo" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sections.map((sec) => {
            const mods = workspaceModules.filter((m) => m.section === sec.key);
            if (mods.length === 0) return null;
            return (
              <div key={sec.key} className="space-y-1">
                {!isCompact && (
                  <p className="px-3 pb-1 text-[11px] font-medium tracking-[0.14em] uppercase text-[#98A9C4]">
                    {sec.title}
                  </p>
                )}
                {mods.map((mod) => {
                  const Icon = MODULE_ICONS[mod.iconName];
                  const isActive = currentModDef.id === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectModule(mod.id)}
                      title={isCompact ? t(mod.labelKey) : undefined}
                      className={`w-full flex items-center ${
                        isCompact ? 'justify-center px-2' : 'justify-between px-3'
                      } py-2.5 min-h-[44px] rounded-lg text-sm font-medium transition-corporate cursor-pointer ${
                        isActive
                          ? 'bg-[#06489A] text-[#F7F4E8] border border-[#D99A24]/60'
                          : 'text-[#C9CCD0] hover:bg-white/8 hover:text-[#F7F4E8] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#FFD86A]' : 'text-[#C9CCD0]'
                          }`}
                          aria-hidden="true"
                        />
                        {!isCompact && <span className="truncate">{t(mod.labelKey)}</span>}
                      </span>
                      {!isCompact && mod.id === 'notifications' && unreadCount > 0 && (
                        <span className="font-mono-tabular text-xs text-[#FFD86A]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F7F4E8] dark:bg-[#061A40] text-[#061A40] dark:text-[#F7F4E8]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#041330] text-[#F7F4E8] border-r border-[#D99A24]/25 transition-corporate ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between gap-2">
          {collapsed ? <BrandLogo variant="icon" /> : <BrandLogo variant="compact" className="text-[#F7F4E8] [&_span]:text-[#F7F4E8]" />}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[#C9CCD0] hover:bg-white/10 cursor-pointer shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderSidebarNav(collapsed)}

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={() => setView('public')}
            title={collapsed ? t('admin.viewPublicSite') : undefined}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'gap-3 px-3'
            } py-2.5 rounded-lg text-xs font-medium text-[#C9CCD0] hover:bg-white/8 hover:text-[#F7F4E8] cursor-pointer`}
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{t('admin.viewPublicSite')}</span>}
          </button>
          <button
            type="button"
            onClick={() => void signOutSession()}
            title={collapsed ? t('admin.signOut') : undefined}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'gap-3 px-3'
            } py-2.5 rounded-lg text-xs font-medium text-[#C9CCD0] hover:bg-red-500/15 hover:text-red-300 cursor-pointer`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{t('admin.signOut')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#041330]/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#041330] text-[#F7F4E8] flex flex-col border-r border-[#D99A24]/30">
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <BrandLogo variant="compact" className="[&_span]:text-[#F7F4E8]" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#C9CCD0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav(false)}
            <div className="p-3 border-t border-white/10 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setView('public');
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-[#C9CCD0] hover:bg-white/8 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('admin.viewPublicSite')}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutSession()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-red-300 hover:bg-red-500/15 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('admin.signOut')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#061A40]/12 dark:border-[#D99A24]/20 bg-[#F7F4E8]/95 dark:bg-[#061A40]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('nav.menu')}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm truncate">
              <span className="hidden sm:inline font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                {workspace === 'web'
                  ? language === 'es'
                    ? 'PÁGINA WEB'
                    : 'PUBLIC WEB'
                  : language === 'es'
                    ? 'SISTEMA'
                    : 'SYSTEM'}
              </span>
              <span className="hidden sm:inline text-[#536480]/50 dark:text-[#C9CCD0]/40">/</span>
              <h1 className="font-display font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                {t(currentModDef.labelKey)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Surface Boundary Indicator */}
            <span className="hidden xl:inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4] pr-1">
              <span>{BRAND.officialDomain}</span>
              <span>·</span>
              <span className="text-[#8A5510] dark:text-[#FFD86A]">
                {workspace === 'web' ? '/sitio' : '/admin'}
              </span>
            </span>
            {/* Real-Time DNS Webhook Status Monitor */}
            <DnsWebhookHeaderIndicator
              onClick={() => setActiveModule('dns-records')}
            />
            {/* Real-Time Amazon SP-API Haute Perfumery Sync Indicator */}
            <AmazonSpApiHeaderIndicator
              onClick={() => setActiveModule('ellohiwmcorporation-store')}
            />
            <PWAInstallButton compact />
            {/* Language Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE0] dark:bg-[#0A2352] border border-[#061A40]/12 dark:border-[#C9CCD0]/15">
              <button
                type="button"
                onClick={() => setLanguage('es')}
                className={`px-2 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  language === 'es'
                    ? 'bg-[#06489A] text-[#F7F4E8]'
                    : 'text-[#2B3D5E] dark:text-[#C9CCD0]'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#06489A] text-[#F7F4E8]'
                    : 'text-[#2B3D5E] dark:text-[#C9CCD0]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('hero.controls.theme')}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#FFD86A]" />
              ) : (
                <Moon className="w-4 h-4 text-[#06489A]" />
              )}
            </button>

            {/* Notifications Shortcut */}
            <button
              type="button"
              onClick={() => setActiveModule('notifications')}
              aria-label={t('admin.nav.notifications')}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D99A24] text-[#061A40] font-mono-tabular text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Profile Button */}
            <button
              type="button"
              onClick={() => setActiveModule('profile')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <UserCircle className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" />
              <span className="max-w-[140px] truncate">{profile?.displayName}</span>
            </button>
          </div>
        </header>

        {/* Demo Mode Banner (when exploring locally without Google Auth) */}
        {isDemoSession && (
          <div className="px-4 sm:px-6 lg:px-8 py-2.5 bg-[#06489A] text-[#F7F4E8] border-b border-[#D99A24]/50 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>{t('admin.demoModeBanner')}</span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-3 py-1.5 rounded-md bg-[#061A40] text-[#FFD86A] font-medium border border-[#D99A24]/60 hover:bg-[#041330] cursor-pointer whitespace-nowrap"
            >
              {t('admin.connectCloud')}
            </button>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {t(currentModDef.labelKey)}
            </h2>
            <p className="text-sm text-[#536480] dark:text-[#C9CCD0]">
              {t(currentModDef.descriptionKey)}
            </p>
          </div>

          {currentModDef.id === 'dashboard' && (
            <DashboardOverview
              projects={projects}
              documents={documents}
              notifications={notifications}
              servicesCount={publicServices.length}
              loading={loading}
              onNavigateModule={setActiveModule}
            />
          )}

          {currentModDef.id === 'commerce-os' && (
            <CommerceCorporateOsModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'unified-hub' && (
            <UnifiedPlatformHubModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'wellness-ai' && (
            <WellnessAssistantWidget variant="panel" />
          )}

          {currentModDef.id === 'projects' && (
            <ProjectsModule
              projects={projects}
              setProjects={setProjects}
              onReload={loadWorkspaceData}
            />
          )}

          {currentModDef.id === 'documents' && (
            <DocumentsModule
              documents={documents}
              setDocuments={setDocuments}
              onReload={loadWorkspaceData}
            />
          )}

          {currentModDef.id === 'cms' && (
            <CmsAndInboxModule
              inquiries={inquiries}
              setInquiries={setInquiries}
              onReload={loadWorkspaceData}
            />
          )}

          {currentModDef.id === 'users' && (
            <UsersModule users={users} setUsers={setUsers} onReload={loadWorkspaceData} />
          )}

          {currentModDef.id === 'notifications' && (
            <NotificationsModule
              notifications={notifications}
              setNotifications={setNotifications}
              onReload={loadWorkspaceData}
            />
          )}

          {currentModDef.id === 'profile' && <ProfileModule />}

          {currentModDef.id === 'settings' && <SettingsModule />}

          {currentModDef.id === 'domains' && (
            <DomainsHubModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'hosting' && (
            <HostingWebsitesModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'email' && (
            <CorporateEmailModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'marketing' && (
            <MarketingSeoModule
              inquiriesCount={inquiries.length}
              onNavigateModule={setActiveModule}
            />
          )}

          {currentModDef.id === 'billing' && (
            <BillingRenewalsModule onNavigateModule={setActiveModule} />
          )}

          {currentModDef.id === 'ssl-certificate' && <SslCertificateModule />}

          {currentModDef.id === 'dns-records' && <DnsRecordsModule key="dns-records" initialTab="records" />}

          {currentModDef.id === 'cloudflare-route53-dns' && (
            <DnsRecordsModule key="cf-route53" initialTab="cf-route53" />
          )}

          {currentModDef.id === 'ellohiwmcorporation-payments' && <EllohiwmPaymentsModule />}

          {currentModDef.id === 'ellohiwmcorporation-financial-connections' && <FinancialConnectionsModule />}

          {currentModDef.id === 'ellohiwmcorporation-commerce' && <EllohiwmCommerceModule />}

          {currentModDef.id === 'ellohiwmcorporation-store' && <EllohiwmStoreModule />}

          {currentModDef.id === 'store-marketing' && (
            <StoreAndMarketingModule
              inquiriesCount={inquiries.length}
              onNavigateModule={setActiveModule}
            />
          )}

          {currentModDef.id === 'essencetech-app-cloud' && <EssenceAppCloudModule />}

          {currentModDef.id === 'ellohiwmcorporation-developers' && <EllohiwmDevelopersModule />}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}
