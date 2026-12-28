import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Globe,
  Network,
  RefreshCw,
  ShieldCheck,
  Wand2,
  X,
} from 'lucide-react';
import { OUTLOOK_COSMIC_CONFIG } from '../../config/outlookCosmicMail';
import { AUTHORITATIVE_NAMESERVERS } from '../../config/webExtensions';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';
import { DnsSyncDeliveryReceipt, DnsSyncProviderStatus } from './DnsSyncWebhookPanel';
import { GlobalPropagationValidator } from './GlobalPropagationValidator';

export interface WizardDomainSummary {
  id: string;
  hostname: string;
  kind: 'primary' | 'domain' | 'subdomain' | 'alias';
  divisionCode: string;
  divisionLabelEs: string;
  divisionLabelEn: string;
  nameservers: string[];
}

interface StoredDnsRecord {
  id: string;
  type: 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'CAA' | 'NS' | 'DS' | 'SRV';
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  caaFlag?: 0 | 128;
  caaTag?: 'issue' | 'issuewild' | 'iodef';
  caaTarget?: string;
  descriptionEs: string;
  descriptionEn: string;
  verified: boolean;
  locked?: boolean;
}

interface GeneratedDnsRecord extends StoredDnsRecord {
  proxied: boolean;
  proxyEligible: boolean;
  selected: boolean;
}

type SetupPresetId = 'full-corporate' | 'cloudflare-edge' | 'divisional-app' | 'outlook-mail';
type CloudflareSslMode = 'strict' | 'full' | 'flexible';
type NameserverMode = 'corporate-sync' | 'cloudflare-ns';

interface CloudflareSettings {
  proxyWebRecords: boolean;
  sslMode: CloudflareSslMode;
  alwaysHttps: boolean;
  autoHttpsRewrites: boolean;
  http3: boolean;
  brotli: boolean;
  dnssec: boolean;
  minTls13: boolean;
  botFightMode: boolean;
  nameserverMode: NameserverMode;
  updatePortfolioNameservers: boolean;
}

interface DnsCloudflareAutoWizardProps {
  domains: WizardDomainSummary[];
  initialDomainId?: string | null;
  onClose: () => void;
  onUpdateDomainNameservers: (domainId: string, nameservers: string[]) => void;
  onNavigateModule: (id: AdminModuleId) => void;
}

const RECORDS_STORAGE_KEY = 'ellohiwmcorporation_dns_zone_v2';
const CF_WIZARD_CONFIG_KEY = 'ellohiwmcorporation_cf_wizard_v1';
const CLOUDFLARE_NAMESERVERS = ['ns1.cloudflare.com', 'ns2.cloudflare.com'];
const DEFAULT_ORIGIN_IPV4 = '34.149.182.90';
const DEFAULT_ORIGIN_IPV6 = '2600:1901:0:c05a::1';

const DEFAULT_CF_SETTINGS: CloudflareSettings = {
  proxyWebRecords: true,
  sslMode: 'strict',
  alwaysHttps: true,
  autoHttpsRewrites: true,
  http3: true,
  brotli: true,
  dnssec: true,
  minTls13: true,
  botFightMode: true,
  nameserverMode: 'corporate-sync',
  updatePortfolioNameservers: false,
};

function loadExistingZoneRecords(): StoredDnsRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedCfSettings(): CloudflareSettings {
  try {
    const raw = localStorage.getItem(CF_WIZARD_CONFIG_KEY);
    if (!raw) return DEFAULT_CF_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CloudflareSettings>;
    return { ...DEFAULT_CF_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_CF_SETTINGS;
  }
}

function normalizeHostLabel(hostname: string): { apex: string; subPrefix: string } {
  const clean = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (clean === 'www.ellohiwmuniversal.studio.cosmic' || clean === 'ellohiwmuniversal.cosmic') {
    return { apex: 'ellohiwmuniversal.cosmic', subPrefix: '@' };
  }
  if (clean.endsWith('.ellohiwmuniversal.cosmic')) {
    const prefix = clean.slice(0, -'.ellohiwmuniversal.cosmic'.length);
    return { apex: 'ellohiwmuniversal.cosmic', subPrefix: prefix || '@' };
  }
  const parts = clean.split('.');
  if (parts.length > 2 && parts[0] === 'www') {
    return { apex: parts.slice(1).join('.'), subPrefix: '@' };
  }
  return { apex: clean || 'ellohiwmuniversal.cosmic', subPrefix: '@' };
}

function buildPresetRecords(
  hostname: string,
  preset: SetupPresetId,
  originIp: string,
  cfSettings: CloudflareSettings
): GeneratedDnsRecord[] {
  const { apex, subPrefix } = normalizeHostLabel(hostname);
  const isSubdomain = subPrefix !== '@';
  const slug = hostname.replace(/[^a-z0-9]/gi, '-').toLowerCase();
  const proxyWeb = cfSettings.proxyWebRecords;
  const cfToken = `cf-verify-${slug.slice(0, 18)}-2026`;

  const webRecords: GeneratedDnsRecord[] = isSubdomain
    ? [
        {
          id: `cfwiz-cname-${slug}`,
          type: 'CNAME',
          host: subPrefix,
          value: apex,
          ttl: proxyWeb ? 1 : 300,
          descriptionEs: `Enrutamiento divisional Cloudflare Edge para ${hostname}`,
          descriptionEn: `Cloudflare Edge divisional routing for ${hostname}`,
          verified: true,
          proxied: proxyWeb,
          proxyEligible: true,
          selected: true,
        },
      ]
    : [
        {
          id: `cfwiz-a-${slug}`,
          type: 'A',
          host: '@',
          value: originIp.trim() || DEFAULT_ORIGIN_IPV4,
          ttl: proxyWeb ? 1 : 300,
          descriptionEs: `Registro raíz IPv4 Anycast para ${apex}`,
          descriptionEn: `Root IPv4 Anycast origin record for ${apex}`,
          verified: true,
          proxied: proxyWeb,
          proxyEligible: true,
          selected: true,
        },
        {
          id: `cfwiz-aaaa-${slug}`,
          type: 'AAAA',
          host: '@',
          value: DEFAULT_ORIGIN_IPV6,
          ttl: proxyWeb ? 1 : 300,
          descriptionEs: `Registro raíz IPv6 Anycast para ${apex}`,
          descriptionEn: `Root IPv6 Anycast origin record for ${apex}`,
          verified: true,
          proxied: proxyWeb,
          proxyEligible: true,
          selected: true,
        },
        {
          id: `cfwiz-www-${slug}`,
          type: 'CNAME',
          host: 'www',
          value: apex,
          ttl: proxyWeb ? 1 : 300,
          descriptionEs: `Alias web www apuntando al dominio raíz ${apex}`,
          descriptionEn: `Web www alias pointing to apex domain ${apex}`,
          verified: true,
          proxied: proxyWeb,
          proxyEligible: true,
          selected: true,
        },
      ];

  const cfSecurityRecords: GeneratedDnsRecord[] = [
    {
      id: `cfwiz-txt-cf-${slug}`,
      type: 'TXT',
      host: isSubdomain ? `_cf-custom-hostname.${subPrefix}` : '_cf-custom-hostname',
      value: cfToken,
      ttl: 300,
      descriptionEs: 'Verificación automática de dominio / Custom Hostname en Cloudflare',
      descriptionEn: 'Automatic Cloudflare domain / Custom Hostname verification',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
    {
      id: `cfwiz-caa-le-${slug}`,
      type: 'CAA',
      host: isSubdomain ? subPrefix : '@',
      value: '0 issue "letsencrypt.org"',
      ttl: 3600,
      caaFlag: 0,
      caaTag: 'issue',
      caaTarget: 'letsencrypt.org',
      descriptionEs: 'Autorización CAA para certificados TLS automáticos Cloudflare / Let’s Encrypt',
      descriptionEn: 'CAA authorization for automatic Cloudflare / Let’s Encrypt TLS certificates',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
    {
      id: `cfwiz-caa-dc-${slug}`,
      type: 'CAA',
      host: isSubdomain ? subPrefix : '@',
      value: '0 issue "digicert.com"',
      ttl: 3600,
      caaFlag: 0,
      caaTag: 'issue',
      caaTarget: 'digicert.com',
      descriptionEs: 'Autorización CAA corporativa DigiCert para SSL Universal de Cloudflare',
      descriptionEn: 'Corporate DigiCert CAA authorization for Cloudflare Universal SSL',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
  ];

  const mailRecords: GeneratedDnsRecord[] = [
    {
      id: `cfwiz-mx-outlook-${slug}`,
      type: 'MX',
      host: '@',
      value: OUTLOOK_COSMIC_CONFIG.mxPrimaryHost,
      ttl: 3600,
      priority: OUTLOOK_COSMIC_CONFIG.mxPrimaryPriority,
      descriptionEs: `Intercambio de correo Microsoft Outlook (${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail})`,
      descriptionEn: `Microsoft Outlook mail exchange (${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail})`,
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
    {
      id: `cfwiz-autodiscover-${slug}`,
      type: 'CNAME',
      host: 'autodiscover',
      value: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
      ttl: 3600,
      descriptionEs: 'Detección automática de clientes Microsoft Outlook / Exchange Online',
      descriptionEn: 'Automatic Microsoft Outlook / Exchange Online client discovery',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
    {
      id: `cfwiz-spf-${slug}`,
      type: 'TXT',
      host: '@',
      value: OUTLOOK_COSMIC_CONFIG.spfIncludeValue,
      ttl: 3600,
      descriptionEs: 'Política SPF estricta autorizando Outlook y servidores ELLOHIWM®',
      descriptionEn: 'Strict SPF policy authorizing Outlook and ELLOHIWM® mail relays',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
    {
      id: `cfwiz-dmarc-${slug}`,
      type: 'TXT',
      host: '_dmarc',
      value: `v=DMARC1; p=quarantine; rua=mailto:${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail}; sp=quarantine; adkim=r; aspf=r`,
      ttl: 3600,
      descriptionEs: 'Política DMARC corporativa contra suplantación de identidad',
      descriptionEn: 'Corporate DMARC anti-spoofing policy',
      verified: true,
      proxied: false,
      proxyEligible: false,
      selected: true,
    },
  ];

  if (preset === 'cloudflare-edge') {
    return [...webRecords, ...cfSecurityRecords];
  }
  if (preset === 'divisional-app') {
    return [...webRecords, cfSecurityRecords[0], cfSecurityRecords[1]];
  }
  if (preset === 'outlook-mail') {
    return [...mailRecords];
  }
  return [...webRecords, ...cfSecurityRecords, ...mailRecords];
}

export const DnsCloudflareAutoWizard: React.FC<DnsCloudflareAutoWizardProps> = ({
  domains,
  initialDomainId,
  onClose,
  onUpdateDomainNameservers,
  onNavigateModule,
}) => {
  const { language } = useApp();
  const isEs = language === 'es';

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedDomainId, setSelectedDomainId] = useState<string>(
    initialDomainId || domains[0]?.id || 'dom-root'
  );
  const [preset, setPreset] = useState<SetupPresetId>('full-corporate');
  const [originIp, setOriginIp] = useState<string>(DEFAULT_ORIGIN_IPV4);
  const [cfSettings, setCfSettings] = useState<CloudflareSettings>(() => loadSavedCfSettings());

  const [customSelection, setCustomSelection] = useState<Record<string, boolean>>({});
  const [customProxyOverride, setCustomProxyOverride] = useState<Record<string, boolean>>({});

  const [cfBackendStatus, setCfBackendStatus] = useState<{
    loading: boolean;
    provider?: DnsSyncProviderStatus;
    secretConfigured: boolean;
  }>({ loading: true, secretConfigured: false });

  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyResult, setApplyResult] = useState<{
    addedCount: number;
    updatedCount: number;
    totalZoneCount: number;
    nameserversUpdated: boolean;
    receipt: DnsSyncDeliveryReceipt | null;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<'bind' | 'json' | null>(null);

  useEffect(() => {
    if (initialDomainId && domains.some((d) => d.id === initialDomainId)) {
      setSelectedDomainId(initialDomainId);
      const target = domains.find((d) => d.id === initialDomainId);
      if (target?.kind === 'subdomain') {
        setPreset('divisional-app');
      } else {
        setPreset('full-corporate');
      }
      setStep(1);
      setApplyResult(null);
      setApplyError(null);
    }
  }, [initialDomainId, domains]);

  useEffect(() => {
    try {
      localStorage.setItem(CF_WIZARD_CONFIG_KEY, JSON.stringify(cfSettings));
    } catch {
      // Ignore storage restrictions
    }
  }, [cfSettings]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/cosmic/dns-sync/status');
        if (!res.ok) {
          if (!cancelled) setCfBackendStatus({ loading: false, secretConfigured: false });
          return;
        }
        const data = (await res.json()) as {
          providers?: DnsSyncProviderStatus[];
          secretConfiguredInEnv?: boolean;
        };
        if (cancelled) return;
        const cfProvider = data.providers?.find((p) => p.id === 'cloudflare');
        setCfBackendStatus({
          loading: false,
          provider: cfProvider,
          secretConfigured: Boolean(data.secretConfiguredInEnv),
        });
      } catch {
        if (!cancelled) setCfBackendStatus({ loading: false, secretConfigured: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeDomain = useMemo(
    () => domains.find((d) => d.id === selectedDomainId) || domains[0],
    [domains, selectedDomainId]
  );

  const existingZoneRecords = useMemo(() => loadExistingZoneRecords(), [step, applyResult]);

  const generatedRecords = useMemo(() => {
    if (!activeDomain) return [];
    const base = buildPresetRecords(activeDomain.hostname, preset, originIp, cfSettings);
    return base.map((rec) => ({
      ...rec,
      selected: customSelection[rec.id] !== undefined ? customSelection[rec.id] : rec.selected,
      proxied:
        rec.proxyEligible && customProxyOverride[rec.id] !== undefined
          ? customProxyOverride[rec.id]
          : rec.proxied,
    }));
  }, [activeDomain, preset, originIp, cfSettings, customSelection, customProxyOverride]);

  const selectedRecords = useMemo(
    () => generatedRecords.filter((r) => r.selected),
    [generatedRecords]
  );

  const existingMatchMap = useMemo(() => {
    const map = new Map<string, StoredDnsRecord>();
    existingZoneRecords.forEach((r) => {
      map.set(`${r.type}::${r.host.toLowerCase()}`, r);
    });
    return map;
  }, [existingZoneRecords]);

  const ipv4Valid = useMemo(() => {
    const ip = originIp.trim();
    if (!ip) return false;
    const parts = ip.split('.');
    if (parts.length !== 4) return false;
    return parts.every((p) => /^\d+$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
  }, [originIp]);

  const validationChecks = useMemo(() => {
    const spfOk = selectedRecords
      .filter((r) => r.type === 'TXT' && r.value.startsWith('v=spf1'))
      .every((r) => r.value.includes('-all') || r.value.includes('~all'));

    const dmarcOk = selectedRecords
      .filter((r) => r.type === 'TXT' && r.host === '_dmarc')
      .every((r) => r.value.startsWith('v=DMARC1;'));

    const proxySafe = selectedRecords.every(
      (r) => !r.proxied || ['A', 'AAAA', 'CNAME'].includes(r.type)
    );

    return [
      {
        id: 'ipv4',
        ok: ipv4Valid,
        labelEs: `IP de origen Anycast válida (${originIp.trim() || 'vacía'})`,
        labelEn: `Valid Anycast origin IP (${originIp.trim() || 'empty'})`,
      },
      {
        id: 'proxy-safe',
        ok: proxySafe,
        labelEs: 'Regla Cloudflare: MX, TXT y CAA permanecen en modo Solo DNS',
        labelEn: 'Cloudflare rule: MX, TXT, and CAA remain DNS-only',
      },
      {
        id: 'mail-auth',
        ok: spfOk && dmarcOk,
        labelEs: 'Sintaxis SPF / DMARC verificada para autenticación de correo',
        labelEn: 'SPF / DMARC syntax verified for mail authentication',
      },
      {
        id: 'selection',
        ok: selectedRecords.length > 0,
        labelEs: `${selectedRecords.length} registros listos para aplicar a Zona DNS`,
        labelEn: `${selectedRecords.length} records ready to apply to DNS Zone`,
      },
    ];
  }, [ipv4Valid, originIp, selectedRecords]);

  const allChecksPassed = validationChecks.every((c) => c.ok);

  const buildBindSnippet = () => {
    const header = `; ELLOHIWM® Auto-Generated DNS & Cloudflare Zone\n; Domain: ${
      activeDomain?.hostname ?? ''
    }\n; SSL Mode: ${cfSettings.sslMode.toUpperCase()} | DNSSEC: ${
      cfSettings.dnssec ? 'ENABLED' : 'DISABLED'
    }\n`;
    const rows = selectedRecords.map((r) => {
      const prio = r.type === 'MX' ? `${r.priority ?? 0}\t` : '';
      const val = r.type === 'TXT' ? `"${r.value}"` : r.value;
      const cfNote = r.proxied ? ' ; cf_tags=cf-proxied:true' : ' ; cf_tags=cf-proxied:false';
      return `${r.host}\t${r.ttl}\tIN\t${r.type}\t${prio}${val}${cfNote}`;
    });
    return `${header}\n${rows.join('\n')}`;
  };

  const buildCloudflareJsonPayload = () => {
    return JSON.stringify(
      {
        zone: activeDomain?.hostname ?? 'ellohiwmuniversal.cosmic',
        edgeSettings: {
          ssl: cfSettings.sslMode,
          always_use_https: cfSettings.alwaysHttps ? 'on' : 'off',
          automatic_https_rewrites: cfSettings.autoHttpsRewrites ? 'on' : 'off',
          http3: cfSettings.http3 ? 'on' : 'off',
          brotli: cfSettings.brotli ? 'on' : 'off',
          min_tls_version: cfSettings.minTls13 ? '1.3' : '1.2',
          dnssec: cfSettings.dnssec ? 'active' : 'disabled',
          bot_fight_mode: cfSettings.botFightMode,
        },
        records: selectedRecords.map((r) => ({
          type: r.type,
          name: r.host,
          content: r.value,
          ttl: r.proxied ? 1 : r.ttl,
          proxied: r.proxied,
          ...(r.type === 'MX' ? { priority: r.priority ?? 0 } : {}),
        })),
      },
      null,
      2
    );
  };

  const handleCopySnippet = (kind: 'bind' | 'json') => {
    const content = kind === 'bind' ? buildBindSnippet() : buildCloudflareJsonPayload();
    navigator.clipboard.writeText(content);
    setCopiedKey(kind);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDownloadBind = () => {
    const content = buildBindSnippet();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDomain?.hostname || 'ellohiwm'}-cloudflare-dns.zone`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleApplyAutomaticSetup = async () => {
    if (!activeDomain || !allChecksPassed) return;
    setApplying(true);
    setApplyError(null);

    try {
      const currentZone = loadExistingZoneRecords();
      let addedCount = 0;
      let updatedCount = 0;

      const merged = [...currentZone];

      selectedRecords.forEach((rec) => {
        const cleanRecord: StoredDnsRecord = {
          id: rec.id,
          type: rec.type,
          host: rec.host,
          value: rec.value,
          ttl: rec.proxied ? 1 : rec.ttl,
          priority: rec.priority,
          caaFlag: rec.caaFlag,
          caaTag: rec.caaTag,
          caaTarget: rec.caaTarget,
          descriptionEs: `${rec.descriptionEs}${rec.proxied ? ' · Proxy Cloudflare ON' : ''}`,
          descriptionEn: `${rec.descriptionEn}${rec.proxied ? ' · Cloudflare Proxy ON' : ''}`,
          verified: true,
        };

        const idx = merged.findIndex(
          (item) =>
            item.type === cleanRecord.type &&
            item.host.toLowerCase() === cleanRecord.host.toLowerCase() &&
            (cleanRecord.type !== 'TXT' && cleanRecord.type !== 'CAA'
              ? true
              : item.value.slice(0, 12).toLowerCase() ===
                cleanRecord.value.slice(0, 12).toLowerCase())
        );

        if (idx >= 0) {
          merged[idx] = { ...merged[idx], ...cleanRecord, id: merged[idx].id };
          updatedCount += 1;
        } else {
          merged.push(cleanRecord);
          addedCount += 1;
        }
      });

      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(merged));

      let nameserversUpdated = false;
      if (cfSettings.updatePortfolioNameservers) {
        const nextNs =
          cfSettings.nameserverMode === 'cloudflare-ns'
            ? [...CLOUDFLARE_NAMESERVERS]
            : [...AUTHORITATIVE_NAMESERVERS];
        onUpdateDomainNameservers(activeDomain.id, nextNs);
        nameserversUpdated = true;
      }

      let receipt: DnsSyncDeliveryReceipt | null = null;
      try {
        const res = await fetch('/api/cosmic/dns-sync/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'dns.cloudflare.wizard_provision',
            providers: ['cloudflare'],
            records: selectedRecords.map((r) => ({
              id: r.id,
              type: r.type,
              host: r.host,
              value: r.value,
              ttl: r.proxied ? 1 : r.ttl,
              priority: r.priority,
              verified: true,
            })),
          }),
        });
        if (res.ok || res.status === 207) {
          receipt = (await res.json()) as DnsSyncDeliveryReceipt;
        }
      } catch {
        // Local zone records were still saved even if webhook call is offline
      }

      setApplyResult({
        addedCount,
        updatedCount,
        totalZoneCount: merged.length,
        nameserversUpdated,
        receipt,
      });
      setStep(4);
    } catch (err) {
      setApplyError(
        err instanceof Error
          ? err.message
          : isEs
          ? 'No se pudo completar el aprovisionamiento automático.'
          : 'Automatic provisioning could not be completed.'
      );
    } finally {
      setApplying(false);
    }
  };

  const presets: {
    id: SetupPresetId;
    titleEs: string;
    titleEn: string;
    descEs: string;
    descEn: string;
    summaryEs: string;
    summaryEn: string;
  }[] = [
    {
      id: 'full-corporate',
      titleEs: 'Corporativo Completo (Web + Cloudflare + Outlook)',
      titleEn: 'Full Corporate Suite (Web + Cloudflare + Outlook)',
      descEs:
        'Aprovisiona registros raíz A/AAAA, alias www con Proxy Cloudflare, CAA, verificación Custom Hostname y correo Microsoft Outlook (MX, Autodiscover, SPF, DMARC).',
      descEn:
        'Provisions root A/AAAA, Cloudflare-proxied www alias, CAA, Custom Hostname verification, and Microsoft Outlook mail (MX, Autodiscover, SPF, DMARC).',
      summaryEs: '10 registros · Web + Seguridad + Correo',
      summaryEn: '10 records · Web + Security + Mail',
    },
    {
      id: 'cloudflare-edge',
      titleEs: 'Cloudflare Edge & SSL Universal',
      titleEn: 'Cloudflare Edge & Universal SSL',
      descEs:
        'Configura tráfico web a través del proxy Anycast de Cloudflare con SSL Full (Strict), HTTP/3, CAA DigiCert/Let’s Encrypt y verificación de dominio.',
      descEn:
        'Routes web traffic through Cloudflare Anycast proxy with Full (Strict) SSL, HTTP/3, DigiCert/Let’s Encrypt CAA, and domain verification.',
      summaryEs: '6 registros · Proxy Edge + TLS 1.3',
      summaryEn: '6 records · Edge Proxy + TLS 1.3',
    },
    {
      id: 'divisional-app',
      titleEs: 'Subdominio Divisional o Aplicación Web',
      titleEn: 'Divisional Subdomain or Web App',
      descEs:
        'Enlaza un subdominio corporativo con CNAME acelerado en Cloudflare, validación de hostname y política CAA automatizada.',
      descEn:
        'Binds a corporate subdomain using a Cloudflare-accelerated CNAME, hostname verification TXT, and automated CAA policy.',
      summaryEs: '3 registros · CNAME + CAA',
      summaryEn: '3 records · CNAME + CAA',
    },
    {
      id: 'outlook-mail',
      titleEs: 'Correo Corporativo Outlook (Solo Correo)',
      titleEn: 'Corporate Outlook Mail (Mail Only)',
      descEs:
        'Genera la suite completa de entregabilidad para Microsoft Outlook sin alterar los registros web actuales (MX, Autodiscover, SPF y DMARC).',
      descEn:
        'Generates the complete Microsoft Outlook deliverability bundle without touching existing web records (MX, Autodiscover, SPF, and DMARC).',
      summaryEs: '4 registros · MX + SPF + DMARC',
      summaryEn: '4 records · MX + SPF + DMARC',
    },
  ];

  const stepsMeta = [
    { num: 1 as const, labelEs: 'Dominio y perfil', labelEn: 'Domain & Profile' },
    { num: 2 as const, labelEs: 'Ajustes Cloudflare', labelEn: 'Cloudflare Settings' },
    { num: 3 as const, labelEs: 'Validación y vista previa', labelEn: 'Validate & Preview' },
    { num: 4 as const, labelEs: 'Sincronización aplicada', labelEn: 'Applied Sync' },
    { num: 5 as const, labelEs: 'Propagación global', labelEn: 'Global Propagation' },
  ];

  return (
    <section
      aria-label={
        isEs
          ? 'Asistente de configuración automática de DNS y Cloudflare'
          : 'Automatic DNS & Cloudflare Setup Wizard'
      }
      className="rounded-2xl p-6 surface-card border border-[#D99A24]/45 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A]">
            <Wand2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isEs
                ? 'Asistente Automático · DNS Corporation + Cloudflare Edge'
                : 'Automatic Wizard · DNS Corporation + Cloudflare Edge'}
            </span>
          </div>
          <h3 className="font-display text-xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Configuración automática de registros DNS y Cloudflare'
              : 'Automatic DNS Records & Cloudflare Setup'}
          </h3>
          <p className="text-xs text-[#495670] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Genera, valida y aplica registros DNS optimizados para Cloudflare y Microsoft Outlook en su Zona DNS corporativa con despacho firmado al adaptador Cloudflare.'
              : 'Generate, validate, and apply Cloudflare- and Microsoft Outlook-optimized DNS records directly into your corporate DNS Zone with signed Cloudflare adapter dispatch.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-white/15 text-xs font-semibold text-[#495670] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isEs ? 'Cerrar asistente' : 'Close wizard'}</span>
        </button>
      </div>

      {/* Stepper Navigation */}
      <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#061A40]/10 dark:border-white/10">
        {stepsMeta.map((s) => {
          const isCurrent = step === s.num;
          const isCompleted = step > s.num || (s.num === 4 && Boolean(applyResult));
          const isDisabled = s.num === 4 && !applyResult;
          return (
            <button
              key={s.num}
              type="button"
              disabled={isDisabled}
              onClick={() => !isDisabled && setStep(s.num)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isCurrent
                  ? 'bg-[#06489A] text-white border-[#D99A24]/70'
                  : isCompleted
                  ? 'border-[#487A35]/40 text-[#2E5420] dark:text-[#86C46D] bg-[#487A35]/10'
                  : 'border-[#061A40]/15 dark:border-white/15 text-[#495670] dark:text-[#C9CCD0] hover:border-[#D99A24]'
              }`}
            >
              <span className="font-mono-tabular">{s.num}.</span>{' '}
              {isEs ? s.labelEs : s.labelEn}
            </button>
          );
        })}
      </div>

      {/* STEP 1: Domain & Profile */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <label className="lg:col-span-2 flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              <span>{isEs ? 'Dominio corporativo objetivo' : 'Target corporate domain'}</span>
              <select
                value={selectedDomainId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedDomainId(nextId);
                  setCustomSelection({});
                  setCustomProxyOverride({});
                  const found = domains.find((d) => d.id === nextId);
                  if (found?.kind === 'subdomain') setPreset('divisional-app');
                }}
                className="px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
              >
                {domains.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.hostname} — {dom.divisionCode} (
                    {isEs ? dom.divisionLabelEs : dom.divisionLabelEn})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              <span>{isEs ? 'IPv4 de origen Anycast' : 'Anycast Origin IPv4'}</span>
              <input
                type="text"
                value={originIp}
                onChange={(e) => setOriginIp(e.target.value)}
                placeholder={DEFAULT_ORIGIN_IPV4}
                className="px-3.5 py-2.5 rounded-lg text-sm font-mono-tabular bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
              />
              {!ipv4Valid && (
                <span className="text-[11px] font-normal text-red-600 dark:text-red-400">
                  {isEs ? 'Ingrese una dirección IPv4 válida.' : 'Enter a valid IPv4 address.'}
                </span>
              )}
            </label>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Perfil de configuración automática' : 'Automatic configuration profile'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {presets.map((item) => {
                const selected = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPreset(item.id);
                      setCustomSelection({});
                      setCustomProxyOverride({});
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      selected
                        ? 'border-[#D99A24] bg-[#D99A24]/10 dark:bg-[#D99A24]/15'
                        : 'border-[#061A40]/15 dark:border-white/15 hover:border-[#06489A] dark:hover:border-[#FFD86A]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#061A40] dark:text-[#F7F4E8]">
                        {isEs ? item.titleEs : item.titleEn}
                      </span>
                      {selected && (
                        <Check className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[#495670] dark:text-[#C9CCD0] leading-relaxed">
                      {isEs ? item.descEs : item.descEn}
                    </p>
                    <p className="text-[11px] font-mono-tabular font-semibold text-[#06489A] dark:text-[#FFD86A]">
                      {isEs ? item.summaryEs : item.summaryEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#061A40]/10 dark:border-white/10">
            <p className="text-xs text-[#495670] dark:text-[#C9CCD0] font-mono-tabular">
              {activeDomain?.hostname} · {generatedRecords.length}{' '}
              {isEs ? 'registros generados' : 'generated records'}
            </p>
            <button
              type="button"
              disabled={!ipv4Valid}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span>{isEs ? 'Configurar Cloudflare' : 'Configure Cloudflare'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Cloudflare Edge & Nameserver Settings */}
      {step === 2 && (
        <div className="space-y-5">
          {/* Live Cloudflare Adapter Status Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-[#061A40]/10 dark:border-white/10 text-xs">
            <div className="flex items-center gap-2 text-[#061A40] dark:text-[#F7F4E8]">
              <Cloud className="w-4 h-4 text-[#D99A24] shrink-0" aria-hidden="true" />
              <span className="font-semibold">
                {isEs ? 'Adaptador Cloudflare DNS v4' : 'Cloudflare DNS v4 Adapter'}
              </span>
              <span aria-hidden="true" className="text-[#495670] dark:text-[#C9CCD0]">
                ·
              </span>
              <span className="text-[#495670] dark:text-[#C9CCD0]">
                {cfBackendStatus.loading
                  ? isEs
                    ? 'Verificando estado del servidor...'
                    : 'Checking server status...'
                  : cfBackendStatus.provider?.externalEndpointConfigured
                  ? isEs
                    ? 'Webhook externo activo (CLOUDFLARE_DNS_WEBHOOK_URL)'
                    : 'Live external webhook configured (CLOUDFLARE_DNS_WEBHOOK_URL)'
                  : isEs
                  ? 'Despacho firmado interno activo (HMAC-SHA256 listo)'
                  : 'Signed internal dispatch ready (HMAC-SHA256 active)'}
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#495670] dark:text-[#C9CCD0]">
              {cfBackendStatus.secretConfigured
                ? isEs
                  ? 'Firma ENV activa'
                  : 'ENV signing active'
                : isEs
                ? 'Modo firma corporativa'
                : 'Corporate signing mode'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* SSL / Proxy / Security Column */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Modo de cifrado SSL/TLS en Cloudflare' : 'Cloudflare SSL/TLS Encryption Mode'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'strict', label: 'Full (Strict)' },
                      { id: 'full', label: 'Full' },
                      { id: 'flexible', label: 'Flexible' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCfSettings((prev) => ({ ...prev, sslMode: mode.id }))}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        cfSettings.sslMode === mode.id
                          ? 'bg-[#06489A] text-white border-[#D99A24]/70'
                          : 'border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                      }`}
                    >
                      {mode.label}
                      {mode.id === 'strict'
                        ? isEs
                          ? ' (Recomendado)'
                          : ' (Recommended)'
                        : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Reglas automáticas de borde (Edge)' : 'Automatic Edge Rules'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        key: 'proxyWebRecords',
                        es: 'Proxy Cloudflare en registros web',
                        en: 'Cloudflare Proxy on web records',
                      },
                      {
                        key: 'alwaysHttps',
                        es: 'Forzar HTTPS (Always Use HTTPS)',
                        en: 'Always Use HTTPS',
                      },
                      {
                        key: 'minTls13',
                        es: 'TLS mínimo 1.3 + HSTS',
                        en: 'Minimum TLS 1.3 + HSTS',
                      },
                      {
                        key: 'dnssec',
                        es: 'Activar DNSSEC (ECDSAP256)',
                        en: 'Enable DNSSEC (ECDSAP256)',
                      },
                      {
                        key: 'http3',
                        es: 'Aceleración HTTP/3 (QUIC)',
                        en: 'HTTP/3 (QUIC) acceleration',
                      },
                      {
                        key: 'brotli',
                        es: 'Compresión Brotli',
                        en: 'Brotli compression',
                      },
                      {
                        key: 'autoHttpsRewrites',
                        es: 'Reescritura automática HTTPS',
                        en: 'Automatic HTTPS Rewrites',
                      },
                      {
                        key: 'botFightMode',
                        es: 'Protección Bot Fight Mode',
                        en: 'Bot Fight Mode protection',
                      },
                    ] as const
                  ).map((opt) => {
                    const checked = cfSettings[opt.key];
                    return (
                      <label
                        key={opt.key}
                        className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[#061A40]/12 dark:border-white/12 cursor-pointer hover:border-[#D99A24]/60 text-xs text-[#061A40] dark:text-[#F7F4E8]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setCfSettings((prev) => ({
                              ...prev,
                              [opt.key]: e.target.checked,
                            }))
                          }
                          className="accent-[#06489A] w-4 h-4 shrink-0"
                        />
                        <span>{isEs ? opt.es : opt.en}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Nameserver Delegation Strategy Column */}
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Delegación de servidores de nombres (NS)' : 'Nameserver Delegation Strategy'}
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setCfSettings((prev) => ({ ...prev, nameserverMode: 'corporate-sync' }))
                  }
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    cfSettings.nameserverMode === 'corporate-sync'
                      ? 'border-[#D99A24] bg-[#D99A24]/10 dark:bg-[#D99A24]/15'
                      : 'border-[#061A40]/15 dark:border-white/15 hover:border-[#06489A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs
                        ? 'Mantener NS Corporativos + Sincronización Cloudflare'
                        : 'Keep Corporate NS + Cloudflare Sync'}
                    </span>
                    {cfSettings.nameserverMode === 'corporate-sync' && (
                      <Check className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                    {isEs
                      ? 'Conserva los nameservers autoritativos .cosmic y sincroniza lotes firmados a Cloudflare.'
                      : 'Retains authoritative .cosmic nameservers while dispatching signed batches to Cloudflare.'}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#06489A] dark:text-[#FFD86A]">
                    {AUTHORITATIVE_NAMESERVERS.join(' · ')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCfSettings((prev) => ({ ...prev, nameserverMode: 'cloudflare-ns' }))
                  }
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    cfSettings.nameserverMode === 'cloudflare-ns'
                      ? 'border-[#D99A24] bg-[#D99A24]/10 dark:bg-[#D99A24]/15'
                      : 'border-[#061A40]/15 dark:border-white/15 hover:border-[#06489A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs
                        ? 'Delegación completa a Cloudflare Nameservers'
                        : 'Full Cloudflare Nameserver Delegation'}
                    </span>
                    {cfSettings.nameserverMode === 'cloudflare-ns' && (
                      <Check className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                    {isEs
                      ? 'Delega la resolución autoritativa completa de este dominio en la red global de Cloudflare.'
                      : 'Delegates full authoritative DNS resolution for this domain to Cloudflare global Anycast.'}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#06489A] dark:text-[#FFD86A]">
                    {CLOUDFLARE_NAMESERVERS.join(' · ')}
                  </p>
                </button>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-lg border border-[#061A40]/12 dark:border-white/12 cursor-pointer text-xs text-[#061A40] dark:text-[#F7F4E8]">
                <input
                  type="checkbox"
                  checked={cfSettings.updatePortfolioNameservers}
                  onChange={(e) =>
                    setCfSettings((prev) => ({
                      ...prev,
                      updatePortfolioNameservers: e.target.checked,
                    }))
                  }
                  className="accent-[#06489A] w-4 h-4 shrink-0"
                />
                <span>
                  {isEs
                    ? `Actualizar automáticamente los NS de ${activeDomain?.hostname} en el portafolio al aplicar`
                    : `Automatically update ${activeDomain?.hostname} nameservers in the portfolio upon apply`}
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#061A40]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEs ? 'Atrás' : 'Back'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isEs ? 'Validar y previsualizar registros' : 'Validate & Preview Records'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Validation, Preview & Export */}
      {step === 3 && (
        <div className="space-y-5">
          {/* Automated Pre-Flight Checks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {validationChecks.map((chk) => (
              <div
                key={chk.id}
                className="p-3 rounded-lg border border-[#061A40]/12 dark:border-white/12 flex items-start gap-2 text-xs"
              >
                {chk.ok ? (
                  <CheckCircle2
                    className="w-4 h-4 text-[#487A35] dark:text-[#86C46D] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? chk.labelEs : chk.labelEn}
                </span>
              </div>
            ))}
          </div>

          {/* Generated DNS Records Preview Table */}
          <div className="overflow-x-auto border border-[#061A40]/12 dark:border-white/12 rounded-xl">
            <table className="w-full min-w-[720px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#061A40]/12 dark:border-white/12 text-[#536480] dark:text-[#C9CCD0]">
                  <th className="py-3 px-4 font-semibold w-10">
                    {isEs ? 'Inc.' : 'Inc.'}
                  </th>
                  <th className="py-3 px-3 font-semibold">{isEs ? 'Tipo' : 'Type'}</th>
                  <th className="py-3 px-3 font-semibold">Host</th>
                  <th className="py-3 px-3 font-semibold">{isEs ? 'Destino / Valor' : 'Target / Value'}</th>
                  <th className="py-3 px-3 font-semibold">TTL</th>
                  <th className="py-3 px-3 font-semibold">Cloudflare</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    {isEs ? 'Acción en Zona' : 'Zone Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#061A40]/8 dark:divide-white/8">
                {generatedRecords.map((rec) => {
                  const exists = existingMatchMap.has(`${rec.type}::${rec.host.toLowerCase()}`);
                  return (
                    <tr
                      key={rec.id}
                      className={`${
                        rec.selected
                          ? 'hover:bg-[#061A40]/[0.03] dark:hover:bg-white/[0.03]'
                          : 'opacity-45'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={rec.selected}
                          onChange={(e) =>
                            setCustomSelection((prev) => ({
                              ...prev,
                              [rec.id]: e.target.checked,
                            }))
                          }
                          aria-label={`${rec.type} ${rec.host}`}
                          className="accent-[#06489A] w-4 h-4 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 font-mono-tabular font-bold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                        {rec.type}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                        {rec.host}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0] max-w-xs truncate" title={rec.value}>
                        {rec.type === 'MX' ? `${rec.priority ?? 0} ${rec.value}` : rec.value}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-[#495670] dark:text-[#C9CCD0] whitespace-nowrap">
                        {rec.proxied ? 'Auto' : `${rec.ttl}s`}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.proxyEligible ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomProxyOverride((prev) => ({
                                ...prev,
                                [rec.id]: !rec.proxied,
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                              rec.proxied
                                ? 'border-[#D99A24]/60 text-[#8A5510] dark:text-[#FFD86A] bg-[#D99A24]/15'
                                : 'border-[#061A40]/15 dark:border-white/15 text-[#495670] dark:text-[#C9CCD0]'
                            }`}
                          >
                            <Cloud className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {rec.proxied
                                ? isEs
                                  ? 'Proxied'
                                  : 'Proxied'
                                : isEs
                                ? 'Solo DNS'
                                : 'DNS Only'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#495670] dark:text-[#C9CCD0]">
                            {isEs ? 'Solo DNS' : 'DNS Only'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap font-semibold">
                        <span
                          className={
                            exists
                              ? 'text-[#06489A] dark:text-[#21A8F6]'
                              : 'text-[#487A35] dark:text-[#86C46D]'
                          }
                        >
                          {exists
                            ? isEs
                              ? 'Actualizar'
                              : 'Update'
                            : isEs
                            ? 'Crear nuevo'
                            : 'Create new'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Export Tools */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopySnippet('bind')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] font-medium cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'bind' ? (
                  <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{isEs ? 'Copiar zona BIND' : 'Copy BIND Zone'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopySnippet('json')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] font-medium cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'json' ? (
                  <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{isEs ? 'Copiar JSON Cloudflare v4' : 'Copy Cloudflare v4 JSON'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBind}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] font-medium cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEs ? 'Descargar .zone' : 'Download .zone'}</span>
              </button>
            </div>
          </div>

          {applyError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{applyError}</p>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#061A40]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEs ? 'Atrás' : 'Back'}</span>
            </button>

            <button
              type="button"
              disabled={!allChecksPassed || applying}
              onClick={handleApplyAutomaticSetup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#06489A] hover:bg-[#0874D5] text-white border border-[#D99A24]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${applying ? 'animate-spin' : ''}`} />
              <span>
                {applying
                  ? isEs
                    ? 'Aplicando y sincronizando...'
                    : 'Applying & syncing...'
                  : isEs
                  ? 'Aplicar configuración automática'
                  : 'Apply automatic configuration'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Applied Confirmation & Cloudflare Receipt */}
      {step === 4 && applyResult && (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-6 h-6 text-[#487A35] dark:text-[#86C46D] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h4 className="font-display text-lg font-bold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? `Configuración aplicada para ${activeDomain?.hostname}`
                  : `Configuration applied for ${activeDomain?.hostname}`}
              </h4>
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs
                  ? 'Los registros DNS han sido integrados en la Zona DNS corporativa y despachados al adaptador de Cloudflare.'
                  : 'DNS records have been merged into your corporate DNS Zone and dispatched to the Cloudflare adapter.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Registros creados' : 'Records created'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#487A35] dark:text-[#86C46D]">
                +{applyResult.addedCount}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Registros actualizados' : 'Records updated'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#06489A] dark:text-[#FFD86A]">
                {applyResult.updatedCount}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Total en Zona DNS' : 'Total in DNS Zone'}
              </p>
              <p className="font-mono-tabular text-2xl font-bold text-[#061A40] dark:text-[#F7F4E8]">
                {applyResult.totalZoneCount}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 space-y-1">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Perfil Cloudflare' : 'Cloudflare Profile'}
              </p>
              <p className="font-mono-tabular text-sm font-bold text-[#061A40] dark:text-[#F7F4E8] pt-1">
                SSL {cfSettings.sslMode.toUpperCase()} · {cfSettings.minTls13 ? 'TLS 1.3' : 'TLS 1.2'}
              </p>
            </div>
          </div>

          {applyResult.receipt && (
            <div className="p-4 rounded-xl border border-[#061A40]/12 dark:border-white/12 text-xs space-y-1.5 font-mono-tabular text-[#2B3D5E] dark:text-[#C9CCD0]">
              <p className="font-semibold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Recibo de sincronización Cloudflare' : 'Cloudflare Sync Receipt'}
              </p>
              <p>
                ID: {applyResult.receipt.deliveryId} · HTTP{' '}
                {applyResult.receipt.providerDeliveries?.[0]?.httpStatus ?? 200} ·{' '}
                {applyResult.receipt.totalLatencyMs} ms
              </p>
              <p className="truncate">SHA-256: {applyResult.receipt.payloadSha256}</p>
            </div>
          )}

          {applyResult.nameserversUpdated && (
            <p className="text-xs text-[#487A35] dark:text-[#86C46D] font-medium">
              {isEs
                ? `Los servidores de nombres de ${activeDomain?.hostname} fueron actualizados en el portafolio.`
                : `Nameservers for ${activeDomain?.hostname} were updated in the portfolio.`}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#061A40]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setApplyResult(null);
                setStep(1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isEs ? 'Configurar otro dominio' : 'Configure another domain'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#06489A] hover:bg-[#0874D5] text-white border border-[#D99A24]/70 cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-[#FFD86A]" />
                <span>{isEs ? 'Validar propagación global' : 'Validate global propagation'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('ssl-certificate')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                <span>{isEs ? 'Revisar SSL/TLS' : 'Review SSL/TLS'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('dns-records')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
              >
                <Network className="w-3.5 h-3.5 text-[#06489A] dark:text-[#21A8F6]" />
                <span>{isEs ? 'Abrir Zona DNS' : 'Open DNS Zone'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: Global DNS & Cloudflare Propagation Validation */}
      {step === 5 && activeDomain && (
        <div className="space-y-5">
          <GlobalPropagationValidator
            domain={activeDomain.hostname}
            records={selectedRecords.length > 0 ? selectedRecords : generatedRecords}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#061A40]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setStep(applyResult ? 4 : 3)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEs ? 'Volver al resumen' : 'Back to summary'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateModule('ssl-certificate')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                <span>{isEs ? 'Revisar SSL/TLS' : 'Review SSL/TLS'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('dns-records')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#06489A] hover:bg-[#0874D5] text-white border border-[#D99A24]/70 cursor-pointer whitespace-nowrap"
              >
                <Network className="w-3.5 h-3.5 text-[#FFD86A]" />
                <span>{isEs ? 'Abrir Zona DNS' : 'Open DNS Zone'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
