import { useState } from 'react';
import { BRAND } from '../../config/brand';
import { DEMO_TECHNOLOGY_PROGRAMS } from '../../config/demoData';
import { useApp } from '../../context/AppContext';
import { EmblemAnatomyModal } from './EmblemAnatomyModal';
import { EssenceTechCarousel } from './EssenceTechCarousel';

export function TechnologySection() {
  const { language, brandAssets, t } = useApp();
  const [imgFailed, setImgFailed] = useState(false);
  const [emblemModalOpen, setEmblemModalOpen] = useState(false);

  const logoSrc = brandAssets.primaryLogoUrl || BRAND.officialLogoPath;

  return (
    <section
      id="tecnologia"
      aria-labelledby="heading-tecnologia"
      className="py-16 lg:py-24 border-b border-[#061A40]/12 dark:border-[#D99A24]/20 section-veil-alt"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 section-corporate-reveal">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
            {t('technology.kicker')}
          </p>
          <h2
            id="heading-tecnologia"
            className="font-display text-3xl sm:text-4xl font-semibold text-[#061A40] dark:text-[#F7F4E8]"
          >
            {t('technology.title')}
          </h2>
          <p className="text-base text-[#2B3D5E] dark:text-[#E2E6EE] leading-relaxed">
            {t('technology.subtitle')}
          </p>
        </div>

        {/* High-End Interactive AI-Generated EssenceTech Creations Carousel */}
        <EssenceTechCarousel onOpen3D={() => setEmblemModalOpen(true)} />

        {/* Asymmetric bento: architectural photography + EssenceTech modular software programs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col gap-6">
            <figure className="relative flex-1 min-h-[260px] rounded-xl overflow-hidden border border-[#D99A24]/35 bg-[#061A40]">
              {!imgFailed ? (
                <img
                  src={BRAND.media.technologySystems}
                  alt={t('technology.caption')}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-[#FFD86A] font-display">
                  {BRAND.shortName}
                </div>
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#041330]/85 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
              />
              <figcaption className="absolute bottom-0 inset-x-0 p-6">
                <p className="text-xs text-[#C9CCD0]">{t('technology.caption')}</p>
              </figcaption>
            </figure>

            {/* Reference thumbnail linking to full 8-layer modal */}
            <div className="rounded-xl p-5 surface-card-gold flex items-center gap-4">
              <img
                src={logoSrc}
                alt={`${BRAND.fullName} — ${BRAND.corporation}`}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-lg object-contain border border-[#D99A24]/50 bg-[#061A40] shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                  {t('emblem.techCardKicker')}
                </p>
                <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {t('emblem.techCardTitle')}
                </h3>
                <p className="text-xs leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {t('emblem.techCardDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 gap-6">
            {DEMO_TECHNOLOGY_PROGRAMS.map((program) => {
              const name = language === 'es' ? program.nameEs : program.nameEn;
              const category = language === 'es' ? program.categoryEs : program.categoryEn;
              const description =
                language === 'es' ? program.descriptionEs : program.descriptionEn;
              const capabilities =
                language === 'es' ? program.capabilitiesEs : program.capabilitiesEn;

              return (
                <article
                  key={program.id}
                  className="rounded-xl p-6 surface-card hover:border-[#D99A24]/50 transition-corporate space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {program.index}. {name}
                    </h3>
                    <span className="text-xs text-[#536480] dark:text-[#C9CCD0]">{category}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                    {description}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#06489A] dark:text-[#21A8F6]">
                    {capabilities.map((cap, idx) => (
                      <span key={cap} className="inline-flex items-center gap-3">
                        {idx > 0 && (
                          <span
                            aria-hidden="true"
                            className="text-[#536480]/40 dark:text-[#C9CCD0]/40"
                          >
                            ·
                          </span>
                        )}
                        <span>{cap}</span>
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

      </div>

      <EmblemAnatomyModal
        open={emblemModalOpen}
        onClose={() => setEmblemModalOpen(false)}
      />
    </section>
  );
}
