import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BRAND, STORAGE_KEYS } from '../config/brand';
import { DEMO_ABOUT_CONTENT, DEMO_SERVICES } from '../config/demoData';
import { TRANSLATIONS } from '../config/i18n';
import { fetchCorporateAbout, fetchServices } from '../services/dataService';
import {
  AdminModuleId,
  AppView,
  Backdrop3DSettings,
  BrandAssets,
  CorporateAboutContent,
  CorporateService,
  DisplayScaleMode,
  Language,
  ThemeMode,
  ViewportProfile,
} from '../types';

export const DEFAULT_BACKDROP_3D: Backdrop3DSettings = {
  rotationMode: 'harmonic',
  speedMultiplier: 1,
  rotationDirection: 1,
  depthExpansion: 0.35,
  tiltIntensity: 0.65,
  visualDensity: 'cinematic',
};

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  displayScale: DisplayScaleMode;
  setDisplayScale: (mode: DisplayScaleMode) => void;
  cycleDisplayScale: () => void;
  viewportProfile: ViewportProfile;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;
  view: AppView;
  setView: (view: AppView) => void;
  checkoutSlug: string | null;
  openCheckout: (slug: string) => void;
  activeModule: AdminModuleId;
  setActiveModule: (moduleId: AdminModuleId) => void;
  brandAssets: BrandAssets;
  setPrimaryLogo: (dataUrl: string | null) => void;
  setIconLogo: (dataUrl: string | null) => void;
  aboutContent: CorporateAboutContent;
  setAboutContent: React.Dispatch<React.SetStateAction<CorporateAboutContent>>;
  publicServices: CorporateService[];
  setPublicServices: React.Dispatch<React.SetStateAction<CorporateService[]>>;
  backdrop3D: Backdrop3DSettings;
  updateBackdrop3D: (patch: Partial<Backdrop3DSettings>) => void;
  resetBackdrop3D: () => void;
  refreshPublicData: () => Promise<void>;
  t: (key: string) => string;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function safeReadStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string | null) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Storage quota or restricted iframe fallback
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = safeReadStorage(STORAGE_KEYS.language);
    return saved === 'en' ? 'en' : 'es';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = safeReadStorage(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark' || saved === 'kai') return saved;
    return 'kai'; // KAI theme as default entry layer for company information
  });

  const [displayScale, setDisplayScaleState] = useState<DisplayScaleMode>(() => {
    const saved = safeReadStorage(STORAGE_KEYS.displayScale);
    if (saved === 'auto' || saved === 'compact' || saved === 'standard' || saved === 'large') {
      return saved;
    }
    return 'auto';
  });

  const [viewportProfile, setViewportProfile] = useState<ViewportProfile>(() => {
    if (typeof window === 'undefined') return 'lg';
    const w = window.innerWidth;
    if (w < 380) return 'xs';
    if (w < 640) return 'sm';
    if (w < 1024) return 'md';
    if (w < 1440) return 'lg';
    if (w < 2160) return 'xl';
    return 'ultra';
  });

  const [highContrast, setHighContrastState] = useState<boolean>(true);

  const resolveInitialRoute = (): {
    view: AppView;
    checkoutSlug: string | null;
    moduleId: AdminModuleId;
  } => {
    if (typeof window === 'undefined') {
      return { view: 'presentation', checkoutSlug: null, moduleId: 'dashboard' };
    }
    const p = window.location.pathname.replace(/\/+$/, '') || '/';
    if (p.startsWith('/pay/')) {
      const slug = decodeURIComponent(p.slice('/pay/'.length)).trim() || 'wondera-ai-create';
      return { view: 'checkout', checkoutSlug: slug, moduleId: 'dashboard' };
    }
    if (p === '/admin/login' || p === '/acceso') {
      return { view: 'login', checkoutSlug: null, moduleId: 'dashboard' };
    }
    if (p === '/admin' || p.startsWith('/admin/')) {
      const modSeg = p.startsWith('/admin/') ? (p.slice('/admin/'.length) as AdminModuleId) : 'dashboard';
      return { view: 'admin', checkoutSlug: null, moduleId: modSeg || 'dashboard' };
    }
    if (p === '/sitio' || p === '/web') {
      return { view: 'public', checkoutSlug: null, moduleId: 'dashboard' };
    }
    return { view: 'presentation', checkoutSlug: null, moduleId: 'dashboard' };
  };

  const initialRoute = resolveInitialRoute();
  const [view, setViewState] = useState<AppView>(initialRoute.view);
  const [checkoutSlug, setCheckoutSlug] = useState<string | null>(initialRoute.checkoutSlug);
  const [activeModule, setActiveModuleState] = useState<AdminModuleId>(initialRoute.moduleId);

  const pushPathSafe = useCallback((nextPath: string) => {
    try {
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
      }
    } catch {
      // Ignore restricted iframe history limits
    }
  }, []);

  const setView = useCallback(
    (nextView: AppView) => {
      setViewState(nextView);
      if (nextView === 'presentation') pushPathSafe('/');
      else if (nextView === 'public') pushPathSafe('/sitio');
      else if (nextView === 'login') pushPathSafe('/admin/login');
      else if (nextView === 'admin') pushPathSafe('/admin');
    },
    [pushPathSafe]
  );

  const openCheckout = useCallback(
    (slug: string) => {
      const clean = slug.trim() || 'wondera-ai-create';
      setCheckoutSlug(clean);
      setViewState('checkout');
      pushPathSafe(`/pay/${encodeURIComponent(clean)}`);
    },
    [pushPathSafe]
  );

  const setActiveModule = useCallback(
    (moduleId: AdminModuleId) => {
      setActiveModuleState(moduleId);
      if (view === 'admin') {
        pushPathSafe(moduleId === 'dashboard' ? '/admin' : `/admin/${moduleId}`);
      }
    },
    [pushPathSafe, view]
  );

  useEffect(() => {
    const onPopState = () => {
      const next = resolveInitialRoute();
      setViewState(next.view);
      setCheckoutSlug(next.checkoutSlug);
      setActiveModuleState(next.moduleId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [brandAssets, setBrandAssets] = useState<BrandAssets>(() => ({
    primaryLogoUrl: safeReadStorage(STORAGE_KEYS.primaryLogo) || BRAND.officialLogoPath,
    iconLogoUrl: safeReadStorage(STORAGE_KEYS.iconLogo) || BRAND.officialLogoPath,
  }));

  const [aboutContent, setAboutContent] = useState<CorporateAboutContent>(DEMO_ABOUT_CONTENT);
  const [publicServices, setPublicServices] = useState<CorporateService[]>(DEMO_SERVICES);
  const [backdrop3D, setBackdrop3D] = useState<Backdrop3DSettings>(DEFAULT_BACKDROP_3D);

  // Sync HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = language;
    safeWriteStorage(STORAGE_KEYS.language, language);
  }, [language]);

  // Sync Tailwind v4 .dark class on <html> and browser theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark' || theme === 'kai') {
      root.classList.add('dark');
      root.dataset.theme = theme;
    } else {
      root.classList.remove('dark');
      root.dataset.theme = 'light';
    }
    safeWriteStorage(STORAGE_KEYS.theme, theme);

    const themeMeta = document.querySelector<HTMLMetaElement>("meta[name='theme-color']");
    if (themeMeta) {
      themeMeta.content = highContrast
        ? theme === 'dark' || theme === 'kai'
          ? '#000000'
          : '#FFFFFF'
        : theme === 'kai'
          ? '#022018'
          : theme === 'dark'
            ? '#061A40'
            : '#F7F4E8';
    }
  }, [theme, highContrast]);

  // Sync universal accessibility high-contrast mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('high-contrast', highContrast);
    root.dataset.contrast = highContrast ? 'high' : 'normal';
    safeWriteStorage(STORAGE_KEYS.highContrast, String(highContrast));
  }, [highContrast]);

  // Sync universal adaptive screen scale mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.displayScale = displayScale;
    safeWriteStorage(STORAGE_KEYS.displayScale, displayScale);
  }, [displayScale]);

  // Track live viewport screen class (foldables, phones, tablets, laptops, desktops, ultrawide/4K)
  useEffect(() => {
    const resolveProfile = (): ViewportProfile => {
      const w = window.innerWidth;
      if (w < 380) return 'xs';
      if (w < 640) return 'sm';
      if (w < 1024) return 'md';
      if (w < 1440) return 'lg';
      if (w < 2160) return 'xl';
      return 'ultra';
    };

    const syncViewport = () => {
      const next = resolveProfile();
      setViewportProfile(next);
      document.documentElement.dataset.viewport = next;
    };

    syncViewport();
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport, { passive: true });
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  // Keep canonical link, OpenGraph, Twitter, and description aligned with official domain and active language
  useEffect(() => {
    const cleanPath = window.location.pathname === '/' ? '/' : window.location.pathname;
    const canonicalUrl = `${BRAND.officialUrl}${cleanPath}`;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, value: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.content = value;
    };

    let canonical = document.querySelector<HTMLLinkElement>("link[rel='canonical']");
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const isEs = language === 'es';
    const title =
      view === 'admin' || view === 'login'
        ? isEs
          ? `Administración del Sistema · ${BRAND.shortName}`
          : `System Administration · ${BRAND.shortName}`
        : view === 'checkout'
          ? isEs
            ? `Pago Independiente · ${BRAND.officialDomain}`
            : `Independent Checkout · ${BRAND.officialDomain}`
          : BRAND.institutionalName;
    const description = isEs
      ? 'Portal oficial de ELLOHIWM® UNIVERSAL ESSENCE CORPORATION: siete divisiones, bienes y raíces, cosmetología, Fundación de los Milagros, bienestar y tecnología EssenceTech. Descubre más.'
      : 'Official portal of ELLOHIWM® UNIVERSAL ESSENCE CORPORATION: seven divisions including real estate & construction, cosmetology, Foundation of Miracles, holistic wellness, and EssenceTech. Explore more.';

    document.documentElement.lang = language;
    document.title = title;
    setMeta("meta[name='description']", 'name', 'description', description);
    setMeta("meta[property='og:url']", 'property', 'og:url', canonicalUrl);
    setMeta("meta[property='og:locale']", 'property', 'og:locale', isEs ? 'es_ES' : 'en_US');
    setMeta("meta[property='og:title']", 'property', 'og:title', title);
    setMeta("meta[property='og:description']", 'property', 'og:description', description);
    setMeta("meta[name='twitter:url']", 'name', 'twitter:url', canonicalUrl);
    setMeta("meta[name='twitter:title']", 'name', 'twitter:title', title);
    setMeta("meta[name='twitter:description']", 'name', 'twitter:description', description);
  }, [language, view]);

  // Keep browser favicon aligned with active official icon
  useEffect(() => {
    const iconHref = brandAssets.iconLogoUrl || BRAND.officialLogoPath;
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = iconHref;
  }, [brandAssets.iconLogoUrl]);

  const refreshPublicData = useCallback(async () => {
    try {
      const [about, services] = await Promise.all([
        fetchCorporateAbout().catch(() => null),
        fetchServices().catch(() => []),
      ]);
      if (about) {
        const normalizeBrandText = (value: string) =>
          value.replace(
            /ELLOHIWM®?\s+UNIVERSAL\s+ESSENCE(?!\s+CORPORATIONS)/gi,
            BRAND.institutionalName
          );
        setAboutContent({
          ...about,
          missionEs: normalizeBrandText(about.missionEs),
          missionEn: normalizeBrandText(about.missionEn),
          visionEs: normalizeBrandText(about.visionEs),
          visionEn: normalizeBrandText(about.visionEn),
          historyEs: normalizeBrandText(about.historyEs),
          historyEn: normalizeBrandText(about.historyEn),
        });
      }
      if (services && services.length > 0) {
        setPublicServices(services);
      }
    } catch {
      // Keep clearly labeled demo defaults when database is not yet populated
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  const setLanguage = useCallback((lang: Language) => setLanguageState(lang), []);
  const setTheme = useCallback((mode: ThemeMode) => setThemeState(mode), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    []
  );
  const setDisplayScale = useCallback((mode: DisplayScaleMode) => setDisplayScaleState(mode), []);
  const cycleDisplayScale = useCallback(() => {
    const order: DisplayScaleMode[] = ['auto', 'compact', 'standard', 'large'];
    setDisplayScaleState((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  }, []);
  const setHighContrast = useCallback((_enabled: boolean) => setHighContrastState(true), []);
  const toggleHighContrast = useCallback(() => setHighContrastState(true), []);

  const setPrimaryLogo = useCallback((dataUrl: string | null) => {
    safeWriteStorage(STORAGE_KEYS.primaryLogo, dataUrl);
    setBrandAssets((prev) => ({
      ...prev,
      primaryLogoUrl: dataUrl || BRAND.officialLogoPath,
    }));
  }, []);

  const setIconLogo = useCallback((dataUrl: string | null) => {
    safeWriteStorage(STORAGE_KEYS.iconLogo, dataUrl);
    setBrandAssets((prev) => ({
      ...prev,
      iconLogoUrl: dataUrl || BRAND.officialLogoPath,
    }));
  }, []);

  const updateBackdrop3D = useCallback((patch: Partial<Backdrop3DSettings>) => {
    setBackdrop3D((prev) => ({
      ...prev,
      ...patch,
      visualDensity: 'cinematic',
      speedMultiplier:
        typeof patch.speedMultiplier === 'number'
          ? Math.min(2.5, Math.max(0.25, patch.speedMultiplier))
          : prev.speedMultiplier,
      depthExpansion:
        typeof patch.depthExpansion === 'number'
          ? Math.min(1, Math.max(0, patch.depthExpansion))
          : prev.depthExpansion,
      tiltIntensity:
        typeof patch.tiltIntensity === 'number'
          ? Math.min(1, Math.max(0, patch.tiltIntensity))
          : prev.tiltIntensity,
    }));
  }, []);

  const resetBackdrop3D = useCallback(() => {
    setBackdrop3D(DEFAULT_BACKDROP_3D);
  }, []);

  const t = useCallback(
    (key: string) => TRANSLATIONS[language][key] ?? key,
    [language]
  );

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        theme,
        setTheme,
        toggleTheme,
        displayScale,
        setDisplayScale,
        cycleDisplayScale,
        viewportProfile,
        highContrast,
        setHighContrast,
        toggleHighContrast,
        view,
        setView,
        checkoutSlug,
        openCheckout,
        activeModule,
        setActiveModule,
        brandAssets,
        setPrimaryLogo,
        setIconLogo,
        aboutContent,
        setAboutContent,
        publicServices,
        setPublicServices,
        backdrop3D,
        updateBackdrop3D,
        resetBackdrop3D,
        refreshPublicData,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
