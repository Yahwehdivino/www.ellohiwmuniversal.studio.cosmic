import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CORPORATE_DIVISIONS } from '../../config/demoData';
import {
  ACTIVE_SLIDE_CHANGED_EVENT,
  NAVIGATE_SLIDE_EVENT,
  NavigateSlideDetail,
  PUBLIC_SLIDES,
  PublicSlideId,
  getSlideFromHash,
} from '../../config/pageSlides';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_DIVISION_FILTERS,
  DivisionFilterState,
  countActiveDivisionFilters,
  doesServiceMatchDivision,
  filterAndSortDivisions,
} from '../../utils/divisionFilters';
import { AboutSection } from './AboutSection';
import { CertificationsSection } from './CertificationsSection';
import { ContactSection } from './ContactSection';
import { DivisionsFilterBar } from './DivisionsFilterBar';
import { DivisionsSection } from './DivisionsSection';
import { EmblemArchitectureSection } from './EmblemArchitectureSection';
import { LeadershipAndFoundationSection } from './LeadershipAndFoundationSection';
import { PlatformSection } from './PlatformSection';
import { ServicesSection } from './ServicesSection';
import { TechnologySection } from './TechnologySection';

function resolveInitialSlide(): PublicSlideId {
  if (typeof window === 'undefined') return 'presentacion';
  const parsed = getSlideFromHash(window.location.hash);
  return parsed ? parsed.slideId : 'presentacion';
}

export function CorporateSlideDeck() {
  const { language, publicServices } = useApp();
  const isEs = language === 'es';
  const [activeSlide, setActiveSlide] = useState<PublicSlideId>(resolveInitialSlide);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [divisionFilters, setDivisionFilters] = useState<DivisionFilterState>(
    DEFAULT_DIVISION_FILTERS
  );

  const resetDivisionFilters = useCallback(() => {
    setDivisionFilters(DEFAULT_DIVISION_FILTERS);
  }, []);

  const filteredDivisions = useMemo(
    () =>
      filterAndSortDivisions(
        CORPORATE_DIVISIONS,
        divisionFilters,
        publicServices,
        language
      ),
    [divisionFilters, publicServices, language]
  );

  const matchedServicesCount = useMemo(() => {
    const activeServices = publicServices.filter((s) => s.active);
    if (filteredDivisions.length === 0) return 0;
    return activeServices.filter((svc) =>
      filteredDivisions.some((div) => doesServiceMatchDivision(svc, div))
    ).length;
  }, [filteredDivisions, publicServices]);

  const hasActiveDivisionFilters = countActiveDivisionFilters(divisionFilters) > 0;

  const ensureDivisionVisible = useCallback(
    (divisionId: string) => {
      if (!filteredDivisions.some((d) => d.id === divisionId)) {
        setDivisionFilters(DEFAULT_DIVISION_FILTERS);
      }
    },
    [filteredDivisions]
  );

  const selectSlide = useCallback((slideId: PublicSlideId, targetAnchor?: string) => {
    setActiveSlide(slideId);

    if (typeof window !== 'undefined') {
      const nextHash = `#${targetAnchor || slideId}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      window.dispatchEvent(
        new CustomEvent<PublicSlideId>(ACTIVE_SLIDE_CHANGED_EVENT, { detail: slideId })
      );

      window.setTimeout(() => {
        if (targetAnchor) {
          const el = document.getElementById(targetAnchor);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 40);
    }
  }, []);

  // Announce active slide on mount so header nav highlights accurately
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent<PublicSlideId>(ACTIVE_SLIDE_CHANGED_EVENT, { detail: activeSlide })
    );
  }, [activeSlide]);

  // Listen to explicit navigate-slide custom events
  useEffect(() => {
    const handleNavigate = (event: Event) => {
      const custom = event as CustomEvent<NavigateSlideDetail>;
      if (!custom.detail?.slideId) return;
      selectSlide(custom.detail.slideId, custom.detail.targetAnchor);
    };

    const handleHashChange = () => {
      const parsed = getSlideFromHash(window.location.hash);
      if (parsed) {
        selectSlide(parsed.slideId, parsed.targetAnchor);
      }
    };

    // Route internal anchor clicks seamlessly across slide panels
    const handleAnchorClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href === '#contenido-principal') return;
      const parsed = getSlideFromHash(href);
      if (!parsed) return;
      event.preventDefault();
      selectSlide(parsed.slideId, parsed.targetAnchor);
    };

    window.addEventListener(NAVIGATE_SLIDE_EVENT, handleNavigate);
    window.addEventListener('hashchange', handleHashChange);
    document.addEventListener('click', handleAnchorClick);
    return () => {
      window.removeEventListener(NAVIGATE_SLIDE_EVENT, handleNavigate);
      window.removeEventListener('hashchange', handleHashChange);
      document.removeEventListener('click', handleAnchorClick);
    };
  }, [selectSlide]);

  const currentIdx = Math.max(
    0,
    PUBLIC_SLIDES.findIndex((s) => s.id === activeSlide)
  );
  const currentMeta = PUBLIC_SLIDES[currentIdx];
  const prevMeta = PUBLIC_SLIDES[(currentIdx - 1 + PUBLIC_SLIDES.length) % PUBLIC_SLIDES.length];
  const nextMeta = PUBLIC_SLIDES[(currentIdx + 1) % PUBLIC_SLIDES.length];
  const progressPct = ((currentIdx + 1) / PUBLIC_SLIDES.length) * 100;

  const totalSlides = PUBLIC_SLIDES.length;
  const activeSlideAnnouncement = isEs
    ? `Panel ${currentIdx + 1} de ${totalSlides}: ${currentMeta.labelEs} — ${currentMeta.titleEs}`
    : `Panel ${currentIdx + 1} of ${totalSlides}: ${currentMeta.labelEn} — ${currentMeta.titleEn}`;

  const handleTabListKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIdx = (idx + 1) % totalSlides;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIdx = (idx - 1 + totalSlides) % totalSlides;
    } else if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = totalSlides - 1;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      selectSlide(PUBLIC_SLIDES[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Screen-reader live region announcing active slide changes */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {activeSlideAnnouncement}
      </div>

      {/* Slim Slide Deck Context & Pagination Bar */}
      <div className="border-b border-[#061A40]/12 dark:border-[#D99A24]/25 bg-[var(--surface-elevated)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#34D399] shrink-0"
              aria-hidden="true"
            >
              {currentMeta.index} / 0{totalSlides}
            </span>
            <span aria-hidden="true" className="text-[#061A40]/25 dark:text-[#D99A24]/40">
              ·
            </span>
            <span className="text-xs sm:text-sm font-medium text-[#061A40] dark:text-[#F7F4E8] truncate">
              {isEs ? currentMeta.labelEs : currentMeta.labelEn} —{' '}
              <span className="text-[#2B3D5E] dark:text-[#E2E6EE] font-normal">
                {isEs ? currentMeta.titleEs : currentMeta.titleEn}
              </span>
            </span>
          </div>

          <nav
            aria-label={isEs ? 'Navegación rápida entre paneles' : 'Quick panel navigation'}
            className="flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={() => selectSlide(prevMeta.id)}
              aria-controls={`panel-${prevMeta.id}`}
              aria-label={
                isEs
                  ? `Ir al panel anterior (${prevMeta.index} de 0${totalSlides}): ${prevMeta.labelEs}`
                  : `Go to previous panel (${prevMeta.index} of 0${totalSlides}): ${prevMeta.labelEn}`
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 min-w-[44px] min-h-[44px] rounded-lg border border-[#061A40]/20 dark:border-[#D99A24]/40 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{isEs ? prevMeta.labelEs : prevMeta.labelEn}</span>
            </button>

            <button
              type="button"
              onClick={() => selectSlide(nextMeta.id)}
              aria-controls={`panel-${nextMeta.id}`}
              aria-label={
                isEs
                  ? `Ir al siguiente panel (${nextMeta.index} de 0${totalSlides}): ${nextMeta.labelEs}`
                  : `Go to next panel (${nextMeta.index} of 0${totalSlides}): ${nextMeta.labelEn}`
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 min-w-[44px] min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] border border-[#D99A24]/65 text-xs font-medium text-[#F7F4E8] transition-corporate whitespace-nowrap cursor-pointer"
            >
              <span className="hidden sm:inline">{isEs ? nextMeta.labelEs : nextMeta.labelEn}</span>
              <ChevronRight className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            </button>
          </nav>
        </div>

        {/* Gold-to-Jade Slide Progress Rail (accessible progressbar) */}
        <div
          role="progressbar"
          aria-label={isEs ? 'Progreso del recorrido por los paneles' : 'Progress across corporate panels'}
          aria-valuemin={1}
          aria-valuemax={totalSlides}
          aria-valuenow={currentIdx + 1}
          aria-valuetext={activeSlideAnnouncement}
          className="h-[3px] w-full bg-[#061A40]/12 dark:bg-white/15"
        >
          <div
            className="h-full transition-all duration-300 ease-out"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #D99A24 0%, #FFE37D 52%, #34D399 100%)',
            }}
          />
        </div>
      </div>

      {/* Active Dedicated Slide Panel */}
      <div
        key={activeSlide}
        role="tabpanel"
        id={`panel-${activeSlide}`}
        aria-labelledby={`slide-tab-${activeSlide}`}
        tabIndex={-1}
        className="flex-1 section-hero-reveal focus:outline-none"
      >
        {activeSlide === 'presentacion' && <EmblemArchitectureSection />}

        {activeSlide === 'nosotros' && (
          <>
            <AboutSection />
            <CertificationsSection />
          </>
        )}

        {activeSlide === 'estructura' && (
          <LeadershipAndFoundationSection mode="governance" />
        )}

        {activeSlide === 'divisiones' && (
          <>
            <DivisionsFilterBar
              divisions={CORPORATE_DIVISIONS}
              filters={divisionFilters}
              onChange={setDivisionFilters}
              onReset={resetDivisionFilters}
              matchedDivisionsCount={filteredDivisions.length}
              matchedServicesCount={matchedServicesCount}
            />
            <DivisionsSection
              filteredDivisions={filteredDivisions}
              hasActiveFilters={hasActiveDivisionFilters}
              onResetFilters={resetDivisionFilters}
              onEnsureDivisionVisible={ensureDivisionVisible}
            />
            <ServicesSection
              externalDivisions={filteredDivisions}
              hasActiveFilters={hasActiveDivisionFilters}
              onResetFilters={resetDivisionFilters}
            />
          </>
        )}

        {activeSlide === 'fundacion' && (
          <LeadershipAndFoundationSection mode="foundation" />
        )}

        {activeSlide === 'tecnologia' && (
          <>
            <TechnologySection />
            <PlatformSection />
          </>
        )}

        {activeSlide === 'contactenos' && <ContactSection />}
      </div>

      {/* Bottom Slide Pagination Strip */}
      <nav
        aria-label={
          isEs
            ? 'Paginación inferior y selector de paneles'
            : 'Bottom pagination and panel selector'
        }
        className="py-7 border-b border-[#061A40]/12 dark:border-[#D99A24]/25 bg-[var(--surface-elevated)]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => selectSlide(prevMeta.id)}
            aria-controls={`panel-${prevMeta.id}`}
            aria-label={
              isEs
                ? `Ir al panel anterior (${prevMeta.index} de 0${totalSlides}): ${prevMeta.labelEs}`
                : `Go to previous panel (${prevMeta.index} of 0${totalSlides}): ${prevMeta.labelEn}`
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl surface-card hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-[#8A5510] dark:text-[#34D399]" aria-hidden="true" />
            <span>
              {prevMeta.index} · {isEs ? prevMeta.labelEs : prevMeta.labelEn}
            </span>
          </button>

          <div
            className="flex items-center flex-wrap justify-center"
            role="tablist"
            aria-label={
              isEs
                ? `Selector de ${totalSlides} paneles (use flechas izquierda y derecha)`
                : `Selector for ${totalSlides} panels (use left and right arrow keys)`
            }
          >
            {PUBLIC_SLIDES.map((slide, idx) => {
              const isActive = slide.id === activeSlide;
              const label = isEs ? slide.labelEs : slide.labelEn;
              const title = isEs ? slide.titleEs : slide.titleEn;
              return (
                <button
                  key={slide.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`slide-tab-${slide.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${slide.id}`}
                  aria-posinset={idx + 1}
                  aria-setsize={totalSlides}
                  tabIndex={isActive ? 0 : -1}
                  aria-label={
                    isEs
                      ? `Panel ${idx + 1} de ${totalSlides}: ${label} — ${title}${isActive ? ' (seleccionado)' : ''}`
                      : `Panel ${idx + 1} of ${totalSlides}: ${label} — ${title}${isActive ? ' (selected)' : ''}`
                  }
                  onClick={() => selectSlide(slide.id)}
                  onKeyDown={(e) => handleTabListKeyDown(e, idx)}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 rounded-full transition-all duration-200 ${
                      isActive
                        ? 'w-8 bg-gradient-to-r from-[#FFE37D] to-[#34D399]'
                        : 'w-2.5 bg-[#061A40]/30 dark:bg-white/35 hover:bg-[#D99A24]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => selectSlide(nextMeta.id)}
            aria-controls={`panel-${nextMeta.id}`}
            aria-label={
              isEs
                ? `Ir al siguiente panel (${nextMeta.index} de 0${totalSlides}): ${nextMeta.labelEs}`
                : `Go to next panel (${nextMeta.index} of 0${totalSlides}): ${nextMeta.labelEn}`
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#06489A] hover:bg-[#0874D5] border border-[#D99A24]/65 text-xs font-medium text-[#F7F4E8] transition-corporate cursor-pointer"
          >
            <span>
              {nextMeta.index} · {isEs ? nextMeta.labelEs : nextMeta.labelEn}
            </span>
            <ChevronRight className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
          </button>
        </div>
      </nav>
    </div>
  );
}
