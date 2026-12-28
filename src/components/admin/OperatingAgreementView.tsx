import { useState } from 'react';
import { Check, Copy, Download, FileText, Printer, Scale } from 'lucide-react';
import {
  buildOperatingAgreementHtml,
  buildOperatingAgreementPlainText,
  OPERATING_AGREEMENT_DIVISIONS,
  OPERATING_AGREEMENT_META,
} from '../../config/operatingAgreement';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../ui/BrandLogo';

export function OperatingAgreementView() {
  const { language } = useApp();
  const isEs = language === 'es';
  const [copied, setCopied] = useState(false);

  const m = OPERATING_AGREEMENT_META;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildOperatingAgreementPlainText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be restricted in sandboxed context
    }
  };

  const handleDownloadTxt = () => {
    const content = buildOperatingAgreementPlainText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OPERATING_AGREEMENT_ELLOHIWM_UNIVERSAL_ESSENCE_CORPORATION.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadHtml = () => {
    const content = buildOperatingAgreementHtml();
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OPERATING_AGREEMENT_ELLOHIWM_UNIVERSAL_ESSENCE_CORPORATION.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    const html = buildOperatingAgreementHtml();
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl p-4 sm:p-5 surface-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
            <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isEs ? 'Instrumento Corporativo · Florida' : 'Corporate Governance Instrument · Florida'}</span>
          </div>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            {isEs
              ? `11 artículos · ${OPERATING_AGREEMENT_DIVISIONS.length} divisiones oficiales integradas · Fecha de ejecución: ${m.executionDate}`
              : `11 articles · ${OPERATING_AGREEMENT_DIVISIONS.length} official divisions included · Execution date: ${m.executionDate}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Imprimir / PDF' : 'Print / PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Descargar HTML' : 'Download HTML'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.TXT</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? (isEs ? 'Copiado' : 'Copied') : isEs ? 'Copiar texto' : 'Copy text'}</span>
          </button>
        </div>
      </div>

      {/* Formal Legal Document Sheet */}
      <article className="rounded-xl p-6 sm:p-10 bg-[#FCFBF6] dark:bg-[#051636] border border-[#D99A24]/35 shadow-sm max-w-4xl mx-auto space-y-6 text-sm leading-relaxed text-[#14233C] dark:text-[#E9E6DA]">
        <header className="text-center pb-6 border-b-2 border-[#061A40] dark:border-[#D99A24]/60 space-y-2">
          <div className="flex justify-center pb-2">
            <BrandLogo variant="icon" showCorporation={false} />
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[0.08em] text-[#061A40] dark:text-[#FFD86A]">
            {m.documentTitle}
          </h2>
          <p className="text-xs tracking-[0.18em] text-[#536480] dark:text-[#98A9C4]">OF</p>
          <p className="font-display text-base sm:text-lg font-semibold tracking-[0.05em] text-[#06489A] dark:text-[#F7F4E8]">
            {m.corporationName}
          </p>
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">({m.entityType})</p>
        </header>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE I — FORMATION
          </h3>
          <p>
            This Operating Agreement is adopted by the sole shareholder and President &amp; CEO of{' '}
            <strong>{m.corporationName}</strong>, a {m.entityType}, formed under the laws of the{' '}
            {m.jurisdiction}.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE II — PRINCIPAL OFFICE
          </h3>
          <p>The principal office of the Corporation is:</p>
          <address className="not-italic border-l-2 border-[#D99A24] pl-4 py-2 bg-[#061A40]/[0.03] dark:bg-white/[0.04] rounded-r-md font-mono-tabular text-xs sm:text-sm space-y-0.5">
            {m.principalOfficeLines.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </address>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE III — OWNERSHIP STRUCTURE
          </h3>
          <p>
            <strong>Section 1. Sole Ownership.</strong> {m.soleOwnerName} is the sole and absolute
            owner of {m.ownershipPercentage} of the issued and outstanding shares of the Corporation.
          </p>
          <p>
            <strong>Section 2. Multi-Owner Operational Structure.</strong> The Corporation may assign
            officers, directors, managers, and division heads, but none shall hold equity unless
            expressly granted by the sole owner.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE IV — PURPOSE
          </h3>
          <p>
            The Corporation is organized for any lawful purpose under Florida law, including the
            operation of the following divisions:
          </p>
          <ol className="list-decimal pl-6 space-y-1.5 text-xs sm:text-sm">
            {OPERATING_AGREEMENT_DIVISIONS.map((div) => (
              <li key={div.code}>
                <strong>{div.name}</strong>{' '}
                <span className="font-mono-tabular text-[11px] text-[#8A5510] dark:text-[#FFD86A]">
                  ({div.code})
                </span>{' '}
                — {div.subtitle}.
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE V — MANAGEMENT
          </h3>
          <p>
            <strong>Section 1. President &amp; CEO.</strong> {m.soleOwnerName} shall serve as
            President &amp; CEO with full authority over all corporate affairs.
          </p>
          <p>
            <strong>Section 2. Officers.</strong> The President &amp; CEO may appoint officers
            including Vice Presidents, Directors, Managers, and Division Heads.
          </p>
          <p>
            <strong>Section 3. Authority.</strong> All officers serve at the discretion of the
            President &amp; CEO.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE VI — MEETINGS
          </h3>
          <p>
            <strong>Section 1. Annual Meeting.</strong> An annual meeting shall be held at a time
            determined by the President &amp; CEO.
          </p>
          <p>
            <strong>Section 2. Special Meetings.</strong> Special meetings may be called by the
            President &amp; CEO at any time.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE VII — SHARES
          </h3>
          <p>
            The Corporation is authorized to issue{' '}
            <strong className="font-mono-tabular">{m.authorizedShares}</strong> shares of{' '}
            {m.shareClass}. All issued shares are owned {m.ownershipPercentage} by {m.soleOwnerName}.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE VIII — INDEMNIFICATION
          </h3>
          <p>
            The Corporation shall indemnify its directors, officers, employees, and agents to the
            fullest extent permitted by Florida law.
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE IX — DIVISIONS
          </h3>
          <p>The Corporation formally recognizes the following divisions:</p>

          <div className="space-y-3">
            {OPERATING_AGREEMENT_DIVISIONS.map((div) => (
              <div
                key={div.code}
                className="rounded-lg border border-[#061A40]/12 dark:border-[#C9CCD0]/16 border-l-4 border-l-[#06489A] dark:border-l-[#D99A24] bg-white/75 dark:bg-[#061A40]/45 p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    Section {Number(div.index)}. {div.name}
                  </p>
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                    {div.code}
                  </span>
                </div>
                <p className="text-xs italic text-[#536480] dark:text-[#98A9C4]">{div.subtitle}</p>
                <p className="text-xs sm:text-sm">{div.purpose}</p>
                <ul className="list-disc pl-5 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] space-y-0.5 pt-1">
                  {div.scope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#536480] dark:text-[#C9CCD0] pt-1">
            All divisions operate under the centralized governance, strategic direction, intellectual
            property stewardship, and financial oversight of the Corporation and its sole owner,
            without transferring any equity interest unless expressly authorized in writing by the
            sole owner.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE X — AMENDMENTS
          </h3>
          <p>
            This Operating Agreement may be amended only by the sole owner, {m.soleOwnerName}.
          </p>
        </section>

        <section className="space-y-4 pt-2">
          <h3 className="font-display text-xs sm:text-sm font-semibold tracking-[0.08em] uppercase text-[#061A40] dark:text-[#FFD86A] border-b border-[#D99A24]/50 pb-1">
            ARTICLE XI — EXECUTION
          </h3>
          <p>
            IN WITNESS WHEREOF, the undersigned sole owner executes this Operating Agreement on this
            date:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6">
            <div>
              <div className="border-b border-[#061A40] dark:border-[#F7F4E8]/70 pb-1.5 font-mono-tabular font-semibold">
                {m.executionDate}
              </div>
              <p className="text-xs text-[#536480] dark:text-[#98A9C4] pt-1">Date</p>
            </div>
            <div>
              <div className="border-b border-[#061A40] dark:border-[#F7F4E8]/70 pb-1.5 font-display italic text-base">
                {m.soleOwnerName}
              </div>
              <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] pt-1">
                {m.soleOwnerName}
              </p>
              <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{m.soleOwnerTitle}</p>
            </div>
          </div>
        </section>

        <footer className="pt-5 mt-4 border-t border-[#061A40]/12 dark:border-[#C9CCD0]/14 text-center text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
          {m.corporationName} · {m.principalOfficeLines.join(', ')} · {m.officialWebsite}
        </footer>
      </article>
    </div>
  );
}
