import { useEffect, useRef, useState } from 'react';
import { Menu, MonitorSmartphone, Moon, Sun, X } from 'lucide-react';
import {
  ACTIVE_SLIDE_CHANGED_EVENT,
  PUBLIC_SLIDES,
  PublicSlideId,
  dispatchNavigateSlide,
  getSlideFromHash,
} from '../../config/pageSlides';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { SoundscapeHeaderButton } from './AmbientAudioPlayer';

export function PublicHeader() {
  const {
    language,
    setLanguage,
    theme,
    toggleTheme,
    displayScale,
    cycleDisplayScale,
    setView,
    t,
  } = useApp();
  const { isAuthenticated } = useAuth();
  const isEs = language === 'es';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState<PublicSlideId>(() => {
    if (typeof window === 'undefined') return 'presentacion';
    return getSlideFromHash(window.location.hash)?.slideId ?? 'presentacion';
  });
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handleActiveChange = (event: Event) => {
      const custom = event as CustomEvent<PublicSlideId>;
      if (custom.detail) setActiveSlide(custom.detail);
    };
    window.addEventListener(ACTIVE_SLIDE_CHANGED_EVENT, handleActiveChange);
    return () => window.removeEventListener(ACTIVE_SLIDE_CHANGED_EVENT, handleActiveChange);
  }, []);

  // WCAG 2.1.1 / Escape key dismisses mobile drawer and restores focus to toggle trigger
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const displayScaleLabel =
    displayScale === 'auto'
      ? 'Auto'
      : displayScale === 'compact'
        ? isEs
          ? 'Compacto'
          : 'Compact'
        : displayScale === 'standard'
          ? isEs
            ? 'Estándar'
            : 'Standard'
          : isEs
            ? 'Amplio'
            : 'Large';

  const themeActionLabel =
    theme === 'dark'
      ? isEs
        ? 'Tema actual: oscuro. Cambiar a tema claro.'
        : 'Current theme: dark. Switch to light theme.'
      : isEs
        ? 'Tema actual: claro. Cambiar a tema oscuro.'
        : 'Current theme: light. Switch to dark theme.';

  const displayScaleAriaLabel = isEs
    ? `Ajuste de pantalla (actual: ${displayScaleLabel}). Pulsar para cambiar escala.`
    : `Screen fit (current: ${displayScaleLabel}). Press to cycle display scale.`;

  const mobileToggleLabel = mobileOpen
    ? isEs
      ? 'Cerrar menú de navegación'
      : 'Close navigation menu'
    : isEs
      ? 'Abrir menú de navegación'
      : 'Open navigation menu';

  const handleSelectSlide = (slideId: PublicSlideId) => {
    setMobileOpen(false);
    setActiveSlide(slideId);
    dispatchNavigateSlide(slideId);
  };

  const handleOpenPrivate = () => {
    setMobileOpen(false);
    setView(isAuthenticated ? 'admin' : 'login');
  };

  const totalSlides = PUBLIC_SLIDES.length;

  return (
    <header
      role="banner"
      aria-label={isEs ? 'Encabezado institucional' : 'Institutional header'}
      className="sticky top-0 z-40 border-b border-[#061A40]/12 dark:border-[#D99A24]/25 bg-[#F7F4E8]/94 dark:bg-[#061A40]/92"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[4.25rem] py-1.5 flex items-center justify-between gap-3 lg:gap-4">
        {/* Zone 1: Single-line Brand lockup */}
        <a
          href="#presentacion"
          onClick={(e) => {
            e.preventDefault();
            handleSelectSlide('presentacion');
          }}
          aria-label={
            isEs
              ? 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION — Ir al inicio (Presentación)'
              : 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION — Go to home (Presentation)'
          }
          className="inline-flex items-center min-h-[44px] focus-visible:outline-none rounded-md shrink-0"
        >
          <BrandLogo variant="compact" />
        </a>

        {/* Zone 2: Seven dedicated panel switcher buttons (semantic list + WCAG AAA 44px targets) */}
        <nav
          aria-label={
            isEs
              ? `Navegación principal de los ${totalSlides} paneles`
              : `Primary navigation of the ${totalSlides} panels`
          }
          className="hidden lg:flex items-center"
        >
          <ul role="list" className="flex items-center gap-1 xl:gap-1.5 text-xs xl:text-[13px] font-medium">
            {PUBLIC_SLIDES.map((slide, idx) => {
              const isActive = activeSlide === slide.id;
              const label = isEs ? slide.labelEs : slide.labelEn;
              const title = isEs ? slide.titleEs : slide.titleEn;
              const itemAria = isEs
                ? `Panel ${idx + 1} de ${totalSlides}: ${label} — ${title}${isActive ? ' (sección actual)' : ''}`
                : `Panel ${idx + 1} of ${totalSlides}: ${label} — ${title}${isActive ? ' (current section)' : ''}`;
              return (
                <li key={slide.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectSlide(slide.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-controls={`panel-${slide.id}`}
                    aria-label={itemAria}
                    className={`whitespace-nowrap shrink-0 px-2.5 xl:px-3 min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer ${
                      isActive ? 'nav-panel-btn-active font-semibold' : 'nav-panel-btn'
                    }`}
                  >
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Zone 3: Language, Theme, Ambient Audio, Screen Fit & Mobile Menu */}
        <div
          role="group"
          aria-label={isEs ? 'Controles de visualización e idioma' : 'Display and language controls'}
          className="flex items-center gap-1.5 sm:gap-2 shrink-0"
        >
          <div
            className="hidden sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-[#061A40]/18 dark:border-[#D99A24]/35 bg-[#EFECE0] dark:bg-[#0A2352]"
            role="group"
            aria-label={t('hero.controls.language')}
          >
            <button
              type="button"
              lang="es"
              onClick={() => setLanguage('es')}
              aria-pressed={language === 'es'}
              aria-label={
                language === 'es'
                  ? 'Español (idioma activo)'
                  : 'Cambiar idioma a español'
              }
              className={`min-w-[44px] min-h-[44px] px-2 text-[11px] font-semibold rounded-md transition-corporate whitespace-nowrap cursor-pointer ${
                language === 'es'
                  ? 'bg-[#06489A] text-[#F7F4E8]'
                  : 'text-[#061A40] dark:text-[#E2E6EE] hover:text-[#06489A] dark:hover:text-[#FFE37D]'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              lang="en"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              aria-label={
                language === 'en'
                  ? 'English (active language)'
                  : 'Switch language to English'
              }
              className={`min-w-[44px] min-h-[44px] px-2 text-[11px] font-semibold rounded-md transition-corporate whitespace-nowrap cursor-pointer ${
                language === 'en'
                  ? 'bg-[#06489A] text-[#F7F4E8]'
                  : 'text-[#061A40] dark:text-[#E2E6EE] hover:text-[#06489A] dark:hover:text-[#FFE37D]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={themeActionLabel}
            title={theme === 'dark' ? t('hero.controls.light') : t('hero.controls.dark')}
            className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#061A40]/20 dark:border-[#D99A24]/40 bg-[#EFECE0] dark:bg-[#0A2352] text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] transition-corporate shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#06489A]" aria-hidden="true" />
            )}
          </button>

          <SoundscapeHeaderButton />

          <button
            type="button"
            onClick={cycleDisplayScale}
            aria-label={displayScaleAriaLabel}
            title={
              isEs
                ? `Ajustar letras y estructura a pantalla: Auto / Compacto / Estándar / Amplio (${displayScaleLabel})`
                : `Adapt typography and layout to screen: Auto / Compact / Standard / Large (${displayScaleLabel})`
            }
            className={`hidden md:inline-flex items-center justify-center gap-1.5 px-2.5 min-w-[44px] min-h-[44px] rounded-lg border text-xs font-medium transition-corporate whitespace-nowrap shrink-0 cursor-pointer ${
              displayScale === 'auto'
                ? 'border-[#D99A24]/55 bg-[#06489A]/12 dark:bg-[#06489A]/45 text-[#061A40] dark:text-[#FFD86A]'
                : 'border-[#061A40]/20 dark:border-[#D99A24]/40 bg-[#EFECE0] dark:bg-[#0A2352] text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
            }`}
          >
            <MonitorSmartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">{displayScaleLabel}</span>
          </button>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            aria-haspopup="true"
            aria-label={mobileToggleLabel}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#061A40]/20 dark:border-[#D99A24]/40 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 transition-corporate cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation-drawer"
          role="region"
          aria-label={isEs ? 'Menú de navegación móvil' : 'Mobile navigation menu'}
          className="lg:hidden border-t border-[#061A40]/12 dark:border-[#D99A24]/20 bg-[#F7F4E8] dark:bg-[#041330] px-4 py-5 space-y-4"
        >
          <nav
            aria-label={isEs ? 'Secciones principales (móvil)' : 'Primary sections (mobile)'}
          >
            <ul role="list" className="flex flex-col space-y-1.5">
              {PUBLIC_SLIDES.map((slide, idx) => {
                const isActive = activeSlide === slide.id;
                const label = isEs ? slide.labelEs : slide.labelEn;
                const title = isEs ? slide.titleEs : slide.titleEn;
                const itemAria = isEs
                  ? `Panel ${idx + 1} de ${totalSlides}: ${label} — ${title}${isActive ? ' (sección actual)' : ''}`
                  : `Panel ${idx + 1} of ${totalSlides}: ${label} — ${title}${isActive ? ' (current section)' : ''}`;
                return (
                  <li key={slide.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectSlide(slide.id)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-controls={`panel-${slide.id}`}
                      aria-label={itemAria}
                      className={`w-full flex items-center justify-between text-left px-3.5 min-h-[44px] rounded-lg text-sm font-medium cursor-pointer ${
                        isActive ? 'nav-panel-btn-active font-semibold' : 'nav-panel-btn'
                      }`}
                    >
                      <span>{label}</span>
                      <span
                        aria-hidden="true"
                        className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#34D399]"
                      >
                        {slide.index}
                      </span>
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={handleOpenPrivate}
                  aria-label={
                    isEs
                      ? `${t('nav.privateArea')} — Abrir acceso administrativo`
                      : `${t('nav.privateArea')} — Open administrative portal`
                  }
                  className="w-full text-left px-3.5 min-h-[44px] rounded-lg text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] hover:bg-[#061A40]/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('nav.privateArea')}
                </button>
              </li>
            </ul>
          </nav>

          <div
            role="group"
            aria-label={isEs ? 'Preferencias de idioma y pantalla' : 'Language and display preferences'}
            className="pt-3 border-t border-[#061A40]/12 dark:border-[#C9CCD0]/15 flex flex-wrap items-center justify-between gap-3"
          >
            <div
              role="group"
              aria-label={t('hero.controls.language')}
              className="flex items-center gap-1 p-1 rounded-lg bg-[#EFECE0] dark:bg-[#0A2352]"
            >
              <button
                type="button"
                lang="es"
                onClick={() => setLanguage('es')}
                aria-pressed={language === 'es'}
                aria-label={
                  language === 'es'
                    ? 'Español (idioma activo)'
                    : 'Cambiar idioma a español'
                }
                className={`min-w-[44px] min-h-[44px] px-3 text-xs font-semibold rounded-md transition-corporate cursor-pointer ${
                  language === 'es'
                    ? 'bg-[#06489A] text-[#F7F4E8]'
                    : 'text-[#061A40] dark:text-[#E2E6EE]'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                lang="en"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                aria-label={
                  language === 'en'
                    ? 'English (active language)'
                    : 'Switch language to English'
                }
                className={`min-w-[44px] min-h-[44px] px-3 text-xs font-semibold rounded-md transition-corporate cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#06489A] text-[#F7F4E8]'
                    : 'text-[#061A40] dark:text-[#E2E6EE]'
                }`}
              >
                EN
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={cycleDisplayScale}
                aria-label={displayScaleAriaLabel}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border text-xs font-medium cursor-pointer ${
                  displayScale === 'auto'
                    ? 'border-[#D99A24]/60 bg-[#06489A]/15 dark:bg-[#06489A]/50 text-[#061A40] dark:text-[#FFD86A]'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#061A40] dark:text-[#F7F4E8]'
                }`}
              >
                <MonitorSmartphone className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isEs ? `Pantalla: ${displayScaleLabel}` : `Fit: ${displayScaleLabel}`}
                </span>
              </button>

              <SoundscapeHeaderButton variant="pill" />

              <button
                type="button"
                onClick={toggleTheme}
                aria-pressed={theme === 'dark'}
                aria-label={themeActionLabel}
                className="inline-flex items-center gap-2 px-3 min-h-[44px] rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                    <span>{t('hero.controls.light')}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#06489A]" aria-hidden="true" />
                    <span>{t('hero.controls.dark')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
