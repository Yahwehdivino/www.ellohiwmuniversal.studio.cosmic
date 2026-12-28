import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

type GatewayProviderId =
  | 'paypal'
  | 'adyen'
  | 'mercadopago'
  | 'dlocal'
  | 'checkout'
  | 'airwallex'
  | 'wise'
  | 'custom';

type GatewayEnvironment = 'sandbox' | 'live';
type GatewayStatus = 'verified' | 'disabled' | 'invalid';

interface GatewayProviderSpec {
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
  sandboxPrefixes?: string[];
  livePrefixes?: string[];
}

interface InternationalGatewayDTO {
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

const ALL_CURRENCIES = [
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
];

export function InternationalGatewaysPanel() {
  const { language } = useApp();
  const isEs = language === 'es';

  const [catalog, setCatalog] = useState<GatewayProviderSpec[]>([]);
  const [gateways, setGateways] = useState<InternationalGatewayDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Token match verification drawer per gateway
  const [verifyTargetId, setVerifyTargetId] = useState<string | null>(null);
  const [candidateToken, setCandidateToken] = useState('');
  const [showCandidateToken, setShowCandidateToken] = useState(false);

  // Connect form state (token is cleared immediately after submission and NEVER persisted in localStorage)
  const [providerId, setProviderId] = useState<GatewayProviderId>('paypal');
  const [environment, setEnvironment] = useState<GatewayEnvironment>('sandbox');
  const [label, setLabel] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [apiHost, setApiHost] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [selectedCurrencies, setSelectedCurrencies] = useState<string[]>(['USD', 'EUR', 'GBP']);

  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const activeSpec = useMemo(
    () => catalog.find((item) => item.id === providerId) || catalog[0] || null,
    [catalog, providerId]
  );

  const loadGateways = useCallback(async () => {
    try {
      const res = await fetch('/api/ellohiwm-pay/gateways');
      if (!res.ok) {
        throw new Error('Failed to load gateways');
      }
      const data = (await res.json()) as {
        ok?: boolean;
        catalog?: GatewayProviderSpec[];
        gateways?: InternationalGatewayDTO[];
      };
      if (data.ok) {
        const nextCatalog = Array.isArray(data.catalog) ? data.catalog : [];
        setCatalog(nextCatalog);
        setGateways(Array.isArray(data.gateways) ? data.gateways : []);
        setProviderId((prev) =>
          nextCatalog.some((c) => c.id === prev) ? prev : nextCatalog[0]?.id || 'paypal'
        );
      }
    } catch {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'No fue posible consultar el registro de pasarelas internacionales en el servidor.'
          : 'Unable to load international gateways from the server.',
      });
    } finally {
      setLoading(false);
    }
  }, [isEs]);

  useEffect(() => {
    void loadGateways();
  }, [loadGateways]);

  useEffect(() => {
    if (activeSpec) {
      setSelectedCurrencies(activeSpec.defaultCurrencies.slice(0, 6));
    }
  }, [activeSpec]);

  const toggleCurrency = (code: string) => {
    setSelectedCurrencies((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((c) => c !== code) : prev;
      }
      return prev.length < 12 ? [...prev, code] : prev;
    });
  };

  const handleConnectGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);

    const trimmedToken = apiToken.trim();
    if (!trimmedToken) {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'Ingrese el token API de la pasarela antes de validar y conectar.'
          : 'Enter the gateway API token before validating and connecting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/ellohiwm-pay/gateways', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          environment,
          label: label.trim() || undefined,
          merchantId: merchantId.trim() || undefined,
          apiHost: providerId === 'custom' ? apiHost.trim() : undefined,
          currencies: selectedCurrencies,
          apiToken: trimmedToken,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        messageEn?: string;
        gateway?: InternationalGatewayDTO;
      };
      if (!res.ok || !data.ok || !data.gateway) {
        setStatusBanner({
          tone: 'error',
          text: isEs
            ? data.error || 'El token no superó la validación del servidor.'
            : data.messageEn || data.error || 'Token failed server validation.',
        });
        return;
      }

      setGateways((prev) => [data.gateway!, ...prev]);
      setApiToken('');
      setShowToken(false);
      setLabel('');
      setMerchantId('');
      setApiHost('');
      setStatusBanner({
        tone: 'success',
        text: isEs
          ? `${data.gateway.providerName} conectada y validada (${data.gateway.tokenMasked}). El token permanece protegido únicamente en la bóveda de memoria del servidor.`
          : `${data.gateway.providerName} connected and validated (${data.gateway.tokenMasked}). The token stays protected exclusively in server memory.`,
      });
    } catch {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'Error de red al validar la pasarela en el servidor.'
          : 'Network error while validating the gateway on the server.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevalidate = async (gatewayId: string, tokenToCompare?: string) => {
    setValidatingId(gatewayId);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/ellohiwm-pay/gateways/${encodeURIComponent(gatewayId)}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          tokenToCompare ? { candidateToken: tokenToCompare.trim() } : {}
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        matched?: boolean;
        error?: string;
        gateway?: InternationalGatewayDTO;
      };
      if (!res.ok || !data.ok || !data.gateway) {
        setStatusBanner({
          tone: 'error',
          text:
            data.error ||
            (isEs
              ? 'La validación del token no coincidió o falló.'
              : 'Token validation did not match or failed.'),
        });
        return;
      }
      setGateways((prev) => prev.map((g) => (g.id === gatewayId ? data.gateway! : g)));
      setCandidateToken('');
      setShowCandidateToken(false);
      setVerifyTargetId(null);
      setStatusBanner({
        tone: 'success',
        text: tokenToCompare
          ? isEs
            ? `Coincidencia exacta verificada en servidor para ${data.gateway.label} (comparación segura y firma HMAC-SHA256).`
            : `Exact token match verified on server for ${data.gateway.label} (timing-safe check & HMAC-SHA256).`
          : isEs
            ? `Token revalidado y firma HMAC-SHA256 renovada para ${data.gateway.label}.`
            : `Token re-validated and HMAC-SHA256 signature refreshed for ${data.gateway.label}.`,
      });
    } catch {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'No fue posible revalidar el token en este momento.'
          : 'Unable to re-validate token right now.',
      });
    } finally {
      setValidatingId(null);
    }
  };

  const handleToggleEnabled = async (gw: InternationalGatewayDTO) => {
    const nextEnabled = !gw.enabled;
    try {
      const res = await fetch(`/api/ellohiwm-pay/gateways/${encodeURIComponent(gw.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const data = (await res.json()) as { ok?: boolean; gateway?: InternationalGatewayDTO };
      if (res.ok && data.ok && data.gateway) {
        setGateways((prev) => prev.map((item) => (item.id === gw.id ? data.gateway! : item)));
      }
    } catch {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'No se pudo actualizar el estado de la pasarela.'
          : 'Could not update gateway status.',
      });
    }
  };

  const handleDeleteGateway = async (gwId: string) => {
    setRemovingId(gwId);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/ellohiwm-pay/gateways/${encodeURIComponent(gwId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setGateways((prev) => prev.filter((item) => item.id !== gwId));
        setPendingDeleteId(null);
        setStatusBanner({
          tone: 'info',
          text: isEs
            ? 'Pasarela eliminada y token purgado de la memoria del servidor.'
            : 'Gateway removed and token purged from server memory.',
        });
      }
    } catch {
      setStatusBanner({
        tone: 'error',
        text: isEs
          ? 'Error al eliminar la pasarela.'
          : 'Failed to remove gateway.',
      });
    } finally {
      setRemovingId(null);
    }
  };

  const statusBadge = (gw: InternationalGatewayDTO) => {
    if (!gw.enabled || gw.status === 'disabled') {
      return {
        label: isEs ? 'Desactivada' : 'Disabled',
        className: 'text-[#536480] dark:text-[#98A9C4] border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-[#061A40]/5 dark:bg-white/5',
      };
    }
    if (gw.status === 'verified') {
      return {
        label: isEs ? 'Token validado' : 'Token verified',
        className: 'text-[#2E5420] dark:text-[#86C46D] border-[#487A35]/40 bg-[#487A35]/10',
      };
    }
    return {
      label: isEs ? 'Inválido' : 'Invalid',
      className: 'text-red-700 dark:text-red-400 border-red-500/40 bg-red-500/10',
    };
  };

  const tokenPreviewLength = apiToken.trim().length;
  const minLen = activeSpec?.minTokenLength || 20;

  return (
    <div className="space-y-5">
      {/* Scope & Security Notice */}
      <section className="rounded-xl p-6 surface-card space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
              {isEs
                ? 'Conectores Internacionales · Validación por Token'
                : 'International Connectors · Token Validation'}
            </p>
            <h4 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Pasarelas Internacionales Adicionales'
                : 'Additional International Payment Gateways'}
            </h4>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
              {isEs
                ? 'Conecte procesadores internacionales (PayPal, Adyen, Mercado Pago, dLocal, Checkout.com, Airwallex, Wise o API personalizada) validando el formato, prefijo, entorno y entropía del token en el servidor.'
                : 'Connect international processors (PayPal, Adyen, Mercado Pago, dLocal, Checkout.com, Airwallex, Wise, or custom API) with server-side validation of token format, prefix, environment, and entropy.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#487A35]/35 bg-[#487A35]/8 text-xs font-mono-tabular text-[#2E5420] dark:text-[#86C46D] shrink-0">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isEs
                ? `${gateways.filter((g) => g.enabled).length} activas · bóveda en servidor`
                : `${gateways.filter((g) => g.enabled).length} active · server vault`}
            </span>
          </div>
        </div>

        <div className="rounded-lg px-3.5 py-2.5 border border-[#D99A24]/35 bg-[#D99A24]/8 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isEs
              ? 'Los tokens nunca se guardan en el navegador ni se devuelven en texto plano: se validan y sellan con HMAC-SHA256 en memoria del servidor. Esta validación verifica la estructura criptográfica del token sin ejecutar cobros reales en redes externas.'
              : 'Tokens are never stored in the browser or returned in plaintext: they are validated and sealed with HMAC-SHA256 in server memory. This checks token structure and cryptographic properties without executing live external charges.'}
          </span>
        </div>
      </section>

      {statusBanner && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-xs flex items-start gap-2.5 border ${
            statusBanner.tone === 'success'
              ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
              : statusBanner.tone === 'error'
                ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                : 'border-[#06489A]/35 bg-[#06489A]/8 text-[#06489A] dark:text-[#7EC8FF]'
          }`}
        >
          {statusBanner.tone === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Connect New Gateway Form */}
      <form onSubmit={(e) => void handleConnectGateway(e)} className="rounded-xl p-6 surface-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>
              {isEs ? 'Conectar y validar nueva pasarela' : 'Connect and validate new gateway'}
            </span>
          </h5>
          <div className="flex items-center gap-1.5">
            {(['sandbox', 'live'] as const).map((env) => (
              <button
                key={env}
                type="button"
                aria-pressed={environment === env}
                onClick={() => setEnvironment(env)}
                className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-mono-tabular border cursor-pointer ${
                  environment === env
                    ? env === 'live'
                      ? 'bg-[#D99A24]/18 border-[#D99A24] text-[#8A5510] dark:text-[#FFD86A] font-semibold'
                      : 'bg-[#06489A] border-[#D99A24]/60 text-[#F7F4E8]'
                    : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#536480] dark:text-[#C9CCD0]'
                }`}
              >
                {env === 'sandbox' ? 'Sandbox / Test' : 'Live / Producción'}
              </button>
            ))}
          </div>
        </div>

        {/* Provider Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {catalog.map((spec) => {
            const active = providerId === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                aria-pressed={active}
                onClick={() => setProviderId(spec.id)}
                className={`text-left p-3 rounded-lg border cursor-pointer transition-corporate min-h-[68px] ${
                  active
                    ? 'border-[#D99A24] bg-[#06489A]/8 dark:bg-[#06489A]/25'
                    : 'border-[#061A40]/12 dark:border-[#C9CCD0]/15 hover:border-[#D99A24]/60'
                }`}
              >
                <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#06489A] dark:text-[#21A8F6] shrink-0" aria-hidden="true" />
                  <span className="truncate">{spec.name}</span>
                </p>
                <p className="text-[11px] text-[#536480] dark:text-[#98A9C4] line-clamp-1 mt-1">
                  {isEs ? spec.regionEs : spec.regionEn}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Alias / etiqueta interna (opcional)' : 'Internal alias / label (optional)'}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={80}
              placeholder={
                activeSpec
                  ? `${activeSpec.name} · ${environment === 'live' ? 'Global' : 'QA'}`
                  : 'Global Gateway'
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'ID de comercio / cuenta (opcional)' : 'Merchant / account ID (optional)'}
            </label>
            <input
              type="text"
              value={merchantId}
              onChange={(e) => setMerchantId(e.target.value)}
              maxLength={64}
              placeholder="MERCH-INTL-001"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
        </div>

        {providerId === 'custom' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Host API HTTPS público *' : 'Public HTTPS API host *'}
            </label>
            <input
              type="text"
              required
              value={apiHost}
              onChange={(e) => setApiHost(e.target.value)}
              placeholder="api.mi-pasarela-internacional.com"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
        )}

        {/* Token Input */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Token API / Bearer Secret *' : 'API Token / Bearer Secret *'}
            </label>
            <span
              className={`text-[11px] font-mono-tabular ${
                tokenPreviewLength === 0
                  ? 'text-[#536480] dark:text-[#98A9C4]'
                  : tokenPreviewLength >= minLen
                    ? 'text-[#2E5420] dark:text-[#86C46D]'
                    : 'text-[#8A5510] dark:text-[#FFD86A]'
              }`}
            >
              {tokenPreviewLength} / {minLen}+ {isEs ? 'caracteres' : 'chars'}
            </span>
          </div>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
              placeholder={
                activeSpec
                  ? isEs
                    ? activeSpec.tokenHintEs
                    : activeSpec.tokenHintEn
                  : 'Bearer token'
              }
              className="w-full min-h-[44px] pl-3 pr-11 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
            <button
              type="button"
              onClick={() => setShowToken((prev) => !prev)}
              aria-label={showToken ? (isEs ? 'Ocultar token' : 'Hide token') : isEs ? 'Mostrar token' : 'Show token'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#536480] hover:text-[#061A40] dark:text-[#98A9C4] dark:hover:text-[#F7F4E8] cursor-pointer"
            >
              {showToken ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
          {activeSpec && (
            <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
              {isEs ? activeSpec.tokenHintEs : activeSpec.tokenHintEn}
              {activeSpec.canonicalHost ? ` · Host: ${activeSpec.canonicalHost}` : ''}
            </p>
          )}
        </div>

        {/* Supported Currencies */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
            {isEs
              ? `Divisas habilitadas (${selectedCurrencies.length}/12)`
              : `Enabled currencies (${selectedCurrencies.length}/12)`}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CURRENCIES.map((code) => {
              const selected = selectedCurrencies.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleCurrency(code)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono-tabular border cursor-pointer ${
                    selected
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24]/60'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting || !activeSpec}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
          >
            {submitting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-[#FFD86A]" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? isEs
                  ? 'Validando token...'
                  : 'Validating token...'
                : isEs
                  ? 'Validar token y conectar pasarela'
                  : 'Validate token & connect gateway'}
            </span>
          </button>
        </div>
      </form>

      {/* Connected International Gateways List */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-wrap items-center justify-between gap-2">
          <h5 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs ? 'Pasarelas conectadas y verificadas' : 'Connected & verified gateways'}
          </h5>
          <button
            type="button"
            onClick={() => void loadGateways()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Actualizar' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#536480] dark:text-[#98A9C4]">
            {isEs ? 'Cargando pasarelas...' : 'Loading gateways...'}
          </div>
        ) : gateways.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <p className="text-sm font-medium text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Aún no hay pasarelas internacionales adicionales conectadas.'
                : 'No additional international gateways connected yet.'}
            </p>
            <p className="text-xs text-[#536480] dark:text-[#98A9C4]">
              {isEs
                ? 'Seleccione un proveedor arriba e ingrese su token API para validarlo y registrarlo en el servidor.'
                : 'Select a provider above and enter its API token to validate and register it on the server.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
            {gateways.map((gw) => {
              const badge = statusBadge(gw);
              const isVerifyingMatch = verifyTargetId === gw.id;
              return (
                <div key={gw.id} className="px-6 py-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                          {gw.label}
                        </p>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-md border border-[#061A40]/12 dark:border-[#C9CCD0]/18 text-[11px] font-mono-tabular uppercase text-[#536480] dark:text-[#C9CCD0]">
                          {gw.environment}
                        </span>
                      </div>
                      <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] break-all">
                        {gw.providerName} · {gw.apiHost} · Token: {gw.tokenMasked} · SHA-256: {gw.tokenFingerprint}
                      </p>
                      <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                        {isEs ? 'Divisas:' : 'Currencies:'} {gw.currencies.join(', ')}
                        {gw.merchantId ? ` · ID: ${gw.merchantId}` : ''} · {isEs ? 'Entropía:' : 'Entropy:'}{' '}
                        {gw.validationChecks.entropyBits} bits · HMAC: {gw.verificationSignature}...
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={validatingId === gw.id}
                        onClick={() => void handleRevalidate(gw.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md border border-[#06489A]/35 text-xs font-medium text-[#06489A] dark:text-[#7EC8FF] hover:bg-[#06489A]/8 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${validatingId === gw.id ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isEs ? 'Revalidar' : 'Re-validate'}</span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={isVerifyingMatch}
                        onClick={() => {
                          setVerifyTargetId(isVerifyingMatch ? null : gw.id);
                          setCandidateToken('');
                          setShowCandidateToken(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md border border-[#D99A24]/45 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] hover:bg-[#D99A24]/10 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEs ? 'Verificar coincidencia' : 'Verify match'}</span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={gw.enabled}
                        onClick={() => void handleToggleEnabled(gw)}
                        className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium border cursor-pointer ${
                          gw.enabled
                            ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                            : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#536480] dark:text-[#C9CCD0]'
                        }`}
                      >
                        {gw.enabled ? 'ON' : 'OFF'}
                      </button>

                      {pendingDeleteId === gw.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={removingId === gw.id}
                            onClick={() => void handleDeleteGateway(gw.id)}
                            className="px-2.5 py-1.5 min-h-[38px] rounded-md bg-red-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            {isEs ? 'Confirmar' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2.5 py-1.5 min-h-[38px] rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-xs text-[#536480] dark:text-[#C9CCD0] cursor-pointer"
                          >
                            {isEs ? 'Cancelar' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(gw.id)}
                          aria-label={`${isEs ? 'Eliminar' : 'Remove'} ${gw.label}`}
                          className="p-2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-red-500/25 text-red-700 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isVerifyingMatch && (
                    <div className="rounded-lg p-3.5 border border-[#D99A24]/35 bg-[#D99A24]/6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <div className="relative flex-1">
                        <input
                          type={showCandidateToken ? 'text' : 'password'}
                          value={candidateToken}
                          onChange={(e) => setCandidateToken(e.target.value)}
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={
                            isEs
                              ? 'Pegue el token para comprobar coincidencia exacta en servidor...'
                              : 'Paste token to check exact server match...'
                          }
                          className="w-full min-h-[40px] pl-3 pr-10 py-1.5 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCandidateToken((prev) => !prev)}
                          aria-label={showCandidateToken ? (isEs ? 'Ocultar' : 'Hide') : isEs ? 'Mostrar' : 'Show'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[#536480] dark:text-[#98A9C4] cursor-pointer"
                        >
                          {showCandidateToken ? (
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={!candidateToken.trim() || validatingId === gw.id}
                        onClick={() => void handleRevalidate(gw.id, candidateToken)}
                        className="px-4 py-2 min-h-[40px] rounded-md bg-[#06489A] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {isEs ? 'Comprobar token' : 'Check token'}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                    <span>
                      {isEs ? 'Longitud:' : 'Length:'}{' '}
                      <strong className={gw.validationChecks.lengthOk ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-red-600'}>
                        {gw.validationChecks.lengthOk ? 'OK' : 'FAIL'}
                      </strong>
                    </span>
                    <span>
                      {isEs ? 'Formato:' : 'Charset:'}{' '}
                      <strong className={gw.validationChecks.charsetOk ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-red-600'}>
                        {gw.validationChecks.charsetOk ? 'OK' : 'FAIL'}
                      </strong>
                    </span>
                    <span>
                      {isEs ? 'Prefijo:' : 'Prefix:'}{' '}
                      <strong className={gw.validationChecks.prefixOk ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-red-600'}>
                        {gw.validationChecks.prefixOk ? 'OK' : 'FAIL'}
                      </strong>
                    </span>
                    <span>
                      {isEs ? 'Entorno:' : 'Env:'}{' '}
                      <strong className={gw.validationChecks.environmentMatch ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-red-600'}>
                        {gw.validationChecks.environmentMatch ? 'OK' : 'FAIL'}
                      </strong>
                    </span>
                    <span>
                      {isEs ? 'Firma:' : 'Signature:'}{' '}
                      <strong className={gw.signatureVerified ? 'text-[#2E5420] dark:text-[#86C46D]' : 'text-red-600'}>
                        {gw.signatureVerified ? 'HMAC-SHA256' : 'FAIL'}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
