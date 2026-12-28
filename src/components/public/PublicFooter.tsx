import { useEffect, useState } from 'react';
import { BRAND } from '../../config/brand';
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

export function PublicFooter() {
  const { language, setView, t } = useApp();
  const { isAuthenticated } = useAuth();
  const isEs = language === 'es';
  const [activeSlide, setActiveSlide] = useState<PublicSlideId>(() => {
    if (typeof window === 'undefined') return 'presentacion';
    return getSlideFromHash(window.location.hash)?.slideId ?? 'presentacion';
  });

  useEffect(() => {
    const handleActiveChange = (event: Event) => {
      const custom = event as CustomEvent<PublicSlideId>;
      if (custom.detail) setActiveSlide(custom.detail);
    };
    window.addEventListener(ACTIVE_SLIDE_CHANGED_EVENT, handleActiveChange);
    return () => window.removeEventListener(ACTIVE_SLIDE_CHANGED_EVENT, handleActiveChange);
  }, []);

  const totalSlides = PUBLIC_SLIDES.length;

  return (
    <footer
      role="contentinfo"
      aria-label={isEs ? 'Pie de página institucional' : 'Institutional footer'}
      className="border-t border-[#D99A24]/35 bg-[#041330]/92 text-[#F7F4E8]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-2.5">
            <BrandLogo variant="full" showCorporation />
            <p className="text-xs italic tracking-[0.08em] text-[#FFD86A] pt-1">
              {BRAND.corporateMotto[language]}
            </p>
            <p className="text-xs text-[#E2E6EE]">
              {BRAND.purposeTagline[language]}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-tabular text-[11px] text-[#E2E6EE]">
              <a
                href={BRAND.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={
                  isEs
                    ? `Sitio web oficial ${BRAND.officialDomain} (se abre en una nueva pestaña)`
                    : `Official website ${BRAND.officialDomain} (opens in a new tab)`
                }
                className="inline-flex items-center min-h-[44px] text-[#FFD86A] hover:underline rounded-md"
              >
                {BRAND.officialDomain}
              </a>
              <span aria-label={isEs ? 'Extensión oficial independiente' : 'Official independent extension'}>
                {isEs ? 'Dominio Independiente · Extensión Oficial .cosmic' : 'Independent Domain · Official .cosmic Extension'}
              </span>
            </div>
          </div>

          <nav
            aria-labelledby="footer-nav-heading"
            className="md:col-span-7 space-y-2.5 text-sm"
          >
            <h2
              id="footer-nav-heading"
              className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E2E6EE]"
            >
              {isEs ? 'Navegación' : 'Navigation'}
            </h2>
            <ul role="list" className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-[#E2E6EE]">
              {PUBLIC_SLIDES.map((slide, idx) => {
                const isActive = activeSlide === slide.id;
                const label = isEs ? slide.labelEs : slide.labelEn;
                const title = isEs ? slide.titleEs : slide.titleEn;
                return (
                  <li key={slide.id}>
                    <button
                      type="button"
                      onClick={() => dispatchNavigateSlide(slide.id)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-controls={`panel-${slide.id}`}
                      aria-label={
                        isEs
                          ? `Ir al panel ${idx + 1} de ${totalSlides}: ${label} — ${title}${isActive ? ' (sección actual)' : ''}`
                          : `Go to panel ${idx + 1} of ${totalSlides}: ${label} — ${title}${isActive ? ' (current section)' : ''}`
                      }
                      className={`w-full inline-flex items-center min-h-[44px] px-2 rounded-md text-left hover:text-[#FFD86A] transition-corporate cursor-pointer ${
                        isActive ? 'text-[#FFE37D] font-semibold' : ''
                      }`}
                    >
                      <span aria-hidden="true" className="font-mono-tabular text-[11px] text-[#34D399] mr-1.5">
                        {slide.index}
                      </span>
                      <span>{label}</span>
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={() => setView(isAuthenticated ? 'admin' : 'login')}
                  aria-label={
                    isEs
                      ? `${t('footer.privatePortal')} — Abrir acceso administrativo`
                      : `${t('footer.privatePortal')} — Open administrative portal`
                  }
                  className="w-full inline-flex items-center min-h-[44px] px-2 rounded-md text-left text-[#FFD86A] hover:underline cursor-pointer"
                >
                  {t('footer.privatePortal')}
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#E2E6EE]">
          <p>
            © {new Date().getFullYear()} {BRAND.fullName} — {BRAND.corporation}. {t('footer.rights')}
          </p>
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              document.getElementById('contenido-principal')?.focus();
            }}
            aria-label={
              isEs
                ? 'Volver al inicio de la página y enfocar contenido principal'
                : 'Back to top of page and focus main content'
            }
            className="inline-flex items-center min-h-[44px] px-3 rounded-md hover:text-[#FFD86A] transition-corporate cursor-pointer"
          >
            {t('footer.backToTop')}
          </button>
        </div>
      </div>
    </footer>
  );
}
