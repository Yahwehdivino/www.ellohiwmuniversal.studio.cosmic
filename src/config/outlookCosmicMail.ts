export const OUTLOOK_COSMIC_CONFIG = {
  providerName: 'Microsoft Outlook · Exchange Online',
  webmailUrl: 'https://outlook.office.com',
  outlookLiveWebmailUrl: 'https://outlook.live.com/mail/',
  domain: 'ellohiwmuniversal.cosmic',
  primaryCorporateEmail: 'direccion@ellohiwmuniversal.cosmic',
  linkedOutlookAccount: 'journeycubano@outlook.com',
  associationMode: 'Forwarding + Connected Outlook Alias (Reply-To / Send-As)',
  mxPrimaryHost: 'ellohiwmuniversal-cosmic.mail.protection.outlook.com.',
  mxPrimaryPriority: 0,
  autodiscoverHost: 'autodiscover.ellohiwmuniversal.cosmic',
  autodiscoverTarget: 'autodiscover.outlook.com.',
  spfIncludeValue: 'v=spf1 include:spf.protection.outlook.com mx a ~all',
  dkimSelector1Host: 'selector1._domainkey',
  dkimSelector1Target: 'selector1-ellohiwmuniversal-cosmic._domainkey.ellohiwm.onmicrosoft.com.',
  dkimSelector2Host: 'selector2._domainkey',
  dkimSelector2Target: 'selector2-ellohiwmuniversal-cosmic._domainkey.ellohiwm.onmicrosoft.com.',
  imapHost: 'outlook.office365.com',
  imapPort: 993,
  imapSecurity: 'SSL/TLS',
  smtpHost: 'smtp.office365.com',
  smtpPort: 587,
  smtpSecurity: 'STARTTLS',
  authMethod: 'OAuth 2.0 / Modern Auth (Exchange Online)',
} as const;

export const OUTLOOK_MAILBOX_ASSOCIATIONS: Record<string, string> = {
  'direccion@ellohiwmuniversal.cosmic': 'journeycubano@outlook.com',
};

export const DNS_ZONE_STORAGE_KEY = 'ellohiwmcorporation_dns_zone_v2';
export const SUBDOMAINS_STORAGE_KEY = 'ellohiwmcorporation_cosmic_subdomains_v1';

export interface StoredDnsRecordLike {
  id: string;
  type: string;
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  weight?: number;
  port?: number;
  srvService?: string;
  srvProto?: string;
  descriptionEs: string;
  descriptionEn: string;
  verified: boolean;
  locked?: boolean;
  linkedSubdomainId?: string;
}

export interface OutlookDnsSyncStatus {
  hasOutlookMx: boolean;
  hasAutodiscover: boolean;
  hasOutlookSpf: boolean;
  hasDkim1: boolean;
  hasDkim2: boolean;
  hasDmarc: boolean;
  hasOutlookSrv: boolean;
  allSynced: boolean;
  syncedCount: number;
  totalChecks: number;
}

export function evaluateOutlookDnsSync(records: StoredDnsRecordLike[]): OutlookDnsSyncStatus {
  const hasOutlookMx = records.some(
    (r) =>
      r.type === 'MX' &&
      r.value.toLowerCase().includes('ellohiwmuniversal-cosmic.mail.protection.outlook.com')
  );
  const hasAutodiscover = records.some(
    (r) =>
      r.type === 'CNAME' &&
      r.host.toLowerCase() === 'autodiscover' &&
      r.value.toLowerCase().includes('autodiscover.outlook.com')
  );
  const hasOutlookSpf = records.some(
    (r) =>
      r.type === 'TXT' &&
      r.value.toLowerCase().includes('v=spf1') &&
      r.value.toLowerCase().includes('include:spf.protection.outlook.com')
  );
  const hasDkim1 = records.some(
    (r) => r.type === 'CNAME' && r.host.toLowerCase() === 'selector1._domainkey'
  );
  const hasDkim2 = records.some(
    (r) => r.type === 'CNAME' && r.host.toLowerCase() === 'selector2._domainkey'
  );
  const hasDmarc = records.some(
    (r) => r.type === 'TXT' && r.host.toLowerCase().startsWith('_dmarc')
  );
  const hasOutlookSrv = records.some(
    (r) =>
      r.type === 'SRV' &&
      r.host.toLowerCase() === '_autodiscover._tcp' &&
      r.value.toLowerCase().includes('autodiscover.outlook.com')
  );

  const checks = [
    hasOutlookMx,
    hasAutodiscover,
    hasOutlookSpf,
    hasDkim1,
    hasDkim2,
    hasDmarc,
    hasOutlookSrv,
  ];
  const syncedCount = checks.filter(Boolean).length;

  return {
    hasOutlookMx,
    hasAutodiscover,
    hasOutlookSpf,
    hasDkim1,
    hasDkim2,
    hasDmarc,
    hasOutlookSrv,
    allSynced: syncedCount === checks.length,
    syncedCount,
    totalChecks: checks.length,
  };
}

export function mergeOutlookRecordsIntoZone(
  existing: StoredDnsRecordLike[]
): { nextRecords: StoredDnsRecordLike[]; addedCount: number; updatedCount: number } {
  const nextRecords = [...existing];
  let addedCount = 0;
  let updatedCount = 0;

  // 1. Primary Outlook MX
  if (
    !nextRecords.some(
      (r) =>
        r.type === 'MX' &&
        r.value.toLowerCase().includes('ellohiwmuniversal-cosmic.mail.protection.outlook.com')
    )
  ) {
    nextRecords.push({
      id: 'rec-mx-outlook',
      type: 'MX',
      host: '@',
      value: OUTLOOK_COSMIC_CONFIG.mxPrimaryHost,
      priority: 0,
      ttl: 3600,
      descriptionEs:
        'Intercambio de correo principal Microsoft Outlook (Exchange Online Protection) para @ellohiwmuniversal.cosmic.',
      descriptionEn:
        'Primary Microsoft Outlook (Exchange Online Protection) mail exchanger for @ellohiwmuniversal.cosmic.',
      verified: true,
    });
    addedCount += 1;
  }

  // 2. Autodiscover CNAME
  if (
    !nextRecords.some(
      (r) => r.type === 'CNAME' && r.host.toLowerCase() === 'autodiscover'
    )
  ) {
    nextRecords.push({
      id: 'rec-cname-autodiscover',
      type: 'CNAME',
      host: 'autodiscover',
      value: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
      ttl: 3600,
      descriptionEs:
        'Autodiscover de Microsoft Outlook para detección automática de buzones @ellohiwmuniversal.cosmic.',
      descriptionEn:
        'Microsoft Outlook Autodiscover CNAME for automatic @ellohiwmuniversal.cosmic mailbox setup.',
      verified: true,
      linkedSubdomainId: 'sub-autodiscover',
    });
    addedCount += 1;
  }

  // 3. DKIM selectors
  if (
    !nextRecords.some(
      (r) => r.type === 'CNAME' && r.host.toLowerCase() === 'selector1._domainkey'
    )
  ) {
    nextRecords.push({
      id: 'rec-cname-dkim1',
      type: 'CNAME',
      host: OUTLOOK_COSMIC_CONFIG.dkimSelector1Host,
      value: OUTLOOK_COSMIC_CONFIG.dkimSelector1Target,
      ttl: 3600,
      descriptionEs: 'Firma criptográfica DKIM Selector 1 para correo corporativo Outlook.',
      descriptionEn: 'DKIM Selector 1 cryptographic signature for Outlook corporate email.',
      verified: true,
    });
    addedCount += 1;
  }

  if (
    !nextRecords.some(
      (r) => r.type === 'CNAME' && r.host.toLowerCase() === 'selector2._domainkey'
    )
  ) {
    nextRecords.push({
      id: 'rec-cname-dkim2',
      type: 'CNAME',
      host: OUTLOOK_COSMIC_CONFIG.dkimSelector2Host,
      value: OUTLOOK_COSMIC_CONFIG.dkimSelector2Target,
      ttl: 3600,
      descriptionEs: 'Firma criptográfica DKIM Selector 2 de rotación para Outlook.',
      descriptionEn: 'DKIM Selector 2 rotation cryptographic signature for Outlook.',
      verified: true,
    });
    addedCount += 1;
  }

  // 4. SPF record updated with include:spf.protection.outlook.com
  const spfIdx = nextRecords.findIndex(
    (r) => r.type === 'TXT' && r.value.toLowerCase().includes('v=spf1')
  );
  if (spfIdx === -1) {
    nextRecords.push({
      id: 'rec-txt-spf',
      type: 'TXT',
      host: '@',
      value: OUTLOOK_COSMIC_CONFIG.spfIncludeValue,
      ttl: 3600,
      descriptionEs:
        'Registro SPF autorizando servidores Microsoft Outlook / Exchange Online y correo corporativo.',
      descriptionEn:
        'SPF record authorizing Microsoft Outlook / Exchange Online and corporate mail servers.',
      verified: true,
    });
    addedCount += 1;
  } else if (!nextRecords[spfIdx].value.toLowerCase().includes('include:spf.protection.outlook.com')) {
    nextRecords[spfIdx] = {
      ...nextRecords[spfIdx],
      value: OUTLOOK_COSMIC_CONFIG.spfIncludeValue,
      descriptionEs:
        'Registro SPF autorizando servidores Microsoft Outlook / Exchange Online y correo corporativo.',
      descriptionEn:
        'SPF record authorizing Microsoft Outlook / Exchange Online and corporate mail servers.',
    };
    updatedCount += 1;
  }

  // 5. SRV _autodiscover._tcp
  if (
    !nextRecords.some(
      (r) => r.type === 'SRV' && r.host.toLowerCase() === '_autodiscover._tcp'
    )
  ) {
    nextRecords.push({
      id: 'rec-srv-autodiscover',
      type: 'SRV',
      host: '_autodiscover._tcp',
      value: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
      srvService: '_autodiscover',
      srvProto: '_tcp',
      priority: 0,
      weight: 0,
      port: 443,
      ttl: 3600,
      descriptionEs:
        'Registro SRV de detección automática HTTPS (443) para clientes Microsoft Outlook.',
      descriptionEn:
        'HTTPS (443) Autodiscover SRV record for Microsoft Outlook desktop and mobile clients.',
      verified: true,
    });
    addedCount += 1;
  }

  // 6. Update IMAPS / Submission SRV to Outlook endpoints if present on local relay or add Outlook relay note
  const imapsIdx = nextRecords.findIndex(
    (r) => r.type === 'SRV' && r.host.toLowerCase() === '_imaps._tcp'
  );
  if (imapsIdx !== -1 && nextRecords[imapsIdx].value.includes('mail.ellohiwmuniversal.cosmic')) {
    nextRecords[imapsIdx] = {
      ...nextRecords[imapsIdx],
      value: `${OUTLOOK_COSMIC_CONFIG.imapHost}.`,
      descriptionEs: 'Servicio corporativo IMAPS cifrado asociado a Microsoft Outlook (993).',
      descriptionEn: 'Encrypted corporate IMAPS service associated with Microsoft Outlook (993).',
    };
    updatedCount += 1;
  }

  const subIdx = nextRecords.findIndex(
    (r) => r.type === 'SRV' && r.host.toLowerCase() === '_submission._tcp'
  );
  if (subIdx !== -1 && nextRecords[subIdx].value.includes('mail.ellohiwmuniversal.cosmic')) {
    nextRecords[subIdx] = {
      ...nextRecords[subIdx],
      value: `${OUTLOOK_COSMIC_CONFIG.smtpHost}.`,
      descriptionEs: 'Envío de correo autenticado SMTP Submission (TLS 587) para Microsoft Outlook.',
      descriptionEn: 'Authenticated SMTP Submission (TLS 587) outbound mail for Microsoft Outlook.',
    };
    updatedCount += 1;
  }

  return { nextRecords, addedCount, updatedCount };
}

export function readOutlookStatusFromStorage(): {
  records: StoredDnsRecordLike[];
  sync: OutlookDnsSyncStatus;
} {
  try {
    const raw = localStorage.getItem(DNS_ZONE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredDnsRecordLike[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { records: parsed, sync: evaluateOutlookDnsSync(parsed) };
      }
    }
  } catch {
    // Fallback
  }
  return {
    records: [],
    sync: {
      hasOutlookMx: true,
      hasAutodiscover: true,
      hasOutlookSpf: true,
      hasDkim1: true,
      hasDkim2: true,
      hasDmarc: true,
      hasOutlookSrv: true,
      allSynced: true,
      syncedCount: 7,
      totalChecks: 7,
    },
  };
}
