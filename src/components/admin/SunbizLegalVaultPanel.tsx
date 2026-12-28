import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSignature,
  KeyRound,
  Landmark,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

type SunbizFilingStatus =
  | 'draft_prepared'
  | 'awaiting_registered_agent'
  | 'submitted_external'
  | 'active_sunbiz'
  | 'amendment_pending';

type SignedLegalActionType =
  | 'operating_agreement_executed'
  | 'registered_agent_designated'
  | 'sunbiz_filing_submitted_external'
  | 'board_resolution_ratified'
  | 'articles_of_incorporation_reviewed';

interface SunbizAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

interface SunbizPublicProfile {
  corporationName: string;
  entityType: string;
  jurisdiction: string;
  governingStatute: string;
  principalOffice: SunbizAddress;
  mailingAddress: SunbizAddress;
  purposeSummary: string;
  authorizedShares: number;
  shareClass: string;
  parValue: string;
  soleOwnerName: string;
  soleOwnerTitles: string;
  officerCodes: string[];
  executionDate: string;
  effectiveDate: string;
  filingStatus: SunbizFilingStatus;
  officialWebsite: string;
  corporateEmail: string;
  updatedAt: string;
}

interface SunbizSensitivePreview {
  registeredAgentName: string | null;
  registeredAgentAddress: string | null;
  registeredAgentAccepted: boolean;
  hasSunbizDocumentNumber: boolean;
  sunbizDocumentNumberMasked: string | null;
  hasSunbizTrackingNumber: boolean;
  sunbizTrackingNumberMasked: string | null;
  hasFeiEinNumber: boolean;
  feiEinNumberMasked: string | null;
  officerLegalAddress: string | null;
  filingReferenceNotes: string | null;
}

interface SignedAuditLogEntry {
  seq: number;
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  summary: string;
  payloadSha256: string;
  prevHash: string;
  entryHash: string;
  hmacSignature: string;
}

interface SunbizPortalLink {
  id: string;
  labelEs: string;
  labelEn: string;
  url: string;
}

interface SunbizStatusPayload {
  ok: boolean;
  directApiAvailable: boolean;
  apiHonestyNoteEs: string;
  apiHonestyNoteEn: string;
  crypto: {
    cipher: string;
    signature: string;
    integrity: string;
    encryptionKeyConfiguredInEnv: boolean;
    hmacSecretConfiguredInEnv: boolean;
    envelopeValid: boolean;
    auditChainValid: boolean;
    auditChainEntries: number;
    brokenAtSeq: number | null;
    lastEncryptedAt: string | null;
    envelopeSha256: string | null;
    envelopeHmacPreview: string | null;
  };
  portals: SunbizPortalLink[];
  publicProfile: SunbizPublicProfile;
  sensitivePreview: SunbizSensitivePreview | null;
  auditTrail: SignedAuditLogEntry[];
  checkedAt: string;
}

const FILING_STATUS_OPTIONS: { id: SunbizFilingStatus; es: string; en: string }[] = [
  { id: 'draft_prepared', es: 'Borrador preparado', en: 'Draft prepared' },
  { id: 'awaiting_registered_agent', es: 'Pendiente Agente Registrado FL', en: 'Awaiting FL Registered Agent' },
  { id: 'submitted_external', es: 'Radicado externamente en Sunbiz', en: 'Submitted externally on Sunbiz' },
  { id: 'active_sunbiz', es: 'Activo en Sunbiz.org', en: 'Active on Sunbiz.org' },
  { id: 'amendment_pending', es: 'Enmienda pendiente', en: 'Amendment pending' },
];

const SIGNED_ACTION_OPTIONS: { id: SignedLegalActionType; es: string; en: string }[] = [
  { id: 'operating_agreement_executed', es: 'Ratificar Operating Agreement', en: 'Ratify Operating Agreement' },
  { id: 'articles_of_incorporation_reviewed', es: 'Revisar Articles of Incorporation', en: 'Review Articles of Incorporation' },
  { id: 'registered_agent_designated', es: 'Designar Agente Registrado', en: 'Designate Registered Agent' },
  { id: 'sunbiz_filing_submitted_external', es: 'Declarar radicación en Sunbiz', en: 'Record external Sunbiz filing' },
  { id: 'board_resolution_ratified', es: 'Sellar resolución corporativa', en: 'Seal corporate resolution' },
];

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function SunbizLegalVaultPanel() {
  const { language } = useApp();
  const isEs = language === 'es';

  const [data, setData] = useState<SunbizStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Encrypted association form state
  const [filingStatus, setFilingStatus] = useState<SunbizFilingStatus>('awaiting_registered_agent');
  const [effectiveDate, setEffectiveDate] = useState('2026-12-28');
  const [registeredAgentName, setRegisteredAgentName] = useState('');
  const [registeredAgentAddress, setRegisteredAgentAddress] = useState(
    '140 SW 109 AVE APT 5, MIAMI, FL 33174'
  );
  const [registeredAgentAccepted, setRegisteredAgentAccepted] = useState(false);
  const [sunbizDocumentNumber, setSunbizDocumentNumber] = useState('');
  const [sunbizTrackingNumber, setSunbizTrackingNumber] = useState('');
  const [feiEinNumber, setFeiEinNumber] = useState('');
  const [filingReferenceNotes, setFilingReferenceNotes] = useState('');

  // Signed action state
  const [selectedAction, setSelectedAction] = useState<SignedLegalActionType>(
    'operating_agreement_executed'
  );
  const [actionNote, setActionNote] = useState('');

  const hydrateFromPayload = useCallback((payload: SunbizStatusPayload) => {
    setData(payload);
    setFilingStatus(payload.publicProfile.filingStatus);
    setEffectiveDate(payload.publicProfile.effectiveDate);
    if (payload.sensitivePreview) {
      setRegisteredAgentName(payload.sensitivePreview.registeredAgentName || '');
      setRegisteredAgentAddress(
        payload.sensitivePreview.registeredAgentAddress || '140 SW 109 AVE APT 5, MIAMI, FL 33174'
      );
      setRegisteredAgentAccepted(payload.sensitivePreview.registeredAgentAccepted);
      setFilingReferenceNotes(payload.sensitivePreview.filingReferenceNotes || '');
    }
  }, []);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/legal/sunbiz/status');
      if (!res.ok) throw new Error('HTTP error');
      const payload = (await res.json()) as SunbizStatusPayload;
      hydrateFromPayload(payload);
    } catch {
      setNotice({
        kind: 'err',
        text: isEs
          ? 'No fue posible cargar la bóveda legal de Sunbiz.'
          : 'Unable to load the encrypted Sunbiz legal vault.',
      });
    } finally {
      setLoading(false);
    }
  }, [hydrateFromPayload, isEs]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard restricted
    }
  };

  const handleSaveEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        filingStatus,
        effectiveDate,
        registeredAgentName,
        registeredAgentAddress,
        registeredAgentAccepted,
        filingReferenceNotes,
      };
      if (sunbizDocumentNumber.trim()) payload.sunbizDocumentNumber = sunbizDocumentNumber.trim();
      if (sunbizTrackingNumber.trim()) payload.sunbizTrackingNumber = sunbizTrackingNumber.trim();
      if (feiEinNumber.trim()) payload.feiEinNumber = feiEinNumber.trim();

      const res = await fetch('/api/legal/sunbiz/association', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        status?: SunbizStatusPayload;
      };
      if (!res.ok || !json.ok || !json.status) {
        setNotice({
          kind: 'err',
          text: json.error || (isEs ? 'Error al cifrar el expediente.' : 'Failed to encrypt record.'),
        });
        return;
      }
      hydrateFromPayload(json.status);
      setSunbizDocumentNumber('');
      setSunbizTrackingNumber('');
      setFeiEinNumber('');
      setNotice({
        kind: 'ok',
        text: isEs
          ? 'Expediente Sunbiz actualizado, cifrado con AES-256-GCM y sellado en la cadena HMAC-SHA256.'
          : 'Sunbiz record updated, encrypted with AES-256-GCM, and sealed in the HMAC-SHA256 audit chain.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al guardar en la bóveda.' : 'Network error saving to vault.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyIntegrity = async () => {
    setBusy('verify');
    setNotice(null);
    try {
      const res = await fetch('/api/legal/sunbiz/verify-integrity', { method: 'POST' });
      const json = (await res.json()) as {
        ok: boolean;
        checkedEntries: number;
        envelopeValid: boolean;
        auditChainValid: boolean;
        status?: SunbizStatusPayload;
      };
      if (json.status) hydrateFromPayload(json.status);
      setNotice({
        kind: json.ok ? 'ok' : 'err',
        text: json.ok
          ? isEs
            ? `Integridad criptográfica confirmada: sobre AES-256-GCM válido y cadena SHA-256/HMAC intacta (${json.checkedEntries} registros).`
            : `Cryptographic integrity verified: valid AES-256-GCM envelope and intact SHA-256/HMAC chain (${json.checkedEntries} entries).`
          : isEs
            ? 'Se detectó una inconsistencia criptográfica en la bóveda.'
            : 'Cryptographic integrity inconsistency detected in the vault.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error al verificar integridad.' : 'Integrity verification failed.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleExportEnvelope = async () => {
    setBusy('export');
    setNotice(null);
    try {
      const res = await fetch('/api/legal/sunbiz/export-envelope', { method: 'POST' });
      if (!res.ok) throw new Error('HTTP error');
      const envelope = await res.json();
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ELLOHIWM_SUNBIZ_ENCRYPTED_ENVELOPE.enc.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      void loadStatus();
      setNotice({
        kind: 'ok',
        text: isEs
          ? 'Sobre legal cifrado (.enc.json) descargado y registrado en la cadena de auditoría.'
          : 'Encrypted legal envelope (.enc.json) downloaded and logged in the audit chain.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'No se pudo exportar el sobre cifrado.' : 'Failed to export encrypted envelope.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSignAction = async () => {
    setBusy('sign');
    setNotice(null);
    try {
      const res = await fetch('/api/legal/sunbiz/sign-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType: selectedAction, note: actionNote }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        entry?: SignedAuditLogEntry;
        status?: SunbizStatusPayload;
      };
      if (!res.ok || !json.ok || !json.status) {
        setNotice({
          kind: 'err',
          text: json.error || (isEs ? 'No se pudo firmar la acción.' : 'Failed to sign action.'),
        });
        return;
      }
      hydrateFromPayload(json.status);
      setActionNote('');
      setNotice({
        kind: 'ok',
        text: isEs
          ? `Acción legal #${json.entry?.seq} sellada con HMAC-SHA256 (${json.entry?.entryHash.slice(0, 12)}…).`
          : `Legal action #${json.entry?.seq} sealed with HMAC-SHA256 (${json.entry?.entryHash.slice(0, 12)}…).`,
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al firmar acción legal.' : 'Network error signing legal action.',
      });
    } finally {
      setBusy(null);
    }
  };

  const p = data?.publicProfile;
  const cryptoInfo = data?.crypto;
  const worksheetFields = p
    ? [
        { key: 'corpName', label: isEs ? 'Nombre de la Corporación' : 'Corporate Name', value: p.corporationName },
        { key: 'principal', label: isEs ? 'Dirección Principal (Florida)' : 'Principal Place of Business', value: `${p.principalOffice.street}, ${p.principalOffice.city}, ${p.principalOffice.state} ${p.principalOffice.postalCode}` },
        { key: 'shares', label: isEs ? 'Acciones Autorizadas' : 'Authorized Shares', value: `${p.authorizedShares.toLocaleString('en-US')} ${p.shareClass} (${p.parValue})` },
        { key: 'officer', label: isEs ? 'Oficial / Director (P, S, T, D)' : 'Officer / Director (P, S, T, D)', value: `${p.soleOwnerName} — ${p.soleOwnerTitles}` },
        { key: 'purpose', label: isEs ? 'Propósito Legal (Cap. 607 F.S.)' : 'Corporate Purpose (Ch. 607 F.S.)', value: p.purposeSummary },
        { key: 'email', label: isEs ? 'Correo Corporativo' : 'Corporate Email', value: p.corporateEmail },
      ]
    : [];

  const inputCls =
    'w-full rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#061A40]/60 px-3 py-2 text-xs text-[#061A40] dark:text-[#F7F4E8] focus:outline-none focus:ring-2 focus:ring-[#D99A24]/45';

  return (
    <div className="space-y-5">
      {/* Header Banner + Cryptographic Status */}
      <section className="rounded-xl p-6 surface-card-gold space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Landmark className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
              <h3 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? 'Asociación Florida Sunbiz & Bóveda Legal Cifrada'
                  : 'Florida Sunbiz Association & Encrypted Legal Vault'}
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-mono-tabular font-medium text-[#2E5420] dark:text-[#86C46D] bg-[#2E5420]/12 border-[#2E5420]/30">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>AES-256-GCM · HMAC-SHA256</span>
              </span>
            </div>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-4xl">
              {isEs ? data?.apiHonestyNoteEs : data?.apiHonestyNoteEn}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loading}
            className="self-start lg:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isEs ? 'Actualizar' : 'Refresh'}</span>
          </button>
        </div>

        {/* Crypto Health Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg p-3 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Sobre cifrado' : 'Encrypted envelope'}
            </p>
            <p className={`font-mono-tabular font-semibold ${cryptoInfo?.envelopeValid ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-[#B8281A]'}`}>
              {cryptoInfo?.envelopeValid ? (isEs ? 'Íntegro (GCM OK)' : 'Valid (GCM OK)') : '—'}
            </p>
          </div>
          <div className="rounded-lg p-3 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Cadena SHA-256' : 'SHA-256 hash chain'}
            </p>
            <p className={`font-mono-tabular font-semibold ${cryptoInfo?.auditChainValid ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-[#B8281A]'}`}>
              {cryptoInfo ? `${cryptoInfo.auditChainEntries} ${isEs ? 'sellos' : 'sealed'} · ${cryptoInfo.auditChainValid ? 'OK' : 'ERROR'}` : '—'}
            </p>
          </div>
          <div className="rounded-lg p-3 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Llave maestra (.env)' : 'Master key (.env)'}
            </p>
            <p className={`font-mono-tabular font-semibold ${cryptoInfo?.encryptionKeyConfiguredInEnv ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-[#8A5510] dark:text-[#FFD86A]'}`}>
              {cryptoInfo?.encryptionKeyConfiguredInEnv
                ? isEs ? 'Persistente' : 'Configured'
                : isEs ? 'Efímera (dev)' : 'Ephemeral (dev)'}
            </p>
          </div>
          <div className="rounded-lg p-3 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15">
            <p className="text-[10px] uppercase tracking-[0.1em] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Firma HMAC sobre' : 'Envelope HMAC'}
            </p>
            <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
              {cryptoInfo?.envelopeHmacPreview || '—'}
            </p>
          </div>
        </div>

        {/* Crypto Actions + Official Sunbiz Portals */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleVerifyIntegrity()}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2E5420] text-[#F7F4E8] text-xs font-medium hover:bg-[#3A6B29] disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busy === 'verify'
                ? isEs ? 'Verificando…' : 'Verifying…'
                : isEs ? 'Verificar integridad criptográfica' : 'Verify cryptographic integrity'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportEnvelope()}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar sobre cifrado (.enc.json)' : 'Export encrypted envelope'}</span>
          </button>

          {(data?.portals || []).map((portal) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? portal.labelEs : portal.labelEn}</span>
            </a>
          ))}
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.kind === 'ok'
              ? 'border-[#2E5420]/35 bg-[#2E5420]/10 text-[#2E5420] dark:text-[#86C46D]'
              : notice.kind === 'warn'
                ? 'border-[#D99A24]/45 bg-[#D99A24]/12 text-[#8A5510] dark:text-[#FFD86A]'
                : 'border-[#B8281A]/35 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
          }`}
        >
          {notice.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Main Split: Encrypted Association Form + Copy-by-Field Sunbiz Worksheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <form onSubmit={(e) => void handleSaveEncrypted(e)} className="xl:col-span-7 rounded-xl p-6 surface-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Expediente Sunbiz Cifrado (CR2E010 / Cap. 607 F.S.)' : 'Encrypted Sunbiz Record (CR2E010 / Ch. 607 F.S.)'}
            </h4>
            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busy === 'save' ? (isEs ? 'Cifrando…' : 'Encrypting…') : isEs ? 'Guardar cifrado' : 'Save encrypted'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Estado en Sunbiz.org' : 'Sunbiz filing status'}
              </span>
              <select
                value={filingStatus}
                onChange={(e) => setFilingStatus(e.target.value as SunbizFilingStatus)}
                className={inputCls}
              >
                {FILING_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isEs ? opt.es : opt.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Fecha efectiva' : 'Effective date'}
              </span>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className={`${inputCls} font-mono-tabular`}
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Agente Registrado en Florida' : 'Florida Registered Agent Name'}
              </span>
              <input
                value={registeredAgentName}
                onChange={(e) => setRegisteredAgentName(e.target.value)}
                placeholder={isEs ? 'Nombre completo o entidad registrada' : 'Full name or registered firm'}
                className={inputCls}
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Dirección física del Agente (FL)' : 'Registered Agent FL Street Address'}
              </span>
              <input
                value={registeredAgentAddress}
                onChange={(e) => setRegisteredAgentAddress(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Núm. Documento Sunbiz (cifrado)' : 'Sunbiz Document Number (encrypted)'}
                {data?.sensitivePreview?.sunbizDocumentNumberMasked && (
                  <span className="ml-1.5 font-mono-tabular text-[10px] text-[#2E5420] dark:text-[#86C46D]">
                    [{data.sensitivePreview.sunbizDocumentNumberMasked}]
                  </span>
                )}
              </span>
              <input
                value={sunbizDocumentNumber}
                onChange={(e) => setSunbizDocumentNumber(e.target.value)}
                placeholder="P26000XXXXXX"
                className={`${inputCls} font-mono-tabular`}
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'FEI / EIN IRS (cifrado)' : 'IRS FEI / EIN (encrypted)'}
                {data?.sensitivePreview?.feiEinNumberMasked && (
                  <span className="ml-1.5 font-mono-tabular text-[10px] text-[#2E5420] dark:text-[#86C46D]">
                    [{data.sensitivePreview.feiEinNumberMasked}]
                  </span>
                )}
              </span>
              <input
                value={feiEinNumber}
                onChange={(e) => setFeiEinNumber(e.target.value)}
                placeholder="XX-XXXXXXX"
                className={`${inputCls} font-mono-tabular`}
              />
            </label>

            <label className="space-y-1 md:col-span-2">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Número de Tracking Sunbiz (cifrado)' : 'Sunbiz Tracking Number (encrypted)'}
                {data?.sensitivePreview?.sunbizTrackingNumberMasked && (
                  <span className="ml-1.5 font-mono-tabular text-[10px] text-[#2E5420] dark:text-[#86C46D]">
                    [{data.sensitivePreview.sunbizTrackingNumberMasked}]
                  </span>
                )}
              </span>
              <input
                value={sunbizTrackingNumber}
                onChange={(e) => setSunbizTrackingNumber(e.target.value)}
                placeholder={isEs ? 'Opcional tras radicar en efile.sunbiz.org' : 'Optional after filing on efile.sunbiz.org'}
                className={`${inputCls} font-mono-tabular`}
              />
            </label>

            <label className="space-y-1 md:col-span-2">
              <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Notas de referencia del expediente' : 'Filing reference notes'}
              </span>
              <textarea
                rows={2}
                value={filingReferenceNotes}
                onChange={(e) => setFilingReferenceNotes(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="inline-flex items-center gap-2 md:col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={registeredAgentAccepted}
                onChange={(e) => setRegisteredAgentAccepted(e.target.checked)}
                className="accent-[#06489A] cursor-pointer"
              />
              <span className="text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs
                  ? 'El Agente Registrado ha aceptado por escrito su designación conforme al Cap. 607 F.S.'
                  : 'Registered Agent has signed written acceptance under Ch. 607 F.S.'}
              </span>
            </label>
          </div>
        </form>

        {/* Copy-by-Field Sunbiz e-File Worksheet */}
        <section className="xl:col-span-5 rounded-xl p-6 surface-card space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Hoja de Copia Rápida para Sunbiz' : 'Quick-Copy Sunbiz e-File Sheet'}
            </h4>
          </div>
          <div className="divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12">
            {worksheetFields.map((field) => (
              <div key={field.key} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[10px] uppercase tracking-[0.08em] text-[#536480] dark:text-[#98A9C4]">
                    {field.label}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#061A40] dark:text-[#F7F4E8] break-words">
                    {field.value}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(field.key, field.value)}
                  className="p-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] cursor-pointer shrink-0"
                  aria-label={`Copy ${field.label}`}
                >
                  {copiedKey === field.key ? (
                    <Check className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Sign Legal Action + Tamper-Evident Hash-Chained Audit Trail */}
      <section className="rounded-xl p-6 surface-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-[#06489A] dark:text-[#FFD86A]" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Registro Inmutable de Acciones Legales Firmadas (Hash Chain SHA-256 + HMAC)'
                : 'Tamper-Evident Signed Legal Action Log (SHA-256 Hash Chain + HMAC)'}
            </h4>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value as SignedLegalActionType)}
            className="sm:w-64 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#061A40]/60 px-3 py-2 text-xs text-[#061A40] dark:text-[#F7F4E8]"
          >
            {SIGNED_ACTION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {isEs ? opt.es : opt.en}
              </option>
            ))}
          </select>
          <input
            value={actionNote}
            onChange={(e) => setActionNote(e.target.value)}
            placeholder={isEs ? 'Nota o referencia legal opcional…' : 'Optional legal reference note…'}
            className="flex-1 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 bg-white dark:bg-[#061A40]/60 px-3 py-2 text-xs text-[#061A40] dark:text-[#F7F4E8]"
          />
          <button
            type="button"
            onClick={() => void handleSignAction()}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99A24] text-[#061A40] text-xs font-semibold hover:bg-[#FFD86A] disabled:opacity-60 cursor-pointer shrink-0"
          >
            <FileSignature className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Firmar y sellar acción' : 'Sign & seal action'}</span>
          </button>
        </div>

        <div className="divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12 rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/15 bg-white/55 dark:bg-[#061A40]/35 px-3 max-h-64 overflow-y-auto">
          {(data?.auditTrail || []).map((entry) => (
            <div key={entry.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-semibold text-[#06489A] dark:text-[#66C4FF]">
                    #{entry.seq}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                    {entry.action}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#2E5420] dark:text-[#86C46D]">
                    hash:{entry.entryHash.slice(0, 10)}…
                  </span>
                </div>
                <p className="text-[#2B3D5E] dark:text-[#C9CCD0] break-words">{entry.summary}</p>
              </div>
              <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                {formatDateTime(entry.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
