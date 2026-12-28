import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import {
  CORPORATE_BOA_TREASURY,
  EllohiwmInvoice,
  EllohiwmTransaction,
  UnifiedWebhookEvent,
} from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useUnifiedPlatform } from '../../hooks/useUnifiedPlatform';
import { BrandLogo } from '../ui/BrandLogo';

interface CheckoutOffer {
  id: string;
  slug: string;
  productId: string;
  productName: string;
  divisionCode: string;
  amountUsd: number;
  currency: 'USD' | 'EUR';
  interval: 'one_time' | 'month' | 'year';
  linkedUrl?: string;
  checkoutUrl: string;
}

interface CheckoutReceipt {
  id: string;
  signature: string;
  verified: boolean;
  issuedAt: string;
  issuedBy: string;
  invoiceNumber: string;
  transactionId: string;
  amountUsd: number;
  currency: 'USD' | 'EUR';
}

export function IndependentCheckoutPage() {
  const { language, checkoutSlug, setView } = useApp();
  const { isAuthenticated } = useAuth();
  const { state, updateState } = useUnifiedPlatform();
  const isEs = language === 'es';

  const slug = checkoutSlug || 'wondera-ai-create';
  const [offer, setOffer] = useState<CheckoutOffer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [payerName, setPayerName] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [methodBrand, setMethodBrand] = useState<'Visa' | 'Mastercard' | 'Amex' | 'ACH'>('Visa');
  const [revealBankAcct, setRevealBankAcct] = useState(false);
  const [copiedBankKey, setCopiedBankKey] = useState<string | null>(null);

  const copyBankDetail = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be restricted
    }
    setCopiedBankKey(key);
    window.setTimeout(() => {
      setCopiedBankKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };
  const [methodLast4, setMethodLast4] = useState('4242');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);

  useEffect(() => {
    let active = true;
    const loadOffer = async () => {
      setLoading(true);
      setError(null);
      try {
        const localLink = state.paymentLinks.find((l) => l.slug.toLowerCase() === slug.toLowerCase());
        const query = localLink
          ? `?amount=${encodeURIComponent(localLink.amountUsd)}&currency=${encodeURIComponent(localLink.currency)}&div=${encodeURIComponent(localLink.divisionCode)}&name=${encodeURIComponent(localLink.productName)}`
          : window.location.search;
        const res = await fetch(`/api/ellohiwm-pay/checkout/${encodeURIComponent(slug)}${query}`);
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          checkout?: CheckoutOffer;
        };
        if (!active) return;
        if (res.ok && data.ok && data.checkout) {
          setOffer(data.checkout);
        } else if (localLink) {
          setOffer({
            id: localLink.id,
            slug: localLink.slug,
            productId: localLink.productId,
            productName: localLink.productName,
            divisionCode: localLink.divisionCode,
            amountUsd: localLink.amountUsd,
            currency: localLink.currency,
            interval: localLink.interval,
            linkedUrl: localLink.linkedUrl,
            checkoutUrl: `https://${BRAND.officialDomain}/pay/${encodeURIComponent(localLink.slug)}`,
          });
        } else {
          setError(data.error || (isEs ? 'Enlace de pago no encontrado.' : 'Payment link not found.'));
        }
      } catch {
        if (active) {
          setError(isEs ? 'No se pudo cargar la sesión de pago independiente.' : 'Could not load independent checkout session.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadOffer();
    return () => {
      active = false;
    };
  }, [slug, isEs, state.paymentLinks]);

  const handleCompletePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offer) return;
    if (!payerName.trim() || !payerEmail.includes('@')) {
      setError(
        isEs
          ? 'Ingrese su nombre completo y un correo electrónico válido.'
          : 'Enter your full name and a valid email address.'
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/ellohiwm-pay/checkout/${encodeURIComponent(offer.slug)}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payerName: payerName.trim(),
          payerEmail: payerEmail.trim().toLowerCase(),
          methodBrand,
          methodLast4: methodLast4.replace(/\D/g, '').slice(-4) || '4242',
          amountUsd: offer.amountUsd,
          currency: offer.currency,
          divisionCode: offer.divisionCode,
          productName: offer.productName,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        transaction?: EllohiwmTransaction;
        invoice?: EllohiwmInvoice;
        receipt?: { id: string; signature: string; verified: boolean; issuedAt: string; issuedBy: string };
        webhookEvent?: UnifiedWebhookEvent;
      };
      if (!res.ok || !data.ok || !data.transaction || !data.invoice || !data.receipt) {
        setError(data.error || (isEs ? 'No se pudo completar el cobro.' : 'Could not complete payment.'));
        return;
      }

      updateState((prev) => ({
        ...prev,
        transactions: [data.transaction!, ...prev.transactions],
        invoices: [data.invoice!, ...prev.invoices],
        webhookEvents: data.webhookEvent ? [data.webhookEvent, ...prev.webhookEvents] : prev.webhookEvents,
      }));

      setReceipt({
        id: data.receipt.id,
        signature: data.receipt.signature,
        verified: data.receipt.verified,
        issuedAt: data.receipt.issuedAt,
        issuedBy: data.receipt.issuedBy,
        invoiceNumber: data.invoice.number,
        transactionId: data.transaction.id,
        amountUsd: data.transaction.amountUsd,
        currency: data.transaction.currency,
      });
    } catch {
      setError(isEs ? 'Error de conexión con el motor propio de pagos.' : 'Connection error with independent payment engine.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#061A40] text-[#F7F4E8] flex flex-col">
      <header className="border-b border-[#D99A24]/30 bg-[#041330]/95 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <BrandLogo variant="compact" className="[&_span]:text-[#F7F4E8]" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#FFD86A]">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{BRAND.officialDomain}/pay/{slug}</span>
          </span>
          <button
            type="button"
            onClick={() => setView(isAuthenticated ? 'admin' : 'public')}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-white/15 hover:border-[#D99A24] text-xs font-medium text-[#F7F4E8] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAuthenticated ? (isEs ? 'Volver al Sistema' : 'Back to System') : isEs ? 'Ir al Sitio Web' : 'Go to Website'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl space-y-6">
          {loading ? (
            <div className="rounded-2xl p-8 bg-[#0A2352]/80 border border-[#D99A24]/30 text-center text-sm text-[#C9CCD0]">
              {isEs ? 'Cargando pasarela independiente de la compañía...' : 'Loading independent company checkout...'}
            </div>
          ) : error && !offer ? (
            <div className="rounded-2xl p-8 bg-[#0A2352]/80 border border-red-400/40 space-y-4 text-center">
              <p className="text-sm text-red-300">{error}</p>
              <button
                type="button"
                onClick={() => setView('public')}
                className="px-4 py-2.5 rounded-lg bg-[#06489A] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
              >
                {isEs ? 'Volver al portal oficial' : 'Return to official portal'}
              </button>
            </div>
          ) : receipt ? (
            <section className="rounded-2xl p-6 sm:p-8 bg-[#0A2352]/90 border border-[#D99A24]/55 space-y-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-7 h-7 text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#FFD86A]">
                    {isEs ? 'Pago Independiente Confirmado · Sin Intermediarios' : 'Independent Payment Confirmed · Direct Engine'}
                  </p>
                  <h1 className="font-display text-2xl font-semibold text-[#F7F4E8]">
                    {isEs ? 'Recibo Criptográfico Emitido' : 'Cryptographic Receipt Issued'}
                  </h1>
                </div>
              </div>

              <dl className="divide-y divide-white/10 text-xs rounded-xl bg-[#041330]/80 border border-white/10">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <dt className="text-[#98A9C4]">{isEs ? 'Monto liquidado' : 'Settled amount'}</dt>
                  <dd className="font-mono-tabular text-sm font-semibold text-[#86C46D]">
                    ${receipt.amountUsd.toLocaleString('en-US')} {receipt.currency}
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <dt className="text-[#98A9C4]">{isEs ? 'Factura emitida' : 'Issued invoice'}</dt>
                  <dd className="font-mono-tabular font-semibold text-[#FFD86A]">{receipt.invoiceNumber}</dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <dt className="text-[#98A9C4]">{isEs ? 'Recibo / Transacción' : 'Receipt / Transaction'}</dt>
                  <dd className="font-mono-tabular text-[#F7F4E8]">
                    {receipt.id} · {receipt.transactionId}
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <dt className="text-[#98A9C4]">{isEs ? 'Dominio emisor' : 'Issuing domain'}</dt>
                  <dd className="font-mono-tabular text-[#F7F4E8]">{receipt.issuedBy}</dd>
                </div>
                <div className="px-4 py-3 space-y-1">
                  <dt className="text-[#98A9C4]">HMAC-SHA256</dt>
                  <dd className="font-mono-tabular text-[11px] text-[#C9CCD0] break-all">
                    {receipt.signature}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3">
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => setView('admin')}
                    className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                  >
                    {isEs ? 'Ver en Administración del Sistema' : 'View in System Administration'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView('public')}
                  className="px-5 py-2.5 min-h-[44px] rounded-lg border border-white/20 hover:border-[#D99A24] text-xs font-medium cursor-pointer"
                >
                  {isEs ? 'Ir a la Página Web Corporativa' : 'Go to Corporate Website'}
                </button>
              </div>
            </section>
          ) : (
            offer && (
              <section className="rounded-2xl overflow-hidden bg-[#0A2352]/90 border border-[#D99A24]/45 shadow-2xl">
                <div className="p-6 sm:p-8 border-b border-white/10 bg-[#041330]/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#FFD86A]">
                      {BRAND.shortName} · {offer.divisionCode} · {BRAND.officialDomain}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#86C46D]">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Motor Propio 100% Independiente' : '100% Independent Native Engine'}</span>
                    </span>
                  </div>
                  <h1 className="font-display text-2xl font-semibold text-[#F7F4E8]">
                    {offer.productName}
                  </h1>
                  <p className="font-mono-tabular text-3xl font-semibold text-[#FFD86A]">
                    ${offer.amountUsd.toLocaleString('en-US')}{' '}
                    <span className="text-sm font-normal text-[#C9CCD0]">
                      {offer.currency} ·{' '}
                      {offer.interval === 'month'
                        ? isEs ? 'Mensual' : 'Monthly'
                        : offer.interval === 'year'
                        ? isEs ? 'Anual' : 'Annual'
                        : isEs ? 'Pago único' : 'One-time'}
                    </span>
                  </p>
                  {offer.linkedUrl && (
                    <a
                      href={offer.linkedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[#21A8F6] hover:underline pt-1"
                    >
                      <span>{offer.linkedUrl}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <form onSubmit={(e) => void handleCompletePayment(e)} className="p-6 sm:p-8 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#C9CCD0]">
                        {isEs ? 'Nombre completo o empresa' : 'Full name or company'}
                      </label>
                      <input
                        type="text"
                        required
                        value={payerName}
                        onChange={(e) => setPayerName(e.target.value)}
                        placeholder={isEs ? 'Ej. Dirección General' : 'e.g. Executive Office'}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#041330] text-sm text-[#F7F4E8]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#C9CCD0]">
                        {isEs ? 'Correo para factura y recibo' : 'Email for invoice & receipt'}
                      </label>
                      <input
                        type="email"
                        required
                        value={payerEmail}
                        onChange={(e) => setPayerEmail(e.target.value)}
                        placeholder="cliente@empresa.cosmic"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#041330] text-sm text-[#F7F4E8]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#C9CCD0]">
                        {isEs ? 'Método de liquidación propio' : 'Direct settlement method'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['Visa', 'Mastercard', 'Amex', 'ACH'] as const).map((brand) => (
                          <button
                            key={brand}
                            type="button"
                            aria-pressed={methodBrand === brand}
                            onClick={() => setMethodBrand(brand)}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                              methodBrand === brand
                                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]'
                                : 'border-white/15 text-[#C9CCD0] hover:border-[#D99A24]/60'
                            }`}
                          >
                            {brand === 'ACH' ? (
                              <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{brand}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#C9CCD0]">
                        {isEs ? 'Últimos 4 dígitos de referencia' : 'Reference last 4 digits'}
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={methodLast4}
                        onChange={(e) => setMethodLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#041330] text-sm font-mono-tabular text-[#F7F4E8]"
                      />
                      <p className="text-[11px] text-[#98A9C4]">
                        {isEs
                          ? 'Verificado por Radar y firmado con HMAC-SHA256 en el servidor de la compañía.'
                          : 'Verified by Radar and signed with HMAC-SHA256 on the company server.'}
                      </p>
                    </div>
                  </div>

                  {methodBrand === 'ACH' && (
                    <div className="rounded-xl p-4 border border-[#D99A24]/45 bg-[#041330]/90 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Landmark className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                          <span className="text-xs font-semibold text-[#F7F4E8]">
                            {isEs
                              ? 'Cuenta para depósito / transferencia (Bank of America)'
                              : 'Receiving bank account (Bank of America)'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRevealBankAcct((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FFD86A] hover:underline cursor-pointer"
                        >
                          {revealBankAcct ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{revealBankAcct ? (isEs ? 'Ocultar' : 'Mask') : isEs ? 'Mostrar cuenta' : 'Reveal'}</span>
                        </button>
                      </div>

                      <p className="text-[11px] text-[#C9CCD0]">
                        {isEs ? 'Beneficiario:' : 'Beneficiary:'}{' '}
                        <strong className="text-[#F7F4E8]">{CORPORATE_BOA_TREASURY.holderName}</strong>
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="rounded-lg p-2.5 border border-white/10 bg-[#061A40]/70 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block text-[10px] text-[#98A9C4]">
                              {isEs ? 'Cuenta' : 'Account'}
                            </span>
                            <span className="font-mono-tabular font-semibold text-[#F7F4E8] block truncate">
                              {revealBankAcct
                                ? CORPORATE_BOA_TREASURY.accountNumber
                                : CORPORATE_BOA_TREASURY.accountNumberMasked}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyBankDetail('acct', CORPORATE_BOA_TREASURY.accountNumber)}
                            aria-label={isEs ? 'Copiar cuenta' : 'Copy account'}
                            className="p-1.5 rounded border border-white/15 text-[#FFD86A] cursor-pointer shrink-0"
                          >
                            {copiedBankKey === 'acct' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>

                        <div className="rounded-lg p-2.5 border border-white/10 bg-[#061A40]/70 flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[10px] text-[#98A9C4]">
                              {isEs ? 'Ruta ACH' : 'ACH Routing'}
                            </span>
                            <span className="font-mono-tabular font-semibold text-[#F7F4E8]">
                              {CORPORATE_BOA_TREASURY.routingNumberAch}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyBankDetail('ach', CORPORATE_BOA_TREASURY.routingNumberAch)}
                            aria-label={isEs ? 'Copiar ruta ACH' : 'Copy ACH routing'}
                            className="p-1.5 rounded border border-white/15 text-[#FFD86A] cursor-pointer shrink-0"
                          >
                            {copiedBankKey === 'ach' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>

                        <div className="rounded-lg p-2.5 border border-white/10 bg-[#061A40]/70 flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[10px] text-[#98A9C4]">
                              {isEs ? 'Cable / Wire' : 'Wire Routing'}
                            </span>
                            <span className="font-mono-tabular font-semibold text-[#F7F4E8]">
                              {CORPORATE_BOA_TREASURY.routingNumberWire}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyBankDetail('wire', CORPORATE_BOA_TREASURY.routingNumberWire)}
                            aria-label={isEs ? 'Copiar ruta Wire' : 'Copy wire routing'}
                            className="p-1.5 rounded border border-white/15 text-[#FFD86A] cursor-pointer shrink-0"
                          >
                            {copiedBankKey === 'wire' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#98A9C4]">
                        {isEs
                          ? 'Realice la transferencia desde su banco y luego confirme abajo para registrar el comprobante. No realiza un débito bancario automático.'
                          : 'Send the transfer from your bank and then confirm below to record your receipt. Does not execute an automatic bank debit.'}
                      </p>
                    </div>
                  )}

                  {error && (
                    <p className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-lg px-3.5 py-2.5">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] rounded-xl bg-[#06489A] hover:bg-[#0874D5] disabled:opacity-50 text-sm font-semibold text-[#F7F4E8] border border-[#D99A24]/70 cursor-pointer transition-corporate"
                  >
                    {submitting
                      ? isEs ? 'Procesando en servidor propio...' : 'Processing on company server...'
                      : isEs
                      ? `Confirmar pago de $${offer.amountUsd.toLocaleString('en-US')} ${offer.currency}`
                      : `Confirm $${offer.amountUsd.toLocaleString('en-US')} ${offer.currency} payment`}
                  </button>
                </form>
              </section>
            )
          )}
        </div>
      </main>
    </div>
  );
}
