export interface WebExtensionEntry {
  tld: '.cosmic';
  domainName: 'ellohiwmuniversal';
  fullDomain: 'www.ellohiwmuniversal.studio.cosmic';
  category: 'corporate';
  status: 'active';
  isPrimary: true;
  dnssec: boolean;
  sslSupported: boolean;
  whoisPrivacy: boolean;
  browserSearchEnabled: boolean;
  openSearchUrl: string;
  nameservers: string[];
  descriptionEs: string;
  descriptionEn: string;
  registryEs: string;
  registryEn: string;
}

export const WEB_EXTENSIONS_STORAGE_KEY = 'ellohiwmcorporation_web_extensions_v1';

export const AUTHORITATIVE_NAMESERVERS: string[] = [
  'ns1.ellohiwncorporation.cosmic',
  'ns2.ellohiwmuniversal.cosmic',
];

export const OFFICIAL_DOMAIN_NAME = 'ellohiwmuniversal';
export const OFFICIAL_WEB_EXTENSION = '.cosmic';
export const OFFICIAL_FULL_DOMAIN = 'www.ellohiwmuniversal.studio.cosmic';

export const COSMIC_WEB_EXTENSION: WebExtensionEntry = {
  tld: '.cosmic',
  domainName: 'ellohiwmuniversal',
  fullDomain: 'www.ellohiwmuniversal.studio.cosmic',
  category: 'corporate',
  status: 'active',
  isPrimary: true,
  dnssec: true,
  sslSupported: true,
  whoisPrivacy: true,
  browserSearchEnabled: true,
  openSearchUrl: '/opensearch.xml',
  nameservers: [...AUTHORITATIVE_NAMESERVERS],
  descriptionEs:
    'Extensión web exclusiva de buscador y navegación para el dominio ellohiwmuniversal.cosmic. No se admiten extensiones .com ni otras extensiones externas.',
  descriptionEn:
    'Exclusive browser and search web extension for the ellohiwmuniversal.cosmic domain. .com and other external extensions are not accepted.',
  registryEs: 'Extensión web exclusiva ELLOHIWM® (DNS propio y OpenSearch)',
  registryEn: 'Exclusive ELLOHIWM® web extension (managed DNS & OpenSearch)',
};

export const DEFAULT_WEB_EXTENSIONS: WebExtensionEntry[] = [COSMIC_WEB_EXTENSION];

export function normalizeWebExtension(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^\.+/, '')
    .replace(/[^a-z0-9-]/g, '');
  return cleaned ? `.${cleaned}` : '';
}

export function extractWebExtension(hostname: string): string {
  const clean = hostname
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot === -1 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot);
}

export function loadWebExtensions(): WebExtensionEntry[] {
  // Enforce .cosmic strictly as the only registered web extension (purge any prior .com/.org/etc.)
  try {
    localStorage.setItem(WEB_EXTENSIONS_STORAGE_KEY, JSON.stringify(DEFAULT_WEB_EXTENSIONS));
  } catch {
    // Ignore storage quota errors
  }
  return DEFAULT_WEB_EXTENSIONS;
}

export function saveWebExtensions(): void {
  try {
    localStorage.setItem(WEB_EXTENSIONS_STORAGE_KEY, JSON.stringify(DEFAULT_WEB_EXTENSIONS));
  } catch {
    // Ignore storage quota errors
  }
}

export function isCosmicExtension(ext: string): boolean {
  return normalizeWebExtension(ext) === OFFICIAL_WEB_EXTENSION;
}

export function isValidWebDomain(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  if (!clean || clean.length > 253) return false;
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(clean)) {
    return false;
  }
  return extractWebExtension(clean) === OFFICIAL_WEB_EXTENSION;
}

export function isValidWebUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return isValidWebDomain(parsed.hostname);
  } catch {
    return false;
  }
}
