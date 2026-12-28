import { BRAND } from './brand';
import { CORPORATE_DIVISIONS } from './demoData';

export interface OperatingAgreementDivisionEntry {
  index: string;
  code: string;
  name: string;
  subtitle: string;
  purpose: string;
  scope: string[];
}

export const OPERATING_AGREEMENT_META = {
  documentTitle: 'OPERATING AGREEMENT',
  corporationName: 'ELLOHIWM UNIVERSAL ESSENCE CORPORATION',
  entityType: 'Florida Profit Corporation',
  jurisdiction: 'State of Florida',
  principalOfficeLines: [
    '140 SW 109 AVE APT 5',
    'MIAMI, FL 33174',
    'United States',
  ],
  soleOwnerName: 'Journey Pena Gonzalez',
  soleOwnerTitle: 'President & CEO and Sole Owner',
  authorizedShares: '100,000,000',
  shareClass: 'common stock, no par value',
  ownershipPercentage: '100%',
  executionDate: '12/28/2026',
  officialWebsite: BRAND.officialDomain,
} as const;

export const OPERATING_AGREEMENT_DIVISIONS: OperatingAgreementDivisionEntry[] =
  CORPORATE_DIVISIONS.map((div) => ({
    index: div.index,
    code: div.code,
    name: div.nameEn,
    subtitle: div.subtitleEn,
    purpose: div.summaryEn,
    scope: div.scopeEn,
  }));

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOperatingAgreementPlainText(): string {
  const m = OPERATING_AGREEMENT_META;
  const purposeDivisionLines = OPERATING_AGREEMENT_DIVISIONS.map(
    (d) => `  ${d.index}. ${d.name} (${d.code}) — ${d.subtitle}.`
  ).join('\n');

  const articleIxDivisionBlocks = OPERATING_AGREEMENT_DIVISIONS.map((d) => {
    const scopeLines = d.scope.map((item) => `     - ${item}`).join('\n');
    return [
      `Section ${Number(d.index)}. ${d.name} (${d.code})`,
      `  Classification: ${d.subtitle}`,
      `  Mandate: ${d.purpose}`,
      `  Authorized Operational Areas:`,
      scopeLines,
    ].join('\n');
  }).join('\n\n');

  return [
    m.documentTitle,
    'OF',
    m.corporationName,
    `(${m.entityType})`,
    '====================================================================',
    '',
    'ARTICLE I — FORMATION',
    `This Operating Agreement is adopted by the sole shareholder and President & CEO of ${m.corporationName}, a ${m.entityType}, formed under the laws of the ${m.jurisdiction}.`,
    '',
    'ARTICLE II — PRINCIPAL OFFICE',
    'The principal office of the Corporation is:',
    ...m.principalOfficeLines,
    '',
    'ARTICLE III — OWNERSHIP STRUCTURE',
    `Section 1. Sole Ownership. ${m.soleOwnerName} is the sole and absolute owner of ${m.ownershipPercentage} of the issued and outstanding shares of the Corporation.`,
    'Section 2. Multi-Owner Operational Structure. The Corporation may assign officers, directors, managers, and division heads, but none shall hold equity unless expressly granted by the sole owner.',
    '',
    'ARTICLE IV — PURPOSE',
    'The Corporation is organized for any lawful purpose under Florida law, including the operation of the following divisions:',
    '',
    purposeDivisionLines,
    '',
    'ARTICLE V — MANAGEMENT',
    `Section 1. President & CEO. ${m.soleOwnerName} shall serve as President & CEO with full authority over all corporate affairs.`,
    'Section 2. Officers. The President & CEO may appoint officers including Vice Presidents, Directors, Managers, and Division Heads.',
    'Section 3. Authority. All officers serve at the discretion of the President & CEO.',
    '',
    'ARTICLE VI — MEETINGS',
    'Section 1. Annual Meeting. An annual meeting shall be held at a time determined by the President & CEO.',
    'Section 2. Special Meetings. Special meetings may be called by the President & CEO at any time.',
    '',
    'ARTICLE VII — SHARES',
    `The Corporation is authorized to issue ${m.authorizedShares} shares of ${m.shareClass}. All issued shares are owned ${m.ownershipPercentage} by ${m.soleOwnerName}.`,
    '',
    'ARTICLE VIII — INDEMNIFICATION',
    'The Corporation shall indemnify its directors, officers, employees, and agents to the fullest extent permitted by Florida law.',
    '',
    'ARTICLE IX — DIVISIONS',
    'The Corporation formally recognizes the following divisions:',
    '',
    articleIxDivisionBlocks,
    '',
    'All divisions operate under the centralized governance, strategic direction, intellectual property stewardship, and financial oversight of the Corporation and its sole owner, without transferring any equity interest unless expressly authorized in writing by the sole owner.',
    '',
    'ARTICLE X — AMENDMENTS',
    `This Operating Agreement may be amended only by the sole owner, ${m.soleOwnerName}.`,
    '',
    'ARTICLE XI — EXECUTION',
    'IN WITNESS WHEREOF, the undersigned sole owner executes this Operating Agreement on this date:',
    '',
    `Date: ${m.executionDate}`,
    '',
    '__________________________________________',
    m.soleOwnerName,
    m.soleOwnerTitle,
    m.corporationName,
    `Official Website: ${m.officialWebsite}`,
  ].join('\n');
}

export function buildOperatingAgreementHtml(): string {
  const m = OPERATING_AGREEMENT_META;
  const purposeItems = OPERATING_AGREEMENT_DIVISIONS.map(
    (d) =>
      `<li><strong>${escapeHtml(d.name)}</strong> (${escapeHtml(d.code)}) — ${escapeHtml(d.subtitle)}</li>`
  ).join('\n');

  const divisionCards = OPERATING_AGREEMENT_DIVISIONS.map(
    (d) => `
      <div class="division-block">
        <p class="division-title">Section ${Number(d.index)}. ${escapeHtml(d.name)} <span class="code">[${escapeHtml(d.code)}]</span></p>
        <p class="division-sub">${escapeHtml(d.subtitle)}</p>
        <p>${escapeHtml(d.purpose)}</p>
        <ul>
          ${d.scope.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ul>
      </div>
    `
  ).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(m.documentTitle)} — ${escapeHtml(m.corporationName)}</title>
  <style>
    @page { margin: 0.75in; }
    * { box-sizing: border-box; }
    body {
      font-family: Georgia, "Times New Roman", serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 40px;
      line-height: 1.55;
      font-size: 13px;
    }
    .doc { max-width: 780px; margin: 0 auto; }
    .header {
      text-align: center;
      border-bottom: 2px solid #061A40;
      padding-bottom: 18px;
      margin-bottom: 28px;
    }
    .header h1 {
      font-size: 20px;
      letter-spacing: 0.08em;
      margin: 0 0 6px;
      color: #061A40;
    }
    .header h2 {
      font-size: 15px;
      letter-spacing: 0.05em;
      margin: 0 0 4px;
      color: #06489A;
    }
    .header .meta {
      font-size: 12px;
      color: #475569;
      margin: 0;
    }
    .article { margin-bottom: 20px; break-inside: avoid; }
    .article h3 {
      font-size: 13px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #061A40;
      border-bottom: 1px solid #d99a24;
      padding-bottom: 4px;
      margin: 0 0 8px;
    }
    p { margin: 0 0 8px; }
    ul, ol { margin: 6px 0 8px 22px; padding: 0; }
    li { margin-bottom: 4px; }
    .address-box {
      padding: 10px 14px;
      border-left: 3px solid #d99a24;
      background: #f8f6ee;
      margin: 6px 0 8px;
    }
    .division-block {
      border: 1px solid #cbd5e1;
      border-left: 3px solid #06489A;
      padding: 10px 14px;
      margin-bottom: 10px;
      break-inside: avoid;
    }
    .division-title { font-weight: bold; color: #061A40; margin-bottom: 2px; }
    .division-sub { font-size: 12px; font-style: italic; color: #475569; margin-bottom: 6px; }
    .code { font-family: monospace; font-size: 11px; color: #8a5510; }
    .execution { margin-top: 32px; break-inside: avoid; }
    .sig-row { margin-top: 28px; display: flex; justify-content: space-between; gap: 36px; flex-wrap: wrap; }
    .sig-box { min-width: 260px; }
    .sig-line { border-top: 1px solid #0f172a; padding-top: 6px; margin-top: 34px; }
    .footer {
      margin-top: 36px;
      padding-top: 12px;
      border-top: 1px solid #cbd5e1;
      font-size: 11px;
      color: #64748b;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="doc">
    <div class="header">
      <h1>${escapeHtml(m.documentTitle)}</h1>
      <p style="font-size:12px;margin:0 0 4px;">OF</p>
      <h2>${escapeHtml(m.corporationName)}</h2>
      <p class="meta">(${escapeHtml(m.entityType)})</p>
    </div>

    <div class="article">
      <h3>ARTICLE I — FORMATION</h3>
      <p>This Operating Agreement is adopted by the sole shareholder and President &amp; CEO of <strong>${escapeHtml(m.corporationName)}</strong>, a ${escapeHtml(m.entityType)}, formed under the laws of the ${escapeHtml(m.jurisdiction)}.</p>
    </div>

    <div class="article">
      <h3>ARTICLE II — PRINCIPAL OFFICE</h3>
      <p>The principal office of the Corporation is:</p>
      <div class="address-box">
        ${m.principalOfficeLines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
      </div>
    </div>

    <div class="article">
      <h3>ARTICLE III — OWNERSHIP STRUCTURE</h3>
      <p><strong>Section 1. Sole Ownership.</strong> ${escapeHtml(m.soleOwnerName)} is the sole and absolute owner of ${escapeHtml(m.ownershipPercentage)} of the issued and outstanding shares of the Corporation.</p>
      <p><strong>Section 2. Multi-Owner Operational Structure.</strong> The Corporation may assign officers, directors, managers, and division heads, but none shall hold equity unless expressly granted by the sole owner.</p>
    </div>

    <div class="article">
      <h3>ARTICLE IV — PURPOSE</h3>
      <p>The Corporation is organized for any lawful purpose under Florida law, including the operation of the following divisions:</p>
      <ol>
        ${purposeItems}
      </ol>
    </div>

    <div class="article">
      <h3>ARTICLE V — MANAGEMENT</h3>
      <p><strong>Section 1. President &amp; CEO.</strong> ${escapeHtml(m.soleOwnerName)} shall serve as President &amp; CEO with full authority over all corporate affairs.</p>
      <p><strong>Section 2. Officers.</strong> The President &amp; CEO may appoint officers including Vice Presidents, Directors, Managers, and Division Heads.</p>
      <p><strong>Section 3. Authority.</strong> All officers serve at the discretion of the President &amp; CEO.</p>
    </div>

    <div class="article">
      <h3>ARTICLE VI — MEETINGS</h3>
      <p><strong>Section 1. Annual Meeting.</strong> An annual meeting shall be held at a time determined by the President &amp; CEO.</p>
      <p><strong>Section 2. Special Meetings.</strong> Special meetings may be called by the President &amp; CEO at any time.</p>
    </div>

    <div class="article">
      <h3>ARTICLE VII — SHARES</h3>
      <p>The Corporation is authorized to issue ${escapeHtml(m.authorizedShares)} shares of ${escapeHtml(m.shareClass)}. All issued shares are owned ${escapeHtml(m.ownershipPercentage)} by ${escapeHtml(m.soleOwnerName)}.</p>
    </div>

    <div class="article">
      <h3>ARTICLE VIII — INDEMNIFICATION</h3>
      <p>The Corporation shall indemnify its directors, officers, employees, and agents to the fullest extent permitted by Florida law.</p>
    </div>

    <div class="article" style="break-inside:auto;">
      <h3>ARTICLE IX — DIVISIONS</h3>
      <p>The Corporation formally recognizes the following divisions:</p>
      ${divisionCards}
      <p style="font-size:12px;color:#334155;margin-top:8px;">All divisions operate under the centralized governance, strategic direction, intellectual property stewardship, and financial oversight of the Corporation and its sole owner, without transferring any equity interest unless expressly authorized in writing by the sole owner.</p>
    </div>

    <div class="article">
      <h3>ARTICLE X — AMENDMENTS</h3>
      <p>This Operating Agreement may be amended only by the sole owner, ${escapeHtml(m.soleOwnerName)}.</p>
    </div>

    <div class="article execution">
      <h3>ARTICLE XI — EXECUTION</h3>
      <p>IN WITNESS WHEREOF, the undersigned sole owner executes this Operating Agreement on this date:</p>
      <div class="sig-row">
        <div class="sig-box">
          <div style="margin-top:34px;border-bottom:1px solid #0f172a;padding-bottom:4px;font-family:monospace;">${escapeHtml(m.executionDate)}</div>
          <p style="font-size:11px;color:#475569;margin-top:4px;">Date</p>
        </div>
        <div class="sig-box">
          <div class="sig-line">
            <strong>${escapeHtml(m.soleOwnerName)}</strong><br />
            <span style="font-size:12px;color:#334155;">${escapeHtml(m.soleOwnerTitle)}</span><br />
            <span style="font-size:11px;color:#475569;">${escapeHtml(m.corporationName)}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer">
      ${escapeHtml(m.corporationName)} · ${escapeHtml(m.principalOfficeLines.join(', '))} · ${escapeHtml(m.officialWebsite)}
    </div>
  </div>
</body>
</html>`;
}
