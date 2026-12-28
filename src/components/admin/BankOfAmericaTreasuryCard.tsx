import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { CORPORATE_BOA_TREASURY } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';

export type BoaPaymentMethodId =
  | 'ach'
  | 'wire_domestic'
  | 'wire_swift'
  | 'zelle'
  | 'business_check';

interface BoaMethodConfig {
  enabledMethods: BoaPaymentMethodId[];
  defaultMethod: BoaPaymentMethodId;
  zelleAlias: string;
}

const BOA_METHODS_STORAGE_KEY = 'ellohiwmcorporation_boa_methods_v1';

const DEFAULT_BOA_METHOD_CONFIG: BoaMethodConfig = {
  enabledMethods: ['ach', 'wire_domestic', 'wire_swift', 'zelle', 'business_check'],
  defaultMethod: 'ach',
  zelleAlias: CORPORATE_BOA_TREASURY.holderEmail,
};

function loadBoaMethodConfig(): BoaMethodConfig {
  try {
    const raw = localStorage.getItem(BOA_METHODS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOA_METHOD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<BoaMethodConfig>;
    const validIds: BoaPaymentMethodId[] = [
      'ach',
      'wire_domestic',
      'wire_swift',
      'zelle',
      'business_check',
    ];
    const enabledMethods = Array.isArray(parsed.enabledMethods)
      ? parsed.enabledMethods.filter((id): id is BoaPaymentMethodId => validIds.includes(id))
      : DEFAULT_BOA_METHOD_CONFIG.enabledMethods;
    const defaultMethod =
      parsed.defaultMethod && validIds.includes(parsed.defaultMethod)
        ? parsed.defaultMethod
        : enabledMethods[0] || 'ach';
    return {
      enabledMethods: enabledMethods.length > 0 ? enabledMethods : ['ach'],
      defaultMethod,
      zelleAlias:
        typeof parsed.zelleAlias === 'string' && parsed.zelleAlias.trim()
          ? parsed.zelleAlias.trim()
          : CORPORATE_BOA_TREASURY.holderEmail,
    };
  } catch {
    return DEFAULT_BOA_METHOD_CONFIG;
  }
}

interface BankOfAmericaTreasuryCardProps {
  compact?: boolean;
}

const METHOD_META: {
  id: BoaPaymentMethodId;
  labelEs: string;
  labelEn: string;
  timingEs: string;
  timingEn: string;
  icon: typeof Landmark;
}[] = [
  {
    id: 'ach',
    labelEs: 'ACH / Depósito directo',
    labelEn: 'ACH / Direct Deposit',
    timingEs: '1–3 días hábiles',
    timingEn: '1–3 business days',
    icon: ArrowLeftRight,
  },
  {
    id: 'wire_domestic',
    labelEs: 'Wire / Cable doméstico',
    labelEn: 'Domestic Wire / Cable',
    timingEs: 'Mismo día hábil',
    timingEn: 'Same business day',
    icon: Building2,
  },
  {
    id: 'wire_swift',
    labelEs: 'Wire internacional (SWIFT)',
    labelEn: 'International Wire (SWIFT)',
    timingEs: '1–4 días hábiles',
    timingEn: '1–4 business days',
    icon: Globe,
  },
  {
    id: 'zelle',
    labelEs: 'Zelle® Empresas',
    labelEn: 'Zelle® for Business',
    timingEs: 'Minutos (EE. UU.)',
    timingEn: 'Minutes (US)',
    icon: Zap,
  },
  {
    id: 'business_check',
    labelEs: 'Cheque / Ventanilla',
    labelEn: 'Business Check / Branch',
    timingEs: 'Depósito físico',
    timingEn: 'Branch deposit',
    icon: FileText,
  },
];

export function BankOfAmericaTreasuryCard({ compact = false }: BankOfAmericaTreasuryCardProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const [revealAccount, setRevealAccount] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean;
    messageEs: string;
    messageEn: string;
  } | null>(null);
  const [config, setConfig] = useState<BoaMethodConfig>(() => loadBoaMethodConfig());
  const [selectedMethod, setSelectedMethod] = useState<BoaPaymentMethodId>(
    () => loadBoaMethodConfig().defaultMethod
  );

  const isValidAbaRouting = (rtn: string): boolean => {
    if (!/^\d{9}$/.test(rtn)) return false;
    const d = rtn.split('').map(Number);
    const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
    return sum % 10 === 0;
  };

  const handleVerifySync = async () => {
    setVerifying(true);
    setVerifyResult(null);
    const achOk = isValidAbaRouting(CORPORATE_BOA_TREASURY.routingNumberAch);
    const wireOk = isValidAbaRouting(CORPORATE_BOA_TREASURY.routingNumberWire);
    try {
      const res = await fetch('/api/fc/accounts');
      const data = (await res.json()) as {
        ok?: boolean;
        data?: {
          id: string;
          last4: string;
          routingNumberAch?: string;
          routingNumberWire?: string;
          status: string;
        }[];
      };
      const match = data.data?.find((a) => a.id === CORPORATE_BOA_TREASURY.id);
      const serverSynced = Boolean(
        res.ok &&
          data.ok &&
          match &&
          match.status === 'active' &&
          match.last4 === CORPORATE_BOA_TREASURY.last4 &&
          match.routingNumberAch === CORPORATE_BOA_TREASURY.routingNumberAch &&
          match.routingNumberWire === CORPORATE_BOA_TREASURY.routingNumberWire
      );
      if (serverSynced && achOk && wireOk) {
        setVerifyResult({
          ok: true,
          messageEs: `Sincronización verificada: servidor activo (fca_ell_boa_5969), cuenta •••• ${CORPORATE_BOA_TREASURY.last4}, ACH ${CORPORATE_BOA_TREASURY.routingNumberAch} y Cable ${CORPORATE_BOA_TREASURY.routingNumberWire} con checksum ABA válido.`,
          messageEn: `Sync verified: active on server (fca_ell_boa_5969), account •••• ${CORPORATE_BOA_TREASURY.last4}, ACH ${CORPORATE_BOA_TREASURY.routingNumberAch} and Wire ${CORPORATE_BOA_TREASURY.routingNumberWire} passed ABA checksum.`,
        });
      } else {
        setVerifyResult({
          ok: false,
          messageEs: `Validación incompleta: servidor=${serverSynced ? 'OK' : 'no coincide'}, ACH=${achOk ? 'OK' : 'inválida'}, Cable=${wireOk ? 'OK' : 'inválida'}.`,
          messageEn: `Incomplete verification: server=${serverSynced ? 'OK' : 'mismatch'}, ACH=${achOk ? 'OK' : 'invalid'}, Wire=${wireOk ? 'OK' : 'invalid'}.`,
        });
      }
    } catch {
      setVerifyResult({
        ok: false,
        messageEs: 'No se pudo consultar /api/fc/accounts para verificar la sincronización.',
        messageEn: 'Could not reach /api/fc/accounts to verify treasury sync.',
      });
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(BOA_METHODS_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
    setCopiedField(key);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const toggleEnabled = (id: BoaPaymentMethodId) => {
    setConfig((prev) => {
      const exists = prev.enabledMethods.includes(id);
      if (exists && prev.enabledMethods.length === 1) return prev;
      const nextEnabled = exists
        ? prev.enabledMethods.filter((m) => m !== id)
        : [...prev.enabledMethods, id];
      const nextDefault = nextEnabled.includes(prev.defaultMethod)
        ? prev.defaultMethod
        : nextEnabled[0];
      return {
        ...prev,
        enabledMethods: nextEnabled,
        defaultMethod: nextDefault,
      };
    });
  };

  const setDefault = (id: BoaPaymentMethodId) => {
    setConfig((prev) => ({
      ...prev,
      enabledMethods: prev.enabledMethods.includes(id)
        ? prev.enabledMethods
        : [...prev.enabledMethods, id],
      defaultMethod: id,
    }));
  };

  const methodInstructions = useMemo(() => {
    const accountLine = revealAccount
      ? CORPORATE_BOA_TREASURY.accountNumber
      : `••••••••${CORPORATE_BOA_TREASURY.last4}`;

    switch (selectedMethod) {
      case 'ach':
        return {
          titleEs: 'Instrucciones ACH / Depósito directo',
          titleEn: 'ACH / Direct Deposit Instructions',
          displayText: `Bank of America · ${isEs ? 'Cuenta' : 'Account'}: ${accountLine} · ${isEs ? 'Ruta ACH' : 'ACH Routing'}: ${CORPORATE_BOA_TREASURY.routingNumberAch} · USD Checking`,
          copyText: [
            `Method: ACH / Direct Deposit (USD Checking)`,
            `Bank: ${CORPORATE_BOA_TREASURY.institutionName}`,
            `Beneficiary: ${CORPORATE_BOA_TREASURY.holderName}`,
            `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
            `ACH Routing Number: ${CORPORATE_BOA_TREASURY.routingNumberAch}`,
          ].join('\n'),
        };
      case 'wire_domestic':
        return {
          titleEs: 'Instrucciones Wire / Cable Doméstico (EE. UU.)',
          titleEn: 'Domestic Wire / Cable Instructions (US)',
          displayText: `Bank of America · ${isEs ? 'Cuenta' : 'Account'}: ${accountLine} · ${isEs ? 'Ruta Wire' : 'Wire Routing'}: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
          copyText: [
            `Method: Domestic Wire / Cable Transfer (USD)`,
            `Bank: ${CORPORATE_BOA_TREASURY.institutionName}`,
            `Beneficiary: ${CORPORATE_BOA_TREASURY.holderName}`,
            `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
            `Wire / Cable Routing Number: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
          ].join('\n'),
        };
      case 'wire_swift':
        return {
          titleEs: 'Instrucciones Wire Internacional (SWIFT)',
          titleEn: 'International Wire Instructions (SWIFT)',
          displayText: `Bank of America N.A. · SWIFT USD: BOFAUS3N · ${isEs ? 'Cuenta' : 'Account'}: ${accountLine} · Wire: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
          copyText: [
            `Method: International Wire Transfer (SWIFT)`,
            `Bank: Bank of America, N.A.`,
            `SWIFT Code (USD): BOFAUS3N`,
            `Beneficiary: ${CORPORATE_BOA_TREASURY.holderName}`,
            `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
            `ABA Wire Routing: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
          ].join('\n'),
        };
      case 'zelle':
        return {
          titleEs: 'Recepción por Zelle® para Empresas',
          titleEn: 'Zelle® for Business Receiving Details',
          displayText: `${isEs ? 'Alias / Correo' : 'Enrolled Alias / Email'}: ${config.zelleAlias} · ${CORPORATE_BOA_TREASURY.holderName}`,
          copyText: [
            `Method: Zelle for Business (Bank of America)`,
            `Beneficiary: ${CORPORATE_BOA_TREASURY.holderName}`,
            `Zelle Email/Alias: ${config.zelleAlias}`,
            `Destination Account: Bank of America Checking •••• ${CORPORATE_BOA_TREASURY.last4}`,
          ].join('\n'),
        };
      case 'business_check':
        return {
          titleEs: 'Cheque Corporativo o Depósito en Ventanilla',
          titleEn: 'Business Check or Branch Deposit',
          displayText: `${isEs ? 'Páguese a' : 'Payable to'}: ${CORPORATE_BOA_TREASURY.holderName} · Bank of America · ${isEs ? 'Cuenta' : 'Account'}: ${accountLine}`,
          copyText: [
            `Method: Business Check / Branch Deposit`,
            `Payable To: ${CORPORATE_BOA_TREASURY.holderName}`,
            `Bank: ${CORPORATE_BOA_TREASURY.institutionName}`,
            `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
            `ACH Routing: ${CORPORATE_BOA_TREASURY.routingNumberAch}`,
          ].join('\n'),
        };
    }
  }, [selectedMethod, revealAccount, isEs, config.zelleAlias]);

  const fullInstructions = [
    `Bank: ${CORPORATE_BOA_TREASURY.institutionName}`,
    `Account Holder: ${CORPORATE_BOA_TREASURY.holderName}`,
    `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
    `ACH / Electronic Routing: ${CORPORATE_BOA_TREASURY.routingNumberAch}`,
    `Wire / Cable Routing: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
    `SWIFT (USD Reference): BOFAUS3N`,
    `Zelle Alias: ${config.zelleAlias}`,
    `Account Type: Checking (USD)`,
  ].join('\n');

  const maskedAccount = `••••••••${CORPORATE_BOA_TREASURY.last4}`;
  const isSelectedEnabled = config.enabledMethods.includes(selectedMethod);
  const isSelectedDefault = config.defaultMethod === selectedMethod;

  return (
    <section
      className={`rounded-xl surface-card-gold ${compact ? 'p-5' : 'p-6'} space-y-4`}
      aria-label={
        isEs
          ? 'Cuenta bancaria corporativa Bank of America'
          : 'Corporate Bank of America treasury account'
      }
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#06489A] border border-[#D99A24]/60 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-[#FFD86A]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
              {isEs ? 'Cuenta de Tesorería Principal · USD' : 'Primary Treasury Account · USD'}
            </p>
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {CORPORATE_BOA_TREASURY.institutionName} — {CORPORATE_BOA_TREASURY.displayName}
            </h4>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Titular registrado:' : 'Registered holder:'}{' '}
              <span className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                {CORPORATE_BOA_TREASURY.holderName}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleVerifySync()}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[#487A35]/45 bg-[#487A35]/10 hover:bg-[#487A35]/18 text-xs font-medium text-[#2E5420] dark:text-[#86C46D] cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {verifying
                ? isEs ? 'Verificando...' : 'Verifying...'
                : isEs ? 'Verificar sync' : 'Verify sync'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setRevealAccount((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap"
          >
            {revealAccount ? (
              <EyeOff className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            )}
            <span>
              {revealAccount
                ? isEs ? 'Ocultar cuenta' : 'Mask account'
                : isEs ? 'Mostrar cuenta' : 'Reveal account'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void copyValue('all', fullInstructions)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap"
          >
            {copiedField === 'all' ? (
              <Check className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
            )}
            <span>
              {copiedField === 'all'
                ? isEs ? 'Todo copiado' : 'All copied'
                : isEs ? 'Copiar todo' : 'Copy all'}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Account Number */}
        <div className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/75 dark:bg-[#041330]/75 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-medium text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Número de cuenta' : 'Account number'}
            </p>
            <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
              {revealAccount ? CORPORATE_BOA_TREASURY.accountNumber : maskedAccount}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyValue('account', CORPORATE_BOA_TREASURY.accountNumber)}
            aria-label={isEs ? 'Copiar número de cuenta' : 'Copy account number'}
            className="w-8 h-8 rounded-md border border-[#061A40]/15 dark:border-white/15 inline-flex items-center justify-center text-[#06489A] dark:text-[#FFD86A] hover:border-[#D99A24] cursor-pointer shrink-0"
          >
            {copiedField === 'account' ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* ACH Routing */}
        <div className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/75 dark:bg-[#041330]/75 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-medium text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Ruta ACH / Depósito directo' : 'ACH / Direct Deposit Routing'}
            </p>
            <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {CORPORATE_BOA_TREASURY.routingNumberAch}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyValue('ach', CORPORATE_BOA_TREASURY.routingNumberAch)}
            aria-label={isEs ? 'Copiar número de ruta ACH' : 'Copy ACH routing number'}
            className="w-8 h-8 rounded-md border border-[#061A40]/15 dark:border-white/15 inline-flex items-center justify-center text-[#06489A] dark:text-[#FFD86A] hover:border-[#D99A24] cursor-pointer shrink-0"
          >
            {copiedField === 'ach' ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Wire / Cable Routing */}
        <div className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/75 dark:bg-[#041330]/75 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-medium text-[#536480] dark:text-[#98A9C4]">
              {isEs ? 'Ruta Cable / Wire' : 'Wire / Cable Routing'}
            </p>
            <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {CORPORATE_BOA_TREASURY.routingNumberWire}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyValue('wire', CORPORATE_BOA_TREASURY.routingNumberWire)}
            aria-label={isEs ? 'Copiar número de ruta Wire' : 'Copy wire routing number'}
            className="w-8 h-8 rounded-md border border-[#061A40]/15 dark:border-white/15 inline-flex items-center justify-center text-[#06489A] dark:text-[#FFD86A] hover:border-[#D99A24] cursor-pointer shrink-0"
          >
            {copiedField === 'wire' ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Additional Bank of America Payment Methods Selector */}
      <div className="pt-3 border-t border-[#061A40]/12 dark:border-white/12 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Métodos de pago adicionales con Bank of America'
              : 'Additional Bank of America payment methods'}
          </p>
          <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
            {config.enabledMethods.length}/{METHOD_META.length}{' '}
            {isEs ? 'habilitados' : 'enabled'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {METHOD_META.map((m) => {
            const Icon = m.icon;
            const isSelected = selectedMethod === m.id;
            const isEnabled = config.enabledMethods.includes(m.id);
            const isDef = config.defaultMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedMethod(m.id)}
                className={`text-left rounded-lg p-2.5 border transition-corporate cursor-pointer space-y-1 ${
                  isSelected
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]'
                    : isEnabled
                    ? 'bg-white/75 dark:bg-[#041330]/75 text-[#061A40] dark:text-[#F7F4E8] border-[#061A40]/15 dark:border-white/15 hover:border-[#D99A24]/70'
                    : 'bg-white/35 dark:bg-[#041330]/35 text-[#536480] dark:text-[#98A9C4] border-[#061A40]/10 dark:border-white/10 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-[#FFD86A]' : 'text-[#06489A] dark:text-[#FFD86A]'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[10px] font-mono-tabular ${
                      isSelected
                        ? 'text-[#FFD86A]'
                        : isDef
                        ? 'text-[#8A5510] dark:text-[#FFD86A]'
                        : isEnabled
                        ? 'text-[#2E5420] dark:text-[#86C46D]'
                        : 'text-[#536480] dark:text-[#98A9C4]'
                    }`}
                  >
                    {isDef
                      ? isEs ? 'Principal' : 'Primary'
                      : isEnabled
                      ? isEs ? 'Activo' : 'On'
                      : isEs ? 'Off' : 'Off'}
                  </span>
                </div>
                <p className="text-[11px] font-semibold leading-tight">
                  {isEs ? m.labelEs : m.labelEn}
                </p>
                <p
                  className={`text-[10px] ${
                    isSelected ? 'text-[#D4E1F5]' : 'text-[#536480] dark:text-[#98A9C4]'
                  }`}
                >
                  {isEs ? m.timingEs : m.timingEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected Method Detail Panel */}
        <div className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/80 dark:bg-[#041330]/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#061A40] dark:text-[#FFD86A]">
              {isEs ? methodInstructions.titleEs : methodInstructions.titleEn}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={isSelectedEnabled}
                onClick={() => toggleEnabled(selectedMethod)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  isSelectedEnabled
                    ? 'border-[#487A35]/45 bg-[#487A35]/12 text-[#2E5420] dark:text-[#86C46D]'
                    : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#98A9C4]'
                }`}
              >
                {isSelectedEnabled
                  ? isEs ? 'Habilitado' : 'Enabled'
                  : isEs ? 'Deshabilitado' : 'Disabled'}
              </button>
              {!isSelectedDefault && (
                <button
                  type="button"
                  onClick={() => setDefault(selectedMethod)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[#D99A24]/60 text-[#8A5510] dark:text-[#FFD86A] cursor-pointer"
                >
                  {isEs ? 'Usar como principal' : 'Set as primary'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void copyValue(`method-${selectedMethod}`, methodInstructions.copyText)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#06489A] text-[#F7F4E8] text-[11px] font-semibold cursor-pointer"
              >
                {copiedField === `method-${selectedMethod}` ? (
                  <Check className="w-3 h-3 text-[#FFD86A]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3 text-[#FFD86A]" aria-hidden="true" />
                )}
                <span>{isEs ? 'Copiar método' : 'Copy method'}</span>
              </button>
            </div>
          </div>

          <p className="font-mono-tabular text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0]">
            {methodInstructions.displayText}
          </p>

          {selectedMethod === 'zelle' && (
            <label className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 text-[11px] text-[#536480] dark:text-[#98A9C4]">
              <span className="shrink-0 font-medium">
                {isEs ? 'Correo o teléfono inscrito en Zelle®:' : 'Enrolled Zelle® email or phone:'}
              </span>
              <input
                type="text"
                value={config.zelleAlias}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, zelleAlias: e.target.value }))
                }
                placeholder="direccion@ellohiwmuniversal.cosmic"
                className="flex-1 max-w-xs px-2.5 py-1.5 rounded-md border border-[#061A40]/15 dark:border-white/15 bg-white dark:bg-[#061A40] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              />
            </label>
          )}
        </div>
      </div>

      {verifyResult && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-lg px-3.5 py-2.5 border text-xs flex items-start gap-2 ${
            verifyResult.ok
              ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
          }`}
        >
          {verifyResult.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{isEs ? verifyResult.messageEs : verifyResult.messageEn}</span>
        </div>
      )}

      <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0] flex items-start gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Configuración de instrucciones de cobro manual vinculadas a Bank of America. El código SWIFT BOFAUS3N es la referencia estándar para transferencias en USD. No establece conexión API en vivo ni consulta saldos reales.'
            : 'Manual payment instruction configuration linked to Bank of America. SWIFT code BOFAUS3N is the standard USD reference. Does not establish a live bank API feed or query real external balances.'}
        </span>
      </p>
    </section>
  );
}
