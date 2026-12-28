import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FlaskConical,
  KeyRound,
  LogOut,
  MinusCircle,
  Monitor,
  RefreshCw,
  Rocket,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface TokenMetadata {
  authenticated: boolean;
  status: 'not_authenticated' | 'active' | 'expired';
  tokenType: string | null;
  resource: string;
  acquiredAt: string | null;
  expiresAt: string | null;
  expiresInSeconds: number;
}

interface StoreAuditEntry {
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

interface AuthTestStep {
  id: 'env_check' | 'format_validation' | 'entra_token_exchange' | 'partner_center_probe';
  label: string;
  status: 'passed' | 'failed' | 'missing_credentials' | 'skipped';
  durationMs: number;
  httpStatus?: number;
  detail: string;
}

interface AuthTestRun {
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

interface OAuthStatusPayload {
  ok: boolean;
  flow: string;
  provider: string;
  resource: string;
  configured: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  configuredVars: Record<string, boolean>;
  appIdConfigured: boolean;
  appIdPreview: string | null;
  tenantIdPreview: string | null;
  token: TokenMetadata;
  lastAppSummary: MicrosoftStoreAppSummary | null;
  lastSubmission: MicrosoftStoreDraftSubmission | null;
  lastTestRun: AuthTestRun | null;
  lastError: string | null;
  auditLogs: StoreAuditEntry[];
  checkedAt: string;
}

const ACTION_LABELS_ES: Record<StoreAuditEntry['action'], string> = {
  oauth_token_acquire: 'OAuth Token',
  oauth_token_cache_hit: 'Caché OAuth',
  oauth_test_trigger: 'Test Auth',
  oauth_disconnect: 'Desconexión',
  app_fetch: 'Consulta App',
  submission_create: 'Crear Envío',
  submission_commit: 'Publicar (Commit)',
};

const ACTION_LABELS_EN: Record<StoreAuditEntry['action'], string> = {
  oauth_token_acquire: 'OAuth Token',
  oauth_token_cache_hit: 'OAuth Cache',
  oauth_test_trigger: 'Auth Test',
  oauth_disconnect: 'Disconnect',
  app_fetch: 'Fetch App',
  submission_create: 'Create Draft',
  submission_commit: 'Commit Publish',
};

const STEP_LABELS_ES: Record<AuthTestStep['id'], string> = {
  env_check: 'Credenciales en entorno',
  format_validation: 'Validación de formato (Tenant / App ID)',
  entra_token_exchange: 'Intercambio de token Microsoft Entra ID',
  partner_center_probe: 'Permisos en Partner Center Submission API',
};

const STEP_LABELS_EN: Record<AuthTestStep['id'], string> = {
  env_check: 'Environment credentials',
  format_validation: 'Identifier format validation',
  entra_token_exchange: 'Microsoft Entra ID OAuth token',
  partner_center_probe: 'Partner Center app permissions',
};

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function MicrosoftStoreOAuthPanel() {
  const { language } = useApp();
  const isEs = language === 'es';

  const [status, setStatus] = useState<OAuthStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [commitCandidateId, setCommitCandidateId] = useState('');
  const [testForceRefresh, setTestForceRefresh] = useState(true);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/oauth/status');
      if (!res.ok) throw new Error('HTTP error');
      const data = (await res.json()) as OAuthStatusPayload;
      setStatus(data);
      const pendingId =
        data.lastSubmission?.id || data.lastAppSummary?.pendingSubmissionId || '';
      if (pendingId) {
        setCommitCandidateId((prev) => prev || pendingId);
      }
    } catch {
      setNotice({
        kind: 'err',
        text: isEs
          ? 'No fue posible consultar el estado OAuth de Microsoft Store.'
          : 'Unable to load Microsoft Store OAuth status.',
      });
    } finally {
      setLoading(false);
    }
  }, [isEs]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleAuthenticate = async (forceRefresh = false) => {
    setBusyAction('auth');
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        error?: string;
        fromCache?: boolean;
        status?: OAuthStatusPayload;
      };
      if (data.status) setStatus(data.status);
      if (!res.ok || !data.ok) {
        setNotice({
          kind: data.code === 'MS_STORE_CREDENTIALS_MISSING' ? 'warn' : 'err',
          text:
            data.error ||
            (isEs ? 'Error al autenticar con Microsoft Entra ID.' : 'Microsoft Entra ID authentication failed.'),
        });
        return;
      }
      setNotice({
        kind: 'ok',
        text: data.fromCache
          ? isEs
            ? 'Token OAuth vigente reutilizado desde la caché segura del servidor.'
            : 'Active OAuth token reused from secure server cache.'
          : isEs
            ? 'Autenticación OAuth 2.0 completada en Microsoft Entra ID.'
            : 'OAuth 2.0 authentication completed with Microsoft Entra ID.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al autenticar OAuth.' : 'Network error during OAuth token exchange.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAuthTest = async () => {
    setBusyAction('test');
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/oauth/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh: testForceRefresh }),
      });
      const data = (await res.json()) as AuthTestRun & {
        error?: string;
        status?: OAuthStatusPayload;
      };
      if (data.status) setStatus(data.status);
      if (data.ok) {
        setNotice({
          kind: 'ok',
          text: isEs
            ? `Prueba de autenticación superada (${data.totalDurationMs} ms). El pipeline de Microsoft Store está listo.`
            : `Authentication test passed (${data.totalDurationMs} ms). Microsoft Store publishing pipeline is ready.`,
        });
      } else if (data.verdict === 'missing_credentials') {
        setNotice({
          kind: 'warn',
          text:
            data.error ||
            (isEs
              ? 'Faltan credenciales de Microsoft Store en el entorno del servidor.'
              : 'Microsoft Store credentials are missing in the server environment.'),
        });
      } else {
        setNotice({
          kind: 'err',
          text:
            data.error ||
            (isEs
              ? 'La prueba de autenticación detectó un problema en el pipeline OAuth.'
              : 'Authentication test detected a failure in the OAuth pipeline.'),
        });
      }
    } catch {
      setNotice({
        kind: 'err',
        text: isEs
          ? 'Error de red al ejecutar la prueba de autenticación.'
          : 'Network error running authentication test.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setBusyAction('disconnect');
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/oauth/disconnect', {
        method: 'POST',
      });
      const data = (await res.json()) as { ok: boolean; status?: OAuthStatusPayload };
      if (data.status) setStatus(data.status);
      setNotice({
        kind: 'ok',
        text: isEs
          ? 'Token OAuth eliminado de la memoria del servidor.'
          : 'OAuth token cleared from server memory.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'No se pudo desconectar el token.' : 'Failed to disconnect OAuth token.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleFetchApp = async () => {
    setBusyAction('app');
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/app');
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        error?: string;
        app?: MicrosoftStoreAppSummary;
        status?: OAuthStatusPayload;
      };
      if (data.status) setStatus(data.status);
      if (!res.ok || !data.ok) {
        setNotice({
          kind: data.code === 'MS_STORE_CREDENTIALS_MISSING' ? 'warn' : 'err',
          text:
            data.error ||
            (isEs ? 'No se pudo consultar la aplicación en Partner Center.' : 'Failed to fetch app from Partner Center.'),
        });
        return;
      }
      if (data.app?.pendingSubmissionId) {
        setCommitCandidateId(data.app.pendingSubmissionId);
      }
      setNotice({
        kind: 'ok',
        text: isEs
          ? `Aplicación verificada en Partner Center: ${data.app?.primaryName || data.app?.id}.`
          : `Application verified in Partner Center: ${data.app?.primaryName || data.app?.id}.`,
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al consultar Partner Center.' : 'Network error querying Partner Center.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateSubmission = async () => {
    setBusyAction('create');
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/microsoft-store/submissions', {
        method: 'POST',
      });
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        error?: string;
        submission?: MicrosoftStoreDraftSubmission;
        status?: OAuthStatusPayload;
      };
      if (data.status) setStatus(data.status);
      if (!res.ok || !data.ok) {
        setNotice({
          kind: data.code === 'MS_STORE_CREDENTIALS_MISSING' ? 'warn' : 'err',
          text:
            data.error ||
            (isEs ? 'No se pudo crear el envío en Microsoft Store.' : 'Failed to create submission draft.'),
        });
        return;
      }
      if (data.submission?.id) {
        setCommitCandidateId(data.submission.id);
      }
      setNotice({
        kind: 'ok',
        text: isEs
          ? `Borrador de envío creado en Microsoft Store: #${data.submission?.id}.`
          : `Draft submission created in Microsoft Store: #${data.submission?.id}.`,
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al crear el envío.' : 'Network error creating submission.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCommitSubmission = async () => {
    const trimmed = commitCandidateId.trim();
    if (!/^[0-9]{10,30}$/.test(trimmed)) {
      setNotice({
        kind: 'warn',
        text: isEs
          ? 'Ingrese un ID numérico válido de envío (10–30 dígitos) antes de publicar.'
          : 'Enter a valid numeric submission ID (10–30 digits) before committing.',
      });
      return;
    }

    setBusyAction('commit');
    setNotice(null);
    try {
      const res = await fetch(
        `/api/essencetech/microsoft-store/submissions/${encodeURIComponent(trimmed)}/commit`,
        { method: 'POST' }
      );
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        error?: string;
        commitStatus?: string;
        status?: OAuthStatusPayload;
      };
      if (data.status) setStatus(data.status);
      if (!res.ok || !data.ok) {
        setNotice({
          kind: data.code === 'MS_STORE_CREDENTIALS_MISSING' ? 'warn' : 'err',
          text:
            data.error ||
            (isEs ? 'Partner Center rechazó la publicación del envío.' : 'Partner Center rejected submission commit.'),
        });
        return;
      }
      setNotice({
        kind: 'ok',
        text: isEs
          ? `Publicación iniciada para el envío #${trimmed} (${data.commitStatus}).`
          : `Publication started for submission #${trimmed} (${data.commitStatus}).`,
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al publicar el envío.' : 'Network error committing submission.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const tokenState = status?.token.status ?? 'not_authenticated';
  const configured = Boolean(status?.configured);

  const badge = (() => {
    if (!configured) {
      return {
        label: isEs ? 'Pendiente credenciales' : 'Credentials required',
        cls: 'text-[#8A5510] dark:text-[#FFD86A] bg-[#D99A24]/15 border-[#D99A24]/35',
        Icon: KeyRound,
      };
    }
    if (tokenState === 'active') {
      return {
        label: isEs ? 'OAuth activo' : 'OAuth active',
        cls: 'text-[#2E5420] dark:text-[#86C46D] bg-[#2E5420]/12 border-[#2E5420]/30',
        Icon: ShieldCheck,
      };
    }
    if (tokenState === 'expired') {
      return {
        label: isEs ? 'Token expirado' : 'Token expired',
        cls: 'text-[#B8281A] dark:text-[#F48A7E] bg-[#B8281A]/12 border-[#B8281A]/30',
        Icon: Clock,
      };
    }
    return {
      label: isEs ? 'Listo para autenticar' : 'Ready to authenticate',
      cls: 'text-[#06489A] dark:text-[#66C4FF] bg-[#06489A]/12 border-[#06489A]/30',
      Icon: Monitor,
    };
  })();

  const BadgeIcon = badge.Icon;

  return (
    <section className="rounded-xl p-6 surface-card-gold space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Monitor className="w-4 h-4 text-[#06489A] dark:text-[#66C4FF]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Autenticación OAuth y Publicación Directa — Microsoft Store'
                : 'OAuth Authentication & Direct Publishing — Microsoft Store'}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-mono-tabular font-medium ${badge.cls}`}
            >
              <BadgeIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{badge.label}</span>
            </span>
          </div>
          <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
            {isEs
              ? 'Flujo server-to-server Microsoft Entra ID (OAuth 2.0 client_credentials) hacia Partner Center Submission API v1.0. El secreto y el access token permanecen exclusivamente en el servidor.'
              : 'Server-to-server Microsoft Entra ID (OAuth 2.0 client_credentials) flow for Partner Center Submission API v1.0. Secrets and access tokens remain strictly server-side.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          className="self-start lg:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isEs ? 'Actualizar estado' : 'Refresh status'}</span>
        </button>
      </div>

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
          <span className="break-words">{notice.text}</span>
        </div>
      )}

      {/* Credential Readiness + Token Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl p-4 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15 space-y-2.5">
          <p className="text-[11px] uppercase tracking-[0.12em] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Credenciales en entorno (Settings > Secrets)' : 'Environment credentials (Settings > Secrets)'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(status?.requiredEnvVars || [
              'MICROSOFT_STORE_TENANT_ID',
              'MICROSOFT_STORE_CLIENT_ID',
              'MICROSOFT_STORE_CLIENT_SECRET',
              'MICROSOFT_STORE_APP_ID',
            ]).map((envKey) => {
              const ready = Boolean(status?.configuredVars?.[envKey]);
              return (
                <div
                  key={envKey}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/15 px-2.5 py-2 text-[11px]"
                >
                  <span className="font-mono-tabular truncate text-[#061A40] dark:text-[#F7F4E8]">
                    {envKey.replace('MICROSOFT_STORE_', '')}
                  </span>
                  {ready ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D] shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A] shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'App ID:' : 'App ID:'}{' '}
            <span className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
              {status?.appIdPreview || (isEs ? 'Sin configurar' : 'Not configured')}
            </span>{' '}
            · Tenant:{' '}
            <span className="font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]">
              {status?.tenantIdPreview || (isEs ? 'Sin configurar' : 'Not configured')}
            </span>
          </p>
        </div>

        <div className="lg:col-span-6 rounded-xl p-4 bg-white/70 dark:bg-[#061A40]/45 border border-[#061A40]/10 dark:border-[#C9CCD0]/15 space-y-2.5">
          <p className="text-[11px] uppercase tracking-[0.12em] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Estado del Token OAuth en servidor' : 'Server-side OAuth Token State'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Tipo' : 'Type'}</p>
              <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {status?.token.tokenType || '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Adquirido' : 'Acquired'}</p>
              <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {formatTime(status?.token.acquiredAt ?? null)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">{isEs ? 'Vigencia restante' : 'TTL left'}</p>
              <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {status?.token.authenticated ? formatDuration(status.token.expiresInSeconds) : '—'}
              </p>
            </div>
          </div>
          <p className="text-[10px] font-mono-tabular text-[#06489A] dark:text-[#66C4FF] truncate">
            {status?.resource || 'https://manage.devcenter.microsoft.com'}
          </p>
        </div>
      </div>

      {/* Action Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRunAuthTest()}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#061A40] text-[#FFD86A] dark:bg-[#FFD86A] dark:text-[#061A40] text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <FlaskConical
              className={`w-3.5 h-3.5 ${busyAction === 'test' ? 'animate-pulse' : ''}`}
              aria-hidden="true"
            />
            <span>
              {busyAction === 'test'
                ? isEs
                  ? 'Probando pipeline…'
                  : 'Testing pipeline…'
                : isEs
                  ? 'Probar autenticación OAuth'
                  : 'Test Authentication'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleAuthenticate(tokenState === 'active')}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busyAction === 'auth'
                ? isEs
                  ? 'Autenticando…'
                  : 'Authenticating…'
                : tokenState === 'active'
                  ? isEs
                    ? 'Renovar token OAuth'
                    : 'Refresh OAuth token'
                  : isEs
                    ? 'Autenticar OAuth'
                    : 'Authenticate OAuth'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleFetchApp()}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#06489A]/40 text-[#06489A] dark:text-[#66C4FF] text-xs font-medium hover:bg-[#06489A]/10 disabled:opacity-60 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busyAction === 'app'
                ? isEs
                  ? 'Consultando…'
                  : 'Checking…'
                : isEs
                  ? 'Consultar App en Partner Center'
                  : 'Inspect App in Partner Center'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCreateSubmission()}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D99A24] text-[#061A40] text-xs font-semibold hover:bg-[#FFD86A] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busyAction === 'create'
                ? isEs
                  ? 'Creando envío…'
                  : 'Creating draft…'
                : isEs
                  ? 'Crear envío (draft)'
                  : 'Create draft submission'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleDisconnect()}
            disabled={busyAction !== null || !status?.token.authenticated}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/25 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#B8281A] hover:text-[#B8281A] disabled:opacity-45 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Desconectar token' : 'Disconnect token'}</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-[11px] text-[#536480] dark:text-[#98A9C4] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={testForceRefresh}
            onChange={(e) => setTestForceRefresh(e.target.checked)}
            className="rounded border-[#061A40]/25 accent-[#06489A] cursor-pointer"
          />
          <span>
            {isEs
              ? 'Forzar nuevo intercambio de token en Entra ID al probar (recomendado)'
              : 'Force fresh Microsoft Entra ID token exchange during test (recommended)'}
          </span>
        </label>
      </div>

      {/* Authentication Test Pipeline Results */}
      {status?.lastTestRun && (
        <div className="rounded-xl p-4 bg-white/75 dark:bg-[#061A40]/50 border border-[#061A40]/12 dark:border-[#C9CCD0]/18 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#06489A] dark:text-[#66C4FF]" aria-hidden="true" />
              <p className="text-[11px] uppercase tracking-[0.12em] font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Diagnóstico de prueba OAuth' : 'OAuth test diagnostic'}
              </p>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-medium ${
                  status.lastTestRun.verdict === 'passed'
                    ? 'text-[#2E5420] dark:text-[#86C46D] bg-[#2E5420]/12 border-[#2E5420]/30'
                    : status.lastTestRun.verdict === 'missing_credentials'
                      ? 'text-[#8A5510] dark:text-[#FFD86A] bg-[#D99A24]/15 border-[#D99A24]/35'
                      : 'text-[#B8281A] dark:text-[#F48A7E] bg-[#B8281A]/12 border-[#B8281A]/30'
                }`}
              >
                {status.lastTestRun.verdict === 'passed'
                  ? isEs
                    ? 'Verificado'
                    : 'Passed'
                  : status.lastTestRun.verdict === 'missing_credentials'
                    ? isEs
                      ? 'Pendiente credenciales'
                      : 'Missing credentials'
                    : isEs
                      ? 'Con error'
                      : 'Failed'}
              </span>
            </div>
            <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4]">
              {status.lastTestRun.totalDurationMs} ms · {formatTime(status.lastTestRun.testedAt)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {status.lastTestRun.steps.map((step, idx) => {
              const stepPassed = step.status === 'passed';
              const stepMissing = step.status === 'missing_credentials';
              const stepSkipped = step.status === 'skipped';
              const StepIcon = stepPassed
                ? CheckCircle2
                : stepSkipped
                  ? MinusCircle
                  : AlertCircle;
              const iconCls = stepPassed
                ? 'text-[#2E5420] dark:text-[#86C46D]'
                : stepMissing
                  ? 'text-[#8A5510] dark:text-[#FFD86A]'
                  : stepSkipped
                    ? 'text-[#536480] dark:text-[#98A9C4]'
                    : 'text-[#B8281A] dark:text-[#F48A7E]';
              return (
                <div
                  key={step.id}
                  className="rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/12 bg-white/70 dark:bg-[#061A40]/40 p-2.5 flex items-start gap-2.5"
                >
                  <StepIcon className={`w-4 h-4 shrink-0 mt-0.5 ${iconCls}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {idx + 1}. {isEs ? STEP_LABELS_ES[step.id] : STEP_LABELS_EN[step.id]}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                        {step.httpStatus ? `HTTP ${step.httpStatus} · ` : ''}
                        {step.durationMs} ms
                      </span>
                    </div>
                    <p className="text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0] break-words">
                      {step.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Commit Draft Submission Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12">
        <input
          type="text"
          inputMode="numeric"
          value={commitCandidateId}
          onChange={(e) => setCommitCandidateId(e.target.value)}
          placeholder={isEs ? 'ID de envío (ej. 115292150569...)' : 'Submission ID (e.g. 115292150569...)'}
          className="flex-1 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#061A40]/60 px-3 py-2 text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8] focus:outline-none focus:ring-2 focus:ring-[#D99A24]/45"
        />
        <button
          type="button"
          onClick={() => void handleCommitSubmission()}
          disabled={busyAction !== null || !commitCandidateId.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2E5420] text-[#F7F4E8] text-xs font-medium hover:bg-[#3A6B29] disabled:opacity-50 cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {busyAction === 'commit'
              ? isEs
                ? 'Publicando…'
                : 'Committing…'
              : isEs
                ? 'Publicar envío (commit)'
                : 'Commit submission'}
          </span>
        </button>
      </div>

      {/* Live App Info (when fetched) */}
      {status?.lastAppSummary && (
        <div className="rounded-xl p-4 bg-white/65 dark:bg-[#061A40]/40 border border-[#061A40]/10 dark:border-[#C9CCD0]/15 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Nombre en Microsoft Store' : 'Microsoft Store Name'}
            </p>
            <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {status.lastAppSummary.primaryName || status.lastAppSummary.id}
            </p>
            <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] truncate">
              {status.lastAppSummary.packageIdentityName || status.lastAppSummary.packageFamilyName || '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Último envío publicado' : 'Last published submission'}
            </p>
            <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {status.lastAppSummary.lastPublishedSubmissionId || '—'}
            </p>
            <p className="text-[10px] text-[#2E5420] dark:text-[#86C46D]">
              {status.lastAppSummary.lastPublishedStatus || '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Envío pendiente' : 'Pending submission'}
            </p>
            <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {status.lastAppSummary.pendingSubmissionId || (isEs ? 'Ninguno' : 'None')}
            </p>
            <p className="text-[10px] text-[#8A5510] dark:text-[#FFD86A]">
              {status.lastAppSummary.pendingSubmissionStatus || '—'}
            </p>
          </div>
        </div>
      )}

      {/* Secret-free Operation Audit Log */}
      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-[0.12em] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
          {isEs ? 'Registro reciente de operaciones OAuth y Store API' : 'Recent OAuth & Store API operations'}
        </p>
        {!status || status.auditLogs.length === 0 ? (
          <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
            {isEs
              ? 'Aún no se han ejecutado operaciones OAuth en esta sesión.'
              : 'No OAuth operations executed yet in this session.'}
          </p>
        ) : (
          <div className="max-h-48 overflow-y-auto divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12 rounded-lg border border-[#061A40]/10 dark:border-[#C9CCD0]/15 bg-white/60 dark:bg-[#061A40]/35 px-3">
            {status.auditLogs.slice(0, 12).map((entry) => (
              <div key={entry.id} className="py-2 flex items-start justify-between gap-3 text-[11px]">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                      {isEs ? ACTION_LABELS_ES[entry.action] : ACTION_LABELS_EN[entry.action]}
                    </span>
                    <span
                      className={`font-mono-tabular text-[10px] ${
                        entry.status === 'ok'
                          ? 'text-[#2E5420] dark:text-[#86C46D]'
                          : entry.status === 'missing_credentials'
                            ? 'text-[#8A5510] dark:text-[#FFD86A]'
                            : 'text-[#B8281A] dark:text-[#F48A7E]'
                      }`}
                    >
                      {entry.httpStatus ? `HTTP ${entry.httpStatus}` : entry.status}
                    </span>
                  </div>
                  <p className="text-[#2B3D5E] dark:text-[#C9CCD0] break-words">{entry.message}</p>
                </div>
                <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                  {formatTime(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
