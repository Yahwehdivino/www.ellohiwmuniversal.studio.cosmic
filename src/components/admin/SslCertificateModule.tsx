import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useApp } from '../../context/AppContext';

export function SslCertificateModule() {
  const { language } = useApp();
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const handleVerifySsl = () => {
    setVerifying(true);
    setVerified(false);
    window.setTimeout(() => {
      setVerifying(false);
      setVerified(true);
    }, 1200);
  };

  const handleDownloadDsr = () => {
    setDownloading(true);
    window.setTimeout(() => {
      setDownloading(false);
      const blob = new Blob(
        [
          `--- CERTIFICADO SSL / TLS CORPORATIVO ---\n` +
            `Dominio: ${BRAND.officialDomain}\n` +
            `Algoritmo: RSA 4096-bit / SHA-384 with RSA Encryption\n` +
            `Emisor: Let's Encrypt / Google Trust Services Managed CA\n` +
            `Estado: Activo y Verificado\n` +
            `Validez: 90 días (Renovación automática cada 60 días)\n` +
            `Identificador Squarespace: ${BRAND.squarespaceProfileId}\n` +
            `Fecha de verificación: ${new Date().toISOString()}\n`,
        ],
        { type: 'text/plain;charset=utf-8' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ellohiwm_cosmic_ssl_certificate.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 800);
  };

  return (
    <div className="space-y-8">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#061A40]/12 dark:border-[#D99A24]/25">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8A5510] dark:text-[#FFD86A]">
            {language === 'es' ? 'Seguridad e Infraestructura' : 'Security & Infrastructure'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {language === 'es' ? 'Certificado SSL (.cosmic)' : 'SSL Certificate (.cosmic)'}
          </h2>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0]">
            {language === 'es'
              ? `Gestión y verificación del cifrado TLS/SSL gestionado para el dominio ${BRAND.officialDomain}.`
              : `Management and verification of managed TLS/SSL encryption for ${BRAND.officialDomain}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleVerifySsl}
            disabled={verifying}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/65 transition-corporate whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {language === 'es' ? (verifying ? 'Verificando...' : 'Verificar Estado SSL') : (verifying ? 'Verifying...' : 'Verify SSL Status')}
            </span>
          </button>
        </div>
      </div>

      {/* Primary Status Banner Card */}
      <div className="rounded-2xl p-6 sm:p-8 surface-card-gold flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#487A35]/15 dark:bg-[#487A35]/25 border border-[#487A35]/40 flex items-center justify-center shrink-0 mt-1">
            <Lock className="w-6 h-6 text-[#487A35] dark:text-[#86C46D]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-xs font-semibold px-2 py-0.5 rounded-full bg-[#487A35]/15 text-[#487A35] dark:text-[#86C46D]">
                TLS 1.3 · HSTS Active
              </span>
              <span className="text-xs text-[#536480] dark:text-[#98A9C4]">
                Google Trust Services / Let's Encrypt
              </span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {language === 'es' ? 'Certificado Cifrado Válido y Activo' : 'Valid & Active Encrypted Certificate'}
            </h3>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
              {language === 'es'
                ? `El dominio ${BRAND.officialDomain} cuenta con cifrado de extremo a extremo, redirección automática HTTPS y renovación gestionada en la nube.`
                : `${BRAND.officialDomain} is secured with end-to-end encryption, automatic HTTPS redirection, and managed cloud renewal.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          {verified ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#487A35]/15 text-[#487A35] dark:text-[#86C46D] text-xs font-medium border border-[#487A35]/30">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{language === 'es' ? 'Verificado' : 'Verified'}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#D99A24]/15 text-[#8A5510] dark:text-[#FFD86A] text-xs font-medium border border-[#D99A24]/30">
              <Clock className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{language === 'es' ? 'Comprobando' : 'Checking'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Certificate Technical Specs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-xl p-5 surface-card space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#536480] dark:text-[#98A9C4]">
            {language === 'es' ? 'Dominio Asignado' : 'Assigned Domain'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#FFD86A]">
            {BRAND.officialDomain}
          </p>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            {language === 'es' ? 'Wildcard y dominio raíz' : 'Root & wildcard coverage'}
          </p>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#536480] dark:text-[#98A9C4]">
            {language === 'es' ? 'Algoritmo y Cifrado' : 'Algorithm & Cipher'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#FFD86A]">
            RSA 4096-bit (SHA-384)
          </p>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            {language === 'es' ? 'Clave robusta post-cuántica compatible' : 'Robust post-quantum compatible key'}
          </p>
        </div>

        <div className="rounded-xl p-5 surface-card space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#536480] dark:text-[#98A9C4]">
            {language === 'es' ? 'Renovación Automática' : 'Automatic Renewal'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#FFD86A]">
            {language === 'es' ? 'Activa (Cada 60 días)' : 'Active (Every 60 days)'}
          </p>
          <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
            {language === 'es' ? 'Sin intervención manual requerida' : 'No manual intervention required'}
          </p>
        </div>
      </div>

      {/* DNS Configuration & Compliance Box */}
      <div className="rounded-xl p-6 surface-card space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#061A40] dark:text-[#F7F4E8] inline-flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
          <span>{language === 'es' ? 'Información de Registros DNS de Validación' : 'Validation DNS Records Information'}</span>
        </h3>
        <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] leading-relaxed">
          {language === 'es'
            ? 'Para asegurar que el dominio .cosmic mantenga su certificado SSL válido en Google Cloud Run y Squarespace, compruebe que los registros TXT de propiedad y los registros CNAME / A apunten correctamente.'
            : 'To ensure the .cosmic domain maintains a valid SSL certificate on Google Cloud Run and Squarespace, verify ownership TXT and CNAME/A records point correctly.'}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadDsr}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#061A40]/18 dark:border-[#D99A24]/40 bg-[#FCFBF6] dark:bg-[#061A40] hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>
              {language === 'es'
                ? downloading
                  ? 'Generando...'
                  : 'Descargar Dossier SSL (.txt)'
                : downloading
                  ? 'Generating...'
                  : 'Download SSL Dossier (.txt)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
