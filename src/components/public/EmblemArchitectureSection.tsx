import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BRAND, EMBLEM_SYMBOLIC_LAYERS } from '../../config/brand';
import { useApp } from '../../context/AppContext';

export function EmblemArchitectureSection() {
  const { language, brandAssets, t } = useApp();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeLayer = EMBLEM_SYMBOLIC_LAYERS[selectedIndex] || EMBLEM_SYMBOLIC_LAYERS[0];
  const logoSrc = brandAssets.primaryLogoUrl || BRAND.officialLogoPath;

  const handlePrevLayer = () =>
    setSelectedIndex(
      (prev) => (prev - 1 + EMBLEM_SYMBOLIC_LAYERS.length) % EMBLEM_SYMBOLIC_LAYERS.length
    );

  const handleNextLayer = () =>
    setSelectedIndex((prev) => (prev + 1) % EMBLEM_SYMBOLIC_LAYERS.length);

  return (
    <section
      id="simbologia"
      aria-labelledby="heading-simbologia"
      className="relative py-12 lg:py-16 border-b border-[#061A40]/12 dark:border-[#D99A24]/25 section-veil scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 section-hero-reveal">
        {/* Section Header */}
        <div className="space-y-2.5 max-w-3xl">
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
            {t('emblem.kicker')}
          </p>
          <h1
            id="heading-simbologia"
            className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.15] text-[#061A40] dark:text-[#F7F4E8]"
          >
            {t('emblem.title')}
          </h1>
          <p className="text-sm sm:text-base text-[#2B3D5E] dark:text-[#E2E6EE] leading-relaxed max-w-2xl">
            {t('emblem.subtitle')}
          </p>
        </div>

        {/* Main Interactive Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Unaltered Official Emblem Canvas */}
          <figure className="lg:col-span-5 flex flex-col justify-between gap-3">
            <div className="relative aspect-square w-full rounded-2xl overflow-hidden surface-card-gold bg-[#061A40] p-1">
              <div className="relative w-full h-full rounded-[calc(1rem-4px)] overflow-hidden bg-[#061A40]">
                <img
                  src={logoSrc}
                  alt={`${BRAND.fullName} — ${BRAND.corporation}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <figcaption className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {BRAND.fullName} · {BRAND.corporation} · {BRAND.corporateMotto[language]}
            </figcaption>
          </figure>

          {/* Interactive Symbolic Layers Explorer & Readout */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            {/* Selected Layer Readout */}
            <div className="rounded-2xl p-6 sm:p-7 surface-card-gold space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">
                  {t('emblem.layerOf')} {activeLayer.index} / 0{EMBLEM_SYMBOLIC_LAYERS.length}
                </span>
                <span className="text-[#536480] dark:text-[#C9CCD0]">
                  {language === 'es' ? activeLayer.categoryEs : activeLayer.categoryEn}
                </span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {language === 'es' ? activeLayer.titleEs : activeLayer.titleEn}
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
                {language === 'es' ? activeLayer.meaningEs : activeLayer.meaningEn}
              </p>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-[#061A40]/10 dark:border-[#D99A24]/25">
                <div className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                  <span>{t('emblem.paletteLabel')}: </span>
                  <strong className="font-medium text-[#061A40] dark:text-[#FFD86A]">
                    {language === 'es' ? activeLayer.paletteRefEs : activeLayer.paletteRefEn}
                  </strong>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrevLayer}
                    aria-label={t('emblem.previous')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/25 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('emblem.previous')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextLayer}
                    aria-label={t('emblem.next')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] border border-[#D99A24]/60 text-xs font-medium transition-corporate cursor-pointer"
                  >
                    <span>{t('emblem.next')}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* 8-Layer Interactive Selector Grid */}
            <div className="space-y-2.5">
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                {t('emblem.selectHint')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EMBLEM_SYMBOLIC_LAYERS.map((layer, idx) => {
                  const isActive = idx === selectedIndex;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      aria-pressed={isActive}
                      className={`text-left px-4 py-3 rounded-xl transition-corporate flex items-baseline gap-3 cursor-pointer ${
                        isActive
                          ? 'bg-[#06489A] text-[#F7F4E8] border border-[#FFD86A]/80 shadow-[0_0_20px_rgba(255,216,106,0.22),0_0_12px_rgba(52,211,153,0.16)]'
                          : 'surface-card hover:border-[#D99A24]/70 text-[#061A40] dark:text-[#F7F4E8]'
                      }`}
                    >
                      <span
                        className={`font-mono-tabular text-xs shrink-0 ${
                          isActive ? 'text-[#FFD86A]' : 'text-[#8A5510] dark:text-[#FFD86A]'
                        }`}
                      >
                        {layer.index}
                      </span>
                      <span className="text-sm font-medium leading-snug">
                        {language === 'es' ? layer.titleEs : layer.titleEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
