import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';

export const microsoftStoreOAuthRouter = Router();

const MS_STORE_RESOURCE = 'https://manage.devcenter.microsoft.com';
const MS_STORE_API_BASE = 'https://manage.devcenter.microsoft.com/v1.0/my';
const TOKEN_SAFETY_BUFFER_MS = 60_000;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_AUDIT_LOGS = 30;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;

const TENANT_ID_REGEX = /^[A-Za-z0-9.-]{6,128}$/;
const APP_ID_REGEX = /^[A-Za-z0-9_-]{6,64}$/;
const SUBMISSION_ID_REGEX = /^[0-9]{10,30}$/;

export const REQUIRED_MS_STORE_ENV_VARS = [
  'MICROSOFT_STORE_TENANT_ID',
  'MICROSOFT_STORE_CLIENT_ID',
  'MICROSOFT_STORE_CLIENT_SECRET',
  'MICROSOFT_STORE_APP_ID',
] as const;

type EnvVarKey = (typeof REQUIRED_MS_STORE_ENV_VARS)[number];

interface CachedToken {
  accessToken: string;
  tokenType: string;
  resource: string;
  acquiredAt: string;
  expiresAtMs: number;
  expiresAt: string;
}

export interface StoreAuditEntry {
  id: string;
  timestamp: string;
  action:
    | 'oauth_token_acquire'
    | 'oauth_token_cache_hit'
    | 'oauth_test_trigger'
    | 'oauth_disconnect'
    | 'app_fetch'
    | 'submission_create'
    | 'submission_commit';
  status: 'ok' | 'missing_credentials' | 'error';
  httpStatus?: number;
  message: string;
}

export interface AuthTestStep {
  id: 'env_check' | 'format_validation' | 'entra_token_exchange' | 'partner_center_probe';
  label: string;
  status: 'passed' | 'failed' | 'missing_credentials' | 'skipped';
  durationMs: number;
  httpStatus?: number;
  detail: string;
}

export interface AuthTestRun {
  ok: boolean;
  code: string;
  verdict: 'passed' | 'missing_credentials' | 'validation_failed' | 'auth_failed' | 'api_failed';
  forceRefresh: boolean;
  totalDurationMs: number;
  steps: AuthTestStep[];
  testedAt: string;
}

interface MicrosoftStoreAppSummary {
  id: string;
  primaryName: string | null;
  packageFamilyName: string | null;
  packageIdentityName: string | null;
  publisherName: string | null;
  lastPublishedSubmissionId: string | null;
  lastPublishedStatus: string | null;
  pendingSubmissionId: string | null;
  pendingSubmissionStatus: string | null;
  hasInProgressSubmission: boolean;
  fetchedAt: string;
}

interface MicrosoftStoreDraftSubmission {
  id: string;
  status: string;
  statusDetails?: string[];
  friendlyName?: string | null;
  createdAt: string;
}

interface GlobalMsStoreState {
  cachedToken: CachedToken | null;
  auditLogs: StoreAuditEntry[];
  lastAppSummary: MicrosoftStoreAppSummary | null;
  lastSubmission: MicrosoftStoreDraftSubmission | null;
  lastTestRun: AuthTestRun | null;
  lastError: string | null;
  rateBuckets: Map<string, { count: number; resetAt: number }>;
}

const g = globalThis as typeof globalThis & {
  __ellohiwmMsStoreOAuth?: GlobalMsStoreState;
};

const state: GlobalMsStoreState = (g.__ellohiwmMsStoreOAuth ??= {
  cachedToken: null,
  auditLogs: [],
  lastAppSummary: null,
  lastSubmission: null,
  lastTestRun: null,
  lastError: null,
  rateBuckets: new Map(),
});

function readEnv(key: EnvVarKey): string {
  const raw = process.env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function getEnvConfig() {
  const tenantId = readEnv('MICROSOFT_STORE_TENANT_ID');
  const clientId = readEnv('MICROSOFT_STORE_CLIENT_ID');
  const clientSecret = readEnv('MICROSOFT_STORE_CLIENT_SECRET');
  const appId = readEnv('MICROSOFT_STORE_APP_ID');

  const missingEnvVars: EnvVarKey[] = [];
  if (!tenantId) missingEnvVars.push('MICROSOFT_STORE_TENANT_ID');
  if (!clientId) missingEnvVars.push('MICROSOFT_STORE_CLIENT_ID');
  if (!clientSecret) missingEnvVars.push('MICROSOFT_STORE_CLIENT_SECRET');
  if (!appId) missingEnvVars.push('MICROSOFT_STORE_APP_ID');

  return {
    tenantId,
    clientId,
    clientSecret,
    appId,
    missingEnvVars,
    configured: missingEnvVars.length === 0,
  };
}

function sanitizeText(input: unknown, maxLen = 240): string {
  if (typeof input !== 'string') return '';
  // Redact anything resembling a JWT or bearer token or client secret
  const secret = readEnv('MICROSOFT_STORE_CLIENT_SECRET');
  let clean = input.replace(/\s+/g, ' ').trim();
  if (secret && secret.length >= 6) {
    clean = clean.split(secret).join('[REDACTED]');
  }
  clean = clean.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[REDACTED_JWT]');
  clean = clean.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]');
  return clean.slice(0, maxLen);
}

function pushAudit(entry: Omit<StoreAuditEntry, 'id' | 'timestamp'>): void {
  state.auditLogs.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
    message: sanitizeText(entry.message, 280),
  });
  if (state.auditLogs.length > MAX_AUDIT_LOGS) {
    state.auditLogs.length = MAX_AUDIT_LOGS;
  }
}

function checkRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (state.rateBuckets.size > 500) {
    for (const [key, bucket] of state.rateBuckets.entries()) {
      if (bucket.resetAt <= now) state.rateBuckets.delete(key);
    }
  }
  const existing = state.rateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    state.rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Demasiadas solicitudes OAuth en poco tiempo. Espere un minuto e inténtelo nuevamente.',
    });
    return false;
  }
  existing.count += 1;
  return true;
}

function isTokenFresh(token: CachedToken | null): token is CachedToken {
  return Boolean(token && token.expiresAtMs - TOKEN_SAFETY_BUFFER_MS > Date.now());
}

function getTokenPublicMetadata() {
  if (!state.cachedToken) {
    return {
      authenticated: false,
      status: 'not_authenticated' as const,
      tokenType: null,
      resource: MS_STORE_RESOURCE,
      acquiredAt: null,
      expiresAt: null,
      expiresInSeconds: 0,
    };
  }
  const remainingMs = state.cachedToken.expiresAtMs - Date.now();
  const expired = remainingMs <= TOKEN_SAFETY_BUFFER_MS;
  return {
    authenticated: !expired,
    status: expired ? ('expired' as const) : ('active' as const),
    tokenType: state.cachedToken.tokenType,
    resource: state.cachedToken.resource,
    acquiredAt: state.cachedToken.acquiredAt,
    expiresAt: state.cachedToken.expiresAt,
    expiresInSeconds: Math.max(0, Math.floor(remainingMs / 1000)),
  };
}

function buildStatusPayload() {
  const env = getEnvConfig();
  const maskedAppId = env.appId
    ? env.appId.length > 6
      ? `${env.appId.slice(0, 4)}…${env.appId.slice(-3)}`
      : env.appId
    : null;
  const maskedTenantId = env.tenantId
    ? env.tenantId.length > 10
      ? `${env.tenantId.slice(0, 6)}…${env.tenantId.slice(-4)}`
      : env.tenantId
    : null;

  return {
    ok: true,
    flow: 'oauth2_client_credentials',
    provider: 'Microsoft Entra ID / Partner Center',
    resource: MS_STORE_RESOURCE,
    configured: env.configured,
    requiredEnvVars: REQUIRED_MS_STORE_ENV_VARS,
    missingEnvVars: env.missingEnvVars,
    configuredVars: REQUIRED_MS_STORE_ENV_VARS.reduce(
      (acc, key) => {
        acc[key] = !env.missingEnvVars.includes(key);
        return acc;
      },
      {} as Record<EnvVarKey, boolean>
    ),
    appIdConfigured: Boolean(env.appId),
    appIdPreview: maskedAppId,
    tenantIdPreview: maskedTenantId,
    token: getTokenPublicMetadata(),
    lastAppSummary: state.lastAppSummary,
    lastSubmission: state.lastSubmission,
    lastTestRun: state.lastTestRun,
    lastError: state.lastError,
    auditLogs: state.auditLogs,
    checkedAt: new Date().toISOString(),
  };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonSafe(response: globalThis.Response): Promise<Record<string, unknown>> {
  const raw = await response.text();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return { rawText: sanitizeText(raw, 220) };
  }
}

async function acquireEntraToken(forceRefresh = false): Promise<{
  ok: true;
  token: CachedToken;
  fromCache: boolean;
} | {
  ok: false;
  httpStatus: number;
  code: string;
  error: string;
  missingEnvVars?: EnvVarKey[];
}> {
  const env = getEnvConfig();
  if (!env.configured) {
    state.lastError = `Missing credentials: ${env.missingEnvVars.join(', ')}`;
    pushAudit({
      action: 'oauth_token_acquire',
      status: 'missing_credentials',
      message: `Credenciales pendientes en entorno: ${env.missingEnvVars.join(', ')}`,
    });
    return {
      ok: false,
      httpStatus: 400,
      code: 'MS_STORE_CREDENTIALS_MISSING',
      error: `Faltan credenciales de Microsoft Store en el entorno del servidor (Settings > Secrets): ${env.missingEnvVars.join(', ')}.`,
      missingEnvVars: env.missingEnvVars,
    };
  }

  if (!TENANT_ID_REGEX.test(env.tenantId)) {
    const msg = 'MICROSOFT_STORE_TENANT_ID no tiene un formato de GUID o dominio válido.';
    state.lastError = msg;
    pushAudit({ action: 'oauth_token_acquire', status: 'error', httpStatus: 400, message: msg });
    return { ok: false, httpStatus: 400, code: 'INVALID_TENANT_ID', error: msg };
  }

  if (!APP_ID_REGEX.test(env.appId)) {
    const msg = 'MICROSOFT_STORE_APP_ID no tiene un formato válido de Store ID.';
    state.lastError = msg;
    pushAudit({ action: 'oauth_token_acquire', status: 'error', httpStatus: 400, message: msg });
    return { ok: false, httpStatus: 400, code: 'INVALID_APP_ID', error: msg };
  }

  if (!forceRefresh && isTokenFresh(state.cachedToken)) {
    pushAudit({
      action: 'oauth_token_cache_hit',
      status: 'ok',
      message: `Token OAuth vigente reutilizado (expira ${state.cachedToken.expiresAt}).`,
    });
    return { ok: true, token: state.cachedToken, fromCache: true };
  }

  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(env.tenantId)}/oauth2/token`;
  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: env.clientId,
    client_secret: env.clientSecret,
    resource: MS_STORE_RESOURCE,
  });

  try {
    const response = await fetchWithTimeout(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });

    const data = await readJsonSafe(response);
    const accessToken = typeof data['access_token'] === 'string' ? data['access_token'] : '';

    if (!response.ok || !accessToken) {
      const errCode = sanitizeText(data['error'], 80) || 'token_exchange_failed';
      const errDesc =
        sanitizeText(data['error_description'] || data['rawText'], 200) ||
        'Microsoft Entra ID rechazó la solicitud de token OAuth.';
      state.cachedToken = null;
      state.lastError = `${errCode}: ${errDesc}`;
      pushAudit({
        action: 'oauth_token_acquire',
        status: 'error',
        httpStatus: response.status,
        message: `Error OAuth (${response.status}): ${errCode} — ${errDesc}`,
      });
      return {
        ok: false,
        httpStatus: response.status >= 400 && response.status < 500 ? response.status : 401,
        code: 'MS_STORE_OAUTH_FAILED',
        error: `Microsoft Entra ID respondió ${response.status} (${errCode}): ${errDesc}`,
      };
    }

    const expiresInRaw = Number(data['expires_in']);
    const expiresInSec = Number.isFinite(expiresInRaw) && expiresInRaw > 60 ? expiresInRaw : 3600;
    const nowMs = Date.now();
    const expiresAtMs = nowMs + expiresInSec * 1000;

    const cached: CachedToken = {
      accessToken,
      tokenType: sanitizeText(data['token_type'], 32) || 'Bearer',
      resource: sanitizeText(data['resource'], 128) || MS_STORE_RESOURCE,
      acquiredAt: new Date(nowMs).toISOString(),
      expiresAtMs,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };

    state.cachedToken = cached;
    state.lastError = null;
    pushAudit({
      action: 'oauth_token_acquire',
      status: 'ok',
      httpStatus: response.status,
      message: `Token OAuth adquirido correctamente en Entra ID (vigencia ${Math.round(expiresInSec / 60)} min).`,
    });

    return { ok: true, token: cached, fromCache: false };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? 'Tiempo de espera agotado al contactar Microsoft Entra ID (10s).'
      : `No fue posible conectar con Microsoft Entra ID: ${sanitizeText(err instanceof Error ? err.message : 'network error', 160)}`;
    state.lastError = msg;
    pushAudit({ action: 'oauth_token_acquire', status: 'error', message: msg });
    return {
      ok: false,
      httpStatus: 500,
      code: isAbort ? 'MS_STORE_TIMEOUT' : 'MS_STORE_NETWORK_ERROR',
      error: msg,
    };
  }
}

function parseAppSummary(data: Record<string, unknown>, fallbackAppId: string): MicrosoftStoreAppSummary {
  const lastPub =
    data['lastPublishedApplicationSubmission'] &&
    typeof data['lastPublishedApplicationSubmission'] === 'object'
      ? (data['lastPublishedApplicationSubmission'] as Record<string, unknown>)
      : null;
  const pending =
    data['pendingApplicationSubmission'] &&
    typeof data['pendingApplicationSubmission'] === 'object'
      ? (data['pendingApplicationSubmission'] as Record<string, unknown>)
      : null;

  return {
    id: sanitizeText(data['id'], 64) || fallbackAppId,
    primaryName: sanitizeText(data['primaryName'], 120) || null,
    packageFamilyName: sanitizeText(data['packageFamilyName'], 160) || null,
    packageIdentityName: sanitizeText(data['packageIdentityName'], 160) || null,
    publisherName: sanitizeText(data['publisherName'], 120) || null,
    lastPublishedSubmissionId: lastPub ? sanitizeText(lastPub['id'], 64) || null : null,
    lastPublishedStatus: lastPub ? sanitizeText(lastPub['status'], 64) || null : null,
    pendingSubmissionId: pending ? sanitizeText(pending['id'], 64) || null : null,
    pendingSubmissionStatus: pending ? sanitizeText(pending['status'], 64) || null : null,
    hasInProgressSubmission: Boolean(pending && pending['id']),
    fetchedAt: new Date().toISOString(),
  };
}

function extractSubmissionErrorList(data: Record<string, unknown>): string[] {
  const statusDetails = data['statusDetails'];
  if (!statusDetails || typeof statusDetails !== 'object') return [];
  const errors = (statusDetails as Record<string, unknown>)['errors'];
  if (!Array.isArray(errors)) return [];
  return errors
    .slice(0, 8)
    .map((item) => {
      if (typeof item === 'string') return sanitizeText(item, 180);
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        return sanitizeText(rec['details'] || rec['code'] || rec['message'], 180);
      }
      return '';
    })
    .filter(Boolean);
}

// 1. OAuth & credential readiness status (never leaks tokens or secrets)
microsoftStoreOAuthRouter.get('/api/essencetech/microsoft-store/oauth/status', (_req, res) => {
  res.json(buildStatusPayload());
});

// 2. Acquire or refresh Microsoft Entra ID OAuth 2.0 client_credentials token
microsoftStoreOAuthRouter.post('/api/essencetech/microsoft-store/oauth/token', async (req, res) => {
  if (!checkRateLimit(req, res)) return;
  const forceRefresh = Boolean(req.body && (req.body as Record<string, unknown>)['forceRefresh'] === true);
  const result = await acquireEntraToken(forceRefresh);
  if (!result.ok) {
    res.status(result.httpStatus).json({
      ok: false,
      code: result.code,
      error: result.error,
      missingEnvVars: result.missingEnvVars ?? [],
      status: buildStatusPayload(),
    });
    return;
  }

  res.json({
    ok: true,
    fromCache: result.fromCache,
    token: getTokenPublicMetadata(),
    status: buildStatusPayload(),
  });
});

// 3. Clear cached server-side OAuth token
microsoftStoreOAuthRouter.post('/api/essencetech/microsoft-store/oauth/disconnect', (req, res) => {
  if (!checkRateLimit(req, res)) return;
  const hadToken = Boolean(state.cachedToken);
  state.cachedToken = null;
  state.lastError = null;
  pushAudit({
    action: 'oauth_disconnect',
    status: 'ok',
    message: hadToken
      ? 'Token OAuth en caché eliminado del servidor.'
      : 'No había token OAuth activo en caché.',
  });
  res.json({
    ok: true,
    disconnected: hadToken,
    status: buildStatusPayload(),
  });
});

// 3b. End-to-end test authentication trigger (env -> format -> Entra OAuth -> Partner Center probe)
microsoftStoreOAuthRouter.post('/api/essencetech/microsoft-store/oauth/test', async (req, res) => {
  if (!checkRateLimit(req, res)) return;
  const startedAll = Date.now();
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const forceRefresh = body['forceRefresh'] !== false;
  const env = getEnvConfig();
  const steps: AuthTestStep[] = [];

  // Step 1: Environment variable presence check
  const s1Start = Date.now();
  if (!env.configured) {
    steps.push({
      id: 'env_check',
      label: 'Environment credentials',
      status: 'missing_credentials',
      durationMs: Date.now() - s1Start,
      detail: `Missing required secrets: ${env.missingEnvVars.join(', ')}.`,
    });
    steps.push(
      {
        id: 'format_validation',
        label: 'Identifier format validation',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped until all required environment secrets are configured.',
      },
      {
        id: 'entra_token_exchange',
        label: 'Microsoft Entra ID OAuth token',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped until all required environment secrets are configured.',
      },
      {
        id: 'partner_center_probe',
        label: 'Partner Center app permissions',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped until OAuth token exchange succeeds.',
      }
    );

    const run: AuthTestRun = {
      ok: false,
      code: 'MS_STORE_CREDENTIALS_MISSING',
      verdict: 'missing_credentials',
      forceRefresh,
      totalDurationMs: Date.now() - startedAll,
      steps,
      testedAt: new Date().toISOString(),
    };
    state.lastTestRun = run;
    state.lastError = `Missing credentials: ${env.missingEnvVars.join(', ')}`;
    pushAudit({
      action: 'oauth_test_trigger',
      status: 'missing_credentials',
      message: `Test auth detenido: faltan ${env.missingEnvVars.length} variables (${env.missingEnvVars.join(', ')}).`,
    });
    res.json({
      ...run,
      missingEnvVars: env.missingEnvVars,
      error: `Faltan credenciales de Microsoft Store en el entorno (Settings > Secrets): ${env.missingEnvVars.join(', ')}.`,
      status: buildStatusPayload(),
    });
    return;
  }

  steps.push({
    id: 'env_check',
    label: 'Environment credentials',
    status: 'passed',
    durationMs: Date.now() - s1Start,
    detail: 'All 4 required Microsoft Store secrets are present in server env.',
  });

  // Step 2: Strict format validation (SSRF prevention)
  const s2Start = Date.now();
  const tenantValid = TENANT_ID_REGEX.test(env.tenantId);
  const appIdValid = APP_ID_REGEX.test(env.appId);
  if (!tenantValid || !appIdValid) {
    const problems: string[] = [];
    if (!tenantValid) problems.push('MICROSOFT_STORE_TENANT_ID');
    if (!appIdValid) problems.push('MICROSOFT_STORE_APP_ID');
    steps.push({
      id: 'format_validation',
      label: 'Identifier format validation',
      status: 'failed',
      durationMs: Date.now() - s2Start,
      detail: `Invalid format detected for: ${problems.join(', ')}.`,
    });
    steps.push(
      {
        id: 'entra_token_exchange',
        label: 'Microsoft Entra ID OAuth token',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped due to invalid identifier format.',
      },
      {
        id: 'partner_center_probe',
        label: 'Partner Center app permissions',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped due to invalid identifier format.',
      }
    );

    const run: AuthTestRun = {
      ok: false,
      code: 'INVALID_IDENTIFIER_FORMAT',
      verdict: 'validation_failed',
      forceRefresh,
      totalDurationMs: Date.now() - startedAll,
      steps,
      testedAt: new Date().toISOString(),
    };
    state.lastTestRun = run;
    state.lastError = `Invalid format: ${problems.join(', ')}`;
    pushAudit({
      action: 'oauth_test_trigger',
      status: 'error',
      httpStatus: 400,
      message: `Test auth falló en validación de formato: ${problems.join(', ')}.`,
    });
    res.json({
      ...run,
      error: `Formato inválido en: ${problems.join(', ')}.`,
      status: buildStatusPayload(),
    });
    return;
  }

  steps.push({
    id: 'format_validation',
    label: 'Identifier format validation',
    status: 'passed',
    durationMs: Date.now() - s2Start,
    detail: 'Tenant ID and Store App ID match Microsoft Partner Center format rules.',
  });

  // Step 3: Live Microsoft Entra ID OAuth 2.0 token exchange
  const s3Start = Date.now();
  const tokenResult = await acquireEntraToken(forceRefresh);
  const s3Duration = Date.now() - s3Start;

  if (!tokenResult.ok) {
    steps.push({
      id: 'entra_token_exchange',
      label: 'Microsoft Entra ID OAuth token',
      status: 'failed',
      durationMs: s3Duration,
      httpStatus: tokenResult.httpStatus,
      detail: sanitizeText(tokenResult.error, 220),
    });
    steps.push({
      id: 'partner_center_probe',
      label: 'Partner Center app permissions',
      status: 'skipped',
      durationMs: 0,
      detail: 'Skipped because no valid OAuth access token was issued.',
    });

    const run: AuthTestRun = {
      ok: false,
      code: tokenResult.code,
      verdict: 'auth_failed',
      forceRefresh,
      totalDurationMs: Date.now() - startedAll,
      steps,
      testedAt: new Date().toISOString(),
    };
    state.lastTestRun = run;
    pushAudit({
      action: 'oauth_test_trigger',
      status: 'error',
      httpStatus: tokenResult.httpStatus,
      message: `Test auth falló en Entra ID (${tokenResult.httpStatus}): ${tokenResult.code}.`,
    });
    res.json({
      ...run,
      error: tokenResult.error,
      status: buildStatusPayload(),
    });
    return;
  }

  steps.push({
    id: 'entra_token_exchange',
    label: 'Microsoft Entra ID OAuth token',
    status: 'passed',
    durationMs: s3Duration,
    httpStatus: 200,
    detail: tokenResult.fromCache
      ? `Reused active server-side token (expires ${tokenResult.token.expiresAt}).`
      : `Live OAuth token issued for ${MS_STORE_RESOURCE} (expires ${tokenResult.token.expiresAt}).`,
  });

  // Step 4: Read-only Partner Center Submission API probe
  const s4Start = Date.now();
  const probeUrl = `${MS_STORE_API_BASE}/applications/${encodeURIComponent(env.appId)}`;
  try {
    const probeResp = await fetchWithTimeout(probeUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenResult.token.accessToken}`,
        Accept: 'application/json',
      },
    });
    const probeData = await readJsonSafe(probeResp);
    const s4Duration = Date.now() - s4Start;

    if (!probeResp.ok) {
      const errMsg =
        sanitizeText(probeData['message'] || probeData['code'] || probeData['rawText'], 200) ||
        'Partner Center rejected the application probe.';
      steps.push({
        id: 'partner_center_probe',
        label: 'Partner Center app permissions',
        status: 'failed',
        durationMs: s4Duration,
        httpStatus: probeResp.status,
        detail: `HTTP ${probeResp.status}: ${errMsg}`,
      });
      const run: AuthTestRun = {
        ok: false,
        code: 'MS_STORE_APP_PROBE_FAILED',
        verdict: 'api_failed',
        forceRefresh,
        totalDurationMs: Date.now() - startedAll,
        steps,
        testedAt: new Date().toISOString(),
      };
      state.lastTestRun = run;
      state.lastError = errMsg;
      pushAudit({
        action: 'oauth_test_trigger',
        status: 'error',
        httpStatus: probeResp.status,
        message: `Test auth obtuvo token pero Partner Center rechazó la app (${probeResp.status}).`,
      });
      res.json({
        ...run,
        error: `OAuth token OK, pero Partner Center respondió ${probeResp.status}: ${errMsg}`,
        status: buildStatusPayload(),
      });
      return;
    }

    const summary = parseAppSummary(probeData, env.appId);
    state.lastAppSummary = summary;
    state.lastError = null;
    steps.push({
      id: 'partner_center_probe',
      label: 'Partner Center app permissions',
      status: 'passed',
      durationMs: s4Duration,
      httpStatus: probeResp.status,
      detail: `Verified publishing access to ${summary.primaryName || summary.id}.`,
    });

    const run: AuthTestRun = {
      ok: true,
      code: 'MS_STORE_AUTH_VERIFIED',
      verdict: 'passed',
      forceRefresh,
      totalDurationMs: Date.now() - startedAll,
      steps,
      testedAt: new Date().toISOString(),
    };
    state.lastTestRun = run;
    pushAudit({
      action: 'oauth_test_trigger',
      status: 'ok',
      httpStatus: probeResp.status,
      message: `Test auth completo OK en ${run.totalDurationMs} ms (${summary.primaryName || summary.id}).`,
    });
    res.json({
      ...run,
      app: summary,
      status: buildStatusPayload(),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? 'Partner Center probe timed out after 10s.'
      : `Network error probing Partner Center: ${sanitizeText(err instanceof Error ? err.message : 'network error', 160)}`;
    steps.push({
      id: 'partner_center_probe',
      label: 'Partner Center app permissions',
      status: 'failed',
      durationMs: Date.now() - s4Start,
      detail: msg,
    });
    const run: AuthTestRun = {
      ok: false,
      code: isAbort ? 'MS_STORE_TIMEOUT' : 'MS_STORE_NETWORK_ERROR',
      verdict: 'api_failed',
      forceRefresh,
      totalDurationMs: Date.now() - startedAll,
      steps,
      testedAt: new Date().toISOString(),
    };
    state.lastTestRun = run;
    state.lastError = msg;
    pushAudit({ action: 'oauth_test_trigger', status: 'error', message: msg });
    res.json({
      ...run,
      error: msg,
      status: buildStatusPayload(),
    });
  }
});

// 4. Query live application metadata & pending submission from Partner Center
microsoftStoreOAuthRouter.get('/api/essencetech/microsoft-store/app', async (req, res) => {
  if (!checkRateLimit(req, res)) return;
  const tokenResult = await acquireEntraToken(false);
  if (!tokenResult.ok) {
    res.status(tokenResult.httpStatus).json({
      ok: false,
      code: tokenResult.code,
      error: tokenResult.error,
      missingEnvVars: tokenResult.missingEnvVars ?? [],
      status: buildStatusPayload(),
    });
    return;
  }

  const appId = readEnv('MICROSOFT_STORE_APP_ID');
  const url = `${MS_STORE_API_BASE}/applications/${encodeURIComponent(appId)}`;

  try {
    const response = await fetchWithTimeout(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenResult.token.accessToken}`,
        Accept: 'application/json',
      },
    });
    const data = await readJsonSafe(response);

    if (!response.ok) {
      const errMsg =
        sanitizeText(data['message'] || data['code'] || data['rawText'], 200) ||
        'Partner Center rechazó la consulta de aplicación.';
      state.lastError = errMsg;
      pushAudit({
        action: 'app_fetch',
        status: 'error',
        httpStatus: response.status,
        message: `Consulta Partner Center (${response.status}): ${errMsg}`,
      });
      res.status(response.status >= 400 && response.status < 500 ? response.status : 500).json({
        ok: false,
        code: 'MS_STORE_APP_FETCH_FAILED',
        error: `Partner Center respondió ${response.status}: ${errMsg}`,
        status: buildStatusPayload(),
      });
      return;
    }

    const summary = parseAppSummary(data, appId);
    state.lastAppSummary = summary;
    state.lastError = null;
    pushAudit({
      action: 'app_fetch',
      status: 'ok',
      httpStatus: response.status,
      message: `Aplicación consultada: ${summary.primaryName || summary.id}${summary.pendingSubmissionId ? ` (envío pendiente ${summary.pendingSubmissionId})` : ''}.`,
    });

    res.json({
      ok: true,
      app: summary,
      status: buildStatusPayload(),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? 'Tiempo de espera agotado al consultar Partner Center (10s).'
      : `Error de red al consultar Partner Center: ${sanitizeText(err instanceof Error ? err.message : 'network error', 160)}`;
    state.lastError = msg;
    pushAudit({ action: 'app_fetch', status: 'error', message: msg });
    res.status(500).json({
      ok: false,
      code: isAbort ? 'MS_STORE_TIMEOUT' : 'MS_STORE_NETWORK_ERROR',
      error: msg,
      status: buildStatusPayload(),
    });
  }
});

// 5. Create a real draft submission on Microsoft Store Partner Center
microsoftStoreOAuthRouter.post('/api/essencetech/microsoft-store/submissions', async (req, res) => {
  if (!checkRateLimit(req, res)) return;
  const tokenResult = await acquireEntraToken(false);
  if (!tokenResult.ok) {
    res.status(tokenResult.httpStatus).json({
      ok: false,
      code: tokenResult.code,
      error: tokenResult.error,
      missingEnvVars: tokenResult.missingEnvVars ?? [],
      status: buildStatusPayload(),
    });
    return;
  }

  const appId = readEnv('MICROSOFT_STORE_APP_ID');
  const url = `${MS_STORE_API_BASE}/applications/${encodeURIComponent(appId)}/submissions`;

  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenResult.token.accessToken}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    const data = await readJsonSafe(response);

    if (!response.ok) {
      const errMsg =
        sanitizeText(data['message'] || data['code'] || data['rawText'], 200) ||
        'Partner Center no pudo crear el borrador de envío.';
      state.lastError = errMsg;
      pushAudit({
        action: 'submission_create',
        status: 'error',
        httpStatus: response.status,
        message: `Error al crear envío (${response.status}): ${errMsg}`,
      });
      res.status(response.status >= 400 && response.status < 500 ? response.status : 500).json({
        ok: false,
        code: 'MS_STORE_SUBMISSION_CREATE_FAILED',
        error: `Partner Center respondió ${response.status}: ${errMsg}`,
        status: buildStatusPayload(),
      });
      return;
    }

    const submission: MicrosoftStoreDraftSubmission = {
      id: sanitizeText(data['id'], 64),
      status: sanitizeText(data['status'], 64) || 'PendingCommit',
      statusDetails: extractSubmissionErrorList(data),
      friendlyName: sanitizeText(data['friendlyName'], 120) || null,
      createdAt: new Date().toISOString(),
    };
    state.lastSubmission = submission;
    state.lastError = null;
    pushAudit({
      action: 'submission_create',
      status: 'ok',
      httpStatus: response.status,
      message: `Borrador de envío creado en Partner Center: ${submission.id} (${submission.status}).`,
    });

    res.status(201).json({
      ok: true,
      submission,
      status: buildStatusPayload(),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? 'Tiempo de espera agotado al crear envío en Partner Center (10s).'
      : `Error de red al crear envío en Partner Center: ${sanitizeText(err instanceof Error ? err.message : 'network error', 160)}`;
    state.lastError = msg;
    pushAudit({ action: 'submission_create', status: 'error', message: msg });
    res.status(500).json({
      ok: false,
      code: isAbort ? 'MS_STORE_TIMEOUT' : 'MS_STORE_NETWORK_ERROR',
      error: msg,
      status: buildStatusPayload(),
    });
  }
});

// 6. Commit an existing draft submission for direct Microsoft Store publication
microsoftStoreOAuthRouter.post(
  '/api/essencetech/microsoft-store/submissions/:submissionId/commit',
  async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const submissionId = typeof req.params['submissionId'] === 'string' ? req.params['submissionId'].trim() : '';
    if (!SUBMISSION_ID_REGEX.test(submissionId)) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_SUBMISSION_ID',
        error: 'El ID de envío de Microsoft Store debe ser numérico (10 a 30 dígitos).',
      });
      return;
    }

    const tokenResult = await acquireEntraToken(false);
    if (!tokenResult.ok) {
      res.status(tokenResult.httpStatus).json({
        ok: false,
        code: tokenResult.code,
        error: tokenResult.error,
        missingEnvVars: tokenResult.missingEnvVars ?? [],
        status: buildStatusPayload(),
      });
      return;
    }

    const appId = readEnv('MICROSOFT_STORE_APP_ID');
    const url = `${MS_STORE_API_BASE}/applications/${encodeURIComponent(appId)}/submissions/${encodeURIComponent(submissionId)}/commit`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenResult.token.accessToken}`,
          Accept: 'application/json',
        },
      });
      const data = await readJsonSafe(response);

      if (!response.ok) {
        const errMsg =
          sanitizeText(data['message'] || data['code'] || data['rawText'], 200) ||
          'Partner Center rechazó el commit de publicación.';
        state.lastError = errMsg;
        pushAudit({
          action: 'submission_commit',
          status: 'error',
          httpStatus: response.status,
          message: `Error al publicar envío ${submissionId} (${response.status}): ${errMsg}`,
        });
        res.status(response.status >= 400 && response.status < 500 ? response.status : 500).json({
          ok: false,
          code: 'MS_STORE_COMMIT_FAILED',
          error: `Partner Center respondió ${response.status}: ${errMsg}`,
          status: buildStatusPayload(),
        });
        return;
      }

      const commitStatus = sanitizeText(data['status'], 64) || 'CommitStarted';
      if (state.lastSubmission && state.lastSubmission.id === submissionId) {
        state.lastSubmission = { ...state.lastSubmission, status: commitStatus };
      }
      state.lastError = null;
      pushAudit({
        action: 'submission_commit',
        status: 'ok',
        httpStatus: response.status,
        message: `Publicación iniciada para envío ${submissionId} (${commitStatus}).`,
      });

      res.json({
        ok: true,
        submissionId,
        commitStatus,
        status: buildStatusPayload(),
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const msg = isAbort
        ? 'Tiempo de espera agotado al publicar envío en Partner Center (10s).'
        : `Error de red al publicar envío en Partner Center: ${sanitizeText(err instanceof Error ? err.message : 'network error', 160)}`;
      state.lastError = msg;
      pushAudit({ action: 'submission_commit', status: 'error', message: msg });
      res.status(500).json({
        ok: false,
        code: isAbort ? 'MS_STORE_TIMEOUT' : 'MS_STORE_NETWORK_ERROR',
        error: msg,
        status: buildStatusPayload(),
      });
    }
  }
);
