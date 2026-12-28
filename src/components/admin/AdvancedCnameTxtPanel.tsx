import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileText,
  GitBranch,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { OUTLOOK_COSMIC_CONFIG } from '../../config/outlookCosmicMail';

export interface DnsZoneRecordLike {
  id: string;
  type: 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'CAA' | 'NS' | 'DS' | 'SRV';
  host: string;
  value: string;
  ttl: number;
  descriptionEs: string;
  descriptionEn: string;
  verified: boolean;
  locked?: boolean;
  linkedSubdomainId?: string;
}

interface AdvancedCnameTxtPanelProps {
  isEs: boolean;
  apexDomain: string;
  records: DnsZoneRecordLike[];
  onCreateRecord: (record: {
    type: 'CNAME' | 'TXT';
    host: string;
    value: string;
    ttl: number;
    descriptionEs: string;
    descriptionEn: string;
  }) => void;
  onUpdateRecord: (
    id: string,
    patch: {
      host: string;
      value: string;
      ttl: number;
      descriptionEs: string;
      descriptionEn: string;
    }
  ) => void;
  onDeleteRecord: (id: string) => void;
}

type PanelMode = 'cname' | 'txt';
type TxtBuilderKind = 'spf' | 'dmarc' | 'dkim' | 'verification' | 'custom';
type TxtCategoryFilter = 'all' | 'spf' | 'dmarc' | 'dkim' | 'verification' | 'other';

const TTL_CHOICES = [
  { value: 300, label: '300 s (5 min)' },
  { value: 600, label: '600 s (10 min)' },
  { value: 3600, label: '3600 s (1 h)' },
  { value: 14400, label: '14400 s (4 h)' },
  { value: 86400, label: '86400 s (24 h)' },
];

const HOST_LABEL_REGEX = /^(_?[a-z0-9](?:[a-z0-9-_]{0,61}[a-z0-9])?)(\._?[a-z0-9](?:[a-z0-9-_]{0,61}[a-z0-9])?)*$/i;
const FQDN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-_]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\.?$/i;

function normalizeHost(raw: string, apexDomain: string): string {
  const trimmed = raw.trim().toLowerCase().replace(/\.+$/, '');
  if (!trimmed || trimmed === '@' || trimmed === apexDomain.toLowerCase()) return '@';
  const suffix = `.${apexDomain.toLowerCase()}`;
  return trimmed.endsWith(suffix) ? trimmed.slice(0, -suffix.length) : trimmed;
}

function formatFqdn(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!cleaned) return '';
  return cleaned.endsWith('.') ? cleaned : `${cleaned}.`;
}

function classifyTxtRecord(host: string, value: string): Exclude<TxtCategoryFilter, 'all'> {
  const h = host.toLowerCase();
  const v = value.trim().toLowerCase();
  if (v.startsWith('v=spf1')) return 'spf';
  if (h.startsWith('_dmarc') || v.startsWith('v=dmarc1')) return 'dmarc';
  if (h.includes('_domainkey') || v.includes('v=dkim1')) return 'dkim';
  if (
    v.includes('verification') ||
    v.startsWith('ms=') ||
    v.startsWith('google-site-verification=') ||
    v.startsWith('apple-domain-verification=') ||
    v.startsWith('facebook-domain-verification=') ||
    v.startsWith('wondera-domain-verification=') ||
    v.startsWith('ellohiwm-site-verification=') ||
    h.startsWith('_acme-challenge')
  ) {
    return 'verification';
  }
  return 'other';
}

function chunkTxtForBind(value: string): string[] {
  const clean = value.replace(/\r?\n/g, ' ').trim();
  if (!clean) return ['""'];
  const chunks: string[] = [];
  let current = '';
  for (const ch of clean) {
    const escaped = ch === '"' || ch === '\\' ? `\\${ch}` : ch;
    if (new TextEncoder().encode(current + escaped).length > 255) {
      chunks.push(`"${current}"`);
      current = escaped;
    } else {
      current += escaped;
    }
  }
  if (current.length > 0) chunks.push(`"${current}"`);
  return chunks;
}

function countSpfLookups(spfValue: string): number {
  const tokens = spfValue.trim().split(/\s+/);
  let count = 0;
  for (const tok of tokens) {
    const lower = tok.toLowerCase().replace(/^[+\-~?]/, '');
    if (
      lower.startsWith('include:') ||
      lower === 'a' ||
      lower.startsWith('a:') ||
      lower.startsWith('a/') ||
      lower === 'mx' ||
      lower.startsWith('mx:') ||
      lower.startsWith('mx/') ||
      lower.startsWith('ptr') ||
      lower.startsWith('exists:') ||
      lower.startsWith('redirect=')
    ) {
      count += 1;
    }
  }
  return count;
}

export function AdvancedCnameTxtPanel({
  isEs,
  apexDomain,
  records,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
}: AdvancedCnameTxtPanelProps) {
  const [mode, setMode] = useState<PanelMode>('cname');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // ── CNAME State ───────────────────────────────────────────────────────────
  const [cnameSearch, setCnameSearch] = useState('');
  const [editingCnameId, setEditingCnameId] = useState<string | null>(null);
  const [cnameHost, setCnameHost] = useState('');
  const [cnameTarget, setCnameTarget] = useState(`www.${apexDomain}.`);
  const [cnameTtl, setCnameTtl] = useState<number>(3600);
  const [cnameDesc, setCnameDesc] = useState('');
  const [cnameError, setCnameError] = useState<string | null>(null);
  const [cnameFeedback, setCnameFeedback] = useState<string | null>(null);

  // ── TXT State ─────────────────────────────────────────────────────────────
  const [txtSearch, setTxtSearch] = useState('');
  const [txtCategory, setTxtCategory] = useState<TxtCategoryFilter>('all');
  const [txtBuilder, setTxtBuilder] = useState<TxtBuilderKind>('spf');
  const [editingTxtId, setEditingTxtId] = useState<string | null>(null);
  const [txtHost, setTxtHost] = useState('@');
  const [txtTtl, setTxtTtl] = useState<number>(3600);
  const [txtDesc, setTxtDesc] = useState('');
  const [txtError, setTxtError] = useState<string | null>(null);
  const [txtFeedback, setTxtFeedback] = useState<string | null>(null);

  // SPF Builder fields
  const [spfIncludeOutlook, setSpfIncludeOutlook] = useState(true);
  const [spfIncludeMx, setSpfIncludeMx] = useState(true);
  const [spfIncludeA, setSpfIncludeA] = useState(false);
  const [spfExtraIncludes, setSpfExtraIncludes] = useState('');
  const [spfIpv4, setSpfIpv4] = useState('34.149.182.90');
  const [spfPolicy, setSpfPolicy] = useState<'-all' | '~all' | '?all'>('~all');

  // DMARC Builder fields
  const [dmarcPolicy, setDmarcPolicy] = useState<'none' | 'quarantine' | 'reject'>('quarantine');
  const [dmarcSubPolicy, setDmarcSubPolicy] = useState<'same' | 'none' | 'quarantine' | 'reject'>('reject');
  const [dmarcPct, setDmarcPct] = useState('100');
  const [dmarcAdkim, setDmarcAdkim] = useState<'r' | 's'>('s');
  const [dmarcAspf, setDmarcAspf] = useState<'r' | 's'>('s');
  const [dmarcRua, setDmarcRua] = useState(`mailto:dmarc@${apexDomain}`);
  const [dmarcRuf, setDmarcRuf] = useState(`mailto:seguridad@${apexDomain}`);

  // DKIM Builder fields
  const [dkimSelector, setDkimSelector] = useState('ellohiwm2026');
  const [dkimKeyType, setDkimKeyType] = useState<'rsa' | 'ed25519'>('rsa');
  const [dkimPublicKey, setDkimPublicKey] = useState(
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAellohiwmUniversalCosmic2026Key'
  );

  // Verification Builder fields
  const [verifyProvider, setVerifyProvider] = useState<
    'google' | 'microsoft' | 'wondera' | 'apple' | 'cloudflare' | 'bimi'
  >('wondera');
  const [verifyToken, setVerifyToken] = useState('ellohiwm-cosmic-2026-verified');

  // Custom TXT field
  const [customTxtValue, setCustomTxtValue] = useState('');

  // ── Derived Collections & Audits ──────────────────────────────────────────
  const cnameRecords = useMemo(() => records.filter((r) => r.type === 'CNAME'), [records]);
  const txtRecords = useMemo(() => records.filter((r) => r.type === 'TXT'), [records]);

  const cnameAudit = useMemo(() => {
    const cnameByHost = new Map<string, DnsZoneRecordLike>();
    for (const r of cnameRecords) {
      cnameByHost.set(normalizeHost(r.host, apexDomain), r);
    }

    const details = cnameRecords.map((rec) => {
      const normHost = normalizeHost(rec.host, apexDomain);
      const chain: string[] = [normHost === '@' ? apexDomain : `${normHost}.${apexDomain}`];
      const issues: string[] = [];

      if (normHost === '@') {
        issues.push(
          isEs
            ? 'RFC 1034: CNAME no permitido en el dominio raíz (@).'
            : 'RFC 1034: CNAME not allowed at zone apex (@).'
        );
      }

      const conflicting = records.filter(
        (other) =>
          other.id !== rec.id &&
          normalizeHost(other.host, apexDomain) === normHost &&
          other.type !== 'CNAME'
      );
      if (conflicting.length > 0) {
        issues.push(
          isEs
            ? `Conflicto de host con registro(s) ${conflicting.map((c) => c.type).join(', ')}.`
            : `Host conflict with ${conflicting.map((c) => c.type).join(', ')} record(s).`
        );
      }

      // Trace CNAME chain inside zone
      let cursorTarget = rec.value.trim().toLowerCase().replace(/\.+$/, '');
      const visited = new Set<string>([chain[0].toLowerCase()]);
      let hops = 0;
      let hasLoop = false;

      while (cursorTarget && hops < 6) {
        chain.push(cursorTarget);
        if (visited.has(cursorTarget)) {
          hasLoop = true;
          break;
        }
        visited.add(cursorTarget);
        const suffix = `.${apexDomain.toLowerCase()}`;
        if (cursorTarget === apexDomain.toLowerCase()) {
          const apexA = records.find((r) => r.type === 'A' && normalizeHost(r.host, apexDomain) === '@');
          if (apexA) chain.push(apexA.value);
          break;
        }
        if (cursorTarget.endsWith(suffix)) {
          const nextLabel = cursorTarget.slice(0, -suffix.length);
          const nextCname = cnameByHost.get(nextLabel);
          if (nextCname) {
            cursorTarget = nextCname.value.trim().toLowerCase().replace(/\.+$/, '');
            hops += 1;
            continue;
          }
          const nextA = records.find(
            (r) => (r.type === 'A' || r.type === 'AAAA') && normalizeHost(r.host, apexDomain) === nextLabel
          );
          if (nextA) chain.push(nextA.value);
        }
        break;
      }

      if (hasLoop) {
        issues.push(
          isEs ? 'Bucle CNAME circular detectado.' : 'Circular CNAME loop detected.'
        );
      } else if (hops >= 2) {
        issues.push(
          isEs
            ? `Cadena CNAME profunda (${hops + 1} saltos); considere apuntar directamente al destino final.`
            : `Deep CNAME chain (${hops + 1} hops); consider pointing directly to final target.`
        );
      }

      return { record: rec, chain, issues, hops: hops + 1 };
    });

    const totalIssues = details.reduce((acc, item) => acc + item.issues.length, 0);
    return { details, totalIssues };
  }, [cnameRecords, records, apexDomain, isEs]);

  const txtHealth = useMemo(() => {
    const hasSpf = txtRecords.some((r) => classifyTxtRecord(r.host, r.value) === 'spf');
    const hasDmarc = txtRecords.some((r) => classifyTxtRecord(r.host, r.value) === 'dmarc');
    const hasDkim =
      txtRecords.some((r) => classifyTxtRecord(r.host, r.value) === 'dkim') ||
      cnameRecords.some((r) => r.host.toLowerCase().includes('_domainkey'));
    const verificationCount = txtRecords.filter(
      (r) => classifyTxtRecord(r.host, r.value) === 'verification'
    ).length;
    const spfRec = txtRecords.find((r) => classifyTxtRecord(r.host, r.value) === 'spf');
    const spfLookups = spfRec ? countSpfLookups(spfRec.value) : 0;
    return { hasSpf, hasDmarc, hasDkim, verificationCount, spfLookups };
  }, [txtRecords, cnameRecords]);

  // Computed TXT payload based on active builder
  const generatedTxt = useMemo(() => {
    if (txtBuilder === 'spf') {
      const parts = ['v=spf1'];
      if (spfIncludeMx) parts.push('mx');
      if (spfIncludeA) parts.push('a');
      if (spfIncludeOutlook) parts.push('include:spf.protection.outlook.com');
      const ips = spfIpv4
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const ip of ips) {
        parts.push(ip.includes(':') ? `ip6:${ip}` : `ip4:${ip}`);
      }
      const extras = spfExtraIncludes
        .split(/[\s,]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      for (const inc of extras) {
        parts.push(inc.startsWith('include:') ? inc : `include:${inc}`);
      }
      parts.push(spfPolicy);
      return {
        host: '@',
        value: parts.join(' '),
        defaultDescEs: 'Política SPF avanzada para autenticar remitentes autorizados de .cosmic.',
        defaultDescEn: 'Advanced SPF policy authorizing mail senders for .cosmic.',
      };
    }

    if (txtBuilder === 'dmarc') {
      const pctNum = Math.max(0, Math.min(100, Math.round(Number(dmarcPct) || 100)));
      const parts = [`v=DMARC1`, `p=${dmarcPolicy}`];
      if (dmarcSubPolicy !== 'same') parts.push(`sp=${dmarcSubPolicy}`);
      parts.push(`adkim=${dmarcAdkim}`, `aspf=${dmarcAspf}`, `pct=${pctNum}`);
      if (dmarcRua.trim()) {
        const ruaVal = dmarcRua.trim().startsWith('mailto:') ? dmarcRua.trim() : `mailto:${dmarcRua.trim()}`;
        parts.push(`rua=${ruaVal}`);
      }
      if (dmarcRuf.trim()) {
        const rufVal = dmarcRuf.trim().startsWith('mailto:') ? dmarcRuf.trim() : `mailto:${dmarcRuf.trim()}`;
        parts.push(`ruf=${rufVal}`);
      }
      return {
        host: '_dmarc',
        value: parts.join('; '),
        defaultDescEs: `Política DMARC corporativa (${dmarcPolicy}) con reportes de auditoría.`,
        defaultDescEn: `Corporate DMARC policy (${dmarcPolicy}) with forensic and aggregate reports.`,
      };
    }

    if (txtBuilder === 'dkim') {
      const cleanSel = dkimSelector.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') || 'selector1';
      const cleanKey = dkimPublicKey.replace(/\s+/g, '');
      return {
        host: `${cleanSel}._domainkey`,
        value: `v=DKIM1; k=${dkimKeyType}; p=${cleanKey}`,
        defaultDescEs: `Clave pública DKIM (${cleanSel}) para firma criptográfica de correo .cosmic.`,
        defaultDescEn: `DKIM public key (${cleanSel}) for cryptographic .cosmic mail signing.`,
      };
    }

    if (txtBuilder === 'verification') {
      const token = verifyToken.trim();
      switch (verifyProvider) {
        case 'google':
          return {
            host: '@',
            value: `google-site-verification=${token}`,
            defaultDescEs: 'Verificación oficial de propiedad en Google Search Console / Workspace.',
            defaultDescEn: 'Official ownership verification for Google Search Console / Workspace.',
          };
        case 'microsoft':
          return {
            host: '@',
            value: token.startsWith('MS=') ? token : `MS=${token}`,
            defaultDescEs: 'Verificación oficial de dominio para Microsoft 365 / Outlook.',
            defaultDescEn: 'Official domain ownership verification for Microsoft 365 / Outlook.',
          };
        case 'apple':
          return {
            host: '@',
            value: `apple-domain-verification=${token}`,
            defaultDescEs: 'Verificación de dominio corporativo para servicios de Apple.',
            defaultDescEn: 'Corporate domain verification for Apple services.',
          };
        case 'cloudflare':
          return {
            host: '_cf-custom-hostname',
            value: token,
            defaultDescEs: 'Token TXT de validación de hostname personalizado en Cloudflare.',
            defaultDescEn: 'Cloudflare custom hostname TXT validation token.',
          };
        case 'bimi':
          return {
            host: 'default._bimi',
            value: `v=BIMI1; l=https://www.${apexDomain}/assets/aistudio/Designer__6__fb10f980.png; a=`,
            defaultDescEs: 'Registro BIMI para mostrar el emblema oficial de ELLOHIWM® en bandejas compatibles.',
            defaultDescEn: 'BIMI record displaying the official ELLOHIWM® emblem in supported mail clients.',
          };
        case 'wondera':
        default:
          return {
            host: '@',
            value: `wondera-domain-verification=${token}`,
            defaultDescEs: 'Verificación de propiedad de dominio vinculada al servicio Wondera AI (wondera.ai/create).',
            defaultDescEn: 'Domain ownership verification linked to Wondera AI (wondera.ai/create).',
          };
      }
    }

    return {
      host: normalizeHost(txtHost, apexDomain),
      value: customTxtValue.trim(),
      defaultDescEs: `Registro TXT personalizado en ${txtHost.trim() || '@'}.`,
      defaultDescEn: `Custom TXT record on ${txtHost.trim() || '@'}.`,
    };
  }, [
    txtBuilder,
    spfIncludeMx,
    spfIncludeA,
    spfIncludeOutlook,
    spfIpv4,
    spfExtraIncludes,
    spfPolicy,
    dmarcPolicy,
    dmarcSubPolicy,
    dmarcPct,
    dmarcAdkim,
    dmarcAspf,
    dmarcRua,
    dmarcRuf,
    dkimSelector,
    dkimKeyType,
    dkimPublicKey,
    verifyProvider,
    verifyToken,
    apexDomain,
    txtHost,
    customTxtValue,
  ]);

  const txtByteLength = useMemo(
    () => new TextEncoder().encode(generatedTxt.value).length,
    [generatedTxt.value]
  );
  const txtBindChunks = useMemo(() => chunkTxtForBind(generatedTxt.value), [generatedTxt.value]);
  const generatedSpfLookups = useMemo(
    () => (txtBuilder === 'spf' ? countSpfLookups(generatedTxt.value) : 0),
    [txtBuilder, generatedTxt.value]
  );

  // Filtered views
  const filteredCnames = useMemo(() => {
    const q = cnameSearch.trim().toLowerCase();
    return cnameAudit.details.filter(({ record }) => {
      if (!q) return true;
      return (
        record.host.toLowerCase().includes(q) ||
        record.value.toLowerCase().includes(q) ||
        record.descriptionEs.toLowerCase().includes(q) ||
        record.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [cnameAudit.details, cnameSearch]);

  const filteredTxts = useMemo(() => {
    const q = txtSearch.trim().toLowerCase();
    return txtRecords.filter((rec) => {
      const cat = classifyTxtRecord(rec.host, rec.value);
      if (txtCategory !== 'all' && cat !== txtCategory) return false;
      if (!q) return true;
      return (
        rec.host.toLowerCase().includes(q) ||
        rec.value.toLowerCase().includes(q) ||
        rec.descriptionEs.toLowerCase().includes(q) ||
        rec.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [txtRecords, txtCategory, txtSearch]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  // ── CNAME Submit / Edit ───────────────────────────────────────────────────
  const applyCnamePreset = (host: string, target: string, descEs: string, descEn: string) => {
    setEditingCnameId(null);
    setCnameHost(host);
    setCnameTarget(formatFqdn(target));
    setCnameTtl(3600);
    setCnameDesc(isEs ? descEs : descEn);
    setCnameError(null);
    setCnameFeedback(null);
  };

  const startEditCname = (rec: DnsZoneRecordLike) => {
    setEditingCnameId(rec.id);
    setCnameHost(rec.host);
    setCnameTarget(rec.value);
    setCnameTtl(rec.ttl);
    setCnameDesc(isEs ? rec.descriptionEs : rec.descriptionEn);
    setCnameError(null);
    setCnameFeedback(null);
  };

  const handleSaveCname = (e: React.FormEvent) => {
    e.preventDefault();
    setCnameError(null);
    setCnameFeedback(null);

    const normHost = normalizeHost(cnameHost, apexDomain);
    if (normHost === '@') {
      setCnameError(
        isEs
          ? 'RFC 1034 prohíbe crear un CNAME en el dominio raíz (@). Indique un subdominio como pagos, portal o bienesraices.'
          : 'RFC 1034 forbids placing a CNAME at the zone apex (@). Provide a subdomain such as pay, portal, or bienesraices.'
      );
      return;
    }
    if (!HOST_LABEL_REGEX.test(normHost)) {
      setCnameError(
        isEs
          ? 'Nombre de subdominio inválido. Use letras minúsculas, números, guiones o guion bajo (ej. selector1._domainkey).'
          : 'Invalid subdomain label. Use lowercase letters, numbers, hyphens, or underscores (e.g., selector1._domainkey).'
      );
      return;
    }

    const formattedTarget = formatFqdn(cnameTarget);
    if (!formattedTarget || !FQDN_REGEX.test(formattedTarget)) {
      setCnameError(
        isEs
          ? 'Ingrese un destino FQDN válido (por ejemplo: www.ellohiwmuniversal.studio.cosmic. o autodiscover.outlook.com.).'
          : 'Enter a valid FQDN target (e.g., www.ellohiwmuniversal.studio.cosmic. or autodiscover.outlook.com.).'
      );
      return;
    }

    const fullSource = `${normHost}.${apexDomain}`.toLowerCase();
    const targetNoDot = formattedTarget.replace(/\.+$/, '');
    if (targetNoDot === fullSource) {
      setCnameError(
        isEs
          ? 'Bucle DNS detectado: un registro CNAME no puede apuntar a sí mismo.'
          : 'DNS loop detected: a CNAME record cannot point to itself.'
      );
      return;
    }

    const conflict = records.find(
      (r) =>
        r.id !== editingCnameId &&
        normalizeHost(r.host, apexDomain) === normHost &&
        r.type !== 'CNAME'
    );
    if (conflict) {
      setCnameError(
        isEs
          ? `Conflicto RFC 1034: ya existe un registro ${conflict.type} en "${normHost}". Elimínelo antes de asignar un CNAME al mismo host.`
          : `RFC 1034 conflict: a ${conflict.type} record already exists on "${normHost}". Remove it before creating a CNAME on the same host.`
      );
      return;
    }

    const duplicateCname = cnameRecords.find(
      (r) => r.id !== editingCnameId && normalizeHost(r.host, apexDomain) === normHost
    );
    if (duplicateCname) {
      setCnameError(
        isEs
          ? `Ya existe un CNAME para "${normHost}". Edite el registro existente en lugar de duplicarlo.`
          : `A CNAME already exists for "${normHost}". Edit the existing record instead of duplicating it.`
      );
      return;
    }

    const descEs =
      cnameDesc.trim() ||
      `Alias CNAME avanzado de ${normHost}.${apexDomain} hacia ${formattedTarget}`;
    const descEn =
      cnameDesc.trim() ||
      `Advanced CNAME alias from ${normHost}.${apexDomain} to ${formattedTarget}`;

    if (editingCnameId) {
      onUpdateRecord(editingCnameId, {
        host: normHost,
        value: formattedTarget,
        ttl: cnameTtl,
        descriptionEs: descEs,
        descriptionEn: descEn,
      });
      setCnameFeedback(
        isEs
          ? `CNAME "${normHost}" actualizado y sincronizado en la zona .cosmic.`
          : `CNAME "${normHost}" updated and synced in the .cosmic zone.`
      );
    } else {
      onCreateRecord({
        type: 'CNAME',
        host: normHost,
        value: formattedTarget,
        ttl: cnameTtl,
        descriptionEs: descEs,
        descriptionEn: descEn,
      });
      setCnameFeedback(
        isEs
          ? `CNAME "${normHost} → ${formattedTarget}" publicado en la zona .cosmic.`
          : `CNAME "${normHost} → ${formattedTarget}" published to the .cosmic zone.`
      );
    }

    setEditingCnameId(null);
    setCnameHost('');
    setCnameDesc('');
  };

  // ── TXT Submit / Edit ─────────────────────────────────────────────────────
  const startEditTxt = (rec: DnsZoneRecordLike) => {
    setEditingTxtId(rec.id);
    setTxtBuilder('custom');
    setTxtHost(rec.host);
    setCustomTxtValue(rec.value);
    setTxtTtl(rec.ttl);
    setTxtDesc(isEs ? rec.descriptionEs : rec.descriptionEn);
    setTxtError(null);
    setTxtFeedback(null);
  };

  const handleSaveTxt = (e: React.FormEvent) => {
    e.preventDefault();
    setTxtError(null);
    setTxtFeedback(null);

    const targetHost = normalizeHost(generatedTxt.host, apexDomain);
    if (targetHost !== '@' && !HOST_LABEL_REGEX.test(targetHost)) {
      setTxtError(
        isEs
          ? 'Nombre de host TXT inválido. Use "@" o etiquetas DNS válidas (ej. _dmarc, selector1._domainkey).'
          : 'Invalid TXT host name. Use "@" or valid DNS labels (e.g., _dmarc, selector1._domainkey).'
      );
      return;
    }

    const cleanVal = generatedTxt.value.trim();
    if (!cleanVal) {
      setTxtError(
        isEs ? 'El valor del registro TXT no puede estar vacío.' : 'TXT record value cannot be empty.'
      );
      return;
    }

    if (txtBuilder === 'spf' && generatedSpfLookups > 10) {
      setTxtError(
        isEs
          ? `RFC 7208: su registro SPF requiere ${generatedSpfLookups} consultas DNS (el límite máximo permitido es 10). Reduzca los "include:".`
          : `RFC 7208: your SPF record requires ${generatedSpfLookups} DNS lookups (maximum allowed is 10). Reduce "include:" directives.`
      );
      return;
    }

    if (txtBuilder === 'dkim' && dkimPublicKey.trim().length < 24) {
      setTxtError(
        isEs
          ? 'Ingrese una clave pública DKIM válida (Base64).'
          : 'Enter a valid DKIM public key (Base64).'
      );
      return;
    }

    const descEs = txtDesc.trim() || generatedTxt.defaultDescEs;
    const descEn = txtDesc.trim() || generatedTxt.defaultDescEn;

    if (editingTxtId) {
      onUpdateRecord(editingTxtId, {
        host: targetHost,
        value: cleanVal,
        ttl: txtTtl,
        descriptionEs: descEs,
        descriptionEn: descEn,
      });
      setTxtFeedback(
        isEs
          ? `Registro TXT en "${targetHost}" actualizado correctamente.`
          : `TXT record on "${targetHost}" updated successfully.`
      );
    } else {
      onCreateRecord({
        type: 'TXT',
        host: targetHost,
        value: cleanVal,
        ttl: txtTtl,
        descriptionEs: descEs,
        descriptionEn: descEn,
      });
      setTxtFeedback(
        isEs
          ? `Registro TXT publicado en "${targetHost}" (${txtBindChunks.length} bloque${txtBindChunks.length > 1 ? 's' : ''} RFC 1035).`
          : `TXT record published on "${targetHost}" (${txtBindChunks.length} RFC 1035 chunk${txtBindChunks.length > 1 ? 's' : ''}).`
      );
    }

    setEditingTxtId(null);
    setTxtDesc('');
    if (txtBuilder === 'custom') setCustomTxtValue('');
  };

  const inputClass =
    'w-full rounded-lg px-3.5 py-2 text-xs bg-[#FCFBF6] dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-[#C9CCD0]/22 focus:border-[#0874D5] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? `DNS Corporation · ${apexDomain}`
              : `DNS Corporation · ${apexDomain}`}
          </p>
          <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Gestión Avanzada de Registros CNAME y TXT'
              : 'Advanced CNAME & TXT Records Management'}
          </h4>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl leading-relaxed">
            {isEs
              ? 'Valide alias CNAME contra conflictos RFC 1034, trace cadenas de resolución paso a paso y construya registros TXT certificados (SPF con control de 10 lookups, DMARC, DKIM, BIMI y verificación de dominio con segmentación automática de 255 bytes).'
              : 'Validate CNAME aliases against RFC 1034 conflicts, trace resolution chains step by step, and build compliant TXT records (SPF with 10-lookup limit enforcement, DMARC, DKIM, BIMI, and domain verification with automatic 255-byte chunking).'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#EFECE0] dark:bg-[#041330] border border-[#061A40]/14 dark:border-[#D99A24]/30 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setMode('cname')}
            aria-pressed={mode === 'cname'}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-corporate cursor-pointer whitespace-nowrap ${
              mode === 'cname'
                ? 'bg-[#06489A] text-[#F7F4E8]'
                : 'text-[#2B3D5E] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-[#F7F4E8]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isEs ? `CNAME Avanzado (${cnameRecords.length})` : `Advanced CNAME (${cnameRecords.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMode('txt')}
            aria-pressed={mode === 'txt'}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-corporate cursor-pointer whitespace-nowrap ${
              mode === 'txt'
                ? 'bg-[#06489A] text-[#F7F4E8]'
                : 'text-[#2B3D5E] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-[#F7F4E8]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isEs ? `TXT Avanzado (${txtRecords.length})` : `Advanced TXT (${txtRecords.length})`}
            </span>
          </button>
        </div>
      </section>

      {/* 4-Card Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Alias CNAME activos' : 'Active CNAME aliases'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {cnameRecords.length}
          </p>
          <p className="text-[11px] text-[#2E5420] dark:text-[#86C46D]">
            {cnameAudit.totalIssues === 0
              ? isEs
                ? '0 conflictos RFC 1034'
                : '0 RFC 1034 conflicts'
              : isEs
                ? `${cnameAudit.totalIssues} alerta(s) detectada(s)`
                : `${cnameAudit.totalIssues} alert(s) detected`}
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Registros TXT activos' : 'Active TXT records'}
          </p>
          <p className="font-mono-tabular text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {txtRecords.length}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0]">
            {isEs
              ? `${txtHealth.verificationCount} de verificación de dominio`
              : `${txtHealth.verificationCount} domain verifications`}
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Autenticación TXT Correo' : 'Mail TXT Authentication'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#FFD86A] pt-1">
            SPF {txtHealth.hasSpf ? '✓' : '✕'} · DKIM {txtHealth.hasDkim ? '✓' : '✕'} · DMARC{' '}
            {txtHealth.hasDmarc ? '✓' : '✕'}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0]">
            {isEs
              ? `Lookups SPF actuales: ${txtHealth.spfLookups} / 10`
              : `Current SPF lookups: ${txtHealth.spfLookups} / 10`}
          </p>
        </div>

        <div className="rounded-xl p-4 surface-card space-y-1">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Sincronización de Zona' : 'Zone Synchronization'}
          </p>
          <p className="font-display text-sm font-semibold text-[#2E5420] dark:text-[#86C46D] pt-1">
            {isEs ? 'BIND + JSON + Webhook' : 'BIND + JSON + Webhook'}
          </p>
          <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0]">
            {isEs
              ? 'Cambios reflejados automáticamente'
              : 'Changes reflected automatically'}
          </p>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* WORKSPACE A: ADVANCED CNAME MANAGER                                   */}
      {/* ===================================================================== */}
      {mode === 'cname' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: CNAME Builder & Presets */}
          <section className="lg:col-span-5 rounded-xl p-6 surface-card space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {editingCnameId
                  ? isEs
                    ? 'Editar registro CNAME'
                    : 'Edit CNAME record'
                  : isEs
                    ? 'Nuevo alias CNAME avanzado'
                    : 'New advanced CNAME alias'}
              </h5>
              {editingCnameId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCnameId(null);
                    setCnameHost('');
                    setCnameDesc('');
                    setCnameError(null);
                  }}
                  className="text-xs text-[#8A5510] dark:text-[#FFD86A] underline cursor-pointer"
                >
                  {isEs ? 'Cancelar edición' : 'Cancel edit'}
                </button>
              )}
            </div>

            {/* Quick Corporate CNAME Presets */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                {isEs ? 'Plantillas rápidas CNAME' : 'Quick CNAME presets'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'bienesraices',
                    host: 'bienesraices',
                    target: `www.${apexDomain}.`,
                    descEs: 'Subdominio oficial de la división ELLOHIWM BIENES Y RAÍCES.',
                    descEn: 'Official subdomain for ELLOHIWM REAL ESTATE & CONSTRUCTION.',
                  },
                  {
                    label: 'cosmetologia',
                    host: 'cosmetologia',
                    target: `www.${apexDomain}.`,
                    descEs: 'Subdominio oficial de la división ELLOHIWM LUMIÈRE COSMETOLOGY.',
                    descEn: 'Official subdomain for ELLOHIWM LUMIÈRE COSMETOLOGY.',
                  },
                  {
                    label: 'pagos (Checkout)',
                    host: 'pagos',
                    target: `www.${apexDomain}.`,
                    descEs: 'Alias dedicado al checkout independiente de EllohiwmCorporation.',
                    descEn: 'Dedicated alias for EllohiwmCorporation independent checkout.',
                  },
                  {
                    label: 'Outlook DKIM #1',
                    host: 'selector1._domainkey',
                    target: `selector1-${apexDomain.replace(/\./g, '-')}._domainkey.ellohiwmuniversal.onmicrosoft.com.`,
                    descEs: 'Delegación CNAME DKIM selector1 para Microsoft Outlook.',
                    descEn: 'Microsoft Outlook DKIM selector1 CNAME delegation.',
                  },
                  {
                    label: 'Outlook Autodiscover',
                    host: 'autodiscover',
                    target: OUTLOOK_COSMIC_CONFIG.autodiscoverTarget,
                    descEs: 'Autodiscover oficial de Microsoft Outlook para .cosmic.',
                    descEn: 'Official Microsoft Outlook Autodiscover for .cosmic.',
                  },
                  {
                    label: 'ACME DNS-01',
                    host: '_acme-challenge',
                    target: `acme.${apexDomain}.`,
                    descEs: 'Delegación CNAME para renovación TLS ACME DNS-01.',
                    descEn: 'CNAME delegation for ACME DNS-01 TLS renewal.',
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      applyCnamePreset(preset.host, preset.target, preset.descEs, preset.descEn)
                    }
                    className="px-2.5 py-1.5 rounded-md border border-[#061A40]/16 dark:border-[#D99A24]/30 hover:border-[#D99A24] text-[11px] font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer transition-corporate whitespace-nowrap"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveCname} className="space-y-4">
              <div>
                <label htmlFor="adv-cname-host" className="block text-xs font-medium mb-1">
                  {isEs ? 'Subdominio / Host (sin dominio raíz)' : 'Subdomain / Host (relative)'} *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="adv-cname-host"
                    type="text"
                    required
                    value={cnameHost}
                    onChange={(e) => setCnameHost(e.target.value)}
                    placeholder="pagos, cdn, selector1._domainkey"
                    className={`${inputClass} font-mono-tabular`}
                  />
                  <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                    .{apexDomain}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="adv-cname-target" className="block text-xs font-medium mb-1">
                  {isEs ? 'Destino canónico (FQDN)' : 'Canonical target (FQDN)'} *
                </label>
                <input
                  id="adv-cname-target"
                  type="text"
                  required
                  value={cnameTarget}
                  onChange={(e) => setCnameTarget(e.target.value)}
                  placeholder={`www.${apexDomain}.`}
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adv-cname-ttl" className="block text-xs font-medium mb-1">
                    TTL
                  </label>
                  <select
                    id="adv-cname-ttl"
                    value={cnameTtl}
                    onChange={(e) => setCnameTtl(Number(e.target.value))}
                    className={inputClass}
                  >
                    {TTL_CHOICES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="adv-cname-desc" className="block text-xs font-medium mb-1">
                    {isEs ? 'Descripción operativa' : 'Operational note'}
                  </label>
                  <input
                    id="adv-cname-desc"
                    type="text"
                    value={cnameDesc}
                    onChange={(e) => setCnameDesc(e.target.value)}
                    placeholder={isEs ? 'Uso o servicio vinculado' : 'Linked service or purpose'}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Live BIND preview */}
              <div className="rounded-lg p-3 bg-[#041330] text-[#E6ECF5] border border-[#D99A24]/25 space-y-1">
                <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#FFD86A]">
                  {isEs ? 'Vista previa BIND (RFC 1034)' : 'BIND Preview (RFC 1034)'}
                </p>
                <code className="block font-mono-tabular text-[11px] break-all">
                  {(normalizeHost(cnameHost || 'subdominio', apexDomain))}{' '}
                  {cnameTtl} IN CNAME {formatFqdn(cnameTarget || `www.${apexDomain}.`)}
                </code>
              </div>

              {cnameError && (
                <div
                  role="alert"
                  className="rounded-lg p-3 border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{cnameError}</span>
                </div>
              )}

              {cnameFeedback && (
                <div className="rounded-lg p-3 border border-[#487A35]/40 bg-[#487A35]/10 text-xs text-[#2E5420] dark:text-[#86C46D] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{cnameFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-semibold border border-[#D99A24]/60 transition-corporate cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>
                  {editingCnameId
                    ? isEs
                      ? 'Guardar cambios CNAME'
                      : 'Save CNAME changes'
                    : isEs
                      ? 'Publicar CNAME en zona .cosmic'
                      : 'Publish CNAME to .cosmic zone'}
                </span>
              </button>
            </form>
          </section>

          {/* Right: CNAME Table & Chain Inspector */}
          <section className="lg:col-span-7 rounded-xl surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Alias CNAME y Trazador de Resolución' : 'CNAME Aliases & Chain Tracer'}
                </h5>
                <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                  {isEs
                    ? 'Audita cada salto de resolución y verifica ausencia de bucles o colisiones.'
                    : 'Audits every resolution hop and verifies zero loops or host collisions.'}
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#536480]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={cnameSearch}
                  onChange={(e) => setCnameSearch(e.target.value)}
                  placeholder={isEs ? 'Filtrar CNAME...' : 'Filter CNAME...'}
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>

            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredCnames.length === 0 ? (
                <p className="p-8 text-center text-xs text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'No hay registros CNAME que coincidan.' : 'No matching CNAME records.'}
                </p>
              ) : (
                filteredCnames.map(({ record, chain, issues }) => {
                  const bindLine = `${record.host} ${record.ttl} IN CNAME ${record.value}`;
                  return (
                    <div key={record.id} className="p-5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#FFD86A]">
                              {record.host}.{apexDomain}
                            </code>
                            <span className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                              TTL {record.ttl}s
                            </span>
                            {issues.length === 0 ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E5420] dark:text-[#86C46D]">
                                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                {isEs ? 'RFC 1034 OK' : 'RFC 1034 OK'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                {isEs ? `${issues.length} aviso(s)` : `${issues.length} warning(s)`}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                            {isEs ? record.descriptionEs : record.descriptionEn}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyText(record.id, bindLine)}
                            aria-label={isEs ? 'Copiar BIND' : 'Copy BIND'}
                            className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                          >
                            {copiedKey === record.id ? (
                              <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditCname(record)}
                            aria-label={isEs ? 'Editar CNAME' : 'Edit CNAME'}
                            className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!record.locked && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(record.id)}
                              aria-label={isEs ? 'Eliminar CNAME' : 'Delete CNAME'}
                              className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-red-500 text-[#536480] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Resolution Chain Trace */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular bg-[#EFECE0]/75 dark:bg-[#041330]/80 rounded-lg px-3 py-2 border border-[#061A40]/10 dark:border-[#C9CCD0]/12">
                        {chain.map((step, idx) => (
                          <React.Fragment key={`${record.id}-hop-${idx}`}>
                            <span
                              className={
                                idx === chain.length - 1
                                  ? 'font-semibold text-[#06489A] dark:text-[#21A8F6]'
                                  : 'text-[#2B3D5E] dark:text-[#C9CCD0]'
                              }
                            >
                              {step}
                            </span>
                            {idx < chain.length - 1 && (
                              <ArrowRight
                                className="w-3 h-3 text-[#8A5510] dark:text-[#FFD86A] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      {issues.length > 0 && (
                        <ul className="text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5 list-disc pl-4">
                          {issues.map((msg) => (
                            <li key={msg}>{msg}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* WORKSPACE B: ADVANCED TXT BUILDER & MANAGER                           */}
      {/* ===================================================================== */}
      {mode === 'txt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Structured TXT Builders */}
          <section className="lg:col-span-5 rounded-xl p-6 surface-card space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {editingTxtId
                  ? isEs
                    ? 'Editar registro TXT'
                    : 'Edit TXT record'
                  : isEs
                    ? 'Constructor TXT Avanzado'
                    : 'Advanced TXT Builder'}
              </h5>
              {editingTxtId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTxtId(null);
                    setCustomTxtValue('');
                    setTxtDesc('');
                    setTxtError(null);
                  }}
                  className="text-xs text-[#8A5510] dark:text-[#FFD86A] underline cursor-pointer"
                >
                  {isEs ? 'Cancelar edición' : 'Cancel edit'}
                </button>
              )}
            </div>

            {/* TXT Builder Selector */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'spf', label: 'SPF (RFC 7208)' },
                  { id: 'dmarc', label: 'DMARC' },
                  { id: 'dkim', label: 'DKIM' },
                  { id: 'verification', label: isEs ? 'Verificación' : 'Verification' },
                  { id: 'custom', label: isEs ? 'Personalizado' : 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTxtBuilder(item.id);
                    setTxtError(null);
                    setTxtFeedback(null);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
                    txtBuilder === item.id
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/16 dark:border-[#C9CCD0]/20 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveTxt} className="space-y-4">
              {/* SPF BUILDER */}
              {txtBuilder === 'spf' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spfIncludeOutlook}
                        onChange={(e) => setSpfIncludeOutlook(e.target.checked)}
                      />
                      <span>Microsoft Outlook</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spfIncludeMx}
                        onChange={(e) => setSpfIncludeMx(e.target.checked)}
                      />
                      <span>MX</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spfIncludeA}
                        onChange={(e) => setSpfIncludeA(e.target.checked)}
                      />
                      <span>A (apex)</span>
                    </label>
                  </div>

                  <div>
                    <label htmlFor="spf-ipv4" className="block text-xs font-medium mb-1">
                      {isEs ? 'Direcciones IPv4 / IPv6 autorizadas (separadas por coma)' : 'Authorized IPv4 / IPv6 (comma-separated)'}
                    </label>
                    <input
                      id="spf-ipv4"
                      type="text"
                      value={spfIpv4}
                      onChange={(e) => setSpfIpv4(e.target.value)}
                      placeholder="34.149.182.90"
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </div>

                  <div>
                    <label htmlFor="spf-includes" className="block text-xs font-medium mb-1">
                      {isEs ? 'Dominios include adicionales' : 'Additional include domains'}
                    </label>
                    <input
                      id="spf-includes"
                      type="text"
                      value={spfExtraIncludes}
                      onChange={(e) => setSpfExtraIncludes(e.target.value)}
                      placeholder="_spf.google.com, amazonses.com"
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="spf-policy" className="block text-xs font-medium mb-1">
                        {isEs ? 'Política final' : 'Enforcement policy'}
                      </label>
                      <select
                        id="spf-policy"
                        value={spfPolicy}
                        onChange={(e) => setSpfPolicy(e.target.value as '-all' | '~all' | '?all')}
                        className={inputClass}
                      >
                        <option value="-all">-all ({isEs ? 'Estricto / Rechazar' : 'HardFail'})</option>
                        <option value="~all">~all ({isEs ? 'Transición / SoftFail' : 'SoftFail'})</option>
                        <option value="?all">?all ({isEs ? 'Neutral' : 'Neutral'})</option>
                      </select>
                    </div>
                    <div className="rounded-lg px-3 py-2 border border-[#061A40]/12 dark:border-[#C9CCD0]/15 bg-[#EFECE0]/65 dark:bg-[#041330]/65 flex flex-col justify-center">
                      <span className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'Lookups DNS' : 'DNS Lookups'}
                      </span>
                      <span
                        className={`font-mono-tabular text-sm font-bold ${
                          generatedSpfLookups > 10
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#2E5420] dark:text-[#86C46D]'
                        }`}
                      >
                        {generatedSpfLookups} / 10
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* DMARC BUILDER */}
              {txtBuilder === 'dmarc' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dmarc-p" className="block text-xs font-medium mb-1">
                        {isEs ? 'Política dominio (p)' : 'Domain policy (p)'}
                      </label>
                      <select
                        id="dmarc-p"
                        value={dmarcPolicy}
                        onChange={(e) =>
                          setDmarcPolicy(e.target.value as 'none' | 'quarantine' | 'reject')
                        }
                        className={inputClass}
                      >
                        <option value="none">none (monitor)</option>
                        <option value="quarantine">quarantine</option>
                        <option value="reject">reject</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dmarc-sp" className="block text-xs font-medium mb-1">
                        {isEs ? 'Subdominios (sp)' : 'Subdomains (sp)'}
                      </label>
                      <select
                        id="dmarc-sp"
                        value={dmarcSubPolicy}
                        onChange={(e) =>
                          setDmarcSubPolicy(
                            e.target.value as 'same' | 'none' | 'quarantine' | 'reject'
                          )
                        }
                        className={inputClass}
                      >
                        <option value="same">{isEs ? 'Igual que p' : 'Same as p'}</option>
                        <option value="none">none</option>
                        <option value="quarantine">quarantine</option>
                        <option value="reject">reject</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="dmarc-pct" className="block text-xs font-medium mb-1">
                        pct (%)
                      </label>
                      <input
                        id="dmarc-pct"
                        type="number"
                        min={0}
                        max={100}
                        value={dmarcPct}
                        onChange={(e) => setDmarcPct(e.target.value)}
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                    <div>
                      <label htmlFor="dmarc-adkim" className="block text-xs font-medium mb-1">
                        ADKIM
                      </label>
                      <select
                        id="dmarc-adkim"
                        value={dmarcAdkim}
                        onChange={(e) => setDmarcAdkim(e.target.value as 'r' | 's')}
                        className={inputClass}
                      >
                        <option value="s">s (Strict)</option>
                        <option value="r">r (Relaxed)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dmarc-aspf" className="block text-xs font-medium mb-1">
                        ASPF
                      </label>
                      <select
                        id="dmarc-aspf"
                        value={dmarcAspf}
                        onChange={(e) => setDmarcAspf(e.target.value as 'r' | 's')}
                        className={inputClass}
                      >
                        <option value="s">s (Strict)</option>
                        <option value="r">r (Relaxed)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dmarc-rua" className="block text-xs font-medium mb-1">
                        {isEs ? 'Reportes agregados (rua)' : 'Aggregate reports (rua)'}
                      </label>
                      <input
                        id="dmarc-rua"
                        type="text"
                        value={dmarcRua}
                        onChange={(e) => setDmarcRua(e.target.value)}
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                    <div>
                      <label htmlFor="dmarc-ruf" className="block text-xs font-medium mb-1">
                        {isEs ? 'Reportes forenses (ruf)' : 'Forensic reports (ruf)'}
                      </label>
                      <input
                        id="dmarc-ruf"
                        type="text"
                        value={dmarcRuf}
                        onChange={(e) => setDmarcRuf(e.target.value)}
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* DKIM BUILDER */}
              {txtBuilder === 'dkim' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dkim-sel" className="block text-xs font-medium mb-1">
                        {isEs ? 'Selector DKIM' : 'DKIM Selector'}
                      </label>
                      <input
                        id="dkim-sel"
                        type="text"
                        value={dkimSelector}
                        onChange={(e) => setDkimSelector(e.target.value)}
                        placeholder="ellohiwm2026"
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                    <div>
                      <label htmlFor="dkim-algo" className="block text-xs font-medium mb-1">
                        {isEs ? 'Algoritmo (k)' : 'Key type (k)'}
                      </label>
                      <select
                        id="dkim-algo"
                        value={dkimKeyType}
                        onChange={(e) => setDkimKeyType(e.target.value as 'rsa' | 'ed25519')}
                        className={inputClass}
                      >
                        <option value="rsa">rsa (2048-bit)</option>
                        <option value="ed25519">ed25519</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dkim-pub" className="block text-xs font-medium mb-1">
                      {isEs ? 'Clave pública Base64 (p=)' : 'Base64 Public Key (p=)'}
                    </label>
                    <textarea
                      id="dkim-pub"
                      rows={3}
                      value={dkimPublicKey}
                      onChange={(e) => setDkimPublicKey(e.target.value)}
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </div>
                </div>
              )}

              {/* VERIFICATION / BIMI BUILDER */}
              {txtBuilder === 'verification' && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="txt-verify-provider" className="block text-xs font-medium mb-1">
                      {isEs ? 'Proveedor o estándar' : 'Provider or standard'}
                    </label>
                    <select
                      id="txt-verify-provider"
                      value={verifyProvider}
                      onChange={(e) =>
                        setVerifyProvider(
                          e.target.value as
                            | 'google'
                            | 'microsoft'
                            | 'wondera'
                            | 'apple'
                            | 'cloudflare'
                            | 'bimi'
                        )
                      }
                      className={inputClass}
                    >
                      <option value="wondera">Wondera AI (wondera.ai/create)</option>
                      <option value="microsoft">Microsoft 365 / Outlook (MS=)</option>
                      <option value="google">Google Site Verification</option>
                      <option value="apple">Apple Domain Verification</option>
                      <option value="cloudflare">Cloudflare Custom Hostname</option>
                      <option value="bimi">BIMI (Emblema oficial en correo)</option>
                    </select>
                  </div>
                  {verifyProvider !== 'bimi' && (
                    <div>
                      <label htmlFor="txt-verify-token" className="block text-xs font-medium mb-1">
                        {isEs ? 'Token de verificación' : 'Verification token'}
                      </label>
                      <input
                        id="txt-verify-token"
                        type="text"
                        value={verifyToken}
                        onChange={(e) => setVerifyToken(e.target.value)}
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* CUSTOM TXT BUILDER */}
              {txtBuilder === 'custom' && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="txt-custom-host" className="block text-xs font-medium mb-1">
                      {isEs ? 'Host (@ para raíz o subdominio)' : 'Host (@ for apex or subdomain)'}
                    </label>
                    <input
                      id="txt-custom-host"
                      type="text"
                      value={txtHost}
                      onChange={(e) => setTxtHost(e.target.value)}
                      placeholder="@, _acme-challenge, _dmarc"
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="txt-custom-val" className="block text-xs font-medium mb-1">
                      {isEs ? 'Contenido TXT (segmentación automática >255B)' : 'TXT Payload (auto-split >255B)'}
                    </label>
                    <textarea
                      id="txt-custom-val"
                      rows={3}
                      value={customTxtValue}
                      onChange={(e) => setCustomTxtValue(e.target.value)}
                      placeholder="v=spf1 ... / token=..."
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </div>
                </div>
              )}

              {/* Common TTL & Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adv-txt-ttl" className="block text-xs font-medium mb-1">
                    TTL
                  </label>
                  <select
                    id="adv-txt-ttl"
                    value={txtTtl}
                    onChange={(e) => setTxtTtl(Number(e.target.value))}
                    className={inputClass}
                  >
                    {TTL_CHOICES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="adv-txt-desc" className="block text-xs font-medium mb-1">
                    {isEs ? 'Nota administrativa' : 'Admin note'}
                  </label>
                  <input
                    id="adv-txt-desc"
                    type="text"
                    value={txtDesc}
                    onChange={(e) => setTxtDesc(e.target.value)}
                    placeholder={isEs ? 'Descripción opcional' : 'Optional description'}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Live RFC 1035 BIND Preview */}
              <div className="rounded-lg p-3 bg-[#041330] text-[#E6ECF5] border border-[#D99A24]/25 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                  <span className="uppercase tracking-[0.12em] text-[#FFD86A]">
                    {isEs ? 'Vista previa BIND (RFC 1035)' : 'BIND Preview (RFC 1035)'}
                  </span>
                  <span className="text-[#98A9C4]">
                    {txtByteLength} B · {txtBindChunks.length}{' '}
                    {isEs ? (txtBindChunks.length > 1 ? 'bloques' : 'bloque') : txtBindChunks.length > 1 ? 'chunks' : 'chunk'}
                  </span>
                </div>
                <code className="block font-mono-tabular text-[11px] break-all leading-relaxed">
                  {generatedTxt.host} {txtTtl} IN TXT {txtBindChunks.join(' ')}
                </code>
              </div>

              {txtError && (
                <div
                  role="alert"
                  className="rounded-lg p-3 border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{txtError}</span>
                </div>
              )}

              {txtFeedback && (
                <div className="rounded-lg p-3 border border-[#487A35]/40 bg-[#487A35]/10 text-xs text-[#2E5420] dark:text-[#86C46D] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{txtFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-semibold border border-[#D99A24]/60 transition-corporate cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>
                  {editingTxtId
                    ? isEs
                      ? 'Guardar cambios TXT'
                      : 'Save TXT changes'
                    : isEs
                      ? 'Publicar TXT en zona .cosmic'
                      : 'Publish TXT to .cosmic zone'}
                </span>
              </button>
            </form>
          </section>

          {/* Right: Classified TXT Records List */}
          <section className="lg:col-span-7 rounded-xl surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {isEs ? 'Registros TXT de la Zona .cosmic' : '.cosmic Zone TXT Records'}
                  </h5>
                  <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
                    {isEs
                      ? 'Clasificados automáticamente con auditoría de tamaño en octetos.'
                      : 'Automatically classified with octet length and chunk audit.'}
                  </p>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#536480]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={txtSearch}
                    onChange={(e) => setTxtSearch(e.target.value)}
                    placeholder={isEs ? 'Filtrar TXT...' : 'Filter TXT...'}
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', es: 'Todos', en: 'All' },
                    { id: 'spf', es: 'SPF', en: 'SPF' },
                    { id: 'dmarc', es: 'DMARC', en: 'DMARC' },
                    { id: 'dkim', es: 'DKIM', en: 'DKIM' },
                    { id: 'verification', es: 'Verificación', en: 'Verification' },
                    { id: 'other', es: 'Otros', en: 'Other' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setTxtCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-corporate whitespace-nowrap ${
                      txtCategory === cat.id
                        ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                        : 'border-[#061A40]/14 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                    }`}
                  >
                    {isEs ? cat.es : cat.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filteredTxts.length === 0 ? (
                <p className="p-8 text-center text-xs text-[#536480] dark:text-[#C9CCD0]">
                  {isEs ? 'No hay registros TXT en esta categoría.' : 'No TXT records in this category.'}
                </p>
              ) : (
                filteredTxts.map((rec) => {
                  const cat = classifyTxtRecord(rec.host, rec.value);
                  const bytes = new TextEncoder().encode(rec.value).length;
                  const chunks = chunkTxtForBind(rec.value);
                  const bindLine = `${rec.host} ${rec.ttl} IN TXT ${chunks.join(' ')}`;
                  return (
                    <div key={rec.id} className="p-5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <code className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#FFD86A]">
                            {rec.host === '@' ? apexDomain : `${rec.host}.${apexDomain}`}
                          </code>
                          <span className="text-[11px] font-mono-tabular uppercase text-[#8A5510] dark:text-[#21A8F6]">
                            {cat}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                            TTL {rec.ttl}s · {bytes} B
                          </span>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyText(rec.id, bindLine)}
                            aria-label={isEs ? 'Copiar BIND TXT' : 'Copy BIND TXT'}
                            className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                          >
                            {copiedKey === rec.id ? (
                              <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditTxt(rec)}
                            aria-label={isEs ? 'Editar TXT' : 'Edit TXT'}
                            className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!rec.locked && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(rec.id)}
                              aria-label={isEs ? 'Eliminar TXT' : 'Delete TXT'}
                              className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 hover:border-red-500 text-[#536480] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-lg px-3 py-2 bg-[#EFECE0]/75 dark:bg-[#041330]/80 border border-[#061A40]/10 dark:border-[#C9CCD0]/12 font-mono-tabular text-[11px] text-[#061A40] dark:text-[#E6ECF5] break-all">
                        {rec.value}
                      </div>

                      <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
                        {isEs ? rec.descriptionEs : rec.descriptionEn}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
