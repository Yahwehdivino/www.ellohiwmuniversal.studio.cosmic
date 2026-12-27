import { useCallback, useEffect, useState } from 'react';
import { Award, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { BRAND } from '../../config/brand';
import {
  EXECUTIVE_COUNCIL_SEATS,
  FOUNDATION_HOLISTIC_PILLARS,
  GalleryPhotoItem,
} from '../../config/demoData';
import { useApp } from '../../context/AppContext';
import { FoundationInteractiveGallery } from './FoundationInteractiveGallery';

export interface LeadershipAndFoundationSectionProps {
  mode?: 'governance' | 'foundation' | 'both';
}

export function LeadershipAndFoundationSection({
  mode = 'both',
}: LeadershipAndFoundationSectionProps = {}) {
  const { language, t } = useApp();
  const showGovernance = mode === 'governance' || mode === 'both';
  const showFoundation = mode === 'foundation' || mode === 'both';
  const sectionId =
    mode === 'governance'
      ? 'gobierno-directivo'
      : mode === 'foundation'
        ? 'fundacion'
        : 'consejo-fundacion';
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxState, setLightboxState] = useState<{
    items: GalleryPhotoItem[];
    index: number;
  } | null>(null);

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const closeLightbox = useCallback(() => {
    setLightboxState(null);
  }, []);

  const stepLightbox = useCallback((delta: number) => {
    setLightboxState((prev) => {
      if (!prev) return null;
      const nextIdx = (prev.index + delta + prev.items.length) % prev.items.length;
      return { ...prev, index: nextIdx };
    });
  }, []);

  useEffect(() => {
    if (!lightboxState) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxState, closeLightbox, stepLightbox]);

  const activeLightboxItem = lightboxState ? lightboxState.items[lightboxState.index] : null;

  return (
    <section
      id={sectionId}
      aria-labelledby={`heading-${sectionId}`}
      className="py-16 lg:py-24 border-b border-[#061A40]/12 dark:border-[#D99A24]/20 section-veil scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 section-corporate-reveal">
        {/* Top Section Header */}
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
            {mode === 'foundation'
              ? language === 'es'
                ? '05. Obra Humanitaria y Acción Social'
                : '05. Humanitarian & Social Mission'
              : t('council.kicker')}
          </p>
          <h2
            id={`heading-${sectionId}`}
            className="font-display text-3xl sm:text-4xl font-semibold text-[#061A40] dark:text-[#F7F4E8]"
          >
            {mode === 'governance'
              ? language === 'es'
                ? 'Gobierno Directivo y Estructura Corporativa'
                : 'Executive Governance & Corporate Structure'
              : mode === 'foundation'
                ? t('council.foundationTitle')
                : t('council.title')}
          </h2>
          <p className="text-base text-[#2B3D5E] dark:text-[#E2E6EE] leading-relaxed">
            {mode === 'governance'
              ? t('council.boardDesc')
              : mode === 'foundation'
                ? t('council.foundationSubtitle')
                : t('council.subtitle')}
          </p>
        </div>

        {/* PART I: CONSEJO DIRECTIVO & SESIÓN FOTOGRÁFICA CORPORATIVA */}
        {showGovernance && (
        <div className="space-y-10">
          <div className="rounded-2xl p-6 sm:p-8 lg:p-10 surface-card-gold space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#061A40]/12 dark:border-[#D99A24]/25">
              <div className="space-y-2 max-w-2xl">
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {t('council.boardTitle')}
                </h3>
                <p className="text-sm sm:text-[15px] text-[#2B3D5E] dark:text-[#C9CCD0] leading-relaxed">
                  {t('council.boardDesc')}
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                {BRAND.institutionalName}
              </span>
            </div>

            {/* 6 Named Seats of the Executive Council */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {EXECUTIVE_COUNCIL_SEATS.map((seat) => (
                <article
                  key={seat.id}
                  className="rounded-xl p-5 sm:p-6 border border-[#061A40]/12 dark:border-[#C9CCD0]/15 bg-[#F7F4E8]/70 dark:bg-[#041330]/75 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3 text-xs">
                      <span className="font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                        {seat.index}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A] text-right">
                        {language === 'es' ? seat.seatEs : seat.seatEn}
                      </span>
                    </div>
                    <h4 className="font-display text-lg sm:text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8] leading-snug">
                      {language === 'es' ? seat.leaderNameEs : seat.leaderNameEn}
                    </h4>
                    <p className="text-sm leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                      {language === 'es' ? seat.mandateEs : seat.mandateEn}
                    </p>
                  </div>
                  <p className="pt-3 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-[11px] font-medium text-[#536480] dark:text-[#98A4B8]">
                    {language === 'es' ? seat.scopeEs : seat.scopeEn}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
        )}

        {/* PART II: MARGARITA UNIVERSAL HOPE FOUNDATION — LA FUNDACIÓN DE LOS MILAGROS */}
        {showFoundation && (
        <div className={showGovernance ? 'pt-12 border-t border-[#061A40]/12 dark:border-[#D99A24]/30 space-y-10' : 'space-y-10'}>
          {/* Sanctuary Dedication & Tribute Banner */}
          <div className="rounded-2xl p-6 sm:p-8 lg:p-10 surface-card-gold space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#061A40]/12 dark:border-[#D99A24]/30">
              <div className="space-y-3 max-w-3xl">
                <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                  {t('council.foundationKicker')}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {t('council.foundationTitle')}
                </h3>
                <p className="text-base leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
                  {t('council.foundationSubtitle')}
                </p>
              </div>

              <div className="shrink-0 text-xs sm:text-sm font-display italic text-[#8A5510] dark:text-[#FFD86A]">
                «Donde florece el amor, renace la esperanza.»
              </div>
            </div>

            {/* Corporate Distinction Seal + Emotional & Humanitarian Dedication Statement */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
              <div className="lg:col-span-4 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    !failedImages['foundation-miracles-seal'] &&
                    setLightboxState({
                      items: [
                        {
                          id: 'foundation-miracles-seal',
                          index: '01',
                          imageKey: 'foundationMiraclesSeal',
                          titleEs: 'Sello de Distinción Corporativa · Fundación de los Milagros',
                          titleEn: 'Corporate Distinction Seal · Foundation of Miracles',
                          categoryEs: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
                          categoryEn: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
                          captionEs:
                            'Emblema oficial de distinción corporativa y humanitaria de la Fundación de los Milagros, respaldo institucional de ELLOHIWM® UNIVERSAL ESSENCE CORPORATION.',
                          captionEn:
                            'Official corporate and humanitarian distinction seal of the Foundation of Miracles, institutional endorsement of ELLOHIWM® UNIVERSAL ESSENCE CORPORATION.',
                        },
                      ],
                      index: 0,
                    })
                  }
                  aria-label={
                    language === 'es'
                      ? 'Ampliar sello de distinción corporativa de la Fundación de los Milagros'
                      : 'Inspect corporate distinction seal of the Foundation of Miracles'
                  }
                  className="group relative w-full max-w-[260px] sm:max-w-[280px] aspect-square rounded-2xl overflow-hidden border border-[#D99A24]/60 bg-[#041330] shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21A8F6] cursor-pointer"
                >
                  {!failedImages['foundation-miracles-seal'] ? (
                    <img
                      src={BRAND.media.foundationMiraclesSeal}
                      alt={
                        language === 'es'
                          ? 'Sello oficial de distinción corporativa de la Fundación de los Milagros — MARGARITA UNIVERSAL HOPE FOUNDATION'
                          : 'Official corporate distinction seal of the Foundation of Miracles — MARGARITA UNIVERSAL HOPE FOUNDATION'
                      }
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError('foundation-miracles-seal')}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#061A40] via-[#06489A]/45 to-[#041330] space-y-2">
                      <Award className="w-12 h-12 text-[#FFD86A]" aria-hidden="true" />
                      <p className="font-display text-sm font-semibold text-[#F7F4E8]">
                        {language === 'es' ? 'Fundación de los Milagros' : 'Foundation of Miracles'}
                      </p>
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#FFD86A]">
                        MARGARITA UNIVERSAL HOPE FOUNDATION
                      </p>
                    </div>
                  )}
                  {!failedImages['foundation-miracles-seal'] && (
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#041330]/88 text-[#FFD86A] border border-[#D99A24]/50 text-[11px] font-medium opacity-90 group-hover:opacity-100 transition-opacity">
                      <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{language === 'es' ? 'Ampliar sello' : 'Inspect seal'}</span>
                    </span>
                  )}
                </button>
                <p className="text-[11px] font-mono-tabular tracking-[0.14em] uppercase text-[#8A5510] dark:text-[#FFD86A] text-center">
                  {language === 'es'
                    ? 'Sello Oficial de Distinción Corporativa'
                    : 'Official Corporate Distinction Seal'}
                </p>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <blockquote className="rounded-xl p-5 sm:p-6 border border-[#D99A24]/45 bg-[#FCFBF6]/80 dark:bg-[#041330]/85 space-y-2.5">
                  <p className="font-display italic text-base sm:text-lg leading-relaxed text-[#061A40] dark:text-[#FFD86A]">
                    «{t('council.foundationTribute')}»
                  </p>
                  <footer className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                    MARGARITA UNIVERSAL HOPE FOUNDATION · {BRAND.institutionalName}
                  </footer>
                </blockquote>

                <div className="rounded-xl p-4 sm:p-5 border border-[#061A40]/12 dark:border-[#D99A24]/25 bg-[#F7F4E8]/75 dark:bg-[#041330]/65 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {language === 'es' ? 'Distinción institucional' : 'Institutional seal'}
                    </p>
                    <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8] mt-0.5">
                      {language === 'es' ? 'Fundación de los Milagros' : 'Foundation of Miracles'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {language === 'es' ? 'Co-Presidencia' : 'Co-Presidency'}
                    </p>
                    <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8] mt-0.5">
                      Margarita Riverol & Candelaria Riverol Castro
                    </p>
                  </div>
                  <div>
                    <p className="text-[#536480] dark:text-[#98A9C4]">
                      {language === 'es' ? 'Respaldo corporativo' : 'Corporate backing'}
                    </p>
                    <p className="font-semibold text-[#06489A] dark:text-[#FFD86A] mt-0.5">
                      {BRAND.institutionalName}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Pillars of Care, Joy, Wigs/Beauty Salon & Excursions */}
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('council.pillarsHeading')}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {FOUNDATION_HOLISTIC_PILLARS.map((pillar) => (
                  <article
                    key={pillar.index}
                    className="rounded-xl p-5 border border-[#061A40]/12 dark:border-[#C9CCD0]/15 bg-[#F7F4E8]/75 dark:bg-[#041330]/75 space-y-2.5"
                  >
                    <span className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] block">
                      {pillar.index}
                    </span>
                    <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {language === 'es' ? pillar.titleEs : pillar.titleEn}
                    </h4>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                      {language === 'es' ? pillar.descriptionEs : pillar.descriptionEn}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Foundation Photo Gallery: Excursions, Clowns, Joy & Recreation */}
          <FoundationInteractiveGallery />
        </div>
        )}
      </div>

      {/* Fullscreen High-Resolution Photo Lightbox */}
      {lightboxState && activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'es' ? activeLightboxItem.titleEs : activeLightboxItem.titleEn}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#030E26]/95 modal-backdrop-enter"
        >
          <div className="fixed inset-0" aria-hidden="true" onClick={closeLightbox} />

          <div className="relative z-10 w-full max-w-5xl rounded-2xl overflow-hidden border border-[#D99A24]/55 bg-[#051535] text-[#F7F4E8] shadow-2xl modal-panel-enter">
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#D99A24]/25 bg-[#061A40]">
              <div className="min-w-0">
                <p className="text-[11px] font-mono-tabular text-[#FFD86A]">
                  {activeLightboxItem.index} / 0{lightboxState.items.length} ·{' '}
                  {language === 'es' ? activeLightboxItem.categoryEs : activeLightboxItem.categoryEn}
                </p>
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#F7F4E8] truncate">
                  {language === 'es' ? activeLightboxItem.titleEs : activeLightboxItem.titleEn}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeLightbox}
                aria-label={t('council.lightboxClose')}
                className="p-2 rounded-lg text-[#C9CCD0] hover:text-[#F7F4E8] hover:bg-white/10 transition-corporate cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative bg-[#041330] flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={BRAND.media[activeLightboxItem.imageKey]}
                alt={language === 'es' ? activeLightboxItem.titleEs : activeLightboxItem.titleEn}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-full object-contain"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 border-t border-[#D99A24]/25 bg-[#061A40]">
              <p className="text-xs sm:text-sm text-[#E2E6EE] leading-relaxed">
                {language === 'es' ? activeLightboxItem.captionEs : activeLightboxItem.captionEn}
              </p>

              {lightboxState.items.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepLightbox(-1)}
                    aria-label={t('emblem.previous')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#C9CCD0]/25 hover:border-[#D99A24] text-xs font-medium text-[#F7F4E8] transition-corporate cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>{t('emblem.previous')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLightbox(1)}
                    aria-label={t('emblem.next')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] border border-[#D99A24]/60 text-xs font-medium text-[#F7F4E8] transition-corporate cursor-pointer"
                  >
                    <span>{t('emblem.next')}</span>
                    <ChevronRight className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
