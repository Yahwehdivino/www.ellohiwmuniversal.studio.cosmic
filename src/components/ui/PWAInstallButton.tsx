import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#D99A24]/50 bg-[#06489A] text-[#F7F4E8] font-medium hover:bg-[#053A7D] transition-corporate cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{isEs ? 'Instalar App' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/25 bg-white/80 dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] font-medium hover:border-[#D99A24] transition-corporate cursor-pointer whitespace-nowrap ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
          <span>{isEs ? 'Instalar en iOS' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#061A40] border border-[#D99A24]/40 p-6 space-y-4 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {isEs ? 'Instalar ELLOHIWM Essence App' : 'Install ELLOHIWM Essence App'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={isEs ? 'Cerrar' : 'Close'}
                  className="p-1 rounded-md hover:bg-[#061A40]/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] space-y-2 list-decimal list-inside">
                <li>
                  {isEs
                    ? 'Pulsa el botón Compartir en la barra de Safari.'
                    : 'Tap the Share button in the Safari toolbar.'}
                </li>
                <li>
                  {isEs
                    ? 'Desplázate y elige "Añadir a pantalla de inicio".'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
                <li>
                  {isEs
                    ? 'Confirma para abrir la app en modo independiente.'
                    : 'Confirm to launch the app in standalone mode.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium cursor-pointer"
              >
                {isEs ? 'Entendido' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const { language } = useApp();
  const isEs = language === 'es';
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg border border-[#D99A24]/60 bg-[#061A40] text-[#FFD86A] px-3 py-1.5 text-xs font-medium shadow-lg">
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      <span>
        {isEs
          ? 'Modo sin conexión — usando caché local'
          : 'Offline mode — using cached app shell'}
      </span>
    </div>
  );
}
