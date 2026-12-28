import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Cloud,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  Network,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  Wand2,
} from 'lucide-react';
import { DnsCloudflareAutoWizard } from './DnsCloudflareAutoWizard';
import { loadDnsRecords } from './DnsRecordsModule';
import { BRAND } from '../../config/brand';
import { CORPORATE_DIVISIONS } from '../../config/demoData';
import {
  AUTHORITATIVE_NAMESERVERS,
  COSMIC_WEB_EXTENSION,
  OFFICIAL_DOMAIN_NAME,
  OFFICIAL_WEB_EXTENSION,
  extractWebExtension,
  isValidWebDomain,
  saveWebExtensions,
} from '../../config/webExtensions';
import { exportRowsToCsv, WONDERA_COMMERCE_TAB_KEY } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';

interface DomainAsset {
  id: string;
  hostname: string;
  externalUrl?: string;
  kind: 'primary' | 'domain' | 'subdomain' | 'alias';
  divisionCode: string;
  divisionLabelEs: string;
  divisionLabelEn: string;
  status: 'active' | 'forwarding' | 'pending';
  transferLock: boolean;
  autoRenew: boolean;
  whoisPrivacy: boolean;
  nameservers: string[];
  targetRoute: string;
  renewalDate: string;
}

const STORAGE_KEY = 'ellohiwmcorporation_domains_v1';
const WONDERA_DOMAIN_SEED_KEY = 'ellohiwmcorporation_domains_wondera_v1';

const DEFAULT_DOMAINS: DomainAsset[] = [
  {
    id: 'dom-root',
    hostname: 'www.ellohiwmuniversal.studio.cosmic',
    kind: 'primary',
    divisionCode: 'CORP',
    divisionLabelEs: 'Página Corporativa Principal',
    divisionLabelEn: 'Main Corporate Page',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/public',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-fashion',
    hostname: 'fashion.ellohiwmuniversal.cosmic',
    kind: 'subdomain',
    divisionCode: 'DIV-LUX',
    divisionLabelEs: 'ELLOHIWM DIVINE MAISON FASHION',
    divisionLabelEn: 'ELLOHIWM DIVINE MAISON FASHION',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/#divisiones',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-tech',
    hostname: 'essencetech.ellohiwmuniversal.cosmic',
    kind: 'subdomain',
    divisionCode: 'DIV-TECH',
    divisionLabelEs: 'ELLOHIWM EssenceTech',
    divisionLabelEn: 'ELLOHIWM EssenceTech',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/#tecnologia',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-wellness',
    hostname: 'wellness.ellohiwmuniversal.cosmic',
    kind: 'subdomain',
    divisionCode: 'DIV-WELL',
    divisionLabelEs: 'ELLOHIWM Universal Wellness',
    divisionLabelEn: 'ELLOHIWM Universal Wellness',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/#creaciones',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-hope',
    hostname: 'fundacion.ellohiwmuniversal.cosmic',
    kind: 'subdomain',
    divisionCode: 'DIV-HOPE',
    divisionLabelEs: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
    divisionLabelEn: 'MARGARITA UNIVERSAL HOPE FOUNDATION',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/#consejo',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-studios',
    hostname: 'studios.ellohiwmuniversal.cosmic',
    kind: 'subdomain',
    divisionCode: 'DIV-CINE',
    divisionLabelEs: 'ELLOHIWM CELESTIAR STUDIOS',
    divisionLabelEn: 'ELLOHIWM CELESTIAR STUDIOS',
    status: 'forwarding',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: '/#divisiones',
    renewalDate: '2027-03-18',
  },
  {
    id: 'dom-wondera',
    hostname: 'www.wondera.ai',
    externalUrl: 'https://www.wondera.ai/create',
    kind: 'domain',
    divisionCode: 'DIV-TECH',
    divisionLabelEs: 'Wondera AI · Dominio Asociado de Cobro',
    divisionLabelEn: 'Wondera AI · Linked Billing Domain',
    status: 'active',
    transferLock: true,
    autoRenew: true,
    whoisPrivacy: true,
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    targetRoute: 'https://www.wondera.ai/create',
    renewalDate: '2027-12-26',
  },
];

function loadDomains(): DomainAsset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WONDERA_DOMAIN_SEED_KEY, '1');
      return DEFAULT_DOMAINS;
    }
    const parsed = JSON.parse(raw) as DomainAsset[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_DOMAINS;
    const filtered = parsed.filter(
      (d) =>
        d.id !== 'dom-kai' &&
        d.hostname !== 'kai.ellohiwmuniversal.cosmic' &&
        (extractWebExtension(d.hostname) === OFFICIAL_WEB_EXTENSION || Boolean(d.externalUrl))
    );
    if (filtered.length === 0) return DEFAULT_DOMAINS;

    const normalized = filtered.map((d) => ({
      ...d,
      nameservers:
        Array.isArray(d.nameservers) && d.nameservers.length > 0
          ? d.nameservers.map((ns, idx) =>
              idx === 0 && ns === 'ns1.ellohiwmuniversal.cosmic'
                ? 'ns1.ellohiwncorporation.cosmic'
                : ns
            )
          : ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    }));

    if (!localStorage.getItem(WONDERA_DOMAIN_SEED_KEY)) {
      const wonderaDefault = DEFAULT_DOMAINS.find((d) => d.id === 'dom-wondera');
      if (wonderaDefault && !normalized.some((d) => d.id === 'dom-wondera' || d.hostname === 'www.wondera.ai')) {
        normalized.push(wonderaDefault);
      }
      localStorage.setItem(WONDERA_DOMAIN_SEED_KEY, '1');
    }

    return normalized;
  } catch {
    return DEFAULT_DOMAINS;
  }
}

interface DomainsHubModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

export function DomainsHubModule({ onNavigateModule }: DomainsHubModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [domains, setDomains] = useState<DomainAsset[]>(() => loadDomains());
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'primary' | 'domain' | 'subdomain' | 'alias'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showDnsWizard, setShowDnsWizard] = useState(false);
  const [wizardDomainId, setWizardDomainId] = useState<string | null>(null);

  const [newSubPrefix, setNewSubPrefix] = useState('');
  const [newDivisionCode, setNewDivisionCode] = useState('CORP');
  const [newTargetRoute, setNewTargetRoute] = useState('/#divisiones');
  const [newKind, setNewKind] = useState<'domain' | 'subdomain' | 'alias'>('domain');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(domains));
    } catch {
      // Ignore storage quota errors
    }
  }, [domains]);

  useEffect(() => {
    // Keep only .cosmic stored as the exclusive web extension
    saveWebExtensions();
  }, []);

  const filteredDomains = useMemo(() => {
    const q = search.trim().toLowerCase();
    return domains.filter((d) => {
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        d.hostname.toLowerCase().includes(q) ||
        d.divisionCode.toLowerCase().includes(q) ||
        d.divisionLabelEs.toLowerCase().includes(q) ||
        d.divisionLabelEn.toLowerCase().includes(q)
      );
    });
  }, [domains, search, kindFilter]);

  const lockedCount = domains.filter((d) => d.transferLock).length;
  const autoRenewCount = domains.filter((d) => d.autoRenew).length;
  const privacyCount = domains.filter((d) => d.whoisPrivacy).length;

  const toggleField = (id: string, field: 'transferLock' | 'autoRenew' | 'whoisPrivacy') => {
    setDomains((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: !item[field] } : item))
    );
  };

  const handleCopy = (value: string, id: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCreateDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const rawInput = newSubPrefix.trim();
    const isExternalUrlInput =
      rawInput.toLowerCase().startsWith('https://') ||
      rawInput.toLowerCase().startsWith('http://');

    let hostname = '';
    let externalUrl: string | undefined;

    if (isExternalUrlInput) {
      let parsed: URL;
      try {
        parsed = new URL(rawInput);
      } catch {
        setFormError(isEs ? 'La URL externa ingresada no es válida.' : 'The external URL entered is invalid.');
        return;
      }
      if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) {
        setFormError(
          isEs
            ? 'Los dominios externos deben usar HTTPS y un nombre de host válido.'
            : 'External domains must use HTTPS and a valid hostname.'
        );
        return;
      }
      hostname = parsed.hostname.toLowerCase();
      externalUrl = parsed.toString();
    } else {
      const cleaned = rawInput.toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (cleaned.length < 2) {
        setFormError(
          isEs
            ? 'Ingrese un nombre .cosmic válido o una URL HTTPS completa.'
            : 'Enter a valid .cosmic name or a full HTTPS URL.'
        );
        return;
      }

      hostname =
        newKind === 'subdomain'
          ? `${cleaned}.${OFFICIAL_DOMAIN_NAME}${OFFICIAL_WEB_EXTENSION}`
          : `${cleaned}${OFFICIAL_WEB_EXTENSION}`;

      if (!isValidWebDomain(hostname)) {
        setFormError(
          isEs
            ? 'Solo se admite la extensión web exclusiva .cosmic (o una URL HTTPS externa).'
            : 'Only the exclusive .cosmic web extension (or an external HTTPS URL) is permitted.'
        );
        return;
      }
    }

    if (domains.some((d) => d.hostname === hostname && d.externalUrl === externalUrl)) {
      setFormError(
        isEs
          ? 'Ese dominio, subdominio o alias ya existe en el portafolio.'
          : 'That domain, subdomain, or alias already exists in the portfolio.'
      );
      return;
    }

    const matchedDivision = CORPORATE_DIVISIONS.find((div) => div.code === newDivisionCode);
    const created: DomainAsset = {
      id: `dom-${Date.now()}`,
      hostname,
      externalUrl,
      kind: isExternalUrlInput ? 'domain' : newKind,
      divisionCode: newDivisionCode,
      divisionLabelEs: matchedDivision
        ? matchedDivision.nameEs
        : 'Corporación Matrix ELLOHIWM®',
      divisionLabelEn: matchedDivision
        ? matchedDivision.nameEn
        : 'ELLOHIWM® Parent Corporation',
      status: !isExternalUrlInput && newKind === 'alias' ? 'forwarding' : 'active',
      transferLock: true,
      autoRenew: true,
      whoisPrivacy: true,
      nameservers: [...AUTHORITATIVE_NAMESERVERS],
      targetRoute: externalUrl || newTargetRoute.trim() || '/public',
      renewalDate: '2027-03-18',
    };

    setDomains((prev) => [...prev, created]);
    setNewSubPrefix('');
    setFormError(null);
    setShowAddForm(false);
  };

  const handleRemoveDomain = (id: string) => {
    setDomains((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetDefaults = () => {
    setDomains(DEFAULT_DOMAINS);
  };

  const openDnsWizardFor = (domainId?: string) => {
    setWizardDomainId(domainId || domains[0]?.id || null);
    setShowAddForm(false);
    setShowDnsWizard(true);
  };

  const [dnsExportNotice, setDnsExportNotice] = useState<string | null>(null);

  const handleUpdateDomainNameservers = (domainId: string, nameservers: string[]) => {
    setDomains((prev) =>
      prev.map((item) => (item.id === domainId ? { ...item, nameservers } : item))
    );
  };

  const handleExportDnsJson = () => {
    const records = loadDnsRecords();
    const payload = {
      domain: OFFICIAL_DOMAIN_NAME,
      exportedAt: new Date().toISOString(),
      totalRecords: records.length,
      records,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ellohiwm-dns-records-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setDnsExportNotice(
      isEs
        ? `Exportados ${records.length} registros DNS en formato JSON.`
        : `Exported ${records.length} DNS records as JSON.`
    );
    window.setTimeout(() => setDnsExportNotice(null), 3500);
  };

  const handleExportDnsCsv = () => {
    const records = loadDnsRecords();
    exportRowsToCsv(
      `ellohiwm-dns-records-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'id',
        'type',
        'host',
        'value',
        'ttl',
        'priority',
        'weight',
        'port',
        'verified',
        'locked',
        'description',
      ],
      records.map((r) => [
        r.id,
        r.type,
        r.host,
        r.value,
        r.ttl,
        r.priority ?? '',
        r.weight ?? '',
        r.port ?? '',
        r.verified ? 'true' : 'false',
        r.locked ? 'true' : 'false',
        isEs ? r.descriptionEs : r.descriptionEn,
      ])
    );
    setDnsExportNotice(
      isEs
        ? `Exportados ${records.length} registros DNS en formato CSV.`
        : `Exported ${records.length} DNS records as CSV.`
    );
    window.setTimeout(() => setDnsExportNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Top EllohiwmCorporation Product Portfolio Summary Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Centro de Mis Productos y Dominios · Estructura Interna Asociada'
              : 'My Products & Domain Portfolio · Linked Internal Architecture'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {BRAND.officialDomain}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Gestione el dominio institucional y los subdominios de las 7 divisiones con acceso directo a Zona DNS, SSL, Hosting Cloud y Correo Corporativo.'
              : 'Manage the institutional domain and all 7 divisional subdomains with direct routing to DNS Zone, SSL, Cloud Hosting, and Corporate Email.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openDnsWizardFor(domains[0]?.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/70 transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Asistente DNS y Cloudflare' : 'DNS & Cloudflare Wizard'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('dns-records')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Network className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
            <span>{isEs ? 'Administrar DNS' : 'Manage DNS'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('cloudflare-route53-dns')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#06489A]/40 bg-[#06489A]/8 hover:bg-[#06489A]/15 text-xs font-medium text-[#06489A] dark:text-[#FFD86A] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Cloud className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Cloudflare y Route53' : 'Cloudflare & Route53'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('ssl-certificate')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 text-[#487A35] dark:text-[#86C46D]" aria-hidden="true" />
            <span>{isEs ? 'Seguridad SSL' : 'SSL Security'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportDnsJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar DNS JSON' : 'Export DNS JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportDnsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" aria-hidden="true" />
            <span>{isEs ? 'Exportar DNS CSV' : 'Export DNS CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowDnsWizard(false);
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D99A24]/60 bg-[#D99A24]/10 hover:bg-[#D99A24]/20 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isEs ? 'Registrar dominio o subdominio' : 'Register domain or subdomain'}</span>
          </button>
        </div>
      </section>

      {dnsExportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg px-4 py-2.5 border border-[#487A35]/40 bg-[#487A35]/10 text-xs font-medium text-[#2E5420] dark:text-[#86C46D]"
        >
          {dnsExportNotice}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Dominios y subdominios' : 'Domains & subdomains'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {domains.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Bloqueo de transferencia' : 'Transfer lock active'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {lockedCount}/{domains.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Renovación automática' : 'Auto-renew enabled'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {autoRenewCount}/{domains.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Privacidad WHOIS' : 'WHOIS privacy shield'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {privacyCount}/{domains.length}
          </p>
        </div>
      </div>

      {/* Automatic DNS & Cloudflare Configuration Wizard */}
      {showDnsWizard && (
        <DnsCloudflareAutoWizard
          domains={domains}
          initialDomainId={wizardDomainId}
          onClose={() => setShowDnsWizard(false)}
          onUpdateDomainNameservers={handleUpdateDomainNameservers}
          onNavigateModule={onNavigateModule}
        />
      )}

      {/* Add Subdomain / Alias Drawer Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateDomain}
          className="rounded-xl p-6 surface-card border-[#D99A24]/45 space-y-4"
        >
          <div className="flex items-center justify-between gap-4">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Asociar nuevo dominio, subdominio o alias con extensión exclusiva .cosmic'
                : 'Associate new domain, subdomain, or alias with exclusive .cosmic extension'}
            </h4>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#536480] dark:text-[#C9CCD0] hover:underline cursor-pointer"
            >
              {isEs ? 'Cerrar' : 'Close'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {newKind === 'subdomain'
                  ? isEs
                    ? 'Prefijo de subdominio'
                    : 'Subdomain prefix'
                  : isEs
                    ? 'Nombre del dominio (.cosmic)'
                    : 'Domain name (.cosmic)'}
              </label>
              <div className="flex items-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] overflow-hidden">
                <input
                  type="text"
                  value={newSubPrefix}
                  onChange={(e) => setNewSubPrefix(e.target.value)}
                  placeholder={
                    newKind === 'subdomain'
                      ? 'pagina, eventos, prensa...'
                      : 'ellohiwmuniversal o https://...'
                  }
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent text-[#061A40] dark:text-[#F7F4E8] focus:outline-none"
                />
                <span className="px-3 py-2 text-xs font-mono-tabular font-semibold text-[#8A5510] dark:text-[#FFD86A] bg-[#EFECE0]/60 dark:bg-[#061A40] border-l border-[#061A40]/10 dark:border-white/10 whitespace-nowrap">
                  {newSubPrefix.trim().toLowerCase().startsWith('https://')
                    ? 'HTTPS'
                    : newKind === 'subdomain'
                      ? `.${OFFICIAL_DOMAIN_NAME}${OFFICIAL_WEB_EXTENSION}`
                      : OFFICIAL_WEB_EXTENSION}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'División asociada' : 'Linked division'}
              </label>
              <select
                value={newDivisionCode}
                onChange={(e) => setNewDivisionCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="CORP">CORP · ELLOHIWM® Matrix</option>
                {CORPORATE_DIVISIONS.map((div) => (
                  <option key={div.id} value={div.code}>
                    {div.code} · {isEs ? div.nameEs : div.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Tipo de registro' : 'Asset type'}
              </label>
              <select
                value={newKind}
                onChange={(e) =>
                  setNewKind(e.target.value as 'domain' | 'subdomain' | 'alias')
                }
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="domain">
                  {isEs ? 'Dominio web (.cosmic)' : 'Web domain (.cosmic)'}
                </option>
                <option value="subdomain">{isEs ? 'Subdominio directo' : 'Direct subdomain'}</option>
                <option value="alias">{isEs ? 'Alias / Redirección' : 'Alias / Forwarding'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Ruta interna de destino en la plataforma' : 'Internal platform target route'}
              </label>
              <input
                type="text"
                value={newTargetRoute}
                onChange={(e) => setNewTargetRoute(e.target.value)}
                placeholder="/#divisiones"
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Guardar en portafolio' : 'Save to portfolio'}</span>
              </button>
            </div>
          </div>

          {formError && <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>}
        </form>
      )}

      {/* Search & Filter Toolbar + Portfolio Table */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEs
                  ? 'Buscar dominio, subdominio o división...'
                  : 'Search domain, subdomain, or division...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8] focus:outline-none focus:border-[#D99A24]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'primary', 'domain', 'subdomain', 'alias'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setKindFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
                  kindFilter === tab
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                }`}
              >
                {tab === 'all'
                  ? isEs
                    ? 'Todos'
                    : 'All'
                  : tab === 'primary'
                  ? isEs
                    ? 'Principal'
                    : 'Primary'
                  : tab === 'domain'
                  ? isEs
                    ? 'Dominios'
                    : 'Domains'
                  : tab === 'subdomain'
                  ? isEs
                    ? 'Subdominios'
                    : 'Subdomains'
                  : isEs
                  ? 'Alias'
                  : 'Aliases'}
              </button>
            ))}
            <button
              type="button"
              onClick={handleResetDefaults}
              title={isEs ? 'Restablecer configuración por defecto' : 'Reset defaults'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-xs text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEs ? 'Restablecer' : 'Reset'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-6 font-medium">{isEs ? 'Dominio / Ruta' : 'Domain / Route'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Asociación interna' : 'Platform mapping'}</th>
                <th className="py-3 px-4 font-medium text-center">{isEs ? 'Bloqueo' : 'Lock'}</th>
                <th className="py-3 px-4 font-medium text-center">WHOIS</th>
                <th className="py-3 px-4 font-medium text-center">{isEs ? 'Auto-renovar' : 'Auto-renew'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Renovación' : 'Renewal'}</th>
                <th className="py-3 px-6 font-medium text-right">{isEs ? 'Controles' : 'Controls'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredDomains.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-6 text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
                    {isEs
                      ? 'No se encontraron dominios para el filtro actual.'
                      : 'No domains match the current filter.'}
                  </td>
                </tr>
              ) : (
                filteredDomains.map((dom) => (
                  <tr
                    key={dom.id}
                    className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                  >
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                              {dom.hostname}
                            </span>
                            {extractWebExtension(dom.hostname) ? (
                              <span className="font-mono-tabular text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A] border border-[#D99A24]/30">
                                {extractWebExtension(dom.hostname)}
                              </span>
                            ) : dom.externalUrl ? (
                              <span className="font-mono-tabular text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#487A35]/15 text-[#2E5420] dark:text-[#86C46D] border border-[#487A35]/30">
                                HTTPS
                              </span>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(dom.externalUrl || `https://${dom.hostname}`, dom.id)
                              }
                              aria-label={isEs ? 'Copiar URL' : 'Copy URL'}
                              className="text-[#536480] dark:text-[#98A9C4] hover:text-[#D99A24] cursor-pointer"
                            >
                              {copiedId === dom.id ? (
                                <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          {dom.externalUrl ? (
                            <a
                              href={dom.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#06489A] dark:text-[#21A8F6] hover:underline"
                            >
                              <span>{dom.externalUrl}</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <p className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                              {dom.targetRoute}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-[#061A40] dark:text-[#F7F4E8]">
                        {isEs ? dom.divisionLabelEs : dom.divisionLabelEn}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">
                        {dom.divisionCode}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleField(dom.id, 'transferLock')}
                        aria-label={isEs ? 'Alternar bloqueo de transferencia' : 'Toggle transfer lock'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                          dom.transferLock
                            ? 'border-[#487A35]/40 text-[#487A35] dark:text-[#86C46D] bg-[#487A35]/10'
                            : 'border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10'
                        }`}
                      >
                        {dom.transferLock ? (
                          <Lock className="w-3 h-3" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                        <span>{dom.transferLock ? 'ON' : 'OFF'}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleField(dom.id, 'whoisPrivacy')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                          dom.whoisPrivacy
                            ? 'border-[#06489A]/40 text-[#06489A] dark:text-[#21A8F6] bg-[#06489A]/10'
                            : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        <span>{dom.whoisPrivacy ? (isEs ? 'Privado' : 'Private') : (isEs ? 'Público' : 'Public')}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleField(dom.id, 'autoRenew')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                          dom.autoRenew
                            ? 'border-[#D99A24]/50 text-[#8A5510] dark:text-[#FFD86A] bg-[#D99A24]/10'
                            : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{dom.autoRenew ? 'ON' : 'OFF'}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                      {dom.renewalDate}
                    </td>

                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {dom.externalUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                sessionStorage.setItem(WONDERA_COMMERCE_TAB_KEY, 'credits');
                              } catch {
                                // Ignore storage restrictions
                              }
                              onNavigateModule('ellohiwmcorporation-commerce');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] border border-[#D99A24]/60 text-xs font-medium cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3 text-[#FFD86A]" aria-hidden="true" />
                            <span>{isEs ? 'Cobrar Créditos' : 'Bill Credits'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDnsWizardFor(dom.id)}
                          title={
                            isEs
                              ? 'Configuración automática de DNS y Cloudflare'
                              : 'Automatic DNS & Cloudflare setup'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D99A24]/50 bg-[#D99A24]/10 hover:bg-[#D99A24]/20 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] cursor-pointer whitespace-nowrap"
                        >
                          <Cloud className="w-3 h-3" aria-hidden="true" />
                          <span>{isEs ? 'Auto CF' : 'Auto CF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateModule('dns-records')}
                          className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                        >
                          DNS
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateModule('hosting')}
                          className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                        >
                          Hosting
                        </button>
                        {dom.kind !== 'primary' && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDomain(dom.id)}
                            aria-label={isEs ? 'Eliminar dominio' : 'Remove domain'}
                            className="p-1.5 rounded-md text-[#536480] dark:text-[#98A9C4] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Exclusive .cosmic Browser & Search Web Extension */}
      <section className="rounded-xl p-6 surface-card-gold space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="w-5 h-5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? 'Extensión Web de Buscador Exclusiva: .cosmic'
                  : 'Exclusive Browser & Search Web Extension: .cosmic'}
              </h4>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#487A35]/15 text-[#487A35] dark:text-[#86C46D] border border-[#487A35]/35">
                {isEs ? 'Única extensión activa' : 'Sole active extension'}
              </span>
            </div>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl leading-relaxed">
              {isEs ? COSMIC_WEB_EXTENSION.descriptionEs : COSMIC_WEB_EXTENSION.descriptionEn}
            </p>
          </div>

          <a
            href={COSMIC_WEB_EXTENSION.openSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Search className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Ver descriptor OpenSearch' : 'Open OpenSearch descriptor'}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg p-4 bg-[#EFECE0]/85 dark:bg-[#041330]/90 border border-[#061A40]/12 dark:border-[#D99A24]/25 space-y-1">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#536480] dark:text-[#98A9C4] block">
              {isEs ? 'Nombre de dominio' : 'Domain name'}
            </span>
            <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {COSMIC_WEB_EXTENSION.domainName}
            </p>
          </div>

          <div className="rounded-lg p-4 bg-[#EFECE0]/85 dark:bg-[#041330]/90 border border-[#061A40]/12 dark:border-[#D99A24]/25 space-y-1">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#536480] dark:text-[#98A9C4] block">
              {isEs ? 'Extensión web' : 'Web extension'}
            </span>
            <p className="font-mono-tabular text-sm font-semibold text-[#8A5510] dark:text-[#FFD86A]">
              {COSMIC_WEB_EXTENSION.tld}
            </p>
          </div>

          <div className="rounded-lg p-4 bg-[#EFECE0]/85 dark:bg-[#041330]/90 border border-[#061A40]/12 dark:border-[#D99A24]/25 space-y-1">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#536480] dark:text-[#98A9C4] block">
              {isEs ? 'Dirección completa' : 'Full web address'}
            </span>
            <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] break-all">
              {COSMIC_WEB_EXTENSION.fullDomain}
            </p>
          </div>

          <div className="rounded-lg p-4 bg-[#EFECE0]/85 dark:bg-[#041330]/90 border border-[#061A40]/12 dark:border-[#D99A24]/25 space-y-1">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#536480] dark:text-[#98A9C4] block">
              {isEs ? 'Descubrimiento navegador' : 'Browser search discovery'}
            </span>
            <p className="font-mono-tabular text-xs font-semibold text-[#487A35] dark:text-[#86C46D]">
              OpenSearch · SSL/TLS · DNSSEC
            </p>
          </div>
        </div>

        {/* Discovery Protocols & Global Anycast / DNSSEC Architecture */}
        <div className="pt-2 border-t border-[#061A40]/10 dark:border-[#D99A24]/20 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-lg p-4 bg-[#EFECE0]/70 dark:bg-[#041330]/75 border border-[#061A40]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                {isEs ? 'Delegación DNSSEC y Registro RDAP' : 'DNSSEC Delegation & RDAP Registry'}
              </h5>
              <span className="text-[11px] font-mono-tabular text-[#487A35] dark:text-[#86C46D]">
                ECDSAP256SHA256
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[10px] uppercase text-[#536480] dark:text-[#98A9C4] block">
                  {isEs ? 'Operador de registro' : 'Registry operator'}
                </span>
                <span className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                  EllohiwmCorporation Registry
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#536480] dark:text-[#98A9C4] block">
                  {isEs ? 'Key Tag / Algoritmo' : 'Key Tag / Algorithm'}
                </span>
                <span className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
                  41827 · Alg 13 · SHA-256
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#536480] dark:text-[#98A9C4] block">
                  {isEs ? 'Estados EPP' : 'EPP Status'}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#061A40] dark:text-[#F7F4E8]">
                  active · transferProhibited
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#536480] dark:text-[#98A9C4] block">
                  {isEs ? 'Cifrado y HSTS' : 'TLS & HSTS'}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#487A35] dark:text-[#86C46D]">
                  TLSv1.3 · Strict HSTS
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="/api/rdap/domain/ellohiwmuniversal.cosmic"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8]"
              >
                RDAP
              </a>
              <a
                href="/api/cosmic/dns-zone"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8]"
              >
                DNS Zone API
              </a>
              <a
                href="/api/cosmic/resolve?name=www.ellohiwmuniversal.studio.cosmic"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8]"
              >
                {isEs ? 'Resolutor .cosmic' : '.cosmic Resolver'}
              </a>
              <a
                href="/.well-known/cosmic-registry.json"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8]"
              >
                cosmic-registry.json
              </a>
              <a
                href="/.well-known/security.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8]"
              >
                security.txt
              </a>
            </div>
          </div>

          <div className="rounded-lg p-4 bg-[#EFECE0]/70 dark:bg-[#041330]/75 border border-[#061A40]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                {isEs ? 'Topología Global Anycast (6 Nodos)' : 'Global Anycast Topology (6 POPs)'}
              </h5>
              <span className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                IPv4 · IPv6
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                { region: isEs ? 'América · US West' : 'Americas · US West', ip: '34.149.182.90' },
                { region: isEs ? 'América · US East' : 'Americas · US East', ip: '34.149.182.91' },
                { region: isEs ? 'Europa · Frankfurt' : 'Europe · Frankfurt', ip: '34.149.182.92' },
                { region: isEs ? 'Europa · Madrid / Londres' : 'Europe · Madrid / London', ip: '34.149.182.93' },
                { region: isEs ? 'Asia-Pacífico · Tokio' : 'Asia-Pacific · Tokyo', ip: '34.149.182.94' },
                { region: isEs ? 'Latam · São Paulo' : 'Latam · São Paulo', ip: '34.149.182.95' },
              ].map((pop) => (
                <div
                  key={pop.ip}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white/70 dark:bg-[#061A40]/60 border border-[#061A40]/8 dark:border-white/10"
                >
                  <span className="text-[11px] text-[#061A40] dark:text-[#F7F4E8] truncate">
                    {pop.region}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#487A35] dark:text-[#86C46D] shrink-0">
                    {pop.ip}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#536480] dark:text-[#98A9C4] leading-relaxed">
          {isEs
            ? 'Arquitectura global configurada internamente en la plataforma para el dominio exclusivo ellohiwmuniversal.cosmic (sin registro externo ante ICANN).'
            : 'Global architecture configured internally on the platform for the exclusive ellohiwmuniversal.cosmic domain (without external ICANN filing).'}
        </p>
      </section>

      {/* EllohiwmCorporation Internal Structure Map — Linked Platform Services */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Servidores de Nombres (NS)' : 'Authoritative Nameservers'}
            </h4>
            <ExternalLink className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            <p className="px-3 py-2 rounded-lg bg-[#061A40]/5 dark:bg-white/5 border border-[#061A40]/10 dark:border-white/10">
              ns1.ellohiwncorporation.cosmic
            </p>
            <p className="px-3 py-2 rounded-lg bg-[#061A40]/5 dark:bg-white/5 border border-[#061A40]/10 dark:border-white/10">
              ns2.ellohiwmuniversal.cosmic
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('dns-records')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
          >
            <span>{isEs ? 'Ir a Zona DNS completa' : 'Open full DNS Zone'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Hosting y Publicación Web' : 'Web Hosting & Publishing'}
            </h4>
            <Server className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
            {isEs
              ? 'La página institucional y la capa de presentación KAI están enlazadas al dominio oficial con enrutamiento HTTPS y copias de respaldo.'
              : 'The corporate page and KAI presentation layer are bound to the official domain with HTTPS routing and snapshot backups.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigateModule('hosting')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
          >
            <span>{isEs ? 'Abrir Hosting y Sitios Web' : 'Open Hosting & Websites'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Correo Corporativo en Outlook' : 'Corporate Email on Outlook'}
            </h4>
            <Mail className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
            {isEs
              ? 'Administre los buzones @ellohiwmuniversal.cosmic asociados a Microsoft Outlook (Exchange Online) con Autodiscover, MX, SPF, DKIM y DMARC.'
              : 'Administer @ellohiwmuniversal.cosmic mailboxes linked to Microsoft Outlook (Exchange Online) with Autodiscover, MX, SPF, DKIM, and DMARC.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigateModule('email')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
          >
            <span>{isEs ? 'Abrir Correo Outlook .cosmic' : 'Open Outlook .cosmic Mail'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
