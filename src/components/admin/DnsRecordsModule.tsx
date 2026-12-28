import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  Cloud,
  Copy,
  Download,
  Edit3,
  FileCode,
  FileJson,
  GitBranch,
  Globe,
  Lock,
  Mail,
  Network,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Webhook,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { CORPORATE_DIVISIONS } from '../../config/demoData';
import {
  evaluateOutlookDnsSync,
  mergeOutlookRecordsIntoZone,
  OUTLOOK_COSMIC_CONFIG,
} from '../../config/outlookCosmicMail';
import { AUTHORITATIVE_NAMESERVERS } from '../../config/webExtensions';
import { useApp } from '../../context/AppContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';
import { AdvancedCnameTxtPanel } from './AdvancedCnameTxtPanel';
import { CosmicGrowthChart, incrementCosmicQueryTelemetry } from './CosmicGrowthChart';
import { CosmicHealthCheckPanel } from './CosmicHealthCheckPanel';
import { DnsPropagationNotificationsPanel } from './DnsPropagationNotificationsPanel';
import { DnsWebhookLogsTab } from './DnsWebhookLogsTab';
import {
  DnsSyncDeliveryReceipt,
  DnsSyncProviderStatus,
  DnsSyncWebhookConfig,
  DnsSyncWebhookPanel,
} from './DnsSyncWebhookPanel';
import {
  CloudflareCosmicRecord,
  CloudflareCosmicSyncPanel,
} from './CloudflareCosmicSyncPanel';
import { CloudflareRoute53Manager } from './CloudflareRoute53Manager';

export type DnsRecordType =
  | 'A'
  | 'AAAA'
  | 'CNAME'
  | 'TXT'
  | 'MX'
  | 'CAA'
  | 'NS'
  | 'DS'
  | 'SRV';

export type CaaTag = 'issue' | 'issuewild' | 'iodef';
export type SrvProtocol = '_tcp' | '_udp' | '_tls';

export interface DnsRecordItem {
  id: string;
  type: DnsRecordType;
  host: string;
  value: string;
  ttl: number;
  priority?: number;
  weight?: number;
  port?: number;
  srvService?: string;
  srvProto?: SrvProtocol;
  caaFlag?: 0 | 128;
  caaTag?: CaaTag;
  caaTarget?: string;
  descriptionEs: string;
  descriptionEn: string;
  verified: boolean;
  locked?: boolean;
  linkedSubdomainId?: string;
}

interface CosmicSubdomainEntry {
  id: string;
  prefix: string;
  hostname: string;
  divisionCode: string;
  divisionLabelEs: string;
  divisionLabelEn: string;
  recordType: 'CNAME' | 'A' | 'AAAA';
  target: string;
  internalRoute: string;
  status: 'active' | 'staging' | 'forwarding';
  tlsEnforced: boolean;
  dnssecSigned: boolean;
  anycastProxy: boolean;
}

interface ResolverResult {
  resolved: boolean;
  status: string;
  hostname: string;
  divisionCode?: string;
  role?: string;
  targetRoute?: string;
  authority?: string[];
  dnssecAuthenticated?: boolean;
  answers?: { type: string; ttl: number; data: string }[];
  error?: string;
}

type DnsTab =
  | 'records'
  | 'cloudflare-cosmic'
  | 'cf-route53'
  | 'cname-txt'
  | 'caa-srv'
  | 'subdomains'
  | 'health'
  | 'propagation-alerts'
  | 'webhook-sync'
  | 'webhook-logs'
  | 'security'
  | 'analytics';

const APEX_DOMAIN = 'ellohiwmuniversal.cosmic';
const RECORDS_STORAGE_KEY = 'ellohiwmcorporation_dns_zone_v2';
const SUBDOMAINS_STORAGE_KEY = 'ellohiwmcorporation_cosmic_subdomains_v1';
const DNS_SYNC_CONFIG_KEY = 'ellohiwmcorporation_dns_sync_cfg_v1';
const DEFAULT_DNS_SYNC_CONFIG: DnsSyncWebhookConfig = {
  autoSync: true,
  providers: ['cloudflare', 'aws-route53', 'gcp-cloud-dns'],
  customWebhookUrl: '',
};

function loadDnsSyncConfig(): DnsSyncWebhookConfig {
  try {
    const raw = localStorage.getItem(DNS_SYNC_CONFIG_KEY);
    if (!raw) return DEFAULT_DNS_SYNC_CONFIG;
    const parsed = JSON.parse(raw) as Partial<DnsSyncWebhookConfig>;
    return {
      autoSync: typeof parsed.autoSync === 'boolean' ? parsed.autoSync : true,
      providers:
        Array.isArray(parsed.providers) && parsed.providers.length > 0
          ? parsed.providers
          : DEFAULT_DNS_SYNC_CONFIG.providers,
      customWebhookUrl: typeof parsed.customWebhookUrl === 'string' ? parsed.customWebhookUrl : '',
    };
  } catch {
    return DEFAULT_DNS_SYNC_CONFIG;
  }
}
const RECORD_TYPES: DnsRecordType[] = ['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'NS', 'DS', 'SRV'];
const SRV_PROTOCOLS: SrvProtocol[] = ['_tcp', '_udp', '_tls'];
const CAA_TAGS: CaaTag[] = ['issue', 'issuewild', 'iodef'];

type CaIssuerId = 'digicert' | 'letsencrypt' | 'sectigo';
type AcmeValidationMethod = 'any' | 'dns-01' | 'http-01' | 'tls-alpn-01';

interface CaIssuerProfile {
  id: CaIssuerId;
  name: string;
  domain: string;
  accountUriExample: string;
  supportsAccountUri: boolean;
  defaultFlag: 0 | 128;
  recommendedMethods: AcmeValidationMethod[];
  noteEs: string;
  noteEn: string;
}

const CA_ISSUER_PROFILES: CaIssuerProfile[] = [
  {
    id: 'digicert',
    name: 'DigiCert',
    domain: 'digicert.com',
    accountUriExample: 'https://acme.digicert.com/v2/acme/account/EXAMPLE',
    supportsAccountUri: true,
    defaultFlag: 0,
    recommendedMethods: ['dns-01', 'http-01', 'tls-alpn-01'],
    noteEs:
      'Autoridad empresarial para certificados OV/EV y TLS corporativo. Admite issue, issuewild y parámetros validationmethods / accounturi (RFC 8657).',
    noteEn:
      'Enterprise CA for OV/EV and corporate TLS certificates. Supports issue, issuewild, and validationmethods / accounturi parameters (RFC 8657).',
  },
  {
    id: 'letsencrypt',
    name: "Let's Encrypt",
    domain: 'letsencrypt.org',
    accountUriExample: 'https://acme-v02.api.letsencrypt.org/acme/acct/123456789',
    supportsAccountUri: true,
    defaultFlag: 0,
    recommendedMethods: ['dns-01', 'http-01', 'tls-alpn-01'],
    noteEs:
      'Autoridad ACME automatizada. Recomendado fijar validationmethods=dns-01 para emisión de comodines (*.ellohiwmuniversal.cosmic) y accounturi para prevenir emisión no autorizada.',
    noteEn:
      'Automated ACME CA. Recommended to pin validationmethods=dns-01 for wildcard issuance (*.ellohiwmuniversal.cosmic) and accounturi to prevent unauthorized issuance.',
  },
  {
    id: 'sectigo',
    name: 'Sectigo',
    domain: 'sectigo.com',
    accountUriExample: 'https://acme.sectigo.com/v2/DV/account/EXAMPLE',
    supportsAccountUri: true,
    defaultFlag: 0,
    recommendedMethods: ['dns-01', 'http-01'],
    noteEs:
      'Autoridad comercial compatible con certificados DV/OV/EV y Multi-Domain. Verifique que no existan políticas legacy comodoca.com conflictivas.',
    noteEn:
      'Commercial CA supporting DV/OV/EV and Multi-Domain certificates. Verify there are no conflicting legacy comodoca.com policies.',
  },
];

const CORPORATE_CAA_PRESETS: {
  labelEs: string;
  labelEn: string;
  host: string;
  flag: 0 | 128;
  tag: CaaTag;
  target: string;
}[] = [
  {
    labelEs: "Let's Encrypt (issue)",
    labelEn: "Let's Encrypt (issue)",
    host: '@',
    flag: 0,
    tag: 'issue',
    target: 'letsencrypt.org',
  },
  {
    labelEs: 'DigiCert (issue)',
    labelEn: 'DigiCert (issue)',
    host: '@',
    flag: 0,
    tag: 'issue',
    target: 'digicert.com',
  },
  {
    labelEs: 'Sectigo (issue)',
    labelEn: 'Sectigo (issue)',
    host: '@',
    flag: 0,
    tag: 'issue',
    target: 'sectigo.com',
  },
  {
    labelEs: 'Bloquear wildcards (;)',
    labelEn: 'Block wildcards (;)',
    host: '@',
    flag: 0,
    tag: 'issuewild',
    target: ';',
  },
  {
    labelEs: 'Alertas iodef (correo)',
    labelEn: 'iodef alerts (email)',
    host: '@',
    flag: 0,
    tag: 'iodef',
    target: `mailto:direccion@${APEX_DOMAIN}`,
  },
];

const CORPORATE_SRV_PRESETS: {
  label: string;
  service: string;
  proto: SrvProtocol;
  priority: string;
  weight: string;
  port: string;
  target: string;
}[] = [
  {
    label: 'Outlook Autodiscover (443)',
    service: '_autodiscover',
    proto: '_tcp',
    priority: '0',
    weight: '0',
    port: '443',
    target: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
  },
  {
    label: 'Outlook IMAPS (993)',
    service: '_imaps',
    proto: '_tcp',
    priority: '10',
    weight: '1',
    port: '993',
    target: `${OUTLOOK_COSMIC_CONFIG.imapHost}.`,
  },
  {
    label: 'Outlook SMTP TLS (587)',
    service: '_submission',
    proto: '_tcp',
    priority: '10',
    weight: '1',
    port: '587',
    target: `${OUTLOOK_COSMIC_CONFIG.smtpHost}.`,
  },
  {
    label: 'CalDAV TLS (443)',
    service: '_caldavs',
    proto: '_tcp',
    priority: '10',
    weight: '1',
    port: '443',
    target: `www.${APEX_DOMAIN}.`,
  },
  {
    label: 'SIP TLS (5061)',
    service: '_sips',
    proto: '_tcp',
    priority: '10',
    weight: '5',
    port: '5061',
    target: `sip.${APEX_DOMAIN}.`,
  },
  {
    label: 'XMPP Client (5222)',
    service: '_xmpp-client',
    proto: '_tcp',
    priority: '10',
    weight: '5',
    port: '5222',
    target: `chat.${APEX_DOMAIN}.`,
  },
];

const TTL_OPTIONS = [
  { value: 300, labelEs: '300 s (5 min)', labelEn: '300 s (5 min)' },
  { value: 600, labelEs: '600 s (10 min)', labelEn: '600 s (10 min)' },
  { value: 3600, labelEs: '3600 s (1 h)', labelEn: '3600 s (1 h)' },
  { value: 14400, labelEs: '14400 s (4 h)', labelEn: '14400 s (4 h)' },
  { value: 86400, labelEs: '86400 s (24 h)', labelEn: '86400 s (24 h)' },
];

const DEFAULT_SUBDOMAINS: CosmicSubdomainEntry[] = [
  {
    id: 'sub-www',
    prefix: 'www',
    hostname: `www.${APEX_DOMAIN}`,
    divisionCode: 'CORP',
    divisionLabelEs: 'Portal Corporativo Oficial',
    divisionLabelEn: 'Official Corporate Portal',
    recordType: 'CNAME',
    target: `${APEX_DOMAIN}.`,
    internalRoute: '/',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-fashion',
    prefix: 'fashion',
    hostname: `fashion.${APEX_DOMAIN}`,
    divisionCode: 'DIV-LUX',
    divisionLabelEs: 'ELLOHIWM DIVINE MAISON FASHION',
    divisionLabelEn: 'ELLOHIWM DIVINE MAISON FASHION',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/#divisiones',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-tech',
    prefix: 'essencetech',
    hostname: `essencetech.${APEX_DOMAIN}`,
    divisionCode: 'DIV-TECH',
    divisionLabelEs: 'ELLOHIWM EssenceTech',
    divisionLabelEn: 'ELLOHIWM EssenceTech',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/#tecnologia',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-well',
    prefix: 'wellness',
    hostname: `wellness.${APEX_DOMAIN}`,
    divisionCode: 'DIV-WELL',
    divisionLabelEs: 'ELLOHIWM Universal Wellness',
    divisionLabelEn: 'ELLOHIWM Universal Wellness',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/#creaciones',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-hope',
    prefix: 'fundacion',
    hostname: `fundacion.${APEX_DOMAIN}`,
    divisionCode: 'DIV-HOPE',
    divisionLabelEs: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
    divisionLabelEn: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/#consejo',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-studios',
    prefix: 'studios',
    hostname: `studios.${APEX_DOMAIN}`,
    divisionCode: 'DIV-CINE',
    divisionLabelEs: 'ELLOHIWM CELESTIAR STUDIOS',
    divisionLabelEn: 'ELLOHIWM CELESTIAR STUDIOS',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/#divisiones',
    status: 'forwarding',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-mail',
    prefix: 'mail',
    hostname: `mail.${APEX_DOMAIN}`,
    divisionCode: 'CORP',
    divisionLabelEs: 'Servidor de Correo Institucional (Outlook)',
    divisionLabelEn: 'Institutional Mail Exchange (Outlook)',
    recordType: 'A',
    target: '34.149.182.90',
    internalRoute: '/admin/email',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: false,
  },
  {
    id: 'sub-autodiscover',
    prefix: 'autodiscover',
    hostname: `autodiscover.${APEX_DOMAIN}`,
    divisionCode: 'CORP',
    divisionLabelEs: 'Autodiscover Microsoft Outlook',
    divisionLabelEn: 'Microsoft Outlook Autodiscover',
    recordType: 'CNAME',
    target: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
    internalRoute: '/admin/email',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: false,
  },
  {
    id: 'sub-bienesraices',
    prefix: 'bienesraices',
    hostname: `bienesraices.${APEX_DOMAIN}`,
    divisionCode: 'DIV-CONST',
    divisionLabelEs: 'ELLOHIWM BIENES Y RAÍCES',
    divisionLabelEn: 'ELLOHIWM REAL ESTATE & CONSTRUCTION',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/?division=DIV-CONST',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
  {
    id: 'sub-cosmetologia',
    prefix: 'cosmetologia',
    hostname: `cosmetologia.${APEX_DOMAIN}`,
    divisionCode: 'DIV-COSM',
    divisionLabelEs: 'ELLOHIWM LUMIÈRE COSMETOLOGY',
    divisionLabelEn: 'ELLOHIWM LUMIÈRE COSMETOLOGY',
    recordType: 'CNAME',
    target: `www.${APEX_DOMAIN}.`,
    internalRoute: '/?division=DIV-COSM',
    status: 'active',
    tlsEnforced: true,
    dnssecSigned: true,
    anycastProxy: true,
  },
];

const DEFAULT_RECORDS: DnsRecordItem[] = [
  {
    id: 'rec-ns1',
    type: 'NS',
    host: '@',
    value: 'ns1.ellohiwncorporation.cosmic.',
    ttl: 86400,
    descriptionEs: 'Servidor autoritativo primario de la zona ellohiwmuniversal.cosmic.',
    descriptionEn: 'Primary authoritative nameserver for the ellohiwmuniversal.cosmic zone.',
    verified: true,
    locked: true,
  },
  {
    id: 'rec-ns2',
    type: 'NS',
    host: '@',
    value: 'ns2.ellohiwmuniversal.cosmic.',
    ttl: 86400,
    descriptionEs: 'Servidor autoritativo secundario de alta disponibilidad Anycast.',
    descriptionEn: 'Secondary Anycast high-availability authoritative nameserver.',
    verified: true,
    locked: true,
  },
  {
    id: 'rec-a-apex',
    type: 'A',
    host: '@',
    value: '34.149.182.90',
    ttl: 3600,
    descriptionEs: 'Registro raíz IPv4 principal que apunta ellohiwmuniversal.cosmic al nodo global Anycast.',
    descriptionEn: 'Primary apex IPv4 record pointing ellohiwmuniversal.cosmic to the global Anycast edge.',
    verified: true,
  },
  {
    id: 'rec-aaaa-apex',
    type: 'AAAA',
    host: '@',
    value: '2600:1901:0:b2e2::',
    ttl: 3600,
    descriptionEs: 'Registro raíz IPv6 para conectividad de doble pila en redes modernas.',
    descriptionEn: 'Apex IPv6 record enabling dual-stack connectivity across modern networks.',
    verified: true,
  },
  {
    id: 'rec-cname-www',
    type: 'CNAME',
    host: 'www',
    value: `${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Alias www hacia el dominio raíz ellohiwmuniversal.cosmic (sin bucle DNS).',
    descriptionEn: 'www alias pointing cleanly to apex ellohiwmuniversal.cosmic (no DNS loop).',
    verified: true,
    linkedSubdomainId: 'sub-www',
  },
  {
    id: 'rec-div-fashion',
    type: 'CNAME',
    host: 'fashion',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM DIVINE MAISON FASHION.',
    descriptionEn: 'Divisional routing for ELLOHIWM DIVINE MAISON FASHION.',
    verified: true,
    linkedSubdomainId: 'sub-fashion',
  },
  {
    id: 'rec-div-tech',
    type: 'CNAME',
    host: 'essencetech',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM EssenceTech.',
    descriptionEn: 'Divisional routing for ELLOHIWM EssenceTech.',
    verified: true,
    linkedSubdomainId: 'sub-tech',
  },
  {
    id: 'rec-div-well',
    type: 'CNAME',
    host: 'wellness',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM Universal Wellness.',
    descriptionEn: 'Divisional routing for ELLOHIWM Universal Wellness.',
    verified: true,
    linkedSubdomainId: 'sub-well',
  },
  {
    id: 'rec-div-hope',
    type: 'CNAME',
    host: 'fundacion',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para MARGARITA UNIVERSAL HOPE FOUNDATION.',
    descriptionEn: 'Divisional routing for MARGARITA UNIVERSAL HOPE FOUNDATION.',
    verified: true,
    linkedSubdomainId: 'sub-hope',
  },
  {
    id: 'rec-div-studios',
    type: 'CNAME',
    host: 'studios',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM CELESTIAR STUDIOS.',
    descriptionEn: 'Divisional routing for ELLOHIWM CELESTIAR STUDIOS.',
    verified: true,
    linkedSubdomainId: 'sub-studios',
  },
  {
    id: 'rec-div-bienesraices',
    type: 'CNAME',
    host: 'bienesraices',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM BIENES Y RAÍCES.',
    descriptionEn: 'Divisional routing for ELLOHIWM REAL ESTATE & CONSTRUCTION.',
    verified: true,
    linkedSubdomainId: 'sub-bienesraices',
  },
  {
    id: 'rec-div-cosmetologia',
    type: 'CNAME',
    host: 'cosmetologia',
    value: `www.${APEX_DOMAIN}.`,
    ttl: 3600,
    descriptionEs: 'Enrutamiento divisional para ELLOHIWM LUMIÈRE COSMETOLOGY.',
    descriptionEn: 'Divisional routing for ELLOHIWM LUMIÈRE COSMETOLOGY.',
    verified: true,
    linkedSubdomainId: 'sub-cosmetologia',
  },
  {
    id: 'rec-a-mail',
    type: 'A',
    host: 'mail',
    value: '34.149.182.90',
    ttl: 3600,
    descriptionEs: 'Dirección IPv4 dedicada al servidor de correo @ellohiwmuniversal.cosmic.',
    descriptionEn: 'IPv4 address dedicated to the @ellohiwmuniversal.cosmic mail exchange.',
    verified: true,
    linkedSubdomainId: 'sub-mail',
  },
  {
    id: 'rec-mx-outlook',
    type: 'MX',
    host: '@',
    value: OUTLOOK_COSMIC_CONFIG.mxPrimaryHost,
    priority: 0,
    ttl: 3600,
    descriptionEs: 'Intercambio principal Microsoft Outlook (Exchange Online Protection) para @ellohiwmuniversal.cosmic.',
    descriptionEn: 'Primary Microsoft Outlook (Exchange Online Protection) MX for @ellohiwmuniversal.cosmic.',
    verified: true,
  },
  {
    id: 'rec-mx',
    type: 'MX',
    host: '@',
    value: `mail.${APEX_DOMAIN}.`,
    priority: 20,
    ttl: 3600,
    descriptionEs: 'Servidor de correo secundario y respaldo corporativo @ellohiwmuniversal.cosmic.',
    descriptionEn: 'Secondary corporate mail relay for @ellohiwmuniversal.cosmic.',
    verified: true,
  },
  {
    id: 'rec-cname-autodiscover',
    type: 'CNAME',
    host: 'autodiscover',
    value: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
    ttl: 3600,
    descriptionEs: 'CNAME Autodiscover de Microsoft Outlook para detección automática de cuentas .cosmic.',
    descriptionEn: 'Microsoft Outlook Autodiscover CNAME for zero-touch .cosmic account setup.',
    verified: true,
    linkedSubdomainId: 'sub-autodiscover',
  },
  {
    id: 'rec-cname-dkim1',
    type: 'CNAME',
    host: OUTLOOK_COSMIC_CONFIG.dkimSelector1Host,
    value: OUTLOOK_COSMIC_CONFIG.dkimSelector1Target,
    ttl: 3600,
    descriptionEs: 'Selector DKIM 1 de firma criptográfica para correo en Microsoft Outlook.',
    descriptionEn: 'DKIM Selector 1 cryptographic signing CNAME for Microsoft Outlook.',
    verified: true,
  },
  {
    id: 'rec-cname-dkim2',
    type: 'CNAME',
    host: OUTLOOK_COSMIC_CONFIG.dkimSelector2Host,
    value: OUTLOOK_COSMIC_CONFIG.dkimSelector2Target,
    ttl: 3600,
    descriptionEs: 'Selector DKIM 2 de rotación para correo corporativo en Microsoft Outlook.',
    descriptionEn: 'DKIM Selector 2 rotation CNAME for corporate email in Microsoft Outlook.',
    verified: true,
  },
  {
    id: 'rec-txt-spf',
    type: 'TXT',
    host: '@',
    value: OUTLOOK_COSMIC_CONFIG.spfIncludeValue,
    ttl: 3600,
    descriptionEs: 'Registro SPF autorizando Microsoft Outlook / Exchange Online y servidores corporativos.',
    descriptionEn: 'SPF record authorizing Microsoft Outlook / Exchange Online and corporate mail servers.',
    verified: true,
  },
  {
    id: 'rec-txt-dmarc',
    type: 'TXT',
    host: '_dmarc',
    value: `v=DMARC1; p=quarantine; rua=mailto:direccion@${APEX_DOMAIN}`,
    ttl: 3600,
    descriptionEs: 'Política DMARC de protección y auditoría para el correo institucional.',
    descriptionEn: 'DMARC enforcement and reporting policy for institutional mail.',
    verified: true,
  },
  {
    id: 'rec-txt-verify',
    type: 'TXT',
    host: '@',
    value: 'google-site-verification=ellohiwm_cosmic_auth_verification_token_7791',
    ttl: 86400,
    descriptionEs: 'Verificación de propiedad corporativa para servicios en la nube y OAuth.',
    descriptionEn: 'Corporate ownership verification for cloud hosting and OAuth services.',
    verified: true,
  },
  {
    id: 'rec-txt-acme',
    type: 'TXT',
    host: '_acme-challenge',
    value: 'sha256:K9v2Lp8Xz4mR7wQ3tY1nF6bH5jD9sA2cX4vB8nM3kL1p',
    ttl: 300,
    descriptionEs: 'Reto de validación ACME DNS-01 para emisión y renovación SSL TLS 1.3.',
    descriptionEn: 'ACME DNS-01 challenge validation for TLS 1.3 SSL issuance and renewal.',
    verified: true,
  },
  {
    id: 'rec-ds',
    type: 'DS',
    host: '@',
    value: '41827 13 2 7E94C21D5B8A30F1E6C4D2A9B7F5013892C4E6A1F8B3D2C5E7A9012468BDF135',
    ttl: 86400,
    descriptionEs: 'Firma criptográfica DNSSEC (ECDSAP256SHA256) de delegación de zona .cosmic.',
    descriptionEn: 'DNSSEC cryptographic delegation signer (ECDSAP256SHA256) for the .cosmic zone.',
    verified: true,
    locked: true,
  },
  {
    id: 'rec-caa',
    type: 'CAA',
    host: '@',
    value: '0 issue "letsencrypt.org"',
    caaFlag: 0,
    caaTag: 'issue',
    caaTarget: 'letsencrypt.org',
    ttl: 86400,
    descriptionEs: 'Autoridad de certificación autorizada (CAA) para certificados estándar.',
    descriptionEn: 'Authorized Certificate Authority (CAA) restriction for standard certificates.',
    verified: true,
  },
  {
    id: 'rec-caa-wild',
    type: 'CAA',
    host: '@',
    value: '0 issuewild "letsencrypt.org"',
    caaFlag: 0,
    caaTag: 'issuewild',
    caaTarget: 'letsencrypt.org',
    ttl: 86400,
    descriptionEs: 'Autoriza emisión de certificados comodín (*.ellohiwmuniversal.cosmic).',
    descriptionEn: 'Authorizes wildcard certificate issuance (*.ellohiwmuniversal.cosmic).',
    verified: true,
  },
  {
    id: 'rec-caa-iodef',
    type: 'CAA',
    host: '@',
    value: `0 iodef "mailto:direccion@${APEX_DOMAIN}"`,
    caaFlag: 0,
    caaTag: 'iodef',
    caaTarget: `mailto:direccion@${APEX_DOMAIN}`,
    ttl: 86400,
    descriptionEs: 'Canal oficial de notificación de incidentes de emisión SSL (RFC 8659).',
    descriptionEn: 'Official SSL issuance incident reporting channel (RFC 8659).',
    verified: true,
  },
  {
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
    descriptionEs: 'Descubrimiento automático HTTPS (443) para clientes Microsoft Outlook.',
    descriptionEn: 'Automatic HTTPS (443) discovery for Microsoft Outlook desktop and mobile clients.',
    verified: true,
  },
  {
    id: 'rec-srv-imaps',
    type: 'SRV',
    host: '_imaps._tcp',
    value: `${OUTLOOK_COSMIC_CONFIG.imapHost}.`,
    srvService: '_imaps',
    srvProto: '_tcp',
    priority: 10,
    weight: 1,
    port: 993,
    ttl: 3600,
    descriptionEs: 'Servicio corporativo IMAPS cifrado asociado a Microsoft Outlook para @ellohiwmuniversal.cosmic.',
    descriptionEn: 'Encrypted corporate IMAPS service linked to Microsoft Outlook for @ellohiwmuniversal.cosmic.',
    verified: true,
  },
  {
    id: 'rec-srv-submission',
    type: 'SRV',
    host: '_submission._tcp',
    value: `${OUTLOOK_COSMIC_CONFIG.smtpHost}.`,
    srvService: '_submission',
    srvProto: '_tcp',
    priority: 10,
    weight: 1,
    port: 587,
    ttl: 3600,
    descriptionEs: 'Envío de correo autenticado SMTP Submission (TLS) en Microsoft Outlook.',
    descriptionEn: 'Authenticated Microsoft Outlook SMTP Submission (TLS) outbound mail.',
    verified: true,
  },
  {
    id: 'rec-srv-caldavs',
    type: 'SRV',
    host: '_caldavs._tcp',
    value: `www.${APEX_DOMAIN}.`,
    srvService: '_caldavs',
    srvProto: '_tcp',
    priority: 10,
    weight: 1,
    port: 443,
    ttl: 3600,
    descriptionEs: 'Descubrimiento automático de calendarios corporativos CalDAV sobre TLS.',
    descriptionEn: 'Automatic discovery for corporate CalDAV calendars over TLS.',
    verified: true,
  },
  {
    id: 'rec-srv-carddavs',
    type: 'SRV',
    host: '_carddavs._tcp',
    value: `www.${APEX_DOMAIN}.`,
    srvService: '_carddavs',
    srvProto: '_tcp',
    priority: 10,
    weight: 1,
    port: 443,
    ttl: 3600,
    descriptionEs: 'Descubrimiento automático de libreta de contactos CardDAV sobre TLS.',
    descriptionEn: 'Automatic discovery for corporate CardDAV contacts over TLS.',
    verified: true,
  },
];

function formatTtl(ttl: number): string {
  if (ttl >= 86400 && ttl % 86400 === 0) return `${ttl} (${ttl / 86400}d)`;
  if (ttl >= 3600 && ttl % 3600 === 0) return `${ttl} (${ttl / 3600}h)`;
  if (ttl >= 60 && ttl % 60 === 0) return `${ttl} (${ttl / 60}m)`;
  return `${ttl}s`;
}

function formatRecordDisplayValue(rec: DnsRecordItem): string {
  if (rec.type === 'SRV') {
    return `${rec.priority ?? 10} ${rec.weight ?? 1} ${rec.port ?? 443} ${rec.value}`;
  }
  if (rec.type === 'MX') {
    return `${rec.priority ?? 10} ${rec.value}`;
  }
  return rec.value;
}

function parseCaaString(raw: string): { flag: 0 | 128; tag: CaaTag; target: string } | null {
  const m = raw.trim().match(/^(0|128)\s+(issue|issuewild|iodef)\s+"?([^"]*)"?$/i);
  if (!m) return null;
  const flag = Number(m[1]) === 128 ? 128 : 0;
  const tag = m[2].toLowerCase() as CaaTag;
  const target = m[3].trim();
  return { flag, tag, target };
}

function parseCaaIssuerValue(rawTarget: string): {
  domain: string;
  validationMethods: string[];
  accountUri: string | null;
} {
  const cleaned = rawTarget.trim().replace(/^"|"$/g, '');
  if (cleaned === ';') {
    return { domain: ';', validationMethods: [], accountUri: null };
  }
  const parts = cleaned.split(';').map((p) => p.trim()).filter(Boolean);
  const domain = (parts[0] || '').toLowerCase();
  let validationMethods: string[] = [];
  let accountUri: string | null = null;
  for (let i = 1; i < parts.length; i += 1) {
    const eqIdx = parts[i].indexOf('=');
    if (eqIdx === -1) continue;
    const key = parts[i].slice(0, eqIdx).trim().toLowerCase();
    const val = parts[i].slice(eqIdx + 1).trim();
    if (key === 'validationmethods' && val) {
      validationMethods = val.split(',').map((m) => m.trim().toLowerCase()).filter(Boolean);
    } else if (key === 'accounturi' && val) {
      accountUri = val;
    }
  }
  return { domain, validationMethods, accountUri };
}

export function loadDnsRecords(): DnsRecordItem[] {
  return loadRecords();
}

function loadRecords(): DnsRecordItem[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDS;
    const parsed = JSON.parse(raw) as DnsRecordItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_RECORDS;
    const existingIds = new Set(parsed.map((r) => r.id));
    const additions = DEFAULT_RECORDS.filter(
      (def) => (def.type === 'CAA' || def.type === 'SRV') && !existingIds.has(def.id)
    );
    return [...parsed, ...additions];
  } catch {
    return DEFAULT_RECORDS;
  }
}

function loadSubdomains(): CosmicSubdomainEntry[] {
  try {
    const raw = localStorage.getItem(SUBDOMAINS_STORAGE_KEY);
    if (!raw) return DEFAULT_SUBDOMAINS;
    const parsed = JSON.parse(raw) as CosmicSubdomainEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SUBDOMAINS;
    return parsed.filter(
      (s) => s.prefix !== 'kai' && s.hostname.endsWith('.cosmic')
    );
  } catch {
    return DEFAULT_SUBDOMAINS;
  }
}

function isValidIpv4(value: string): boolean {
  return /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(
    value.trim()
  );
}

export const DnsRecordsModule: React.FC<{ initialTab?: DnsTab }> = ({
  initialTab = 'records',
}) => {
  const { language } = useApp();
  const { updateState: updateUnifiedPlatform } = useUnifiedPlatform();
  const isEs = language === 'es';

  const [tab, setTab] = useState<DnsTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [records, setRecords] = useState<DnsRecordItem[]>(() => loadRecords());
  const [subdomains, setSubdomains] = useState<CosmicSubdomainEntry[]>(() => loadSubdomains());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [checking, setChecking] = useState<boolean>(false);
  const [propagationStatus, setPropagationStatus] = useState<Record<string, boolean>>({
    ns1: true,
    ns2: true,
    anycastEu: true,
    anycastAp: true,
  });

  // Real-time cloud webhook sync state
  const [syncConfig, setSyncConfig] = useState<DnsSyncWebhookConfig>(() => loadDnsSyncConfig());
  const [syncProviderStatuses, setSyncProviderStatuses] = useState<DnsSyncProviderStatus[]>([]);
  const [syncSecretConfigured, setSyncSecretConfigured] = useState(false);
  const [syncDeliveries, setSyncDeliveries] = useState<DnsSyncDeliveryReceipt[]>([]);
  const [syncingWebhook, setSyncingWebhook] = useState(false);
  const [syncWebhookError, setSyncWebhookError] = useState<string | null>(null);
  const recordsMountedRef = useRef(false);
  const lastSyncedSnapshotRef = useRef<string>('');
  const pendingSyncEventRef = useRef<string>('dns.zone.updated');

  // Records filters & editor form
  const [recordSearch, setRecordSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | DnsRecordType>('ALL');
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [recType, setRecType] = useState<DnsRecordType>('CNAME');
  const [recHost, setRecHost] = useState('');
  const [recValue, setRecValue] = useState('');
  const [recTtl, setRecTtl] = useState<number>(3600);
  const [recPriority, setRecPriority] = useState<string>('10');
  const [recWeight, setRecWeight] = useState<string>('1');
  const [recPort, setRecPort] = useState<string>('443');
  const [recSrvService, setRecSrvService] = useState<string>('_imaps');
  const [recSrvProto, setRecSrvProto] = useState<SrvProtocol>('_tcp');
  const [recCaaFlag, setRecCaaFlag] = useState<0 | 128>(0);
  const [recCaaTag, setRecCaaTag] = useState<CaaTag>('issue');
  const [recCaaTarget, setRecCaaTarget] = useState<string>('letsencrypt.org');
  const [recDesc, setRecDesc] = useState('');
  const [recError, setRecError] = useState<string | null>(null);

  // Quick CAA / SRV builders inside dedicated tab
  const [caaHostInput, setCaaHostInput] = useState('@');
  const [caaFlagInput, setCaaFlagInput] = useState<0 | 128>(0);
  const [caaTagInput, setCaaTagInput] = useState<CaaTag>('issue');
  const [caaTargetInput, setCaaTargetInput] = useState('digicert.com');
  const [caaError, setCaaError] = useState<string | null>(null);

  // Interactive per-CA CAA validation form (DigiCert / Let's Encrypt / Sectigo)
  const [valCaId, setValCaId] = useState<CaIssuerId>('digicert');
  const [valHost, setValHost] = useState<string>('@');
  const [valCertType, setValCertType] = useState<'issue' | 'issuewild'>('issue');
  const [valMethod, setValMethod] = useState<AcmeValidationMethod>('dns-01');
  const [valAccountUri, setValAccountUri] = useState<string>('');
  const [valFlag, setValFlag] = useState<0 | 128>(0);
  const [valRequireIodef, setValRequireIodef] = useState<boolean>(true);
  const [valStrictWildcard, setValStrictWildcard] = useState<boolean>(true);
  const [valFeedback, setValFeedback] = useState<string | null>(null);
  const [valHasRun, setValHasRun] = useState<boolean>(false);

  const [srvServiceInput, setSrvServiceInput] = useState('_imaps');
  const [srvProtoInput, setSrvProtoInput] = useState<SrvProtocol>('_tcp');
  const [srvPriorityInput, setSrvPriorityInput] = useState('10');
  const [srvWeightInput, setSrvWeightInput] = useState('1');
  const [srvPortInput, setSrvPortInput] = useState('993');
  const [srvTargetInput, setSrvTargetInput] = useState(`mail.${APEX_DOMAIN}.`);
  const [srvError, setSrvError] = useState<string | null>(null);

  // Subdomain creation form
  const [subPrefix, setSubPrefix] = useState('');
  const [subDivision, setSubDivision] = useState('CORP');
  const [subType, setSubType] = useState<'CNAME' | 'A' | 'AAAA'>('CNAME');
  const [subTarget, setSubTarget] = useState(`www.${APEX_DOMAIN}.`);
  const [subRoute, setSubRoute] = useState('/#divisiones');
  const [subStatus, setSubStatus] = useState<CosmicSubdomainEntry['status']>('active');
  const [subError, setSubError] = useState<string | null>(null);

  // Internal resolver test
  const [resolveHost, setResolveHost] = useState(`www.${APEX_DOMAIN}`);
  const [resolving, setResolving] = useState(false);
  const [resolveResult, setResolveResult] = useState<ResolverResult | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DNS_SYNC_CONFIG_KEY, JSON.stringify(syncConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [syncConfig]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/cosmic/dns-sync/status');
        if (!res.ok) return;
        const data = (await res.json()) as {
          providers?: DnsSyncProviderStatus[];
          secretConfiguredInEnv?: boolean;
          recentDeliveries?: DnsSyncDeliveryReceipt[];
        };
        if (cancelled) return;
        if (Array.isArray(data.providers)) setSyncProviderStatuses(data.providers);
        setSyncSecretConfigured(Boolean(data.secretConfiguredInEnv));
        if (Array.isArray(data.recentDeliveries)) setSyncDeliveries(data.recentDeliveries);
      } catch {
        // Ignore offline status check failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerDnsWebhookSync = useCallback(
    async (
      eventType: string,
      targetRecords: DnsRecordItem[],
      overrideProviders?: typeof syncConfig.providers
    ) => {
      if (targetRecords.length === 0) return;
      const providersToUse =
        overrideProviders && overrideProviders.length > 0
          ? overrideProviders
          : syncConfig.providers;
      setSyncingWebhook(true);
      setSyncWebhookError(null);
      try {
        const response = await fetch('/api/cosmic/dns-sync/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType,
            providers: providersToUse,
            customWebhookUrl: providersToUse.includes('custom-webhook')
              ? syncConfig.customWebhookUrl.trim()
              : undefined,
            records: targetRecords.map((r) => ({
              id: r.id,
              type: r.type,
              host: r.host,
              value: r.value,
              ttl: r.ttl,
              priority: r.priority,
              weight: r.weight,
              port: r.port,
              verified: r.verified,
            })),
          }),
        });
        const data = (await response.json()) as DnsSyncDeliveryReceipt & {
          error?: string;
          recentDeliveries?: DnsSyncDeliveryReceipt[];
        };
        if (!response.ok && response.status !== 207) {
          throw new Error(data.error || `HTTP_${response.status}`);
        }
        if (Array.isArray(data.recentDeliveries)) {
          setSyncDeliveries(data.recentDeliveries);
        } else {
          setSyncDeliveries((prev) => [data, ...prev].slice(0, 40));
        }

        const stamp = `${new Date().toISOString().slice(0, 10)} ${new Date().toTimeString().slice(0, 5)}`;
        updateUnifiedPlatform((prev) => ({
          ...prev,
          webhookEvents: [
            {
              id: data.deliveryId,
              type: eventType,
              provider: 'ellohiwmcorporation_web',
              summary: `DNS .cosmic sync (${data.recordCount} reg. · ${syncConfig.providers.join(', ')})`,
              httpStatus: data.ok ? 200 : 207,
              createdAt: stamp,
              payload: {
                deliveryId: data.deliveryId,
                zone: data.zone,
                recordCount: data.recordCount,
                payloadSha256: data.payloadSha256,
                providers: data.providerDeliveries?.map((d) => ({
                  provider: d.provider,
                  mode: d.mode,
                  httpStatus: d.httpStatus,
                })),
              },
            },
            ...prev.webhookEvents.slice(0, 39),
          ],
        }));

        if (!data.ok) {
          const failedDetail = data.providerDeliveries?.find((p) => !p.ok);
          if (failedDetail) {
            setSyncWebhookError(isEs ? failedDetail.detailEs : failedDetail.detailEn);
          }
        }
      } catch (err) {
        setSyncWebhookError(
          err instanceof Error
            ? err.message
            : isEs
              ? 'Error al enviar webhook de sincronización DNS.'
              : 'Failed to dispatch DNS sync webhook.'
        );
      } finally {
        setSyncingWebhook(false);
        pendingSyncEventRef.current = 'dns.zone.updated';
      }
    },
    [syncConfig, updateUnifiedPlatform, isEs]
  );

  useEffect(() => {
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }

    const serialized = JSON.stringify(records);
    if (!recordsMountedRef.current) {
      recordsMountedRef.current = true;
      lastSyncedSnapshotRef.current = serialized;
      return;
    }

    if (serialized !== lastSyncedSnapshotRef.current) {
      lastSyncedSnapshotRef.current = serialized;
      if (syncConfig.autoSync) {
        void triggerDnsWebhookSync(pendingSyncEventRef.current, records);
      }
    }
  }, [records, syncConfig.autoSync, triggerDnsWebhookSync]);

  useEffect(() => {
    try {
      localStorage.setItem(SUBDOMAINS_STORAGE_KEY, JSON.stringify(subdomains));
    } catch {
      // Ignore storage quota errors
    }
  }, [subdomains]);

  const filteredRecords = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    return records.filter((rec) => {
      if (typeFilter !== 'ALL' && rec.type !== typeFilter) return false;
      if (!q) return true;
      return (
        rec.host.toLowerCase().includes(q) ||
        rec.value.toLowerCase().includes(q) ||
        rec.type.toLowerCase().includes(q) ||
        rec.descriptionEs.toLowerCase().includes(q) ||
        rec.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [records, recordSearch, typeFilter]);

  const mailAuthSummary = useMemo(() => {
    const hasSpf = records.some((r) => r.type === 'TXT' && r.value.toLowerCase().includes('v=spf1'));
    const hasDmarc = records.some(
      (r) => r.type === 'TXT' && r.host.toLowerCase().startsWith('_dmarc')
    );
    const hasMx = records.some((r) => r.type === 'MX');
    const hasCaa = records.some((r) => r.type === 'CAA');
    const hasCaaWild = records.some(
      (r) => r.type === 'CAA' && (r.caaTag === 'issuewild' || r.value.includes('issuewild'))
    );
    const hasIodef = records.some(
      (r) => r.type === 'CAA' && (r.caaTag === 'iodef' || r.value.includes('iodef'))
    );
    const srvCount = records.filter((r) => r.type === 'SRV').length;
    const caaCount = records.filter((r) => r.type === 'CAA').length;
    const hasDs = records.some((r) => r.type === 'DS');
    return { hasSpf, hasDmarc, hasMx, hasCaa, hasCaaWild, hasIodef, hasDs, srvCount, caaCount };
  }, [records]);

  const caaRecords = useMemo(() => records.filter((r) => r.type === 'CAA'), [records]);
  const srvRecords = useMemo(() => records.filter((r) => r.type === 'SRV'), [records]);

  const recordTypeCounts = useMemo(() => {
    const counts: Record<DnsRecordType, number> = {
      A: 0,
      AAAA: 0,
      CNAME: 0,
      TXT: 0,
      MX: 0,
      CAA: 0,
      NS: 0,
      DS: 0,
      SRV: 0,
    };
    for (const r of records) {
      counts[r.type] = (counts[r.type] ?? 0) + 1;
    }
    return counts;
  }, [records]);

  const chartCounts = useMemo(() => {
    const core =
      recordTypeCounts.A +
      recordTypeCounts.AAAA +
      recordTypeCounts.CNAME +
      recordTypeCounts.NS +
      recordTypeCounts.DS;
    const mailTxt = recordTypeCounts.TXT + recordTypeCounts.MX;
    const policy = recordTypeCounts.CAA + recordTypeCounts.SRV;
    return { core, mailTxt, policy };
  }, [recordTypeCounts]);

  const outlookSyncStatus = useMemo(() => evaluateOutlookDnsSync(records), [records]);

  const activeCaProfile = useMemo(
    () => CA_ISSUER_PROFILES.find((p) => p.id === valCaId) ?? CA_ISSUER_PROFILES[0],
    [valCaId]
  );

  const caValidationResult = useMemo(() => {
    const cleanHostInput = valHost.trim().toLowerCase().replace(new RegExp(`\\.?${APEX_DOMAIN.replace('.', '\\.')}\\.?$`), '').replace(/^\*\./, '') || '@';
    const hostChain: string[] = [];
    if (cleanHostInput !== '@') {
      const labels = cleanHostInput.split('.').filter(Boolean);
      for (let i = 0; i < labels.length; i += 1) {
        hostChain.push(labels.slice(i).join('.'));
      }
    }
    hostChain.push('@');

    const activeCaa = caaRecords.filter((r) => r.verified);
    const parsedEntries = activeCaa.map((rec) => {
      const parsed = parseCaaString(rec.value);
      const flag = rec.caaFlag ?? parsed?.flag ?? 0;
      const tag = rec.caaTag ?? parsed?.tag ?? 'issue';
      const target = (rec.caaTarget ?? parsed?.target ?? rec.value).trim();
      const issuerInfo = tag === 'iodef' ? null : parseCaaIssuerValue(target);
      return { rec, flag, tag, target, issuerInfo };
    });

    // RFC 8659 §3 tree climbing: find nearest host containing any CAA record
    let effectiveHost: string | null = null;
    let relevantEntries = parsedEntries;
    for (const candidate of hostChain) {
      const hits = parsedEntries.filter((e) => (e.rec.host.trim().toLowerCase() || '@') === candidate);
      if (hits.length > 0) {
        effectiveHost = candidate;
        relevantEntries = hits;
        break;
      }
    }
    if (!effectiveHost) {
      relevantEntries = [];
    }

    const accountUriTrimmed = valAccountUri.trim();
    const accountUriValid = !accountUriTrimmed || /^https:\/\/[^\s]+$/i.test(accountUriTrimmed);

    const tagCandidates = relevantEntries.filter((e) => e.tag === valCertType);
    const fallbackIssueCandidates =
      valCertType === 'issuewild' && !valStrictWildcard && tagCandidates.length === 0
        ? relevantEntries.filter((e) => e.tag === 'issue')
        : [];
    const effectiveIssuerSet = tagCandidates.length > 0 ? tagCandidates : fallbackIssueCandidates;

    const explicitDeny = effectiveIssuerSet.some((e) => e.issuerInfo?.domain === ';');
    const matchingDomainEntries = effectiveIssuerSet.filter(
      (e) => e.issuerInfo?.domain === activeCaProfile.domain
    );
    const legacySectigoMatch =
      activeCaProfile.id === 'sectigo' &&
      effectiveIssuerSet.some((e) => e.issuerInfo?.domain === 'comodoca.com');

    const methodCompatible =
      valMethod === 'any' ||
      matchingDomainEntries.length === 0 ||
      matchingDomainEntries.some(
        (e) =>
          !e.issuerInfo ||
          e.issuerInfo.validationMethods.length === 0 ||
          e.issuerInfo.validationMethods.includes(valMethod)
      );

    const accountCompatible =
      !accountUriTrimmed ||
      (accountUriValid &&
        (matchingDomainEntries.length === 0 ||
          matchingDomainEntries.some(
            (e) =>
              !e.issuerInfo?.accountUri ||
              e.issuerInfo.accountUri.toLowerCase() === accountUriTrimmed.toLowerCase()
          )));

    const iodefEntries = parsedEntries.filter((e) => e.tag === 'iodef');
    const hasIodefPolicy = iodefEntries.length > 0;
    const criticalCount = relevantEntries.filter((e) => e.flag === 128).length;

    const isAuthorized =
      relevantEntries.length === 0 ||
      (matchingDomainEntries.length > 0 && methodCompatible && accountCompatible);

    const isExplicitlyAllowed =
      matchingDomainEntries.length > 0 && methodCompatible && accountCompatible;

    const paramParts: string[] = [];
    if (valMethod !== 'any') paramParts.push(`validationmethods=${valMethod}`);
    if (accountUriTrimmed && accountUriValid) paramParts.push(`accounturi=${accountUriTrimmed}`);
    const canonicalTarget =
      paramParts.length > 0
        ? `${activeCaProfile.domain}; ${paramParts.join('; ')}`
        : activeCaProfile.domain;
    const canonicalValue = `${valFlag} ${valCertType} "${canonicalTarget}"`;

    const checks: { id: string; labelEs: string; labelEn: string; status: 'pass' | 'warn' | 'fail'; detailEs: string; detailEn: string }[] = [
      {
        id: 'tree',
        labelEs: 'Resolución jerárquica RFC 8659',
        labelEn: 'RFC 8659 tree-climbing lookup',
        status: effectiveHost ? 'pass' : 'warn',
        detailEs: effectiveHost
          ? `Política efectiva heredada desde host "${effectiveHost === '@' ? APEX_DOMAIN : `${effectiveHost}.${APEX_DOMAIN}`}".`
          : `Sin registros CAA activos en la cadena (${hostChain.join(' → ')}): cualquier CA puede emitir.`,
        detailEn: effectiveHost
          ? `Effective policy inherited from host "${effectiveHost === '@' ? APEX_DOMAIN : `${effectiveHost}.${APEX_DOMAIN}`}".`
          : `No active CAA records in lookup chain (${hostChain.join(' → ')}): any CA may issue.`,
      },
      {
        id: 'issuer',
        labelEs: `Autorización ${activeCaProfile.name} (${valCertType})`,
        labelEn: `${activeCaProfile.name} authorization (${valCertType})`,
        status: isExplicitlyAllowed
          ? 'pass'
          : relevantEntries.length === 0
            ? 'warn'
            : 'fail',
        detailEs: isExplicitlyAllowed
          ? `Coincide con registro activo para ${activeCaProfile.domain}.`
          : explicitDeny
            ? `Bloqueo explícito (";") detectado para ${valCertType}.`
            : legacySectigoMatch
              ? 'Se encontró comodoca.com (alias legado). Se recomienda agregar sectigo.com.'
              : relevantEntries.length === 0
                ? `Agregue una política explícita para restringir la emisión exclusivamente a ${activeCaProfile.name}.`
                : `${activeCaProfile.domain} no está listado en las políticas activas de ${valCertType}.`,
        detailEn: isExplicitlyAllowed
          ? `Matches active record for ${activeCaProfile.domain}.`
          : explicitDeny
            ? `Explicit deny (";") detected for ${valCertType}.`
            : legacySectigoMatch
              ? 'Found legacy comodoca.com alias. Adding sectigo.com is recommended.'
              : relevantEntries.length === 0
                ? `Add an explicit policy to restrict issuance exclusively to ${activeCaProfile.name}.`
                : `${activeCaProfile.domain} is not listed in active ${valCertType} policies.`,
      },
      {
        id: 'method',
        labelEs: 'Método de validación ACME',
        labelEn: 'ACME validation method',
        status: methodCompatible ? 'pass' : 'fail',
        detailEs:
          valMethod === 'any'
            ? 'Cualquier método de reto ACME permitido.'
            : methodCompatible
              ? `El método ${valMethod} está permitido por la política vigente.`
              : `La política CAA actual no incluye validationmethods=${valMethod}.`,
        detailEn:
          valMethod === 'any'
            ? 'Any ACME challenge method is allowed.'
            : methodCompatible
              ? `Method ${valMethod} is allowed by the active policy.`
              : `Current CAA policy does not allow validationmethods=${valMethod}.`,
      },
      {
        id: 'account',
        labelEs: 'Anclaje accounturi (RFC 8657)',
        labelEn: 'accounturi pinning (RFC 8657)',
        status: !accountUriValid ? 'fail' : accountCompatible ? 'pass' : 'fail',
        detailEs: !accountUriTrimmed
          ? 'Opcional: ingrese una URI HTTPS de cuenta ACME para mayor seguridad.'
          : !accountUriValid
            ? 'La URI de cuenta ACME debe iniciar con https://.'
            : accountCompatible
              ? 'Compatible con el anclaje accounturi de la zona.'
              : 'La URI ingresada no coincide con el parámetro accounturi registrado.',
        detailEn: !accountUriTrimmed
          ? 'Optional: enter an HTTPS ACME account URI for stronger binding.'
          : !accountUriValid
            ? 'ACME account URI must start with https://.'
            : accountCompatible
              ? 'Compatible with zone accounturi pinning.'
              : 'Entered URI does not match the registered accounturi parameter.',
      },
    ];

    if (valRequireIodef) {
      checks.push({
        id: 'iodef',
        labelEs: 'Canal de reporte iodef',
        labelEn: 'iodef incident reporting channel',
        status: hasIodefPolicy ? 'pass' : 'warn',
        detailEs: hasIodefPolicy
          ? `Reportes dirigidos a: ${iodefEntries.map((e) => e.target).join(', ')}`
          : `Falta registro iodef para alertar emisiones anómalas (sugerido: mailto:direccion@${APEX_DOMAIN}).`,
        detailEn: hasIodefPolicy
          ? `Reports sent to: ${iodefEntries.map((e) => e.target).join(', ')}`
          : `Missing iodef record to report anomalous issuance (suggested: mailto:direccion@${APEX_DOMAIN}).`,
      });
    }

    const overallStatus: 'authorized' | 'warning' | 'blocked' =
      checks.some((c) => c.status === 'fail')
        ? 'blocked'
        : isExplicitlyAllowed && !checks.some((c) => c.status === 'warn')
          ? 'authorized'
          : 'warning';

    return {
      effectiveHost,
      cleanHost: cleanHostInput,
      isAuthorized,
      isExplicitlyAllowed,
      overallStatus,
      hasIodefPolicy,
      criticalCount,
      canonicalTarget,
      canonicalValue,
      accountUriValid,
      checks,
    };
  }, [
    caaRecords,
    activeCaProfile,
    valHost,
    valCertType,
    valMethod,
    valAccountUri,
    valFlag,
    valRequireIodef,
    valStrictWildcard,
  ]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2200);
  };

  const handleRunPropagationCheck = () => {
    setChecking(true);
    setPropagationStatus({ ns1: false, ns2: false, anycastEu: false, anycastAp: false });
    incrementCosmicQueryTelemetry(1);
    window.setTimeout(() => {
      setChecking(false);
      setPropagationStatus({ ns1: true, ns2: true, anycastEu: true, anycastAp: true });
    }, 1200);
  };

  const handleApplyOutlookPreset = () => {
    const { nextRecords, addedCount, updatedCount } = mergeOutlookRecordsIntoZone(records);
    pendingSyncEventRef.current = 'dns.outlook.synced';
    setRecords(nextRecords as DnsRecordItem[]);
    if (!subdomains.some((s) => s.prefix === 'autodiscover')) {
      setSubdomains((prev) => [
        ...prev,
        {
          id: 'sub-autodiscover',
          prefix: 'autodiscover',
          hostname: `autodiscover.${APEX_DOMAIN}`,
          divisionCode: 'CORP',
          divisionLabelEs: 'Autodiscover Microsoft Outlook',
          divisionLabelEn: 'Microsoft Outlook Autodiscover',
          recordType: 'CNAME',
          target: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
          internalRoute: '/admin/email',
          status: 'active',
          tlsEnforced: true,
          dnssecSigned: true,
          anycastProxy: false,
        },
      ]);
    }
    showExportNotice(
      isEs
        ? `Perfil Microsoft Outlook sincronizado en la zona .cosmic (${addedCount} agregados, ${updatedCount} actualizados).`
        : `Microsoft Outlook profile synchronized in .cosmic zone (${addedCount} added, ${updatedCount} updated).`
    );
  };

  const openNewRecordForm = () => {
    setEditingRecordId(null);
    setRecType('CNAME');
    setRecHost('');
    setRecValue(`www.${APEX_DOMAIN}.`);
    setRecTtl(3600);
    setRecPriority('10');
    setRecWeight('1');
    setRecPort('443');
    setRecSrvService('_imaps');
    setRecSrvProto('_tcp');
    setRecCaaFlag(0);
    setRecCaaTag('issue');
    setRecCaaTarget('letsencrypt.org');
    setRecDesc('');
    setRecError(null);
    setShowRecordForm(true);
  };

  const openEditRecord = (rec: DnsRecordItem) => {
    setEditingRecordId(rec.id);
    setRecType(rec.type);
    setRecHost(rec.host);
    setRecValue(rec.value);
    setRecTtl(rec.ttl);
    setRecPriority(rec.priority !== undefined ? String(rec.priority) : '10');
    setRecWeight(rec.weight !== undefined ? String(rec.weight) : '1');
    setRecPort(rec.port !== undefined ? String(rec.port) : '443');
    if (rec.type === 'SRV') {
      const hostParts = rec.host.split('.');
      setRecSrvService(rec.srvService || hostParts[0] || '_imaps');
      const proto = rec.srvProto || (hostParts[1] as SrvProtocol) || '_tcp';
      setRecSrvProto(SRV_PROTOCOLS.includes(proto) ? proto : '_tcp');
    }
    if (rec.type === 'CAA') {
      const parsedCaa = parseCaaString(rec.value);
      setRecCaaFlag(rec.caaFlag ?? parsedCaa?.flag ?? 0);
      setRecCaaTag(rec.caaTag ?? parsedCaa?.tag ?? 'issue');
      setRecCaaTarget(rec.caaTarget ?? parsedCaa?.target ?? 'letsencrypt.org');
    }
    setRecDesc(isEs ? rec.descriptionEs : rec.descriptionEn);
    setRecError(null);
    setShowRecordForm(true);
  };

  const validateCaaFields = (tag: CaaTag, target: string): string | null => {
    const clean = target.trim();
    if (!clean) {
      return isEs ? 'Ingrese el valor o dominio de la política CAA.' : 'Enter the CAA policy value or CA domain.';
    }
    if (tag === 'iodef') {
      if (!/^(mailto:|https:\/\/)/i.test(clean)) {
        return isEs
          ? 'La etiqueta iodef requiere una URI mailto: o https://.'
          : 'The iodef tag requires a mailto: or https:// URI.';
      }
      return null;
    }
    if (clean === ';') return null;
    const parts = clean.split(';').map((p) => p.trim()).filter(Boolean);
    const domainPart = parts[0] || '';
    if (!/^[a-z0-9.-]+$/i.test(domainPart) || !domainPart.includes('.')) {
      return isEs
        ? 'Ingrese un dominio de autoridad certificadora válido (ej. digicert.com, letsencrypt.org, sectigo.com) o ";".'
        : 'Enter a valid CA domain (e.g., digicert.com, letsencrypt.org, sectigo.com) or ";".';
    }
    for (let i = 1; i < parts.length; i += 1) {
      const param = parts[i];
      if (!/^(validationmethods=[a-z0-9,-]+|accounturi=https:\/\/[^\s;]+|cans=[a-z0-9.-]+|[a-z0-9-]+=[a-z0-9._:/@?=&,-]+)$/i.test(param)) {
        return isEs
          ? `Parámetro CAA inválido: "${param}". Use clave=valor (ej. validationmethods=dns-01).`
          : `Invalid CAA parameter: "${param}". Use key=value (e.g., validationmethods=dns-01).`;
      }
    }
    return null;
  };

  const validateSrvFields = (
    service: string,
    proto: SrvProtocol,
    priority: string,
    weight: string,
    port: string,
    target: string
  ): string | null => {
    const svc = service.trim().toLowerCase();
    if (!/^_[a-z0-9-]+$/.test(svc)) {
      return isEs
        ? 'El servicio SRV debe iniciar con guion bajo (ej. _imaps, _submission, _sips).'
        : 'SRV service must start with an underscore (e.g., _imaps, _submission, _sips).';
    }
    if (!SRV_PROTOCOLS.includes(proto)) {
      return isEs ? 'Protocolo SRV inválido.' : 'Invalid SRV protocol.';
    }
    const pr = Number(priority);
    const wt = Number(weight);
    const pt = Number(port);
    if (!Number.isInteger(pr) || pr < 0 || pr > 65535) {
      return isEs ? 'La prioridad debe estar entre 0 y 65535.' : 'Priority must be between 0 and 65535.';
    }
    if (!Number.isInteger(wt) || wt < 0 || wt > 65535) {
      return isEs ? 'El peso debe estar entre 0 y 65535.' : 'Weight must be between 0 and 65535.';
    }
    if (!Number.isInteger(pt) || pt < 1 || pt > 65535) {
      return isEs ? 'El puerto debe estar entre 1 y 65535.' : 'Port must be between 1 and 65535.';
    }
    if (!target.trim() || !target.trim().includes('.')) {
      return isEs ? 'Ingrese un host destino FQDN válido.' : 'Enter a valid FQDN target host.';
    }
    return null;
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    let cleanHost = recHost.trim().toLowerCase() || '@';
    let cleanValue = recValue.trim();

    if (recType === 'CAA') {
      const caaErr = validateCaaFields(recCaaTag, recCaaTarget);
      if (caaErr) {
        setRecError(caaErr);
        return;
      }
      cleanValue = `${recCaaFlag} ${recCaaTag} "${recCaaTarget.trim()}"`;
    } else if (recType === 'SRV') {
      const srvErr = validateSrvFields(
        recSrvService,
        recSrvProto,
        recPriority,
        recWeight,
        recPort,
        cleanValue
      );
      if (srvErr) {
        setRecError(srvErr);
        return;
      }
      const cleanSvc = recSrvService.trim().toLowerCase();
      cleanHost = `${cleanSvc}.${recSrvProto}`;
      if (!cleanValue.endsWith('.')) cleanValue = `${cleanValue}.`;
    } else if (!cleanValue) {
      setRecError(
        isEs ? 'Ingrese un valor o destino válido.' : 'Enter a valid record value or target.'
      );
      return;
    }

    if (recType === 'A' && !isValidIpv4(cleanValue)) {
      setRecError(
        isEs
          ? 'El registro A requiere una dirección IPv4 válida (ejemplo: 34.149.182.90).'
          : 'An A record requires a valid IPv4 address (e.g., 34.149.182.90).'
      );
      return;
    }

    if (recType === 'CNAME') {
      const normalizedTarget = cleanValue.replace(/\.$/, '').toLowerCase();
      const fqdnHost =
        cleanHost === '@' ? APEX_DOMAIN : `${cleanHost}.${APEX_DOMAIN}`;
      if (normalizedTarget === fqdnHost) {
        setRecError(
          isEs
            ? 'Un registro CNAME no puede apuntar a sí mismo (evite bucles DNS).'
            : 'A CNAME record cannot point to itself (avoid DNS loops).'
        );
        return;
      }
    }

    const priorityNum =
      recType === 'MX' || recType === 'SRV' ? Math.max(0, Number(recPriority) || 10) : undefined;
    const weightNum = recType === 'SRV' ? Math.max(0, Number(recWeight) || 0) : undefined;
    const portNum = recType === 'SRV' ? Math.max(1, Number(recPort) || 443) : undefined;
    const descFallbackEs = `Registro ${recType} configurado manualmente para ${cleanHost === '@' ? APEX_DOMAIN : `${cleanHost}.${APEX_DOMAIN}`}.`;
    const descFallbackEn = `${recType} record configured manually for ${cleanHost === '@' ? APEX_DOMAIN : `${cleanHost}.${APEX_DOMAIN}`}.`;

    const extraFields: Partial<DnsRecordItem> =
      recType === 'CAA'
        ? { caaFlag: recCaaFlag, caaTag: recCaaTag, caaTarget: recCaaTarget.trim() }
        : recType === 'SRV'
          ? {
              srvService: recSrvService.trim().toLowerCase(),
              srvProto: recSrvProto,
              weight: weightNum,
              port: portNum,
            }
          : {};

    if (editingRecordId) {
      pendingSyncEventRef.current = 'dns.record.updated';
      setRecords((prev) =>
        prev.map((item) =>
          item.id === editingRecordId
            ? {
                ...item,
                type: recType,
                host: cleanHost,
                value: cleanValue,
                ttl: recTtl,
                priority: priorityNum,
                ...extraFields,
                descriptionEs: recDesc.trim() || item.descriptionEs || descFallbackEs,
                descriptionEn: recDesc.trim() || item.descriptionEn || descFallbackEn,
              }
            : item
        )
      );
    } else {
      const created: DnsRecordItem = {
        id: `rec-${Date.now()}`,
        type: recType,
        host: cleanHost,
        value: cleanValue,
        ttl: recTtl,
        priority: priorityNum,
        ...extraFields,
        descriptionEs: recDesc.trim() || descFallbackEs,
        descriptionEn: recDesc.trim() || descFallbackEn,
        verified: true,
      };
      pendingSyncEventRef.current = 'dns.record.created';
      setRecords((prev) => [...prev, created]);
    }

    setShowRecordForm(false);
    setEditingRecordId(null);
    setRecError(null);
  };

  const handleAddQuickCaa = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateCaaFields(caaTagInput, caaTargetInput);
    if (err) {
      setCaaError(err);
      return;
    }
    const cleanTarget = caaTargetInput.trim();
    const val = `${caaFlagInput} ${caaTagInput} "${cleanTarget}"`;
    const created: DnsRecordItem = {
      id: `rec-caa-${Date.now()}`,
      type: 'CAA',
      host: caaHostInput.trim().toLowerCase() || '@',
      value: val,
      caaFlag: caaFlagInput,
      caaTag: caaTagInput,
      caaTarget: cleanTarget,
      ttl: 86400,
      descriptionEs: `Política CAA (${caaTagInput}) para ${cleanTarget}.`,
      descriptionEn: `CAA policy (${caaTagInput}) for ${cleanTarget}.`,
      verified: true,
    };
    pendingSyncEventRef.current = 'dns.caa.created';
    setRecords((prev) => [...prev, created]);
    setCaaError(null);
  };

  const handleRunCaValidation = (e: React.FormEvent) => {
    e.preventDefault();
    setValHasRun(true);
    if (!caValidationResult.accountUriValid) {
      setValFeedback(
        isEs
          ? 'Corrija la URI de cuenta ACME (debe comenzar con https://).'
          : 'Fix the ACME account URI (must start with https://).'
      );
      return;
    }
    setValFeedback(
      caValidationResult.overallStatus === 'authorized'
        ? isEs
          ? `Validación completada: ${activeCaProfile.name} cumple todos los criterios CAA para ${caValidationResult.cleanHost === '@' ? APEX_DOMAIN : `${caValidationResult.cleanHost}.${APEX_DOMAIN}`}.`
          : `Validation complete: ${activeCaProfile.name} passes all CAA checks for ${caValidationResult.cleanHost === '@' ? APEX_DOMAIN : `${caValidationResult.cleanHost}.${APEX_DOMAIN}`}.`
        : caValidationResult.overallStatus === 'blocked'
          ? isEs
            ? `Validación con bloqueo: ${activeCaProfile.name} requiere autorización explícita o ajuste de parámetros.`
            : `Validation blocked: ${activeCaProfile.name} requires explicit authorization or parameter adjustment.`
          : isEs
            ? `Validación con advertencias: revise las recomendaciones para ${activeCaProfile.name}.`
            : `Validation passed with warnings: review recommendations for ${activeCaProfile.name}.`
    );
  };

  const handleAuthorizeValidatedCa = () => {
    if (!caValidationResult.accountUriValid) return;
    const host = caValidationResult.cleanHost;
    const created: DnsRecordItem = {
      id: `rec-caa-${valCaId}-${Date.now()}`,
      type: 'CAA',
      host,
      value: caValidationResult.canonicalValue,
      caaFlag: valFlag,
      caaTag: valCertType,
      caaTarget: caValidationResult.canonicalTarget,
      ttl: 86400,
      descriptionEs: `Autorización validada para ${activeCaProfile.name} (${valCertType}${valMethod !== 'any' ? `, ${valMethod}` : ''}).`,
      descriptionEn: `Validated authorization for ${activeCaProfile.name} (${valCertType}${valMethod !== 'any' ? `, ${valMethod}` : ''}).`,
      verified: true,
    };
    setRecords((prev) => {
      const exists = prev.some(
        (r) =>
          r.type === 'CAA' &&
          (r.host.trim().toLowerCase() || '@') === host &&
          r.value.toLowerCase() === created.value.toLowerCase()
      );
      return exists ? prev : [...prev, created];
    });
    setValHasRun(true);
    setValFeedback(
      isEs
        ? `Política CAA para ${activeCaProfile.name} añadida y activada en la zona .cosmic.`
        : `CAA policy for ${activeCaProfile.name} added and activated in the .cosmic zone.`
    );
  };

  const handleAddRecommendedIodef = () => {
    const target = `mailto:direccion@${APEX_DOMAIN}`;
    const created: DnsRecordItem = {
      id: `rec-caa-iodef-${Date.now()}`,
      type: 'CAA',
      host: '@',
      value: `0 iodef "${target}"`,
      caaFlag: 0,
      caaTag: 'iodef',
      caaTarget: target,
      ttl: 86400,
      descriptionEs: 'Canal oficial de notificación de incidentes de emisión SSL (RFC 8659).',
      descriptionEn: 'Official SSL issuance incident reporting channel (RFC 8659).',
      verified: true,
    };
    setRecords((prev) => {
      const exists = prev.some(
        (r) => r.type === 'CAA' && (r.caaTag === 'iodef' || r.value.includes('iodef'))
      );
      return exists ? prev : [...prev, created];
    });
    setValFeedback(
      isEs
        ? `Canal iodef añadido (${target}).`
        : `iodef channel added (${target}).`
    );
  };

  const handleAddQuickSrv = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateSrvFields(
      srvServiceInput,
      srvProtoInput,
      srvPriorityInput,
      srvWeightInput,
      srvPortInput,
      srvTargetInput
    );
    if (err) {
      setSrvError(err);
      return;
    }
    const svc = srvServiceInput.trim().toLowerCase();
    const target = srvTargetInput.trim().endsWith('.')
      ? srvTargetInput.trim()
      : `${srvTargetInput.trim()}.`;
    const created: DnsRecordItem = {
      id: `rec-srv-${Date.now()}`,
      type: 'SRV',
      host: `${svc}.${srvProtoInput}`,
      value: target,
      srvService: svc,
      srvProto: srvProtoInput,
      priority: Number(srvPriorityInput),
      weight: Number(srvWeightInput),
      port: Number(srvPortInput),
      ttl: 3600,
      descriptionEs: `Servicio corporativo ${svc}.${srvProtoInput} en puerto ${srvPortInput}.`,
      descriptionEn: `Corporate service ${svc}.${srvProtoInput} on port ${srvPortInput}.`,
      verified: true,
    };
    pendingSyncEventRef.current = 'dns.srv.created';
    setRecords((prev) => [...prev, created]);
    setSrvError(null);
  };

  const handleToggleRecordVerified = (id: string) => {
    pendingSyncEventRef.current = 'dns.record.verified';
    setRecords((prev) =>
      prev.map((rec) => (rec.id === id ? { ...rec, verified: !rec.verified } : rec))
    );
  };

  const handleDeleteRecord = (rec: DnsRecordItem) => {
    if (rec.locked) return;
    pendingSyncEventRef.current = 'dns.record.deleted';
    setRecords((prev) => prev.filter((item) => item.id !== rec.id));
  };

  const handleCreateSubdomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = subPrefix
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    if (cleaned.length < 2) {
      setSubError(
        isEs
          ? 'Ingrese un prefijo de subdominio válido (mínimo 2 caracteres).'
          : 'Enter a valid subdomain prefix (minimum 2 characters).'
      );
      return;
    }
    const hostname = `${cleaned}.${APEX_DOMAIN}`;
    if (subdomains.some((s) => s.hostname === hostname)) {
      setSubError(
        isEs
          ? `El subdominio ${hostname} ya está registrado en la zona.`
          : `Subdomain ${hostname} is already registered in this zone.`
      );
      return;
    }
    const cleanTarget = subTarget.trim();
    if (!cleanTarget) {
      setSubError(isEs ? 'Defina un destino válido.' : 'Define a valid target.');
      return;
    }
    if (subType === 'A' && !isValidIpv4(cleanTarget)) {
      setSubError(
        isEs ? 'El destino IPv4 no es válido.' : 'The IPv4 target is invalid.'
      );
      return;
    }
    if (subType === 'CNAME' && cleanTarget.replace(/\.$/, '').toLowerCase() === hostname) {
      setSubError(
        isEs
          ? 'El subdominio no puede apuntar a sí mismo.'
          : 'Subdomain cannot point to itself.'
      );
      return;
    }

    const matchedDivision = CORPORATE_DIVISIONS.find((d) => d.code === subDivision);
    const id = `sub-${Date.now()}`;
    const entry: CosmicSubdomainEntry = {
      id,
      prefix: cleaned,
      hostname,
      divisionCode: subDivision,
      divisionLabelEs: matchedDivision
        ? matchedDivision.nameEs
        : 'Corporación Matrix ELLOHIWM®',
      divisionLabelEn: matchedDivision
        ? matchedDivision.nameEn
        : 'ELLOHIWM® Parent Corporation',
      recordType: subType,
      target: cleanTarget,
      internalRoute: subRoute.trim() || '/',
      status: subStatus,
      tlsEnforced: true,
      dnssecSigned: true,
      anycastProxy: true,
    };

    const syncedRecord: DnsRecordItem = {
      id: `rec-${id}`,
      type: subType,
      host: cleaned,
      value: cleanTarget,
      ttl: 3600,
      descriptionEs: `Subdominio corporativo ${hostname} (${entry.divisionLabelEs}).`,
      descriptionEn: `Corporate subdomain ${hostname} (${entry.divisionLabelEn}).`,
      verified: true,
      linkedSubdomainId: id,
    };

    setSubdomains((prev) => [...prev, entry]);
    pendingSyncEventRef.current = 'dns.subdomain.created';
    setRecords((prev) => [...prev, syncedRecord]);
    setSubPrefix('');
    setSubError(null);
  };

  const handleToggleSubdomainFlag = (
    id: string,
    field: 'tlsEnforced' | 'dnssecSigned' | 'anycastProxy'
  ) => {
    setSubdomains((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: !s[field] } : s))
    );
  };

  const handleDeleteSubdomain = (entry: CosmicSubdomainEntry) => {
    if (entry.prefix === 'www') return;
    setSubdomains((prev) => prev.filter((s) => s.id !== entry.id));
    pendingSyncEventRef.current = 'dns.subdomain.deleted';
    setRecords((prev) => prev.filter((r) => r.linkedSubdomainId !== entry.id));
  };

  const handleResetZone = () => {
    pendingSyncEventRef.current = 'dns.zone.reset';
    setRecords(DEFAULT_RECORDS);
    setSubdomains(DEFAULT_SUBDOMAINS);
    setEditingRecordId(null);
    setShowRecordForm(false);
    setRecError(null);
    setSubError(null);
  };

  const buildZoneSerial = (): number => {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    return Number(`${y}${m}${d}01`);
  };

  const ensureTrailingDot = (target: string): string => {
    const clean = target.trim();
    if (!clean || clean === '@') return clean;
    return clean.endsWith('.') ? clean : `${clean}.`;
  };

  const formatBindTxtValue = (raw: string): string => {
    const escaped = raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    if (escaped.length <= 255) return `"${escaped}"`;
    const chunks: string[] = [];
    for (let i = 0; i < escaped.length; i += 255) {
      chunks.push(`"${escaped.slice(i, i + 255)}"`);
    }
    return `( ${chunks.join(' ')} )`;
  };

  const formatBindRecordRdata = (r: DnsRecordItem): string => {
    if (r.type === 'TXT') {
      return formatBindTxtValue(r.value);
    }
    if (r.type === 'CAA') {
      const parsed = parseCaaString(r.value);
      const flag = r.caaFlag ?? parsed?.flag ?? 0;
      const tag = r.caaTag ?? parsed?.tag ?? 'issue';
      const target = (r.caaTarget ?? parsed?.target ?? r.value).trim();
      const escapedTarget = target.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return `${flag} ${tag} "${escapedTarget}"`;
    }
    if (r.type === 'SRV') {
      return `${r.priority ?? 10} ${r.weight ?? 1} ${r.port ?? 443} ${ensureTrailingDot(r.value)}`;
    }
    if (r.type === 'MX') {
      return `${r.priority ?? 10} ${ensureTrailingDot(r.value)}`;
    }
    if (r.type === 'CNAME' || r.type === 'NS') {
      return ensureTrailingDot(r.value);
    }
    return r.value.trim();
  };

  const buildBindZoneFileContent = (): string => {
    const serial = buildZoneSerial();
    const exportedAt = new Date().toISOString();
    const sectionOrder: { type: DnsRecordType; title: string }[] = [
      { type: 'NS', title: 'NS / Authoritative Nameservers' },
      { type: 'A', title: 'A Records (IPv4)' },
      { type: 'AAAA', title: 'AAAA Records (IPv6)' },
      { type: 'CNAME', title: 'CNAME Aliases & Divisional Subdomains' },
      { type: 'MX', title: 'MX Mail Exchange Records' },
      { type: 'TXT', title: 'TXT Verification, SPF, DMARC & ACME Records' },
      { type: 'CAA', title: 'CAA Certificate Authority Authorization (RFC 8659)' },
      { type: 'SRV', title: 'SRV Corporate Service Records (RFC 2782)' },
      { type: 'DS', title: 'DS DNSSEC Delegation Signer Records' },
    ];

    const lines: string[] = [
      `; BIND 9 Zone File for ${APEX_DOMAIN}`,
      `; Generated by ELLOHIWM® UNIVERSAL ESSENCE CORPORATION Control Panel`,
      `; Exported at: ${exportedAt}`,
      `; Delegation scope: internal-platform (no external ICANN public delegation)`,
      `; Total records: ${records.length} (${records.filter((r) => r.verified).length} verified)`,
      ``,
      `$ORIGIN ${APEX_DOMAIN}.`,
      `$TTL 3600`,
      `@ IN SOA ns1.ellohiwncorporation.cosmic. admin.${APEX_DOMAIN}. (`,
      `        ${serial} ; Serial (YYYYMMDDNN)`,
      `        3600       ; Refresh`,
      `        1800       ; Retry`,
      `        604800     ; Expire`,
      `        86400 )    ; Minimum TTL`,
    ];

    for (const section of sectionOrder) {
      const group = records.filter((r) => r.type === section.type);
      if (group.length === 0) continue;
      lines.push(``);
      lines.push(`; --- ${section.title} (${group.length}) ---`);
      for (const r of group) {
        const host = r.host.padEnd(20);
        const type = r.type.padEnd(6);
        lines.push(`${host} ${String(r.ttl).padEnd(6)} IN ${type} ${formatBindRecordRdata(r)}`);
      }
    }

    lines.push(``);
    return lines.join('\n');
  };

  const buildZoneJsonContent = (): string => {
    const serial = buildZoneSerial();
    const payload = {
      schema: 'cosmic-dns-zone/v1',
      zone: APEX_DOMAIN,
      extension: BRAND.officialExtension,
      exportedAt: new Date().toISOString(),
      delegationScope: 'internal-platform',
      soa: {
        primaryNameserver: 'ns1.ellohiwncorporation.cosmic.',
        secondaryNameserver: 'ns2.ellohiwmuniversal.cosmic.',
        adminEmail: `admin.${APEX_DOMAIN}.`,
        serial,
        refresh: 3600,
        retry: 1800,
        expire: 604800,
        minimumTtl: 86400,
      },
      summary: {
        totalRecords: records.length,
        verifiedRecords: records.filter((r) => r.verified).length,
        totalSubdomains: subdomains.length,
        byType: recordTypeCounts,
      },
      records: records.map((r) => {
        const fqdn =
          r.host === '@' ? APEX_DOMAIN : `${r.host}.${APEX_DOMAIN}`;
        const parsedCaa = r.type === 'CAA' ? parseCaaString(r.value) : null;
        return {
          id: r.id,
          type: r.type,
          host: r.host,
          fqdn,
          ttl: r.ttl,
          value: r.value,
          canonicalValue: formatBindRecordRdata(r),
          verified: r.verified,
          ...(r.locked ? { locked: true } : {}),
          ...(r.priority !== undefined ? { priority: r.priority } : {}),
          ...(r.weight !== undefined ? { weight: r.weight } : {}),
          ...(r.port !== undefined ? { port: r.port } : {}),
          ...(r.srvService ? { srvService: r.srvService } : {}),
          ...(r.srvProto ? { srvProto: r.srvProto } : {}),
          ...(r.type === 'CAA'
            ? {
                caaFlag: r.caaFlag ?? parsedCaa?.flag ?? 0,
                caaTag: r.caaTag ?? parsedCaa?.tag ?? 'issue',
                caaTarget: (r.caaTarget ?? parsedCaa?.target ?? r.value).trim(),
              }
            : {}),
          ...(r.linkedSubdomainId ? { linkedSubdomainId: r.linkedSubdomainId } : {}),
          descriptionEs: r.descriptionEs,
          descriptionEn: r.descriptionEn,
        };
      }),
      subdomains: subdomains.map((s) => ({
        id: s.id,
        prefix: s.prefix,
        hostname: s.hostname,
        divisionCode: s.divisionCode,
        recordType: s.recordType,
        target: s.target,
        internalRoute: s.internalRoute,
        status: s.status,
        tlsEnforced: s.tlsEnforced,
        dnssecSigned: s.dnssecSigned,
        anycastProxy: s.anycastProxy,
      })),
    };
    return JSON.stringify(payload, null, 2);
  };

  const showExportNotice = (message: string) => {
    setExportFeedback(message);
    window.setTimeout(() => {
      setExportFeedback((prev) => (prev === message ? null : prev));
    }, 3500);
  };

  const downloadTextFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZoneFile = () => {
    const content = buildBindZoneFileContent();
    downloadTextFile(content, `${APEX_DOMAIN}.zone`, 'text/plain;charset=utf-8');
    showExportNotice(
      isEs
        ? `Archivo BIND ${APEX_DOMAIN}.zone descargado con ${records.length} registros (incluye A, CNAME, TXT, CAA y SRV).`
        : `BIND file ${APEX_DOMAIN}.zone downloaded with ${records.length} records (including A, CNAME, TXT, CAA, and SRV).`
    );
  };

  const handleCopyZoneFile = () => {
    handleCopy('export-bind', buildBindZoneFileContent());
    showExportNotice(
      isEs
        ? `Zona BIND (${records.length} registros) copiada al portapapeles.`
        : `BIND zone (${records.length} records) copied to clipboard.`
    );
  };

  const handleDownloadJson = () => {
    const content = buildZoneJsonContent();
    downloadTextFile(content, `${APEX_DOMAIN}-dns-zone.json`, 'application/json;charset=utf-8');
    showExportNotice(
      isEs
        ? `Archivo JSON ${APEX_DOMAIN}-dns-zone.json descargado con ${records.length} registros y ${subdomains.length} subdominios.`
        : `JSON file ${APEX_DOMAIN}-dns-zone.json downloaded with ${records.length} records and ${subdomains.length} subdomains.`
    );
  };

  const handleCopyJson = () => {
    handleCopy('export-json', buildZoneJsonContent());
    showExportNotice(
      isEs
        ? `JSON de zona (${records.length} registros) copiado al portapapeles.`
        : `Zone JSON (${records.length} records) copied to clipboard.`
    );
  };

  const handleDownloadCsv = () => {
    const header = 'type,host,value,ttl,priority,weight,port,verified';
    const rows = records.map((r) =>
      [
        r.type,
        r.host,
        `"${r.value.replace(/"/g, '""')}"`,
        r.ttl,
        r.priority ?? '',
        r.weight ?? '',
        r.port ?? '',
        r.verified ? 'true' : 'false',
      ].join(',')
    );
    downloadTextFile(
      [header, ...rows].join('\n'),
      `${APEX_DOMAIN}-dns-records.csv`,
      'text/csv;charset=utf-8'
    );
    showExportNotice(
      isEs
        ? `Archivo CSV descargado con ${records.length} registros DNS.`
        : `CSV file downloaded with ${records.length} DNS records.`
    );
  };

  const handleTestResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = resolveHost.trim().toLowerCase();
    if (!query) return;
    setResolving(true);
    incrementCosmicQueryTelemetry(1);
    try {
      const response = await fetch(`/api/cosmic/resolve?name=${encodeURIComponent(query)}`);
      const data = (await response.json()) as ResolverResult;
      setResolveResult(data);
    } catch {
      setResolveResult({
        resolved: false,
        status: 'ERROR',
        hostname: query,
        error: isEs
          ? 'No se pudo consultar el resolutor interno .cosmic.'
          : 'Unable to query internal .cosmic resolver.',
      });
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <section className="p-6 rounded-2xl dns-hero-banner relative overflow-hidden">
        <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D99A24]/22 text-[#FFE8A3] text-xs font-mono font-medium border border-[#FFE37D]/45">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{APEX_DOMAIN}</span>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-400/18 text-[#D1FAE5] text-xs font-mono border border-emerald-300/45">
                {isEs
                  ? `Extensión exclusiva ${BRAND.officialExtension}`
                  : `Exclusive extension ${BRAND.officialExtension}`}
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/12 text-[#F7F4E8] text-xs font-mono border border-white/25">
                DNSSEC · ECDSAP256
              </span>
            </div>
            <h3 className="text-xl font-display font-semibold tracking-wide text-[#F7F4E8]">
              {isEs
                ? 'Gestión Avanzada de Zona DNS y Subdominios Corporativos .cosmic'
                : 'Advanced DNS Zone & Corporate .cosmic Subdomains Manager'}
            </h3>
            <p className="text-sm dns-hero-subtext max-w-2xl">
              {isEs
                ? 'Administre registros A, AAAA, CNAME, TXT, MX, CAA, NS, DS y SRV, cree subdominios divisionales sincronizados y valide la resolución interna bajo la extensión exclusiva .cosmic.'
                : 'Manage A, AAAA, CNAME, TXT, MX, CAA, NS, DS, and SRV records, provision synchronized divisional subdomains, and validate internal resolution under the exclusive .cosmic extension.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('health')}
              className="px-3.5 py-2 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 text-[#D1FAE5] border border-emerald-300/45 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Activity className="w-4 h-4" aria-hidden="true" />
              <span>{isEs ? 'Health Check en Vivo' : 'Live Health Check'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('webhook-sync')}
              className="px-3.5 py-2 rounded-xl bg-[#D99A24]/25 hover:bg-[#D99A24]/35 text-[#FFE8A3] border border-[#FFE37D]/45 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Webhook className={`w-4 h-4 ${syncingWebhook ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {isEs
                  ? syncConfig.autoSync
                    ? 'Webhook Sync (Auto)'
                    : 'Webhook Sync'
                  : syncConfig.autoSync
                    ? 'Webhook Sync (Auto)'
                    : 'Webhook Sync'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRunPropagationCheck}
              disabled={checking}
              className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-[#ECFDF7] border border-white/28 text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isEs ? 'Verificar Zona' : 'Verify Zone'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-[#ECFDF7] border border-white/28 text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-[#FFE8A3] border border-[#FFE37D]/45 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <FileJson className="w-4 h-4" aria-hidden="true" />
              <span>{isEs ? 'Exportar JSON' : 'Export JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadZoneFile}
              className="px-4 py-2 rounded-xl bg-[#E5A92A] text-[#041C16] hover:bg-[#FFE37D] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-lg transition-colors border border-[#FFF2BE]/60"
            >
              <FileCode className="w-4 h-4" aria-hidden="true" />
              <span>{isEs ? 'Exportar BIND (.zone)' : 'Export BIND (.zone)'}</span>
            </button>
          </div>
        </div>
      </section>

      {exportFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2.5 rounded-xl dns-status-ok border border-emerald-400/35 text-xs font-medium flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{exportFeedback}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isEs ? 'Registros en zona' : 'Zone records'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
            {records.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isEs ? 'Subdominios .cosmic' : '.cosmic subdomains'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
            {subdomains.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isEs ? 'Registros verificados' : 'Verified records'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold dns-accent-text">
            {records.filter((r) => r.verified).length}/{records.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card-gold space-y-1">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isEs ? 'Políticas CAA / SRV' : 'CAA / SRV policies'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold dns-gold-text pt-1">
            {mailAuthSummary.caaCount} CAA · {mailAuthSummary.srvCount} SRV
          </p>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: 'records' as const,
                labelEs: 'Registros DNS Avanzados',
                labelEn: 'Advanced DNS Records',
                icon: Network,
              },
              {
                id: 'cloudflare-cosmic' as const,
                labelEs: 'Cloudflare .cosmic Sync',
                labelEn: 'Cloudflare .cosmic Sync',
                icon: Cloud,
              },
              {
                id: 'cf-route53' as const,
                labelEs: 'Cloudflare y Route53',
                labelEn: 'Cloudflare & Route53',
                icon: Server,
              },
              {
                id: 'cname-txt' as const,
                labelEs: 'CNAME y TXT Avanzados',
                labelEn: 'Advanced CNAME & TXT',
                icon: GitBranch,
              },
              {
                id: 'caa-srv' as const,
                labelEs: 'Políticas CAA y SRV',
                labelEn: 'CAA & SRV Policies',
                icon: Shield,
              },
              {
                id: 'subdomains' as const,
                labelEs: 'Subdominios Corporativos .cosmic',
                labelEn: 'Corporate .cosmic Subdomains',
                icon: Globe,
              },
              {
                id: 'health' as const,
                labelEs: 'Health Check y DNSSEC',
                labelEn: 'Live Health Check & DNSSEC',
                icon: Activity,
              },
              {
                id: 'propagation-alerts' as const,
                labelEs: 'Alertas en tiempo real',
                labelEn: 'Live Propagation Alerts',
                icon: Radio,
              },
              {
                id: 'webhook-sync' as const,
                labelEs: 'Webhook Cloud Sync',
                labelEn: 'Cloud Sync Webhook',
                icon: Webhook,
              },
              {
                id: 'webhook-logs' as const,
                labelEs: 'Logs Webhooks (En vivo)',
                labelEn: 'Live Webhook Logs',
                icon: ScrollText,
              },
              {
                id: 'security' as const,
                labelEs: 'Correo Outlook y Resolutor',
                labelEn: 'Outlook Mail & Resolver',
                icon: ShieldCheck,
              },
              {
                id: 'analytics' as const,
                labelEs: 'Crecimiento DNS e ICANN',
                labelEn: 'DNS & ICANN Growth',
                icon: TrendingUp,
              },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-corporate cursor-pointer whitespace-nowrap ${
                  active ? 'dns-tab-btn-active' : 'nav-panel-btn'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FFE37D]' : ''}`} aria-hidden="true" />
                <span>{isEs ? item.labelEs : item.labelEn}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleResetZone}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg nav-panel-btn text-xs cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isEs ? 'Restablecer zona' : 'Reset zone'}</span>
        </button>
      </div>

      {/* TAB 1: ADVANCED DNS RECORDS */}
      {tab === 'records' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="rounded-xl p-4 surface-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder={
                    isEs
                      ? 'Buscar host, valor, tipo o propósito...'
                      : 'Search host, value, type, or purpose...'
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-lg dns-input text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D99A24]"
                />
              </div>

              <select
                aria-label={isEs ? 'Filtrar por tipo de registro' : 'Filter by record type'}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | DnsRecordType)}
                className="px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
              >
                <option value="ALL">{isEs ? 'Todos los tipos' : 'All types'}</option>
                {RECORD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openNewRecordForm}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Agregar registro DNS' : 'Add DNS record'}</span>
            </button>
          </div>

          {/* Add / Edit Record Form */}
          {showRecordForm && (
            <form
              onSubmit={handleSaveRecord}
              className="rounded-xl p-6 surface-card-gold space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {editingRecordId
                    ? isEs
                      ? 'Editar registro DNS'
                      : 'Edit DNS record'
                    : isEs
                      ? 'Crear nuevo registro DNS en zona .cosmic'
                      : 'Create new DNS record in .cosmic zone'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowRecordForm(false);
                    setEditingRecordId(null);
                    setRecError(null);
                  }}
                  className="text-xs text-[var(--text-muted)] hover:underline cursor-pointer"
                >
                  {isEs ? 'Cerrar' : 'Close'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Tipo' : 'Type'}
                  </label>
                  <select
                    value={recType}
                    onChange={(e) => {
                      const nextType = e.target.value as DnsRecordType;
                      setRecType(nextType);
                      setRecError(null);
                      if (nextType === 'SRV' && !recValue.includes('.')) {
                        setRecValue(`mail.${APEX_DOMAIN}.`);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  >
                    {RECORD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {recType === 'SRV' ? (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Servicio' : 'Service'}
                      </label>
                      <input
                        type="text"
                        value={recSrvService}
                        onChange={(e) => setRecSrvService(e.target.value)}
                        placeholder="_imaps"
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Protocolo' : 'Protocol'}
                      </label>
                      <select
                        value={recSrvProto}
                        onChange={(e) => setRecSrvProto(e.target.value as SrvProtocol)}
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      >
                        {SRV_PROTOCOLS.map((proto) => (
                          <option key={proto} value={proto}>
                            {proto}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Destino FQDN' : 'Target FQDN'}
                      </label>
                      <input
                        type="text"
                        value={recValue}
                        onChange={(e) => setRecValue(e.target.value)}
                        placeholder={`mail.${APEX_DOMAIN}.`}
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>
                  </>
                ) : recType === 'CAA' ? (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Host' : 'Host'}
                      </label>
                      <input
                        type="text"
                        value={recHost}
                        onChange={(e) => setRecHost(e.target.value)}
                        placeholder="@"
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Bandera' : 'Flag'}
                      </label>
                      <select
                        value={recCaaFlag}
                        onChange={(e) => setRecCaaFlag(Number(e.target.value) === 128 ? 128 : 0)}
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      >
                        <option value={0}>0 (std)</option>
                        <option value={128}>128 (critical)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Etiqueta' : 'Tag'}
                      </label>
                      <select
                        value={recCaaTag}
                        onChange={(e) => setRecCaaTag(e.target.value as CaaTag)}
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      >
                        {CAA_TAGS.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'CA / URI' : 'CA / URI'}
                      </label>
                      <input
                        type="text"
                        value={recCaaTarget}
                        onChange={(e) => setRecCaaTarget(e.target.value)}
                        placeholder={
                          recCaaTag === 'iodef'
                            ? `mailto:direccion@${APEX_DOMAIN}`
                            : 'letsencrypt.org'
                        }
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Host / Subdominio' : 'Host / Subdomain'}
                      </label>
                      <input
                        type="text"
                        value={recHost}
                        onChange={(e) => setRecHost(e.target.value)}
                        placeholder="@, api, _dmarc, prensa..."
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {isEs ? 'Valor / Destino' : 'Value / Target'}
                      </label>
                      <input
                        type="text"
                        value={recValue}
                        onChange={(e) => setRecValue(e.target.value)}
                        placeholder={
                          recType === 'A'
                            ? '34.149.182.90'
                            : recType === 'AAAA'
                              ? '2600:1901:0:b2e2::'
                              : recType === 'TXT'
                                ? 'v=spf1 mx a ~all'
                                : `www.${APEX_DOMAIN}.`
                        }
                        className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                      />
                    </div>
                  </>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    TTL
                  </label>
                  <select
                    value={recTtl}
                    onChange={(e) => setRecTtl(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  >
                    {TTL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isEs ? opt.labelEs : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {recType === 'SRV' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      {isEs ? 'Prioridad (RFC 2782)' : 'Priority (RFC 2782)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={65535}
                      value={recPriority}
                      onChange={(e) => setRecPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      {isEs ? 'Peso (Weight)' : 'Weight'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={65535}
                      value={recWeight}
                      onChange={(e) => setRecWeight(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      {isEs ? 'Puerto (Port)' : 'Port'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={65535}
                      value={recPort}
                      onChange={(e) => setRecPort(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                {recType === 'MX' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      {isEs ? 'Prioridad' : 'Priority'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={65535}
                      value={recPriority}
                      onChange={(e) => setRecPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                    />
                  </div>
                )}

                <div className={`${recType === 'MX' ? 'md:col-span-4' : 'md:col-span-5'} space-y-1`}>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Descripción / Propósito' : 'Description / Purpose'}
                  </label>
                  <input
                    type="text"
                    value={recDesc}
                    onChange={(e) => setRecDesc(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Enrutamiento, verificación de propiedad o política de seguridad...'
                        : 'Routing, ownership verification, or security policy...'
                    }
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs text-[var(--text-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                  <span>{editingRecordId ? (isEs ? 'Actualizar' : 'Update') : isEs ? 'Guardar' : 'Save'}</span>
                </button>
              </div>

              {recError && <p className="text-xs text-red-700 dark:text-red-300">{recError}</p>}
            </form>
          )}

          {/* DNS Records Table */}
          <div className="rounded-2xl dns-table-shell overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 dns-accent-text" aria-hidden="true" />
                <h4 className="font-display font-semibold text-sm text-[var(--text-primary)]">
                  {isEs ? 'Tabla de Registros DNS Autorizados' : 'Authorized DNS Records Table'}
                </h4>
              </div>
              <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                {filteredRecords.length} {isEs ? 'registros' : 'records'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="dns-table-head text-[11px] font-mono-tabular uppercase tracking-wider">
                    <th className="py-3 px-4">{isEs ? 'Tipo' : 'Type'}</th>
                    <th className="py-3 px-4">{isEs ? 'Host' : 'Host'}</th>
                    <th className="py-3 px-4">{isEs ? 'Valor / Destino' : 'Value / Target'}</th>
                    <th className="py-3 px-4">TTL</th>
                    <th className="py-3 px-4 text-center">{isEs ? 'Estado' : 'Status'}</th>
                    <th className="py-3 px-4 text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/40 text-xs">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 px-4 text-center text-[var(--text-muted)]"
                      >
                        {isEs
                          ? 'No hay registros que coincidan con el filtro actual.'
                          : 'No DNS records match the current filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const isCopied = copiedId === rec.id;
                      const formattedVal = formatRecordDisplayValue(rec);
                      return (
                        <tr
                          key={rec.id}
                          className="dns-table-row"
                        >
                          <td className="py-3 px-4 font-mono-tabular font-bold dns-accent-text whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded dns-type-chip">
                              {rec.type}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap">
                            <span>{rec.host}</span>
                            {rec.locked && (
                              <Lock
                                className="w-3 h-3 inline-block ml-1.5 dns-gold-text"
                                aria-label={isEs ? 'Registro protegido' : 'Protected record'}
                              />
                            )}
                          </td>
                          <td className="py-3 px-4 max-w-sm">
                            <p
                              className="font-mono-tabular text-[var(--text-primary)] truncate"
                              title={formattedVal}
                            >
                              {formattedVal}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {isEs ? rec.descriptionEs : rec.descriptionEn}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                            {formatTtl(rec.ttl)}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleRecordVerified(rec.id)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                                rec.verified
                                  ? 'dns-status-ok'
                                  : 'dns-status-warn'
                              }`}
                            >
                              {rec.verified ? (isEs ? 'Activo' : 'Active') : isEs ? 'Pausa' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(rec.id, formattedVal)}
                                title={isEs ? 'Copiar valor' : 'Copy value'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#D99A24] cursor-pointer"
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5 dns-accent-text" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditRecord(rec)}
                                title={isEs ? 'Editar registro' : 'Edit record'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#06489A] dark:hover:text-[#6EE7B7] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!rec.locked && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRecord(rec)}
                                  title={isEs ? 'Eliminar registro' : 'Delete record'}
                                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: ADVANCED CNAME & TXT MANAGEMENT */}
      {tab === 'cname-txt' && (
        <AdvancedCnameTxtPanel
          isEs={isEs}
          apexDomain={APEX_DOMAIN}
          records={records}
          onCreateRecord={(record) => {
            pendingSyncEventRef.current = 'dns.record.created';
            setRecords((prev) => [
              ...prev,
              {
                id: `rec-${record.type.toLowerCase()}-${Date.now()}`,
                ...record,
                verified: true,
              },
            ]);
          }}
          onUpdateRecord={(id, patch) => {
            pendingSyncEventRef.current = 'dns.record.updated';
            setRecords((prev) =>
              prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
            );
          }}
          onDeleteRecord={(id) => {
            pendingSyncEventRef.current = 'dns.record.deleted';
            setRecords((prev) => prev.filter((item) => item.id !== id || item.locked));
          }}
        />
      )}

      {/* TAB 2: CORPORATE CAA & SRV POLICIES */}
      {tab === 'caa-srv' && (
        <div className="space-y-6">
          {/* Interactive Per-CA CAA Validation Form (DigiCert, Let's Encrypt, Sectigo) */}
          <section className="rounded-2xl p-6 surface-card space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tabular dns-gold-text">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>RFC 8659 · RFC 8657 · {APEX_DOMAIN}</span>
                </div>
                <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {isEs
                    ? 'Validador Interactivo CAA por Entidad Emisora'
                    : 'Interactive CAA Validator by Certificate Authority'}
                </h4>
                <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
                  {isEs
                    ? 'Seleccione DigiCert, Let’s Encrypt o Sectigo para simular la resolución jerárquica DNS, validar parámetros ACME y autorizar la política exacta con un clic.'
                    : 'Select DigiCert, Let’s Encrypt, or Sectigo to simulate DNS tree-climbing lookup, validate ACME parameters, and authorize the exact policy in one click.'}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono-tabular font-semibold shrink-0 ${
                  caValidationResult.overallStatus === 'authorized'
                    ? 'dns-status-ok'
                    : caValidationResult.overallStatus === 'blocked'
                      ? 'bg-red-500/15 border border-red-400/40 text-red-700 dark:text-red-300'
                      : 'dns-status-warn'
                }`}
              >
                {caValidationResult.overallStatus === 'authorized'
                  ? isEs
                    ? 'Autorizada'
                    : 'Authorized'
                  : caValidationResult.overallStatus === 'blocked'
                    ? isEs
                      ? 'Bloqueada / Requiere ajuste'
                      : 'Blocked / Needs update'
                    : isEs
                      ? 'Advertencia'
                      : 'Warning'}
              </span>
            </div>

            {/* CA Selector Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {CA_ISSUER_PROFILES.map((profile) => {
                const isSelected = profile.id === valCaId;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      setValCaId(profile.id);
                      setValFlag(profile.defaultFlag);
                      setValAccountUri('');
                      setValFeedback(null);
                      setValHasRun(false);
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-corporate ${
                      isSelected ? 'dns-tab-btn-active' : 'nav-panel-btn'
                    }`}
                  >
                    <Shield className={`w-3.5 h-3.5 ${isSelected ? 'text-[#FFE37D]' : ''}`} aria-hidden="true" />
                    <span>{profile.name}</span>
                    <span className="font-mono-tabular text-[11px] opacity-85">
                      ({profile.domain})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl p-3.5 dns-subrow text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">{activeCaProfile.name}:</strong>{' '}
              {isEs ? activeCaProfile.noteEs : activeCaProfile.noteEn}
            </div>

            <form onSubmit={handleRunCaValidation} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Host / Subdominio' : 'Host / Subdomain'}
                  </label>
                  <input
                    type="text"
                    value={valHost}
                    onChange={(e) => {
                      setValHost(e.target.value);
                      setValFeedback(null);
                    }}
                    placeholder="@, www, mail..."
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Tipo de certificado' : 'Certificate type'}
                  </label>
                  <select
                    value={valCertType}
                    onChange={(e) => {
                      setValCertType(e.target.value as 'issue' | 'issuewild');
                      setValFeedback(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular"
                  >
                    <option value="issue">{isEs ? 'issue (Estándar)' : 'issue (Standard)'}</option>
                    <option value="issuewild">{isEs ? 'issuewild (Wildcard *.)' : 'issuewild (Wildcard *.)'}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Método ACME' : 'ACME method'}
                  </label>
                  <select
                    value={valMethod}
                    onChange={(e) => {
                      setValMethod(e.target.value as AcmeValidationMethod);
                      setValFeedback(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular"
                  >
                    <option value="any">{isEs ? 'Cualquiera' : 'Any method'}</option>
                    {activeCaProfile.recommendedMethods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Bandera (Flag)' : 'Flag'}
                  </label>
                  <select
                    value={valFlag}
                    onChange={(e) => setValFlag(Number(e.target.value) === 128 ? 128 : 0)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular"
                  >
                    <option value={0}>0 (std)</option>
                    <option value={128}>128 (critical)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    accounturi ({isEs ? 'Opcional' : 'Optional'})
                  </label>
                  <input
                    type="text"
                    value={valAccountUri}
                    onChange={(e) => {
                      setValAccountUri(e.target.value);
                      setValFeedback(null);
                    }}
                    placeholder={activeCaProfile.accountUriExample}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={valRequireIodef}
                      onChange={(e) => setValRequireIodef(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    <span>{isEs ? 'Exigir canal iodef' : 'Require iodef channel'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={valStrictWildcard}
                      onChange={(e) => setValStrictWildcard(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    <span>{isEs ? 'Validación issuewild estricta' : 'Strict issuewild check'}</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#FFE37D]" aria-hidden="true" />
                    <span>{isEs ? `Validar ${activeCaProfile.name}` : `Validate ${activeCaProfile.name}`}</span>
                  </button>
                  {!caValidationResult.isExplicitlyAllowed && (
                    <button
                      type="button"
                      onClick={handleAuthorizeValidatedCa}
                      disabled={!caValidationResult.accountUriValid}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg nav-panel-btn text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5 dns-gold-text" aria-hidden="true" />
                      <span>
                        {isEs
                          ? `Autorizar ${activeCaProfile.name} en zona`
                          : `Authorize ${activeCaProfile.name} in zone`}
                      </span>
                    </button>
                  )}
                  {valRequireIodef && !caValidationResult.hasIodefPolicy && (
                    <button
                      type="button"
                      onClick={handleAddRecommendedIodef}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg nav-panel-btn text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 dns-accent-text" aria-hidden="true" />
                      <span>{isEs ? 'Añadir iodef' : 'Add iodef'}</span>
                    </button>
                  )}
                </div>
              </div>
            </form>

            {/* Canonical Record Preview */}
            <div className="rounded-xl p-3.5 dns-subrow flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  {isEs ? 'Registro CAA canónico generado (RFC 8659):' : 'Generated canonical CAA record (RFC 8659):'}
                </p>
                <p className="text-xs font-mono-tabular dns-gold-text break-all">
                  {`${caValidationResult.cleanHost} 86400 IN CAA ${caValidationResult.canonicalValue}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `ca-val-${valCaId}`,
                    `${caValidationResult.cleanHost} 86400 IN CAA ${caValidationResult.canonicalValue}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg nav-panel-btn text-xs shrink-0 cursor-pointer"
              >
                {copiedId === `ca-val-${valCaId}` ? (
                  <Check className="w-3.5 h-3.5 dns-accent-text" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === `ca-val-${valCaId}` ? (isEs ? 'Copiado' : 'Copied') : isEs ? 'Copiar' : 'Copy'}</span>
              </button>
            </div>

            {valFeedback && valHasRun && (
              <p
                className={`text-xs font-medium ${
                  caValidationResult.overallStatus === 'authorized'
                    ? 'dns-accent-text'
                    : caValidationResult.overallStatus === 'blocked'
                      ? 'text-red-700 dark:text-red-300'
                      : 'dns-gold-text'
                }`}
              >
                {valFeedback}
              </p>
            )}

            {/* Validation Rule Results */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {caValidationResult.checks.map((chk) => (
                <div key={chk.id} className="rounded-xl p-3.5 dns-subrow flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {isEs ? chk.labelEs : chk.labelEn}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isEs ? chk.detailEs : chk.detailEn}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono-tabular font-semibold shrink-0 ${
                      chk.status === 'pass'
                        ? 'dns-status-ok'
                        : chk.status === 'fail'
                          ? 'bg-red-500/15 border border-red-400/40 text-red-700 dark:text-red-300'
                          : 'dns-status-warn'
                    }`}
                  >
                    {chk.status === 'pass' ? 'OK' : chk.status === 'fail' ? (isEs ? 'Falla' : 'Fail') : isEs ? 'Aviso' : 'Warn'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* CAA Policy Manager (RFC 8659) */}
          <div className="space-y-4">
            <form onSubmit={handleAddQuickCaa} className="rounded-xl p-6 surface-card-gold space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="font-display text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                    <Shield className="w-4 h-4 dns-gold-text" aria-hidden="true" />
                    <span>
                      {isEs
                        ? 'Políticas de Autoridad Certificadora CAA (RFC 8659)'
                        : 'Certificate Authority Authorization CAA Policies (RFC 8659)'}
                    </span>
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {isEs
                      ? 'Restrinja qué autoridades pueden emitir certificados SSL/TLS estándar (issue), comodín (issuewild) y defina el canal de reportes de incidentes (iodef).'
                      : 'Restrict which authorities may issue standard (issue) and wildcard (issuewild) SSL/TLS certificates and set the incident reporting channel (iodef).'}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular dns-gold-text whitespace-nowrap">
                  {caaRecords.length} {isEs ? 'políticas CAA' : 'CAA policies'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {isEs ? 'Plantillas rápidas:' : 'Quick presets:'}
                </span>
                {CORPORATE_CAA_PRESETS.map((preset) => (
                  <button
                    key={preset.labelEn}
                    type="button"
                    onClick={() => {
                      setCaaHostInput(preset.host);
                      setCaaFlagInput(preset.flag);
                      setCaaTagInput(preset.tag);
                      setCaaTargetInput(preset.target);
                      setCaaError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#D99A24]/40 bg-[#D99A24]/10 hover:bg-[#D99A24]/20 text-[11px] font-medium text-[#061A40] dark:text-[#FFD86A] cursor-pointer transition-colors"
                  >
                    {isEs ? preset.labelEs : preset.labelEn}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Host
                  </label>
                  <input
                    type="text"
                    value={caaHostInput}
                    onChange={(e) => setCaaHostInput(e.target.value)}
                    placeholder="@"
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Bandera (Flag)' : 'Flag'}
                  </label>
                  <select
                    value={caaFlagInput}
                    onChange={(e) => setCaaFlagInput(Number(e.target.value) === 128 ? 128 : 0)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  >
                    <option value={0}>0 (std)</option>
                    <option value={128}>128 (critical)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Etiqueta (Tag)' : 'Tag'}
                  </label>
                  <select
                    value={caaTagInput}
                    onChange={(e) => setCaaTagInput(e.target.value as CaaTag)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  >
                    {CAA_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Valor (CA o URI iodef)' : 'Value (CA or iodef URI)'}
                  </label>
                  <input
                    type="text"
                    value={caaTargetInput}
                    onChange={(e) => setCaaTargetInput(e.target.value)}
                    placeholder={
                      caaTagInput === 'iodef'
                        ? `mailto:direccion@${APEX_DOMAIN}`
                        : 'pki.goog'
                    }
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                  <span>{isEs ? 'Agregar CAA' : 'Add CAA'}</span>
                </button>
              </div>
              {caaError && <p className="text-xs text-red-700 dark:text-red-300">{caaError}</p>}
            </form>

            <div className="rounded-2xl dns-table-shell overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="dns-table-head text-[11px] font-mono-tabular uppercase tracking-wider">
                      <th className="py-3 px-4">Host</th>
                      <th className="py-3 px-3 text-center">Flag</th>
                      <th className="py-3 px-4">Tag</th>
                      <th className="py-3 px-4">{isEs ? 'CA / Destino' : 'CA / Value'}</th>
                      <th className="py-3 px-3">TTL</th>
                      <th className="py-3 px-3 text-center">{isEs ? 'Estado' : 'Status'}</th>
                      <th className="py-3 px-4 text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/40">
                    {caaRecords.map((rec) => {
                      const parsed = parseCaaString(rec.value);
                      const flag = rec.caaFlag ?? parsed?.flag ?? 0;
                      const tag = rec.caaTag ?? parsed?.tag ?? 'issue';
                      const target = rec.caaTarget ?? parsed?.target ?? rec.value;
                      return (
                        <tr
                          key={rec.id}
                          className="dns-table-row"
                        >
                          <td className="py-3 px-4 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap">
                            {rec.host}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tabular whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                flag === 128
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                              }`}
                            >
                              {flag}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular font-semibold dns-accent-text whitespace-nowrap">
                            {tag}
                          </td>
                          <td className="py-3 px-4 max-w-xs">
                            <p className="font-mono-tabular text-[var(--text-primary)] truncate" title={target}>
                              {target}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {isEs ? rec.descriptionEs : rec.descriptionEn}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                            {formatTtl(rec.ttl)}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleRecordVerified(rec.id)}
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                                rec.verified
                                  ? 'dns-status-ok'
                                  : 'dns-status-warn'
                              }`}
                            >
                              {rec.verified ? (isEs ? 'Activo' : 'Active') : isEs ? 'Pausa' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(rec.id, rec.value)}
                                title={isEs ? 'Copiar política' : 'Copy policy'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#D99A24] cursor-pointer"
                              >
                                {copiedId === rec.id ? (
                                  <Check className="w-3.5 h-3.5 dns-accent-text" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  openEditRecord(rec);
                                  setTab('records');
                                }}
                                title={isEs ? 'Editar registro' : 'Edit record'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#06489A] dark:hover:text-[#6EE7B7] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!rec.locked && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRecord(rec)}
                                  title={isEs ? 'Eliminar registro' : 'Delete record'}
                                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* SRV Service Manager (RFC 2782) */}
          <div className="space-y-4">
            <form onSubmit={handleAddQuickSrv} className="rounded-xl p-6 surface-card space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="font-display text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                    <Server className="w-4 h-4 dns-accent-text" aria-hidden="true" />
                    <span>
                      {isEs
                        ? 'Registros de Servicios Corporativos SRV (RFC 2782)'
                        : 'Corporate SRV Service Records (RFC 2782)'}
                    </span>
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {isEs
                      ? 'Configure descubrimiento automático para correo cifrado, calendarios CalDAV, contactos CardDAV, telefonía SIP y mensajería con prioridad, peso y puerto.'
                      : 'Configure automatic discovery for encrypted mail, CalDAV calendars, CardDAV contacts, SIP telephony, and messaging with priority, weight, and port.'}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular dns-accent-text whitespace-nowrap">
                  {srvRecords.length} {isEs ? 'servicios SRV' : 'SRV services'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {isEs ? 'Servicios frecuentes:' : 'Common services:'}
                </span>
                {CORPORATE_SRV_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSrvServiceInput(preset.service);
                      setSrvProtoInput(preset.proto);
                      setSrvPriorityInput(preset.priority);
                      setSrvWeightInput(preset.weight);
                      setSrvPortInput(preset.port);
                      setSrvTargetInput(preset.target);
                      setSrvError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)]/70 hover:border-[#D99A24] text-[11px] font-mono-tabular font-medium dns-accent-text cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Servicio' : 'Service'}
                  </label>
                  <input
                    type="text"
                    value={srvServiceInput}
                    onChange={(e) => setSrvServiceInput(e.target.value)}
                    placeholder="_imaps"
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Proto' : 'Proto'}
                  </label>
                  <select
                    value={srvProtoInput}
                    onChange={(e) => setSrvProtoInput(e.target.value as SrvProtocol)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  >
                    {SRV_PROTOCOLS.map((proto) => (
                      <option key={proto} value={proto}>
                        {proto}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Prior.' : 'Prio.'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={65535}
                    value={srvPriorityInput}
                    onChange={(e) => setSrvPriorityInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Peso' : 'Weight'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={65535}
                    value={srvWeightInput}
                    onChange={(e) => setSrvWeightInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Puerto' : 'Port'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={srvPortInput}
                    onChange={(e) => setSrvPortInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isEs ? 'Destino FQDN' : 'Target FQDN'}
                  </label>
                  <input
                    type="text"
                    value={srvTargetInput}
                    onChange={(e) => setSrvTargetInput(e.target.value)}
                    placeholder={`mail.${APEX_DOMAIN}.`}
                    className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                  <span>{isEs ? 'Agregar SRV' : 'Add SRV'}</span>
                </button>
              </div>
              {srvError && <p className="text-xs text-red-700 dark:text-red-300">{srvError}</p>}
            </form>

            <div className="rounded-2xl dns-table-shell overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="dns-table-head text-[11px] font-mono-tabular uppercase tracking-wider">
                      <th className="py-3 px-4">{isEs ? 'Servicio / Protocolo' : 'Service / Protocol'}</th>
                      <th className="py-3 px-3 text-center">{isEs ? 'Prioridad' : 'Priority'}</th>
                      <th className="py-3 px-3 text-center">{isEs ? 'Peso' : 'Weight'}</th>
                      <th className="py-3 px-3 text-center">{isEs ? 'Puerto' : 'Port'}</th>
                      <th className="py-3 px-4">{isEs ? 'Host Destino' : 'Target Host'}</th>
                      <th className="py-3 px-3">TTL</th>
                      <th className="py-3 px-3 text-center">{isEs ? 'Estado' : 'Status'}</th>
                      <th className="py-3 px-4 text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/40">
                    {srvRecords.map((rec) => {
                      const formatted = formatRecordDisplayValue(rec);
                      return (
                        <tr
                          key={rec.id}
                          className="dns-table-row"
                        >
                          <td className="py-3 px-4 font-mono-tabular font-semibold dns-accent-text whitespace-nowrap">
                            {rec.host}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tabular text-[var(--text-primary)]">
                            {rec.priority ?? 10}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tabular text-[var(--text-primary)]">
                            {rec.weight ?? 1}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-tabular font-semibold dns-gold-text">
                            {rec.port ?? 443}
                          </td>
                          <td className="py-3 px-4 max-w-xs">
                            <p className="font-mono-tabular text-[var(--text-primary)] truncate" title={rec.value}>
                              {rec.value}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {isEs ? rec.descriptionEs : rec.descriptionEn}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                            {formatTtl(rec.ttl)}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleRecordVerified(rec.id)}
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                                rec.verified
                                  ? 'dns-status-ok'
                                  : 'dns-status-warn'
                              }`}
                            >
                              {rec.verified ? (isEs ? 'Activo' : 'Active') : isEs ? 'Pausa' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(rec.id, `${rec.host} ${formatted}`)}
                                title={isEs ? 'Copiar SRV' : 'Copy SRV'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#D99A24] cursor-pointer"
                              >
                                {copiedId === rec.id ? (
                                  <Check className="w-3.5 h-3.5 dns-accent-text" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  openEditRecord(rec);
                                  setTab('records');
                                }}
                                title={isEs ? 'Editar registro' : 'Edit record'}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#06489A] dark:hover:text-[#6EE7B7] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!rec.locked && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRecord(rec)}
                                  title={isEs ? 'Eliminar registro' : 'Delete record'}
                                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CORPORATE .COSMIC SUBDOMAINS */}
      {tab === 'subdomains' && (
        <div className="space-y-5">
          {/* Create Subdomain Form */}
          <form onSubmit={handleCreateSubdomain} className="rounded-xl p-6 surface-card-gold space-y-4">
            <div className="space-y-1">
              <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {isEs
                  ? 'Aprovisionar Nuevo Subdominio Corporativo .cosmic'
                  : 'Provision New Corporate .cosmic Subdomain'}
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                {isEs
                  ? 'Al crear un subdominio aquí se sincroniza automáticamente su registro DNS correspondiente (CNAME, A o AAAA) en la zona ellohiwmuniversal.cosmic.'
                  : 'Creating a subdomain here automatically synchronizes its matching DNS record (CNAME, A, or AAAA) into the ellohiwmuniversal.cosmic zone.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'Subdominio' : 'Subdomain'}
                </label>
                <div className="flex items-center rounded-lg dns-input overflow-hidden">
                  <input
                    type="text"
                    value={subPrefix}
                    onChange={(e) => setSubPrefix(e.target.value)}
                    placeholder="prensa, api, inversores..."
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-tabular bg-transparent text-[var(--text-primary)] focus:outline-none"
                  />
                  <span className="px-2.5 py-2 text-[11px] font-mono-tabular font-semibold dns-gold-text bg-[var(--surface-subtle)] border-l border-[var(--border-subtle)] whitespace-nowrap">
                    .{APEX_DOMAIN}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'División' : 'Division'}
                </label>
                <select
                  value={subDivision}
                  onChange={(e) => setSubDivision(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg dns-input text-xs text-[var(--text-primary)]"
                >
                  <option value="CORP">CORP · Matrix</option>
                  {CORPORATE_DIVISIONS.map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'Registro' : 'Record'}
                </label>
                <select
                  value={subType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'CNAME' | 'A' | 'AAAA';
                    setSubType(nextType);
                    setSubTarget(
                      nextType === 'A'
                        ? '34.149.182.90'
                        : nextType === 'AAAA'
                          ? '2600:1901:0:b2e2::'
                          : `www.${APEX_DOMAIN}.`
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                >
                  <option value="CNAME">CNAME</option>
                  <option value="A">A</option>
                  <option value="AAAA">AAAA</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'Destino DNS' : 'DNS target'}
                </label>
                <input
                  type="text"
                  value={subTarget}
                  onChange={(e) => setSubTarget(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <div className="md:col-span-3 space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'Ruta interna en la plataforma' : 'Internal platform route'}
                </label>
                <input
                  type="text"
                  value={subRoute}
                  onChange={(e) => setSubRoute(e.target.value)}
                  placeholder="/#divisiones"
                  className="w-full px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                />
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {isEs ? 'Entorno / Estado' : 'Environment / Status'}
                </label>
                <select
                  value={subStatus}
                  onChange={(e) =>
                    setSubStatus(e.target.value as CosmicSubdomainEntry['status'])
                  }
                  className="w-full px-3 py-2 rounded-lg dns-input text-xs text-[var(--text-primary)]"
                >
                  <option value="active">{isEs ? 'Activo (Producción)' : 'Active (Production)'}</option>
                  <option value="staging">{isEs ? 'Pruebas (Staging)' : 'Staging'}</option>
                  <option value="forwarding">{isEs ? 'Redirección' : 'Forwarding'}</option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Crear' : 'Create'}</span>
              </button>
            </div>

            {subError && <p className="text-xs text-red-700 dark:text-red-300">{subError}</p>}
          </form>

          {/* Subdomains Table */}
          <div className="rounded-2xl dns-table-shell overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="dns-table-head text-[11px] font-mono-tabular uppercase tracking-wider">
                    <th className="py-3 px-5">{isEs ? 'Subdominio .cosmic' : '.cosmic Subdomain'}</th>
                    <th className="py-3 px-4">{isEs ? 'División' : 'Division'}</th>
                    <th className="py-3 px-4">{isEs ? 'Apunta a (DNS)' : 'DNS Target'}</th>
                    <th className="py-3 px-3 text-center">TLS 1.3</th>
                    <th className="py-3 px-3 text-center">DNSSEC</th>
                    <th className="py-3 px-3 text-center">Anycast</th>
                    <th className="py-3 px-5 text-right">{isEs ? 'Acciones' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/40">
                  {subdomains.map((sub) => (
                    <tr
                      key={sub.id}
                      className="dns-table-row"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 dns-accent-text shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                              {sub.hostname}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                              {sub.internalRoute} · {sub.status}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[var(--text-primary)]">
                          {isEs ? sub.divisionLabelEs : sub.divisionLabelEn}
                        </p>
                        <p className="text-[11px] font-mono-tabular dns-gold-text">
                          {sub.divisionCode}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                        <span className="dns-accent-text font-semibold mr-1.5">
                          {sub.recordType}
                        </span>
                        <span>{sub.target}</span>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleSubdomainFlag(sub.id, 'tlsEnforced')}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                            sub.tlsEnforced
                              ? 'dns-status-ok'
                              : 'border-[#061A40]/15 dark:border-white/15 text-[var(--text-muted)]'
                          }`}
                        >
                          {sub.tlsEnforced ? 'ON' : 'OFF'}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleSubdomainFlag(sub.id, 'dnssecSigned')}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                            sub.dnssecSigned
                              ? 'dns-type-chip'
                              : 'border-[#061A40]/15 dark:border-white/15 text-[var(--text-muted)]'
                          }`}
                        >
                          {sub.dnssecSigned ? 'ON' : 'OFF'}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleSubdomainFlag(sub.id, 'anycastProxy')}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                            sub.anycastProxy
                              ? 'border-[#D99A24]/50 bg-[#D99A24]/10 dns-gold-text'
                              : 'border-[#061A40]/15 dark:border-white/15 text-[var(--text-muted)]'
                          }`}
                        >
                          {sub.anycastProxy ? 'ON' : 'OFF'}
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(sub.id, `https://${sub.hostname}`)}
                            title={isEs ? 'Copiar URL' : 'Copy URL'}
                            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[#D99A24] cursor-pointer"
                          >
                            {copiedId === sub.id ? (
                              <Check className="w-3.5 h-3.5 dns-accent-text" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {sub.prefix !== 'www' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSubdomain(sub)}
                              title={isEs ? 'Eliminar subdominio' : 'Delete subdomain'}
                              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE AUTOMATED HEALTH CHECK & DNSSEC */}
      {tab === 'health' && (
        <CosmicHealthCheckPanel
          records={records}
          onFixOutlookDns={handleApplyOutlookPreset}
        />
      )}

      {/* TAB 3B: REAL-TIME DNS PROPAGATION NOTIFICATIONS */}
      {tab === 'propagation-alerts' && (
        <DnsPropagationNotificationsPanel
          records={records.map((r) => ({
            id: r.id,
            type: r.type,
            host: r.host,
            value: r.value,
            ttl: r.ttl,
          }))}
        />
      )}

      {/* TAB 1B: CLOUDFLARE & .COSMIC REAL-TIME SYNC PANEL */}
      {tab === 'cloudflare-cosmic' && (
        <CloudflareCosmicSyncPanel
          records={records}
          syncConfig={syncConfig}
          onSyncConfigChange={setSyncConfig}
          providerStatuses={syncProviderStatuses}
          secretConfiguredInEnv={syncSecretConfigured}
          deliveries={syncDeliveries}
          syncing={syncingWebhook}
          lastError={syncWebhookError}
          onAddRecord={(rec: Omit<CloudflareCosmicRecord, 'id'>) => {
            const created: DnsRecordItem = {
              ...rec,
              id: `cf-cosmic-${Date.now()}`,
            };
            const nextRecords = [...records, created];
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              void triggerDnsWebhookSync('dns.cloudflare.cosmic_record_added', nextRecords);
            }
          }}
          onUpdateRecord={(id, patch) => {
            const nextRecords = records.map((r) => (r.id === id ? { ...r, ...patch } : r));
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              void triggerDnsWebhookSync('dns.cloudflare.cosmic_record_updated', nextRecords);
            }
          }}
          onDeleteRecord={(id) => {
            const nextRecords = records.filter((r) => r.id !== id);
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              void triggerDnsWebhookSync('dns.cloudflare.cosmic_record_deleted', nextRecords);
            }
          }}
          onToggleLock={(id) => {
            const nextRecords = records.map((r) =>
              r.id === id ? { ...r, locked: !r.locked } : r
            );
            setRecords(nextRecords);
          }}
          onSyncCloudflare={() => void triggerDnsWebhookSync('dns.cloudflare.cosmic_sync', records)}
          onApplyOutlookFix={handleApplyOutlookPreset}
        />
      )}

      {/* TAB 1C: CLOUDFLARE & AWS ROUTE53 DUAL AUTO-SYNC MANAGER */}
      {tab === 'cf-route53' && (
        <CloudflareRoute53Manager
          records={records}
          syncConfig={syncConfig}
          onSyncConfigChange={setSyncConfig}
          providerStatuses={syncProviderStatuses}
          deliveries={syncDeliveries}
          syncing={syncingWebhook}
          lastError={syncWebhookError}
          onAddRecord={(rec) => {
            const created: DnsRecordItem = {
              ...rec,
              id: `cfr53-${Date.now()}`,
            };
            const nextRecords = [...records, created];
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              const targets = syncConfig.providers.filter(
                (p) => p === 'cloudflare' || p === 'aws-route53'
              );
              void triggerDnsWebhookSync(
                'dns.cf_route53.record_added',
                nextRecords,
                targets.length > 0 ? targets : ['cloudflare', 'aws-route53']
              );
            }
          }}
          onUpdateRecord={(id, patch) => {
            const nextRecords = records.map((r) => (r.id === id ? { ...r, ...patch } : r));
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              const targets = syncConfig.providers.filter(
                (p) => p === 'cloudflare' || p === 'aws-route53'
              );
              void triggerDnsWebhookSync(
                'dns.cf_route53.record_updated',
                nextRecords,
                targets.length > 0 ? targets : ['cloudflare', 'aws-route53']
              );
            }
          }}
          onDeleteRecord={(id) => {
            const nextRecords = records.filter((r) => r.id !== id);
            setRecords(nextRecords);
            if (syncConfig.autoSync) {
              const targets = syncConfig.providers.filter(
                (p) => p === 'cloudflare' || p === 'aws-route53'
              );
              void triggerDnsWebhookSync(
                'dns.cf_route53.record_deleted',
                nextRecords,
                targets.length > 0 ? targets : ['cloudflare', 'aws-route53']
              );
            }
          }}
          onToggleLock={(id) => {
            setRecords(records.map((r) => (r.id === id ? { ...r, locked: !r.locked } : r)));
          }}
          onSyncBoth={() => {
            const targets = syncConfig.providers.filter(
              (p) => p === 'cloudflare' || p === 'aws-route53'
            );
            void triggerDnsWebhookSync(
              'dns.cf_route53.manual_sync',
              records,
              targets.length > 0 ? targets : ['cloudflare', 'aws-route53']
            );
          }}
        />
      )}

      {/* TAB 3B: REAL-TIME CLOUD DNS SYNC WEBHOOK */}
      {tab === 'webhook-sync' && (
        <DnsSyncWebhookPanel
          recordCount={records.length}
          config={syncConfig}
          onConfigChange={setSyncConfig}
          providerStatuses={syncProviderStatuses}
          secretConfiguredInEnv={syncSecretConfigured}
          deliveries={syncDeliveries}
          syncing={syncingWebhook}
          lastError={syncWebhookError}
          onManualSync={() => void triggerDnsWebhookSync('dns.manual.synced', records)}
        />
      )}

      {/* TAB 3C: REAL-TIME INCOMING DNS & PROPAGATION WEBHOOK LOGS */}
      {tab === 'webhook-logs' && (
        <DnsWebhookLogsTab zone={APEX_DOMAIN} />
      )}

      {/* TAB 4: OUTLOOK MAIL AUTH, DNSSEC & LIVE INTERNAL RESOLVER */}
      {tab === 'security' && (
        <div className="space-y-5">
          {/* Microsoft Outlook Association Banner */}
          <section className="rounded-xl p-5 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 dns-gold-text" aria-hidden="true" />
                <h4 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {isEs
                    ? 'Asociación Corporativa a Microsoft Outlook (@ellohiwmuniversal.cosmic)'
                    : 'Microsoft Outlook Corporate Association (@ellohiwmuniversal.cosmic)'}
                </h4>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {isEs
                  ? `Buzón ejecutivo ${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail} asociado a ${OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount} · MX (${OUTLOOK_COSMIC_CONFIG.mxPrimaryHost}), Autodiscover (${OUTLOOK_COSMIC_CONFIG.autodiscoverHost}), SPF Outlook, DKIM y SRV (${outlookSyncStatus.syncedCount}/${outlookSyncStatus.totalChecks}).`
                  : `Executive mailbox ${OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail} linked to ${OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount} · MX (${OUTLOOK_COSMIC_CONFIG.mxPrimaryHost}), Autodiscover (${OUTLOOK_COSMIC_CONFIG.autodiscoverHost}), Outlook SPF, DKIM, and SRV (${outlookSyncStatus.syncedCount}/${outlookSyncStatus.totalChecks}).`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-mono-tabular font-semibold ${
                  outlookSyncStatus.allSynced ? 'dns-status-ok' : 'dns-status-warn'
                }`}
              >
                {outlookSyncStatus.allSynced
                  ? isEs
                    ? 'Outlook Sincronizado'
                    : 'Outlook Synced'
                  : isEs
                    ? `${outlookSyncStatus.syncedCount}/${outlookSyncStatus.totalChecks} Registros`
                    : `${outlookSyncStatus.syncedCount}/${outlookSyncStatus.totalChecks} Records`}
              </span>
              {!outlookSyncStatus.allSynced && (
                <button
                  type="button"
                  onClick={handleApplyOutlookPreset}
                  className="px-3.5 py-1.5 rounded-lg dns-cta-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {isEs ? 'Completar DNS Outlook' : 'Sync Outlook DNS'}
                </button>
              )}
            </div>
          </section>
          {/* Authoritative Nodes Health */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { name: AUTHORITATIVE_NAMESERVERS[0], ip: '34.149.182.90', key: 'ns1', location: 'Primary NS' },
              { name: AUTHORITATIVE_NAMESERVERS[1], ip: '34.149.182.91', key: 'ns2', location: 'Secondary NS' },
              { name: 'Anycast Europe Edge', ip: '34.149.182.92', key: 'anycastEu', location: 'Frankfurt / Madrid' },
              { name: 'Anycast Asia-Pacific', ip: '34.149.182.94', key: 'anycastAp', location: 'Tokyo / Singapore' },
            ].map((node) => {
              const isResolved = propagationStatus[node.key];
              return (
                <div
                  key={node.key}
                  className="p-4 rounded-xl surface-card flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)] block truncate">
                      {node.name}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] block">
                      {node.ip} · {node.location}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                      isResolved
                        ? 'dns-status-ok'
                        : 'dns-status-warn'
                    }`}
                  >
                    {checking ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    <span>{checking ? 'Sync' : 'OK'}</span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* DNSSEC & Mail Auth Audit */}
            <div className="rounded-xl p-6 surface-card space-y-4">
              <h4 className="font-display text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Shield className="w-4 h-4 dns-gold-text" aria-hidden="true" />
                <span>
                  {isEs
                    ? 'Auditoría DNSSEC, CAA y Autenticación de Correo'
                    : 'DNSSEC, CAA & Mail Authentication Audit'}
                </span>
              </h4>

              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'DNSSEC (DS · Alg 13 ECDSAP256SHA256)', ok: mailAuthSummary.hasDs },
                  { label: 'CAA issue (Autoridad de emisión SSL)', ok: mailAuthSummary.hasCaa },
                  { label: 'CAA issuewild (Política wildcard)', ok: mailAuthSummary.hasCaaWild },
                  { label: 'CAA iodef (Reporte de incidentes SSL)', ok: mailAuthSummary.hasIodef },
                  {
                    label: isEs
                      ? `SRV corporativos (${mailAuthSummary.srvCount} activos)`
                      : `Corporate SRV (${mailAuthSummary.srvCount} configured)`,
                    ok: mailAuthSummary.srvCount > 0,
                  },
                  { label: 'MX (Correo @ellohiwmuniversal.cosmic)', ok: mailAuthSummary.hasMx },
                  { label: 'SPF (Política v=spf1)', ok: mailAuthSummary.hasSpf },
                  { label: 'DMARC (_dmarc TXT)', ok: mailAuthSummary.hasDmarc },
                ].map((check) => (
                  <div
                    key={check.label}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-lg dns-subrow"
                  >
                    <span className="text-[var(--text-primary)] font-medium">
                      {check.label}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        check.ok
                          ? 'dns-status-ok'
                          : 'dns-status-warn'
                      }`}
                    >
                      {check.ok ? (isEs ? 'Configurado' : 'Configured') : isEs ? 'Falta' : 'Missing'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Internal .cosmic Resolver Test */}
            <div className="rounded-xl p-6 surface-card space-y-4">
              <h4 className="font-display text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                <Search className="w-4 h-4 dns-accent-text" aria-hidden="true" />
                <span>
                  {isEs ? 'Prueba del Resolutor Interno .cosmic' : 'Internal .cosmic Resolver Lookup'}
                </span>
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                {isEs
                  ? 'Consulte en vivo el endpoint interno /api/cosmic/resolve para verificar registros A/AAAA, autoridad NS y estado DNSSEC.'
                  : 'Query the internal /api/cosmic/resolve endpoint live to inspect A/AAAA records, NS authority, and DNSSEC status.'}
              </p>

              <form onSubmit={handleTestResolve} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={resolveHost}
                  onChange={(e) => setResolveHost(e.target.value)}
                  placeholder={`www.${APEX_DOMAIN}`}
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg dns-input text-xs font-mono-tabular text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={resolving}
                  className="px-4 py-2 rounded-lg dns-cta-primary text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {resolving ? (isEs ? 'Consultando...' : 'Resolving...') : isEs ? 'Resolver' : 'Resolve'}
                </button>
              </form>

              {resolveResult && (
                <div className="rounded-lg p-4 dns-subrow space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                      {resolveResult.hostname}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        resolveResult.resolved
                          ? 'dns-status-ok'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {resolveResult.status}
                    </span>
                  </div>

                  {resolveResult.resolved && resolveResult.answers ? (
                    <div className="space-y-1 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                      {resolveResult.answers.map((ans) => (
                        <p key={`${ans.type}-${ans.data}`}>
                          {ans.type} · TTL {ans.ttl}s · {ans.data}
                        </p>
                      ))}
                      {resolveResult.authority && (
                        <p className="dns-gold-text pt-1">
                          NS: {resolveResult.authority.join(' · ')}
                        </p>
                      )}
                      {resolveResult.targetRoute && (
                        <p className="text-[var(--text-muted)]">
                          {isEs ? 'Ruta interna:' : 'Internal route:'} {resolveResult.targetRoute} (
                          {resolveResult.divisionCode})
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-red-700 dark:text-red-300">
                      {resolveResult.error ||
                        (isEs ? 'Hostname no encontrado en la zona .cosmic.' : 'Hostname not found in .cosmic zone.')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RECHARTS HISTORICAL GROWTH (.cosmic DNS & ICANN QUERIES) */}
      {tab === 'analytics' && (
        <CosmicGrowthChart
          liveRecordCount={records.length}
          liveCoreCount={chartCounts.core}
          liveMailTxtCount={chartCounts.mailTxt}
          livePolicyCount={chartCounts.policy}
          liveSubdomainCount={subdomains.length}
        />
      )}

      {/* Full Zone Export Center (.cosmic) */}
      <section className="rounded-2xl p-5 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {isEs
                ? 'Exportación Completa de Zona DNS (.cosmic)'
                : 'Complete .cosmic DNS Zone Export'}
            </h4>
            <p className="text-xs text-[var(--text-muted)]">
              {isEs
                ? `Descargue o copie todos los ${records.length} registros configurados bajo ${APEX_DOMAIN} (incluyendo A, AAAA, CNAME, MX, TXT, CAA, SRV, NS y DS) en formato BIND 9 (.zone), JSON estructurado o CSV.`
                : `Download or copy all ${records.length} configured records under ${APEX_DOMAIN} (including A, AAAA, CNAME, MX, TXT, CAA, SRV, NS, and DS) as a BIND 9 zone file (.zone), structured JSON, or CSV.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyZoneFile}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg nav-panel-btn text-xs font-medium cursor-pointer"
            >
              {copiedId === 'export-bind' ? (
                <Check className="w-3.5 h-3.5 dns-accent-text" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isEs ? 'Copiar BIND' : 'Copy BIND'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadZoneFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg dns-cta-primary text-xs font-semibold cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'BIND (.zone)' : 'BIND (.zone)'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg nav-panel-btn text-xs font-medium cursor-pointer"
            >
              {copiedId === 'export-json' ? (
                <Check className="w-3.5 h-3.5 dns-accent-text" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isEs ? 'Copiar JSON' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg dns-tab-btn-active text-xs font-semibold cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-[#FFE37D]" aria-hidden="true" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg nav-panel-btn text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {RECORD_TYPES.map((type) => (
            <div
              key={type}
              className="rounded-lg px-2.5 py-2 dns-subrow flex items-center justify-between gap-1.5"
            >
              <span className="text-[11px] font-mono font-semibold dns-gold-text">{type}</span>
              <span className="text-xs font-mono-tabular font-semibold text-[var(--text-primary)]">
                {recordTypeCounts[type]}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Governance Advisory Footer */}
      <div className="p-4 rounded-xl dns-advisory flex items-start gap-3">
        <AlertCircle className="w-5 h-5 dns-gold-text shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 text-xs text-[var(--text-primary)]">
          <p className="font-semibold">
            {isEs ? 'Nota de Gobernanza DNS .cosmic' : '.cosmic DNS Governance Note'}
          </p>
          <p className="text-[var(--text-muted)]">
            {isEs
              ? 'Los registros y subdominios creados aquí se guardan localmente en la configuración del panel administrativo para su exportación BIND (.zone), JSON o CSV y su gestión dentro de la zona corporativa ellohiwmuniversal.cosmic (sin delegación pública externa en ICANN).'
              : 'Records and subdomains created here are stored locally in the admin panel configuration for BIND (.zone), JSON, or CSV export and management within the corporate ellohiwmuniversal.cosmic zone (without external ICANN public delegation).'}
          </p>
        </div>
      </div>
    </div>
  );
};
