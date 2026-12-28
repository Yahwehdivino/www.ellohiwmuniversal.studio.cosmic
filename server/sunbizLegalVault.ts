import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';

export const sunbizLegalVaultRouter = express.Router();

const ENVELOPE_VERSION = '1.0';
const CIPHER_ALGO = 'aes-256-gcm';
const MAX_AUDIT_ENTRIES = 100;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;

export type SunbizFilingStatus =
  | 'draft_prepared'
  | 'awaiting_registered_agent'
  | 'submitted_external'
  | 'active_sunbiz'
  | 'amendment_pending';

export type SignedLegalActionType =
  | 'operating_agreement_executed'
  | 'registered_agent_designated'
  | 'sunbiz_filing_submitted_external'
  | 'board_resolution_ratified'
  | 'articles_of_incorporation_reviewed';

export interface SunbizPublicProfile {
  corporationName: string;
  entityType: 'Florida Profit Corporation (DOMP)';
  jurisdiction: 'State of Florida';
  governingStatute: 'Florida Statutes Chapter 607';
  principalOffice: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  mailingAddress: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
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

export interface SunbizSensitivePayload {
  registeredAgentName: string;
  registeredAgentAddress: string;
  registeredAgentAccepted: boolean;
  sunbizDocumentNumber: string;
  sunbizTrackingNumber: string;
  feiEinNumber: string;
  officerLegalAddress: string;
  filingReferenceNotes: string;
}

export interface EncryptedEnvelope {
  version: string;
  algorithm: typeof CIPHER_ALGO;
  iv: string; // base64 (12 bytes)
  authTag: string; // base64 (16 bytes)
  ciphertext: string; // base64
  plaintextSha256: string;
  hmacSignature: string;
  encryptedAt: string;
}

export interface SignedAuditLogEntry {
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

interface GlobalVaultState {
  publicProfile: SunbizPublicProfile;
  encryptedRecord: EncryptedEnvelope | null;
  auditChain: SignedAuditLogEntry[];
  rateBuckets: Map<string, { count: number; resetAt: number }>;
  ephemeralMasterSeed: Buffer;
}

const g = globalThis as typeof globalThis & {
  __ellohiwmSunbizVault?: GlobalVaultState;
};

function deriveKeys(ephemeralSeed: Buffer) {
  const envEncRaw = process.env['SUNBIZ_VAULT_ENCRYPTION_KEY']?.trim() || '';
  const envHmacRaw = process.env['SUNBIZ_AUDIT_HMAC_SECRET']?.trim() || '';

  const encryptionKey = envEncRaw
    ? crypto.scryptSync(envEncRaw, 'ellohiwm-sunbiz-aes-v1', 32)
    : crypto.scryptSync(ephemeralSeed, 'ellohiwm-sunbiz-aes-dev-v1', 32);

  const hmacKey = envHmacRaw
    ? crypto.scryptSync(envHmacRaw, 'ellohiwm-sunbiz-hmac-v1', 32)
    : crypto.createHmac('sha256', encryptionKey).update('audit-signing-subkey-v1').digest();

  return {
    encryptionKey,
    hmacKey,
    encryptionKeyConfiguredInEnv: Boolean(envEncRaw),
    hmacSecretConfiguredInEnv: Boolean(envHmacRaw),
  };
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmacSha256Hex(key: Buffer, value: string): string {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest('hex');
}

function sanitize(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

function encryptSensitive(
  sensitive: SunbizSensitivePayload,
  encryptionKey: Buffer,
  hmacKey: Buffer
): EncryptedEnvelope {
  const plaintext = JSON.stringify(sensitive);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const encryptedAt = new Date().toISOString();
  const plaintextSha256 = sha256Hex(plaintext);

  const canonicalToSign = [
    ENVELOPE_VERSION,
    CIPHER_ALGO,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
    plaintextSha256,
    encryptedAt,
  ].join('.');

  return {
    version: ENVELOPE_VERSION,
    algorithm: CIPHER_ALGO,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    plaintextSha256,
    hmacSignature: hmacSha256Hex(hmacKey, canonicalToSign),
    encryptedAt,
  };
}

function decryptSensitive(
  envelope: EncryptedEnvelope,
  encryptionKey: Buffer,
  hmacKey: Buffer
): { ok: true; data: SunbizSensitivePayload } | { ok: false; error: string } {
  try {
    const canonicalToSign = [
      envelope.version,
      envelope.algorithm,
      envelope.iv,
      envelope.authTag,
      envelope.ciphertext,
      envelope.plaintextSha256,
      envelope.encryptedAt,
    ].join('.');

    const expectedSig = Buffer.from(hmacSha256Hex(hmacKey, canonicalToSign), 'hex');
    const actualSig = Buffer.from(envelope.hmacSignature, 'hex');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return { ok: false, error: 'HMAC-SHA256 envelope signature mismatch.' };
    }

    const decipher = crypto.createDecipheriv(
      CIPHER_ALGO,
      encryptionKey,
      Buffer.from(envelope.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');

    const actualSha = sha256Hex(decrypted);
    if (actualSha !== envelope.plaintextSha256) {
      return { ok: false, error: 'SHA-256 plaintext integrity check failed.' };
    }

    const parsed = JSON.parse(decrypted) as SunbizSensitivePayload;
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? sanitize(err.message, 160) : 'AES-256-GCM decryption failed.',
    };
  }
}

function maskValue(raw: string, visibleEnd = 4): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.length <= visibleEnd) return '*'.repeat(clean.length);
  return `${'•'.repeat(Math.min(8, clean.length - visibleEnd))}${clean.slice(-visibleEnd)}`;
}

function buildMaskedPreview(s: SunbizSensitivePayload) {
  return {
    registeredAgentName: s.registeredAgentName || null,
    registeredAgentAddress: s.registeredAgentAddress || null,
    registeredAgentAccepted: s.registeredAgentAccepted,
    hasSunbizDocumentNumber: Boolean(s.sunbizDocumentNumber),
    sunbizDocumentNumberMasked: s.sunbizDocumentNumber ? maskValue(s.sunbizDocumentNumber, 4) : null,
    hasSunbizTrackingNumber: Boolean(s.sunbizTrackingNumber),
    sunbizTrackingNumberMasked: s.sunbizTrackingNumber ? maskValue(s.sunbizTrackingNumber, 4) : null,
    hasFeiEinNumber: Boolean(s.feiEinNumber),
    feiEinNumberMasked: s.feiEinNumber ? maskValue(s.feiEinNumber, 4) : null,
    officerLegalAddress: s.officerLegalAddress || null,
    filingReferenceNotes: s.filingReferenceNotes || null,
  };
}

function getInitialPublicProfile(): SunbizPublicProfile {
  return {
    corporationName: 'ELLOHIWM UNIVERSAL ESSENCE CORPORATION',
    entityType: 'Florida Profit Corporation (DOMP)',
    jurisdiction: 'State of Florida',
    governingStatute: 'Florida Statutes Chapter 607',
    principalOffice: {
      street: '140 SW 109 AVE APT 5',
      city: 'MIAMI',
      state: 'FL',
      postalCode: '33174',
      country: 'United States',
    },
    mailingAddress: {
      street: '140 SW 109 AVE APT 5',
      city: 'MIAMI',
      state: 'FL',
      postalCode: '33174',
      country: 'United States',
    },
    purposeSummary:
      'Any and all lawful business for which a Profit Corporation may be incorporated under Chapter 607, Florida Statutes, operating 7 official divisions (DIV-LUX, DIV-TECH, DIV-WELL, DIV-HOPE, DIV-CINE, DIV-CONST, DIV-COSM).',
    authorizedShares: 100_000_000,
    shareClass: 'Common Stock',
    parValue: 'No Par Value',
    soleOwnerName: 'Journey Pena Gonzalez',
    soleOwnerTitles: 'President & CEO, Secretary, Treasurer, Director & Sole Owner (100%)',
    officerCodes: ['P', 'S', 'T', 'D'],
    executionDate: '2026-12-28',
    effectiveDate: '2026-12-28',
    filingStatus: 'awaiting_registered_agent',
    officialWebsite: 'www.ellohiwmuniversal.studio.cosmic',
    corporateEmail: 'direccion@ellohiwmuniversal.cosmic',
    updatedAt: new Date().toISOString(),
  };
}

function getInitialSensitivePayload(): SunbizSensitivePayload {
  return {
    registeredAgentName: '',
    registeredAgentAddress: '140 SW 109 AVE APT 5, MIAMI, FL 33174',
    registeredAgentAccepted: false,
    sunbizDocumentNumber: '',
    sunbizTrackingNumber: '',
    feiEinNumber: '',
    officerLegalAddress: '140 SW 109 AVE APT 5, MIAMI, FL 33174',
    filingReferenceNotes: 'Preparado para radicación electrónica oficial en efile.sunbiz.org (CR2E010).',
  };
}

const vaultState: GlobalVaultState = (g.__ellohiwmSunbizVault ??= {
  publicProfile: getInitialPublicProfile(),
  encryptedRecord: null,
  auditChain: [],
  rateBuckets: new Map(),
  ephemeralMasterSeed: crypto.randomBytes(32),
});

function appendSignedAudit(action: string, actor: string, summary: string, payloadObj: unknown) {
  const { hmacKey } = deriveKeys(vaultState.ephemeralMasterSeed);
  const seq = vaultState.auditChain.length + 1;
  const timestamp = new Date().toISOString();
  const prevHash =
    vaultState.auditChain.length > 0
      ? vaultState.auditChain[vaultState.auditChain.length - 1].entryHash
      : '0'.repeat(64);
  const payloadSha256 = sha256Hex(JSON.stringify(payloadObj ?? {}));
  const id = `sbz_${seq}_${crypto.randomBytes(4).toString('hex')}`;
  const canonical = `${seq}|${id}|${timestamp}|${action}|${actor}|${summary}|${payloadSha256}|${prevHash}`;
  const entryHash = sha256Hex(canonical);
  const hmacSignature = hmacSha256Hex(hmacKey, `${entryHash}|${prevHash}`);

  const entry: SignedAuditLogEntry = {
    seq,
    id,
    timestamp,
    action,
    actor: sanitize(actor, 80, 'Journey Pena Gonzalez'),
    summary: sanitize(summary, 240),
    payloadSha256,
    prevHash,
    entryHash,
    hmacSignature,
  };

  vaultState.auditChain.push(entry);
  if (vaultState.auditChain.length > MAX_AUDIT_ENTRIES) {
    vaultState.auditChain.splice(0, vaultState.auditChain.length - MAX_AUDIT_ENTRIES);
  }
  return entry;
}

function ensureInitialized() {
  if (vaultState.encryptedRecord) return;
  const { encryptionKey, hmacKey } = deriveKeys(vaultState.ephemeralMasterSeed);
  const initialSensitive = getInitialSensitivePayload();
  vaultState.encryptedRecord = encryptSensitive(initialSensitive, encryptionKey, hmacKey);
  appendSignedAudit(
    'sunbiz_vault_initialized',
    vaultState.publicProfile.soleOwnerName,
    'Bóveda cifrada AES-256-GCM inicializada con el expediente base Florida Profit Corporation (sin número de registro Sunbiz ficticio).',
    {
      corporationName: vaultState.publicProfile.corporationName,
      envelopeSha256: vaultState.encryptedRecord.plaintextSha256,
    }
  );
}

function verifyAuditChain(): { valid: boolean; checkedEntries: number; brokenAtSeq: number | null } {
  const { hmacKey } = deriveKeys(vaultState.ephemeralMasterSeed);
  let expectedPrev = '0'.repeat(64);
  for (let i = 0; i < vaultState.auditChain.length; i += 1) {
    const entry = vaultState.auditChain[i];
    if (i > 0 && entry.prevHash !== expectedPrev) {
      return { valid: false, checkedEntries: i + 1, brokenAtSeq: entry.seq };
    }
    const canonical = `${entry.seq}|${entry.id}|${entry.timestamp}|${entry.action}|${entry.actor}|${entry.summary}|${entry.payloadSha256}|${entry.prevHash}`;
    const recomputedHash = sha256Hex(canonical);
    if (recomputedHash !== entry.entryHash) {
      return { valid: false, checkedEntries: i + 1, brokenAtSeq: entry.seq };
    }
    const recomputedHmac = Buffer.from(hmacSha256Hex(hmacKey, `${entry.entryHash}|${entry.prevHash}`), 'hex');
    const actualHmac = Buffer.from(entry.hmacSignature, 'hex');
    if (recomputedHmac.length !== actualHmac.length || !crypto.timingSafeEqual(recomputedHmac, actualHmac)) {
      return { valid: false, checkedEntries: i + 1, brokenAtSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, checkedEntries: vaultState.auditChain.length, brokenAtSeq: null };
}

function checkRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (vaultState.rateBuckets.size > 500) {
    for (const [k, b] of vaultState.rateBuckets.entries()) {
      if (b.resetAt <= now) vaultState.rateBuckets.delete(k);
    }
  }
  const bucket = vaultState.rateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    vaultState.rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Demasiadas operaciones criptográficas en poco tiempo. Espere un minuto.',
    });
    return false;
  }
  bucket.count += 1;
  return true;
}

const VALID_FILING_STATUSES = new Set<SunbizFilingStatus>([
  'draft_prepared',
  'awaiting_registered_agent',
  'submitted_external',
  'active_sunbiz',
  'amendment_pending',
]);

const VALID_SIGNED_ACTIONS = new Set<SignedLegalActionType>([
  'operating_agreement_executed',
  'registered_agent_designated',
  'sunbiz_filing_submitted_external',
  'board_resolution_ratified',
  'articles_of_incorporation_reviewed',
]);

const SIGNED_ACTION_LABELS: Record<SignedLegalActionType, string> = {
  operating_agreement_executed: 'Operating Agreement firmado y ratificado por el accionista único.',
  registered_agent_designated: 'Agente Registrado en Florida designado para el expediente Sunbiz.',
  sunbiz_filing_submitted_external: 'Radicación electrónica declarada externamente en efile.sunbiz.org.',
  board_resolution_ratified: 'Resolución corporativa aprobada y sellada en el registro cifrado.',
  articles_of_incorporation_reviewed: 'Borrador de Articles of Incorporation (Cap. 607 F.S.) revisado.',
};

const SUNBIZ_OFFICIAL_PORTALS = [
  {
    id: 'profit-efile',
    labelEs: 'Formulario Sunbiz — Florida Profit Corporation (e-File)',
    labelEn: 'Sunbiz Form — Florida Profit Corporation (e-File)',
    url: 'https://dos.fl.gov/sunbiz/start-business/efile/fl-profit-corporation/',
  },
  {
    id: 'entity-search',
    labelEs: 'Base de Datos Oficial — Buscar Entidad en Sunbiz',
    labelEn: 'Official Database — Search Entity on Sunbiz',
    url: 'https://search.sunbiz.org/Inquiry/CorporationSearch/ByName',
  },
  {
    id: 'annual-report',
    labelEs: 'Reporte Anual Sunbiz (División de Corporaciones)',
    labelEn: 'Sunbiz Annual Report Filing Portal',
    url: 'https://dos.fl.gov/sunbiz/manage-business/efile/annual-report/',
  },
];

function buildStatusPayload() {
  ensureInitialized();
  const keys = deriveKeys(vaultState.ephemeralMasterSeed);
  const decrypted = decryptSensitive(vaultState.encryptedRecord!, keys.encryptionKey, keys.hmacKey);
  const chainStatus = verifyAuditChain();

  return {
    ok: true,
    directApiAvailable: false,
    apiHonestyNoteEs:
      'La División de Corporaciones de Florida (Sunbiz.org) no ofrece una API pública de escritura para terceros; el envío oficial y pago deben completarse directamente en efile.sunbiz.org. Esta bóveda cifra y sella criptográficamente todos los datos del expediente legal en el servidor.',
    apiHonestyNoteEn:
      'The Florida Division of Corporations (Sunbiz.org) does not provide a public third-party write API; final filing and payment must occur directly on efile.sunbiz.org. This vault encrypts and cryptographically seals all filing data server-side.',
    crypto: {
      cipher: CIPHER_ALGO,
      signature: 'HMAC-SHA256',
      integrity: 'SHA-256 hash chain',
      encryptionKeyConfiguredInEnv: keys.encryptionKeyConfiguredInEnv,
      hmacSecretConfiguredInEnv: keys.hmacSecretConfiguredInEnv,
      envelopeValid: decrypted.ok,
      auditChainValid: chainStatus.valid,
      auditChainEntries: chainStatus.checkedEntries,
      brokenAtSeq: chainStatus.brokenAtSeq,
      lastEncryptedAt: vaultState.encryptedRecord?.encryptedAt ?? null,
      envelopeSha256: vaultState.encryptedRecord?.plaintextSha256 ?? null,
      envelopeHmacPreview: vaultState.encryptedRecord
        ? `${vaultState.encryptedRecord.hmacSignature.slice(0, 14)}…`
        : null,
    },
    portals: SUNBIZ_OFFICIAL_PORTALS,
    publicProfile: vaultState.publicProfile,
    sensitivePreview: decrypted.ok ? buildMaskedPreview(decrypted.data) : null,
    auditTrail: [...vaultState.auditChain].reverse().slice(0, 25),
    checkedAt: new Date().toISOString(),
  };
}

// 1. Get encrypted Sunbiz vault status & masked preview
sunbizLegalVaultRouter.get('/api/legal/sunbiz/status', (_req, res) => {
  res.json(buildStatusPayload());
});

// 2. Save/update Sunbiz association data (encrypted at rest with AES-256-GCM + HMAC-SHA256)
sunbizLegalVaultRouter.put('/api/legal/sunbiz/association', (req, res) => {
  if (!checkRateLimit(req, res)) return;
  ensureInitialized();

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
  if (!body) {
    res.status(400).json({ ok: false, error: 'Solicitud JSON inválida.' });
    return;
  }

  const keys = deriveKeys(vaultState.ephemeralMasterSeed);
  const currentDec = decryptSensitive(vaultState.encryptedRecord!, keys.encryptionKey, keys.hmacKey);
  if (!currentDec.ok) {
    res.status(500).json({ ok: false, error: `No se pudo verificar la bóveda actual: ${currentDec.error}` });
    return;
  }

  const filingStatusRaw = typeof body['filingStatus'] === 'string' ? (body['filingStatus'] as SunbizFilingStatus) : vaultState.publicProfile.filingStatus;
  if (!VALID_FILING_STATUSES.has(filingStatusRaw)) {
    res.status(400).json({ ok: false, error: 'Estado de trámite Sunbiz inválido.' });
    return;
  }

  const docNum = body['sunbizDocumentNumber'] !== undefined ? sanitize(body['sunbizDocumentNumber'], 20).toUpperCase() : currentDec.data.sunbizDocumentNumber;
  if (docNum && !/^[A-Z0-9-]{6,20}$/.test(docNum)) {
    res.status(400).json({
      ok: false,
      error: 'Número de documento Sunbiz inválido (use letras/números, ej. P26000012345).',
    });
    return;
  }

  const einRaw = body['feiEinNumber'] !== undefined ? sanitize(body['feiEinNumber'], 15) : currentDec.data.feiEinNumber;
  if (einRaw && !/^\d{2}-?\d{7}$/.test(einRaw)) {
    res.status(400).json({
      ok: false,
      error: 'Formato FEI/EIN inválido (use XX-XXXXXXX).',
    });
    return;
  }

  const effectiveDate = sanitize(body['effectiveDate'], 10, vaultState.publicProfile.effectiveDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    res.status(400).json({ ok: false, error: 'Fecha efectiva inválida (use YYYY-MM-DD).' });
    return;
  }

  const nextSensitive: SunbizSensitivePayload = {
    registeredAgentName:
      body['registeredAgentName'] !== undefined
        ? sanitize(body['registeredAgentName'], 120)
        : currentDec.data.registeredAgentName,
    registeredAgentAddress:
      body['registeredAgentAddress'] !== undefined
        ? sanitize(body['registeredAgentAddress'], 200)
        : currentDec.data.registeredAgentAddress,
    registeredAgentAccepted:
      typeof body['registeredAgentAccepted'] === 'boolean'
        ? body['registeredAgentAccepted']
        : currentDec.data.registeredAgentAccepted,
    sunbizDocumentNumber: docNum,
    sunbizTrackingNumber:
      body['sunbizTrackingNumber'] !== undefined
        ? sanitize(body['sunbizTrackingNumber'], 40)
        : currentDec.data.sunbizTrackingNumber,
    feiEinNumber: einRaw,
    officerLegalAddress:
      body['officerLegalAddress'] !== undefined
        ? sanitize(body['officerLegalAddress'], 200)
        : currentDec.data.officerLegalAddress,
    filingReferenceNotes:
      body['filingReferenceNotes'] !== undefined
        ? sanitize(body['filingReferenceNotes'], 320)
        : currentDec.data.filingReferenceNotes,
  };

  vaultState.publicProfile = {
    ...vaultState.publicProfile,
    filingStatus: filingStatusRaw,
    effectiveDate,
    updatedAt: new Date().toISOString(),
  };

  const newEnvelope = encryptSensitive(nextSensitive, keys.encryptionKey, keys.hmacKey);
  vaultState.encryptedRecord = newEnvelope;

  appendSignedAudit(
    'sunbiz_record_encrypted_update',
    vaultState.publicProfile.soleOwnerName,
    `Expediente Sunbiz cifrado nuevamente con AES-256-GCM (estado: ${filingStatusRaw}).`,
    {
      filingStatus: filingStatusRaw,
      effectiveDate,
      envelopeSha256: newEnvelope.plaintextSha256,
      hasDocNum: Boolean(nextSensitive.sunbizDocumentNumber),
      hasEin: Boolean(nextSensitive.feiEinNumber),
    }
  );

  res.json({
    ok: true,
    status: buildStatusPayload(),
  });
});

// 3. Verify AES-256-GCM auth tag, SHA-256 hash, HMAC envelope signature & full audit chain
sunbizLegalVaultRouter.post('/api/legal/sunbiz/verify-integrity', (req, res) => {
  if (!checkRateLimit(req, res)) return;
  ensureInitialized();

  const keys = deriveKeys(vaultState.ephemeralMasterSeed);
  const envCheck = decryptSensitive(vaultState.encryptedRecord!, keys.encryptionKey, keys.hmacKey);
  const chainCheck = verifyAuditChain();
  const verified = envCheck.ok && chainCheck.valid;

  appendSignedAudit(
    'sunbiz_integrity_verified',
    vaultState.publicProfile.soleOwnerName,
    verified
      ? `Verificación criptográfica superada (${chainCheck.checkedEntries} registros encadenados íntegros).`
      : `Alerta de integridad detectada (sobre: ${envCheck.ok}, cadena: ${chainCheck.valid}).`,
    {
      envelopeOk: envCheck.ok,
      chainValid: chainCheck.valid,
      checkedEntries: chainCheck.checkedEntries,
    }
  );

  res.json({
    ok: verified,
    envelopeValid: envCheck.ok,
    envelopeError: envCheck.ok ? null : envCheck.error,
    auditChainValid: chainCheck.valid,
    checkedEntries: chainCheck.checkedEntries,
    brokenAtSeq: chainCheck.brokenAtSeq,
    verifiedAt: new Date().toISOString(),
    status: buildStatusPayload(),
  });
});

// 4. Record an explicitly signed legal corporate action into the tamper-evident hash chain
sunbizLegalVaultRouter.post('/api/legal/sunbiz/sign-action', (req, res) => {
  if (!checkRateLimit(req, res)) return;
  ensureInitialized();

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const actionType = body['actionType'] as SignedLegalActionType;
  if (!VALID_SIGNED_ACTIONS.has(actionType)) {
    res.status(400).json({ ok: false, error: 'Tipo de acción legal no reconocido.' });
    return;
  }
  const note = sanitize(body['note'], 220);
  const summary = note ? `${SIGNED_ACTION_LABELS[actionType]} Nota: ${note}` : SIGNED_ACTION_LABELS[actionType];

  const entry = appendSignedAudit(
    actionType,
    vaultState.publicProfile.soleOwnerName,
    summary,
    {
      actionType,
      note,
      envelopeSha256: vaultState.encryptedRecord?.plaintextSha256,
    }
  );

  res.status(201).json({
    ok: true,
    entry,
    status: buildStatusPayload(),
  });
});

// 5. Export the signed, AES-256-GCM encrypted legal envelope JSON (never plaintext secrets)
sunbizLegalVaultRouter.post('/api/legal/sunbiz/export-envelope', (req, res) => {
  if (!checkRateLimit(req, res)) return;
  ensureInitialized();

  const entry = appendSignedAudit(
    'sunbiz_envelope_exported',
    vaultState.publicProfile.soleOwnerName,
    'Sobre legal cifrado (AES-256-GCM + HMAC-SHA256) exportado para respaldo corporativo.',
    { envelopeSha256: vaultState.encryptedRecord?.plaintextSha256 }
  );

  res.json({
    ok: true,
    format: 'ellohiwm-sunbiz-encrypted-envelope-v1',
    exportedAt: new Date().toISOString(),
    publicProfile: vaultState.publicProfile,
    encryptedEnvelope: vaultState.encryptedRecord,
    exportAuditReceipt: entry,
    auditChainSummary: verifyAuditChain(),
  });
});
