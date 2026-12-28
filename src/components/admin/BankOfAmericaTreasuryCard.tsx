import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Landmark, ShieldCheck } from 'lucide-react';
import { CORPORATE_BOA_TREASURY } from '../../config/unifiedPlatformData';
import { useApp } from '../../context/AppContext';

interface BankOfAmericaTreasuryCardProps {
  compact?: boolean;
}

export function BankOfAmericaTreasuryCard({ compact = false }: BankOfAmericaTreasuryCardProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const [revealAccount, setRevealAccount] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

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

  const fullInstructions = [
    `Bank: ${CORPORATE_BOA_TREASURY.institutionName}`,
    `Account Holder: ${CORPORATE_BOA_TREASURY.holderName}`,
    `Account Number: ${CORPORATE_BOA_TREASURY.accountNumber}`,
    `ACH / Electronic Routing: ${CORPORATE_BOA_TREASURY.routingNumberAch}`,
    `Wire / Cable Routing: ${CORPORATE_BOA_TREASURY.routingNumberWire}`,
    `Account Type: Checking (USD)`,
  ].join('\n');

  const maskedAccount = `••••••••${CORPORATE_BOA_TREASURY.last4}`;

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
              {isEs
                ? 'Titular registrado:'
                : 'Registered holder:'}{' '}
              <span className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                {CORPORATE_BOA_TREASURY.holderName}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                ? isEs ? 'Datos copiados' : 'Details copied'
                : isEs ? 'Copiar instrucciones' : 'Copy instructions'}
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

      <p className="text-[11px] text-[#536480] dark:text-[#C9CCD0] flex items-start gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-[#2E5420] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isEs
            ? 'Datos bancarios registrados para liquidación ACH y transferencias por cable (Wire) en el panel privado de tesorería. No establece conexión API en vivo ni consulta saldos externos reales de Bank of America.'
            : 'Bank details registered for ACH settlement and Wire transfers inside the private treasury console. Does not establish a live Bank of America API feed or fetch external account balances.'}
        </span>
      </p>
    </section>
  );
}
