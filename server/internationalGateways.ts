import crypto from 'node:crypto';
import net from 'node:net';
import express from 'express';
import {
  COMPANY_DOMAIN,
  signIndependentPayload,
  verifyIndependentSignature,
} from './independentBillingEngine.ts';

export type GatewayProviderId =
  | 'paypal'
  | 'adyen'
  | 'mercadopago'
  | 'dlocal'
  | 'checkout'
  | 'airwallex'
  | 'wise'
  | 'custom';

export type GatewayEnvironment = 'sandbox' | 'live';
export type GatewayStatus = 'verified' | 'disabled' | 'invalid';

export interface GatewayProviderSpec {
  id: GatewayProviderId;
  name: string;
  regionEs: string;
  regionEn: string;
  defaultCurrencies: string[];
  canonicalHost: string;
  tokenHintEs: string;
  tokenHintEn: string;
  minTokenLength: number;
  maxTokenLength: number;
  prefixOptions?: string[];
  sandboxPrefixes?: string[];
  livePrefixes?: string[];
}

export interface InternationalGatewayDTO {
  id: string;
  providerId: GatewayProviderId;
  providerName: string;
  label: string;
  environment: GatewayEnvironment;
  region: string;
  currencies: string[];
  merchantId?: string;
  apiHost: string;
  status: GatewayStatus;
  enabled: boolean;
  tokenMasked: string;
  tokenFingerprint: string;
  tokenLength: number;
  validationMode: 'server_token_format_and_hmac';
  validationChecks: {
    lengthOk: boolean;
    charsetOk: boolean;
    prefixOk: boolean;
    environmentMatch: boolean;
    entropyBits: number;
  };
  validationMessageEs: string;
  validationMessageEn: string;
  verificationSignature: string;
  signatureVerified: boolean;
  lastValidatedAt: string;
  createdAt: string;
}

interface StoredGatewayRecord {
  dto: InternationalGatewayDTO;
}

export const GATEWAY_CATALOG: GatewayProviderSpec[] = [
  {
    id: 'paypal',
    name: 'PayPal Commerce',
    regionEs: 'Global · Norteamérica, Europa y APAC',
    regionEn: 'Global · North America, Europe & APAC',
    defaultCurrencies: ['USD', 'EUR', 'GBP', 'CAD', 'MXN', 'BRL', 'JPY'],
    canonicalHost: 'api-m.paypal.com',
    tokenHintEs: 'Bearer / Access Token (mín. 20 caracteres, ej. A21AA... o sandbox_...)',
    tokenHintEn: 'Bearer / Access Token (min 20 chars, e.g. A21AA... or sandbox_...)',
    minTokenLength: 20,
    maxTokenLength: 512,
    prefixOptions: ['A21', 'E', 'sb_', 'sandbox_', 'live_', 'pp_'],
  },
  {
    id: 'adyen',
    name: 'Adyen',
    regionEs: 'Europa, EE. UU. y APAC',
    regionEn: 'Europe, US & APAC',
    defaultCurrencies: ['EUR', 'GBP', 'USD', 'CHF', 'SEK', 'PLN', 'JPY'],
    canonicalHost: 'checkout-live.adyen.com',
    tokenHintEs: 'X-API-Key (mín. 24 caracteres, ej. AQE... o test_...)',
    tokenHintEn: 'X-API-Key (min 24 chars, e.g. AQE... or test_...)',
    minTokenLength: 24,
    maxTokenLength: 512,
    prefixOptions: ['AQE', 'test_', 'live_'],
  },
  {
    id: 'mercadopago',
    name: 'Mercado Pago',
    regionEs: 'Latinoamérica (MX, BR, AR, CL, CO, PE)',
    regionEn: 'Latin America (MX, BR, AR, CL, CO, PE)',
    defaultCurrencies: ['MXN', 'BRL', 'ARS', 'CLP', 'COP', 'PEN', 'USD'],
    canonicalHost: 'api.mercadopago.com',
    tokenHintEs: 'Access Token: TEST-... (sandbox) o APP_USR-... (live)',
    tokenHintEn: 'Access Token: TEST-... (sandbox) or APP_USR-... (live)',
    minTokenLength: 24,
    maxTokenLength: 512,
    sandboxPrefixes: ['TEST-'],
    livePrefixes: ['APP_USR-'],
  },
  {
    id: 'dlocal',
    name: 'dLocal',
    regionEs: 'Mercados emergentes · LatAm, África y Asia',
    regionEn: 'Emerging markets · LatAm, Africa & Asia',
    defaultCurrencies: ['BRL', 'MXN', 'COP', 'ARS', 'NGN', 'INR', 'ZAR', 'USD'],
    canonicalHost: 'api.dlocal.com',
    tokenHintEs: 'API Secret / Bearer Token (mín. 20 caracteres, ej. dl_...)',
    tokenHintEn: 'API Secret / Bearer Token (min 20 chars, e.g. dl_...)',
    minTokenLength: 20,
    maxTokenLength: 512,
  },
  {
    id: 'checkout',
    name: 'Checkout.com',
    regionEs: 'Global · Europa, MENA y APAC',
    regionEn: 'Global · Europe, MENA & APAC',
    defaultCurrencies: ['USD', 'EUR', 'GBP', 'AED', 'SAR', 'SGD', 'AUD'],
    canonicalHost: 'api.checkout.com',
    tokenHintEs: 'Secret Key: sk_sbox_... (sandbox) o sk_... (live)',
    tokenHintEn: 'Secret Key: sk_sbox_... (sandbox) or sk_... (live)',
    minTokenLength: 20,
    maxTokenLength: 512,
    sandboxPrefixes: ['sk_sbox_'],
    livePrefixes: ['sk_'],
  },
  {
    id: 'airwallex',
    name: 'Airwallex',
    regionEs: 'Asia-Pacífico, Europa y Norteamérica',
    regionEn: 'Asia-Pacific, Europe & North America',
    defaultCurrencies: ['USD', 'EUR', 'GBP', 'HKD', 'SGD', 'AUD', 'JPY', 'CNY'],
    canonicalHost: 'api.airwallex.com',
    tokenHintEs: 'API Key / Bearer Token (mín. 24 caracteres)',
    tokenHintEn: 'API Key / Bearer Token (min 24 chars)',
    minTokenLength: 24,
    maxTokenLength: 512,
  },
  {
    id: 'wise',
    name: 'Wise Business API',
    regionEs: 'Transferencias FX multimoneda (160+ países)',
    regionEn: 'Multi-currency FX transfers (160+ countries)',
    defaultCurrencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'MXN', 'BRL'],
    canonicalHost: 'api.transferwise.com',
    tokenHintEs: 'Token API Wise (UUID o Bearer mín. 24 caracteres)',
    tokenHintEn: 'Wise API Token (UUID or Bearer min 24 chars)',
    minTokenLength: 24,
    maxTokenLength: 512,
  },
  {
    id: 'custom',
    name: 'Pasarela Internacional Personalizada',
    regionEs: 'Cobertura internacional configurable',
    regionEn: 'Configurable international coverage',
    defaultCurrencies: ['USD', 'EUR'],
    canonicalHost: '',
    tokenHintEs: 'Token Bearer seguro (mín. 16 caracteres, sin espacios)',
    tokenHintEn: 'Secure Bearer token (min 16 chars, no whitespace)',
    minTokenLength: 16,
    maxTokenLength: 512,
  },
];

const PROVIDER_MAP = new Map<GatewayProviderId, GatewayProviderSpec>(
  GATEWAY_CATALOG.map((p) => [p.id, p])
);

const VALID_CURRENCIES = new Set([
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'MXN',
  'BRL',
  'ARS',
  'CLP',
  'COP',
  'PEN',
  'CHF',
  'SEK',
  'PLN',
  'JPY',
  'CNY',
  'HKD',
  'SGD',
  'AUD',
  'AED',
  'SAR',
  'NGN',
  'INR',
  'ZAR',
]);

// Bounded in-memory server vault (raw tokens NEVER leave server memory and are NEVER returned via API)
const MAX_GATEWAYS = 40;
const gatewayStore = new Map<string, StoredGatewayRecord>();
const serverTokenVault = new Map<string, string>();
const serverFingerprintVault = new Map<string, Buffer>();

function sanitizeText(value: unknown, fallback: string, maxLen = 120): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLen);
  return cleaned || fallback;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (ipVersion === 6) {
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrBlockedHost(lower.slice(7));
    }
    if (lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
    return false;
  }

  return false;
}

function sanitizeCustomApiHost(rawHostOrUrl: unknown): { ok: boolean; host: string; error?: string } {
  if (typeof rawHostOrUrl !== 'string' || !rawHostOrUrl.trim()) {
    return { ok: false, host: '', error: 'Ingrese el dominio o URL HTTPS de la pasarela internacional.' };
  }
  const input = rawHostOrUrl.trim();
  const normalized = input.startsWith('https://') || input.startsWith('http://') ? input : `https://${input}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return { ok: false, host: '', error: 'La URL o dominio API ingresado no es válido.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, host: '', error: 'Solo se permiten endpoints HTTPS para pasarelas de pago.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, host: '', error: 'No incluya credenciales embebidas en la URL del host.' };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, host: '', error: 'No se permiten direcciones locales, privadas o reservadas.' };
  }
  if (!parsed.hostname.includes('.') && net.isIP(parsed.hostname) === 0) {
    return { ok: false, host: '', error: 'Ingrese un dominio público válido (ej. api.pasarela.com).' };
  }
  return { ok: true, host: parsed.hostname.toLowerCase() };
}

function estimateShannonEntropyBits(token: string): number {
  if (!token) return 0;
  const freq = new Map<string, number>();
  for (const ch of token) {
    freq.set(ch, (freq.get(ch) || 0) + 1);
  }
  let bitsPerChar = 0;
  const len = token.length;
  for (const count of freq.values()) {
    const p = count / len;
    bitsPerChar -= p * Math.log2(p);
  }
  return Math.round(bitsPerChar * len);
}

function maskToken(token: string): string {
  const clean = token.trim();
  if (clean.length <= 8) return '••••••••';
  const last4 = clean.slice(-4);
  const firstPrefix = clean.slice(0, Math.min(4, Math.max(0, clean.length - 8)));
  return `${firstPrefix}••••••••${last4}`;
}

function sha256Buffer(token: string): Buffer {
  return crypto.createHash('sha256').update(token, 'utf8').digest();
}

function validateGatewayToken(
  spec: GatewayProviderSpec,
  tokenRaw: string,
  environment: GatewayEnvironment
): {
  valid: boolean;
  checks: InternationalGatewayDTO['validationChecks'];
  messageEs: string;
  messageEn: string;
} {
  const token = tokenRaw.trim();
  const lengthOk = token.length >= spec.minTokenLength && token.length <= spec.maxTokenLength;
  const charsetOk = /^[A-Za-z0-9._\-:=+/]+$/.test(token) && !/\s/.test(token);

  let prefixOk = true;
  let environmentMatch = true;

  if (spec.sandboxPrefixes && spec.livePrefixes) {
    const matchesSandbox = spec.sandboxPrefixes.some((p) => token.startsWith(p));
    const matchesLive = spec.livePrefixes.some((p) => token.startsWith(p));

    if (environment === 'sandbox') {
      prefixOk = matchesSandbox;
      environmentMatch = matchesSandbox && !matchesLive;
      if (spec.id === 'checkout' && token.startsWith('sk_sbox_')) {
        prefixOk = true;
        environmentMatch = true;
      }
    } else {
      const isCheckoutSandbox = spec.id === 'checkout' && token.startsWith('sk_sbox_');
      prefixOk = matchesLive && !isCheckoutSandbox;
      environmentMatch = matchesLive && !isCheckoutSandbox && !matchesSandbox;
    }
  } else if (spec.prefixOptions && spec.prefixOptions.length > 0) {
    // Soft guidance for multi-format providers: accept standard prefixes or sufficiently strong opaque bearer tokens
    const hasKnownPrefix = spec.prefixOptions.some((p) => token.startsWith(p));
    prefixOk = hasKnownPrefix || token.length >= Math.max(spec.minTokenLength + 4, 28);
    if (environment === 'live' && (token.startsWith('test_') || token.startsWith('sb_') || token.startsWith('sandbox_'))) {
      environmentMatch = false;
    }
    if (environment === 'sandbox' && token.startsWith('live_')) {
      environmentMatch = false;
    }
  }

  const entropyBits = estimateShannonEntropyBits(token);
  const entropyOk = entropyBits >= 48;

  const valid = lengthOk && charsetOk && prefixOk && environmentMatch && entropyOk;

  if (!lengthOk) {
    return {
      valid: false,
      checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
      messageEs: `El token para ${spec.name} debe tener entre ${spec.minTokenLength} y ${spec.maxTokenLength} caracteres.`,
      messageEn: `The token for ${spec.name} must be between ${spec.minTokenLength} and ${spec.maxTokenLength} characters.`,
    };
  }
  if (!charsetOk) {
    return {
      valid: false,
      checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
      messageEs: 'El token contiene espacios o caracteres no permitidos para encabezados Bearer/API.',
      messageEn: 'The token contains whitespace or invalid characters for Bearer/API headers.',
    };
  }
  if (!environmentMatch) {
    const expectedPrefix =
      environment === 'sandbox'
        ? spec.sandboxPrefixes?.join(' / ') || 'test_'
        : spec.livePrefixes?.join(' / ') || 'live_';
    return {
      valid: false,
      checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
      messageEs: `El prefijo del token no coincide con el entorno ${environment === 'sandbox' ? 'Sandbox' : 'Live'} (esperado: ${expectedPrefix}).`,
      messageEn: `The token prefix does not match ${environment === 'sandbox' ? 'Sandbox' : 'Live'} mode (expected: ${expectedPrefix}).`,
    };
  }
  if (!prefixOk) {
    return {
      valid: false,
      checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
      messageEs: `Formato de prefijo no reconocido para ${spec.name}. Revise la guía del proveedor.`,
      messageEn: `Unrecognized token prefix for ${spec.name}. Review the provider format hint.`,
    };
  }
  if (!entropyOk) {
    return {
      valid: false,
      checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
      messageEs: `El token tiene muy baja entropía (${entropyBits} bits). Use un token criptográfico real del proveedor.`,
      messageEn: `Token entropy is too low (${entropyBits} bits). Provide a high-entropy token from the provider.`,
    };
  }

  return {
    valid: true,
    checks: { lengthOk, charsetOk, prefixOk, environmentMatch, entropyBits },
    messageEs: `Token validado en servidor (${entropyBits} bits de entropía) y sellado con HMAC-SHA256. Listo para uso en registro interno; no se realizó cobro externo real.`,
    messageEn: `Token validated on server (${entropyBits} bits entropy) and sealed with HMAC-SHA256. Stored safely in server memory; no live external charge was executed.`,
  };
}

function buildVerificationSignature(payload: {
  id: string;
  providerId: GatewayProviderId;
  environment: GatewayEnvironment;
  tokenFingerprint: string;
  apiHost: string;
  lastValidatedAt: string;
}): { signature: string; verified: boolean } {
  const full = {
    domain: COMPANY_DOMAIN,
    scope: 'international-gateway-token-verification',
    ...payload,
  };
  const signature = signIndependentPayload(full);
  const verified = verifyIndependentSignature(full, signature);
  return { signature, verified };
}

function sanitizeCurrencies(input: unknown, fallback: string[]): string[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input
    .map((item) => (typeof item === 'string' ? item.trim().toUpperCase() : ''))
    .filter((code) => VALID_CURRENCIES.has(code));
  const unique = Array.from(new Set(cleaned)).slice(0, 12);
  return unique.length > 0 ? unique : fallback;
}

export const internationalGatewaysRouter = express.Router();

/**
 * List provider catalog and connected international gateways (NEVER returns raw tokens)
 */
internationalGatewaysRouter.get('/api/ellohiwm-pay/gateways', (_req, res) => {
  const gateways = Array.from(gatewayStore.values())
    .map((entry) => entry.dto)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    ok: true,
    domain: COMPANY_DOMAIN,
    validationPolicy: 'server_token_format_and_hmac',
    externalLiveHandshake: false,
    catalog: GATEWAY_CATALOG,
    gateways,
  });
});

/**
 * Connect a new international gateway with strict server-side token validation
 */
internationalGatewaysRouter.post('/api/ellohiwm-pay/gateways', (req, res) => {
  if (gatewayStore.size >= MAX_GATEWAYS) {
    res.status(409).json({
      ok: false,
      error: `Límite máximo alcanzado (${MAX_GATEWAYS} pasarelas conectadas). Elimine una antes de agregar otra.`,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const providerId = String(body.providerId || '') as GatewayProviderId;
  const spec = PROVIDER_MAP.get(providerId);
  if (!spec) {
    res.status(400).json({ ok: false, error: 'Proveedor internacional no reconocido.' });
    return;
  }

  const environment: GatewayEnvironment = body.environment === 'live' ? 'live' : 'sandbox';
  const rawToken = typeof body.apiToken === 'string' ? body.apiToken.trim() : '';
  if (!rawToken) {
    res.status(400).json({ ok: false, error: 'Ingrese el token API de la pasarela internacional.' });
    return;
  }

  let apiHost = spec.canonicalHost;
  if (providerId === 'custom') {
    const hostCheck = sanitizeCustomApiHost(body.apiHost);
    if (!hostCheck.ok) {
      res.status(400).json({ ok: false, error: hostCheck.error });
      return;
    }
    apiHost = hostCheck.host;
  } else if (environment === 'sandbox') {
    if (providerId === 'paypal') apiHost = 'api-m.sandbox.paypal.com';
    if (providerId === 'adyen') apiHost = 'checkout-test.adyen.com';
    if (providerId === 'dlocal') apiHost = 'sandbox.dlocal.com';
    if (providerId === 'checkout') apiHost = 'api.sandbox.checkout.com';
    if (providerId === 'airwallex') apiHost = 'api-demo.airwallex.com';
    if (providerId === 'wise') apiHost = 'api.sandbox.transferwise.tech';
  }

  const check = validateGatewayToken(spec, rawToken, environment);
  if (!check.valid) {
    res.status(422).json({
      ok: false,
      code: 'INVALID_GATEWAY_TOKEN',
      error: check.messageEs,
      checks: check.checks,
      messageEn: check.messageEn,
    });
    return;
  }

  const id = `gw_intl_${crypto.randomBytes(4).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const fpBuf = sha256Buffer(rawToken);
  const tokenFingerprint = fpBuf.toString('hex').slice(0, 16);
  const tokenMasked = maskToken(rawToken);

  const label = sanitizeText(body.label, `${spec.name} (${environment === 'live' ? 'Live' : 'Sandbox'})`, 80);
  const merchantId = sanitizeText(body.merchantId, '', 64) || undefined;
  const currencies = sanitizeCurrencies(body.currencies, spec.defaultCurrencies);
  const region = sanitizeText(body.region, spec.regionEs, 80);

  const { signature, verified } = buildVerificationSignature({
    id,
    providerId,
    environment,
    tokenFingerprint,
    apiHost,
    lastValidatedAt: nowIso,
  });

  const dto: InternationalGatewayDTO = {
    id,
    providerId,
    providerName: spec.name,
    label,
    environment,
    region,
    currencies,
    merchantId,
    apiHost,
    status: 'verified',
    enabled: true,
    tokenMasked,
    tokenFingerprint,
    tokenLength: rawToken.length,
    validationMode: 'server_token_format_and_hmac',
    validationChecks: check.checks,
    validationMessageEs: check.messageEs,
    validationMessageEn: check.messageEn,
    verificationSignature: signature.slice(0, 24),
    signatureVerified: verified,
    lastValidatedAt: nowIso,
    createdAt: nowIso,
  };

  // Store sensitive token strictly inside server memory vault
  serverTokenVault.set(id, rawToken);
  serverFingerprintVault.set(id, fpBuf);
  gatewayStore.set(id, { dto });

  res.status(201).json({
    ok: true,
    gateway: dto,
  });
});

/**
 * Re-validate an existing gateway token on server (optionally comparing a candidate token using timingSafeEqual)
 */
internationalGatewaysRouter.post('/api/ellohiwm-pay/gateways/:id/validate', (req, res) => {
  const id = sanitizeText(req.params.id, '', 64);
  const stored = gatewayStore.get(id);
  const vaultedToken = serverTokenVault.get(id);
  const vaultedFp = serverFingerprintVault.get(id);

  if (!stored || !vaultedToken || !vaultedFp) {
    res.status(404).json({ ok: false, error: 'Pasarela internacional no encontrada en el servidor.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const candidate = typeof body.candidateToken === 'string' ? body.candidateToken.trim() : '';
  let candidateMatched: boolean | undefined;

  if (candidate) {
    const candidateFp = sha256Buffer(candidate);
    candidateMatched =
      candidateFp.length === vaultedFp.length && crypto.timingSafeEqual(candidateFp, vaultedFp);
    if (!candidateMatched) {
      res.status(401).json({
        ok: false,
        code: 'TOKEN_MISMATCH',
        matched: false,
        error: 'El token ingresado no coincide con el token registrado en la bóveda del servidor.',
      });
      return;
    }
  }

  const spec = PROVIDER_MAP.get(stored.dto.providerId)!;
  const check = validateGatewayToken(spec, vaultedToken, stored.dto.environment);
  const nowIso = new Date().toISOString();
  const { signature, verified } = buildVerificationSignature({
    id,
    providerId: stored.dto.providerId,
    environment: stored.dto.environment,
    tokenFingerprint: stored.dto.tokenFingerprint,
    apiHost: stored.dto.apiHost,
    lastValidatedAt: nowIso,
  });

  stored.dto = {
    ...stored.dto,
    status: check.valid ? (stored.dto.enabled ? 'verified' : 'disabled') : 'invalid',
    validationChecks: check.checks,
    validationMessageEs: check.messageEs,
    validationMessageEn: check.messageEn,
    verificationSignature: signature.slice(0, 24),
    signatureVerified: verified,
    lastValidatedAt: nowIso,
  };

  res.json({
    ok: check.valid,
    matched: candidateMatched,
    gateway: stored.dto,
  });
});

/**
 * Enable/disable a connected gateway
 */
internationalGatewaysRouter.patch('/api/ellohiwm-pay/gateways/:id', (req, res) => {
  const id = sanitizeText(req.params.id, '', 64);
  const stored = gatewayStore.get(id);
  if (!stored) {
    res.status(404).json({ ok: false, error: 'Pasarela internacional no encontrada.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  if (typeof body.enabled === 'boolean') {
    stored.dto = {
      ...stored.dto,
      enabled: body.enabled,
      status: body.enabled ? 'verified' : 'disabled',
    };
  }

  res.json({
    ok: true,
    gateway: stored.dto,
  });
});

/**
 * Delete a connected gateway and purge its token from the server memory vault
 */
internationalGatewaysRouter.delete('/api/ellohiwm-pay/gateways/:id', (req, res) => {
  const id = sanitizeText(req.params.id, '', 64);
  if (!gatewayStore.has(id)) {
    res.status(404).json({ ok: false, error: 'Pasarela internacional no encontrada.' });
    return;
  }

  serverTokenVault.delete(id);
  serverFingerprintVault.delete(id);
  gatewayStore.delete(id);

  res.json({ ok: true, deletedId: id });
});
