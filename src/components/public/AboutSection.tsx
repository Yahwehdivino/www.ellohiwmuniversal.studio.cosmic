import { useState } from 'react';
import {
  Globe,
  Pencil,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import { BRAND, INSTITUTIONAL_CHARTER } from '../../config/brand';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dispatchOpenPresentation } from './CorporatePresentationModal';

type ManifestoTab = 'all' | 'vision' | 'ethics';

export function AboutSection() {
  const { language, aboutContent, setView, setActiveModule, t } = useApp();
  const { isAuthenticated, isEditorOrAdmin } = useAuth();
  const [failedBannerImgs, setFailedBannerImgs] = useState<Record<string, boolean>>({});
  const [manifestoTab, setManifestoTab] = useState<ManifestoTab>('all');

  const handleEdit = () => {
    setActiveModule('cms');
    setView(isAuthenticated ? 'admin' : 'login');
  };

  const presentationParagraphs = INSTITUTIONAL_CHARTER.presentation[language];
  const missionCommitments = INSTITUTIONAL_CHARTER.missionCommitments[language];
  const governanceIntro =
    language === 'es'
      ? INSTITUTIONAL_CHARTER.governance.introEs
      : INSTITUTIONAL_CHARTER.governance.introEn;
  const governancePrinciples =
    language === 'es'
      ? INSTITUTIONAL_CHARTER.governance.principlesEs
      : INSTITUTIONAL_CHARTER.governance.principlesEn;
  const purposeParagraphs = INSTITUTIONAL_CHARTER.purposeDeclaration[language];
  const manifestoPreamble = INSTITUTIONAL_CHARTER.globalManifesto.preamble[language];
  const manifestoVisionPillars =
    INSTITUTIONAL_CHARTER.globalManifesto.globalVisionPillars[language];
  const manifestoEthicalCommitments =
    INSTITUTIONAL_CHARTER.globalManifesto.ethicalCommitments[language];
  const manifestoClosingOath = INSTITUTIONAL_CHARTER.globalManifesto.closingOath[language];

  const missionBody = language === 'es' ? aboutContent.missionEs : aboutContent.missionEn;
  const visionBody = language === 'es' ? aboutContent.visionEs : aboutContent.visionEn;

  return (
    <section
      id="nosotros"
      aria-labelledby="heading-nosotros"
      className="py-16 lg:py-24 border-b border-[#061A40]/12 dark:border-[#D99A24]/20 section-veil-alt"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 section-corporate-reveal">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
              {t('about.kicker')}
            </p>
            <h2
              id="heading-nosotros"
              className="font-display text-3xl sm:text-4xl font-semibold text-[#061A40] dark:text-[#F7F4E8]"
            >
              {t('about.title')}
            </h2>
            <p className="text-base italic font-display text-[#8A5510] dark:text-[#FFD86A]">
              {BRAND.corporateMotto[language]}
            </p>
            <p className="text-base text-[#2B3D5E] dark:text-[#E2E6EE] leading-relaxed">
              {t('about.subtitle')}
            </p>
          </div>

          {isAuthenticated && isEditorOrAdmin && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#536480] dark:text-[#C9CCD0]">
              <button
                type="button"
                onClick={handleEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D99A24]/50 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] hover:bg-[#D99A24]/10 transition-corporate cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('about.editInAdmin')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Cinematic Architectural Feature Banner for Institutional Identity */}
        <figure className="relative rounded-2xl overflow-hidden border border-[#D99A24]/45 bg-[#041330] min-h-[280px] sm:min-h-[380px] lg:min-h-[440px]">
          {!failedBannerImgs.hq ? (
            <img
              src={BRAND.media.corporateTowerHeadquarters}
              alt={
                language === 'es'
                  ? `Sede de ${BRAND.institutionalName}`
                  : `Headquarters of ${BRAND.institutionalName}`
              }
              referrerPolicy="no-referrer"
              onError={() => setFailedBannerImgs((prev) => ({ ...prev, hq: true }))}
              className="w-full h-[280px] sm:h-[380px] lg:h-[440px] object-cover object-[50%_68%]"
            />
          ) : (
            <div className="w-full h-[280px] sm:h-[380px] lg:h-[440px] bg-gradient-to-br from-[#061A40] via-[#06489A]/45 to-[#041330]" />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#030E24]/92 via-[#030E24]/60 to-[#030E24]/20 pointer-events-none"
            aria-hidden="true"
          />
          <figcaption className="absolute inset-0 p-6 sm:p-10 lg:p-12 flex flex-col justify-end max-w-2xl space-y-3">
            <span className="font-mono-tabular text-xs font-semibold tracking-[0.18em] uppercase text-[#FFD86A]">
              {BRAND.institutionalName}
            </span>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4E8] leading-snug">
              {BRAND.corporateMotto[language]}
            </p>
            <p className="text-xs sm:text-sm text-[#E2E6EE] leading-relaxed">
              {BRAND.purposeTagline[language]}
            </p>
          </figcaption>
        </figure>

        {/* I. Presentación Institucional */}
        <article className="rounded-xl p-6 sm:p-8 lg:p-10 surface-card-gold space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#061A40]/10 dark:border-[#D99A24]/25">
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {t('about.presentationTitle')}
            </h3>
            <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A]">
              I / V
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
            <div className="space-y-4">
              <p>{presentationParagraphs[0]}</p>
              <p>{presentationParagraphs[1]}</p>
            </div>
            <div className="space-y-4">
              <p>{presentationParagraphs[2]}</p>
              <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                {presentationParagraphs[3]}
              </p>
            </div>
          </div>
        </article>

        {/* II. Misión Corporativa + III. Visión Corporativa */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* II. Misión Corporativa + 5 Compromisos Fundamentales */}
          <article className="lg:col-span-7 rounded-xl p-6 sm:p-8 surface-card space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#061A40]/10 dark:border-[#C9CCD0]/14">
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {t('about.mission')}
                </h3>
                <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A]">
                  II / V
                </span>
              </div>
              <p className="text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
                {missionBody}
              </p>
            </div>

            <div className="pt-4 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/14 space-y-3">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('about.commitmentsHeading')}
              </p>
              <ol className="space-y-3">
                {missionCommitments.map((item) => (
                  <li key={item.index} className="flex items-baseline gap-3 text-sm">
                    <span className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                      {item.index}.
                    </span>
                    <p className="text-[#2B3D5E] dark:text-[#C9CCD0] leading-relaxed">
                      <strong className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {item.title}:
                      </strong>{' '}
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </article>

          {/* III. Visión Corporativa */}
          <article className="lg:col-span-5 rounded-xl p-6 sm:p-8 surface-card-gold flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#061A40]/10 dark:border-[#D99A24]/25">
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {t('about.vision')}
                </h3>
                <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A]">
                  III / V
                </span>
              </div>
              <p className="text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
                {visionBody}
              </p>
            </div>

            <div className="pt-5 border-t border-[#061A40]/12 dark:border-[#D99A24]/30 space-y-2">
              <div className="h-px w-16 gold-hairline" aria-hidden="true" />
              <p className="font-display text-base sm:text-lg font-medium leading-snug text-[#061A40] dark:text-[#FFD86A] pt-1">
                {INSTITUTIONAL_CHARTER.visionAspiration[language]}
              </p>
            </div>
          </article>
        </div>

        {/* V. Principios de Gobierno Corporativo */}
        <article className="rounded-xl p-6 sm:p-8 lg:p-10 surface-card space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#061A40]/10 dark:border-[#C9CCD0]/14">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('about.governanceKicker')}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {t('about.governanceTitle')}
              </h3>
            </div>
            <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A]">
              IV / V
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4 text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
              {governanceIntro.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('about.governancePrinciplesHeading')}
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {governancePrinciples.map((principle, idx) => (
                  <li
                    key={principle}
                    className="rounded-lg px-4 py-3 border border-[#061A40]/12 dark:border-[#D99A24]/25 bg-[#F7F4E8]/70 dark:bg-[#041330]/75 flex items-baseline gap-2.5 text-sm"
                  >
                    <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                      {principle}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>

        {/* Editorial Visual Feature bridging Governance & Purpose */}
        <figure className="relative rounded-2xl overflow-hidden border border-[#D99A24]/35 bg-[#041330] aspect-[16/9] sm:aspect-[21/9]">
          {!failedBannerImgs.wing ? (
            <img
              src={BRAND.media.corporateWing}
              alt={language === 'es' ? 'Ala ejecutiva y gobierno corporativo' : 'Executive wing and corporate governance'}
              referrerPolicy="no-referrer"
              onError={() => setFailedBannerImgs((prev) => ({ ...prev, wing: true }))}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#061A40] to-[#06489A]/40" />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#030E24]/88 via-[#030E24]/25 to-transparent pointer-events-none"
            aria-hidden="true"
          />
          <figcaption className="absolute bottom-0 inset-x-0 p-5 sm:p-7 space-y-1">
            <p className="font-display text-lg sm:text-xl font-semibold text-[#F7F4E8]">
              {language === 'es'
                ? 'Gobierno institucional transparente'
                : 'Transparent institutional governance'}
            </p>
            <p className="text-xs sm:text-sm text-[#C9CCD0]">
              {language === 'es'
                ? 'Dirección estratégica y responsabilidad sostenible'
                : 'Strategic direction and sustainable stewardship'}
            </p>
          </figcaption>
        </figure>

        {/* VI. Declaración de Propósito Corporativo */}
        <article className="rounded-xl p-6 sm:p-8 lg:p-10 surface-card-gold space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#061A40]/12 dark:border-[#D99A24]/30">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('about.purposeKicker')}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {t('about.purposeTitle')}
              </h3>
            </div>
            <span className="font-mono-tabular text-xs text-[#8A5510] dark:text-[#FFD86A]">
              V / V
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
            <div className="space-y-4">
              <p>{purposeParagraphs[0]}</p>
              <p>{purposeParagraphs[1]}</p>
            </div>
            <div className="space-y-4">
              <p>{purposeParagraphs[2]}</p>
              <p>{purposeParagraphs[3]}</p>
            </div>
          </div>
        </article>

        {/* VII. Manifiesto Detallado de Visión Global y Compromiso Ético */}
        <article
          id="manifiesto"
          aria-labelledby="heading-manifiesto"
          className="rounded-2xl p-6 sm:p-8 lg:p-10 surface-card-gold space-y-8 scroll-mt-24"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#061A40]/12 dark:border-[#D99A24]/30">
            <div className="space-y-2 max-w-3xl">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                {t('about.manifestoKicker')}
              </p>
              <h3
                id="heading-manifiesto"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#061A40] dark:text-[#F7F4E8] leading-snug"
              >
                {t('about.manifestoTitle')}
              </h3>
            </div>

            {/* Interactive Manifesto Reading View Tabs + Fullscreen Presentation Trigger */}
            <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
              <div
                role="tablist"
                aria-label={t('about.manifestoTitle')}
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFECE0] dark:bg-[#041330] border border-[#061A40]/12 dark:border-[#D99A24]/30"
              >
                {(
                  [
                    { id: 'all', label: t('about.manifestoTabAll') },
                    { id: 'vision', label: t('about.manifestoTabVision') },
                    { id: 'ethics', label: t('about.manifestoTabEthics') },
                  ] as { id: ManifestoTab; label: string }[]
                ).map((tab) => {
                  const active = manifestoTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setManifestoTab(tab.id)}
                      className={`px-3.5 py-2 rounded-md text-xs font-medium transition-corporate whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#06489A] text-[#F7F4E8]'
                          : 'text-[#2B3D5E] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-[#F7F4E8]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => dispatchOpenPresentation('manifesto-vision')}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#061A40] hover:bg-[#06489A] text-[#F7F4E8] border border-[#D99A24]/60 text-xs font-medium transition-corporate whitespace-nowrap cursor-pointer"
              >
                <Presentation className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
                <span>{t('presentation.launchManifesto')}</span>
              </button>
            </div>
          </div>

          {/* Solemn Preamble */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-[15px] leading-relaxed text-[#2B3D5E] dark:text-[#E2E6EE]">
            {manifestoPreamble.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          {/* Part A: Global Vision Pillars */}
          {(manifestoTab === 'all' || manifestoTab === 'vision') && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-2 text-xs font-medium tracking-[0.16em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('about.manifestoVisionHeading')}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {manifestoVisionPillars.map((pillar) => (
                  <div
                    key={pillar.index}
                    className="rounded-xl p-5 sm:p-6 border border-[#061A40]/12 dark:border-[#D99A24]/30 bg-[#FCFBF6]/85 dark:bg-[#041330]/80 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                          {pillar.index}
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.12em] text-[#536480] dark:text-[#98A9C4]">
                          {pillar.horizon}
                        </span>
                      </div>
                      <h4 className="font-display text-base sm:text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8] leading-snug">
                        {pillar.title}
                      </h4>
                      <p className="text-sm leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                        {pillar.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Part B: Universal Ethical Commitment Charter */}
          {(manifestoTab === 'all' || manifestoTab === 'ethics') && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-2 text-xs font-medium tracking-[0.16em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('about.manifestoEthicsHeading')}</span>
              </div>

              <ol className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {manifestoEthicalCommitments.map((item, idx) => (
                  <li
                    key={item.index}
                    className={`rounded-xl p-5 border border-[#061A40]/12 dark:border-[#C9CCD0]/16 bg-[#F7F4E8]/80 dark:bg-[#061A40]/75 space-y-2 ${
                      idx === manifestoEthicalCommitments.length - 1 ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                        {item.index} · {item.clause}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {item.title}
                    </h4>
                    <p className="text-sm leading-relaxed text-[#2B3D5E] dark:text-[#C9CCD0]">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Solemn Closing Oath & Corporate Ratification */}
          <blockquote className="rounded-xl p-6 sm:p-7 border border-[#D99A24]/50 bg-[#EFECE0]/85 dark:bg-[#041330]/90 space-y-3">
            <p className="font-display italic text-base sm:text-lg leading-relaxed text-[#061A40] dark:text-[#FFD86A]">
              {manifestoClosingOath}
            </p>
            <footer className="pt-2 border-t border-[#061A40]/10 dark:border-[#D99A24]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#536480] dark:text-[#C9CCD0]">
              <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {BRAND.fullName} — {BRAND.corporation}
              </span>
              <span>{t('about.manifestoRatification')}</span>
            </footer>
          </blockquote>
        </article>
      </div>
    </section>
  );
}
