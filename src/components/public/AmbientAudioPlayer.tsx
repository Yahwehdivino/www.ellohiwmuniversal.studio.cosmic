import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { HarmonicAudioEngine } from '../../utils/harmonicAudioEngine';
import {
  KAI_COSMIC_AUDIO_STARTED_EVENT,
  PORTAL_AMBIENT_AUDIO_STARTED_EVENT,
} from '../../utils/kaiCosmicAudioEngine';
import { useApp } from '../../context/AppContext';

const STORAGE_MUTED_KEY = 'ellohiwm_soundscape_muted';
const DEFAULT_VOLUME = 0.48;

interface SoundscapeSnapshot {
  muted: boolean;
  playing: boolean;
}

const listeners = new Set<(state: SoundscapeSnapshot) => void>();

let engineInstance: HarmonicAudioEngine | null = null;
let mountCount = 0;
let isMutedState = false;
let isPlayingState = false;
let startInFlight = false;
let unlockBound = false;

function readStoredMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredMuted(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_MUTED_KEY, value ? 'true' : 'false');
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

function notify(): void {
  const snapshot: SoundscapeSnapshot = {
    muted: isMutedState,
    playing: isPlayingState,
  };
  listeners.forEach((listener) => listener(snapshot));
}

function getEngine(): HarmonicAudioEngine {
  if (!engineInstance) {
    engineInstance = new HarmonicAudioEngine();
    engineInstance.setVolume(DEFAULT_VOLUME);
  }
  return engineInstance;
}

function unbindUnlockListeners(): void {
  if (!unlockBound || typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleFirstInteraction, true);
  window.removeEventListener('keydown', handleFirstInteraction, true);
  unlockBound = false;
}

function bindUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined' || isMutedState) return;
  window.addEventListener('pointerdown', handleFirstInteraction, true);
  window.addEventListener('keydown', handleFirstInteraction, true);
  unlockBound = true;
}

function handleFirstInteraction(event: Event): void {
  if (isMutedState || isPlayingState) {
    unbindUnlockListeners();
    return;
  }
  const target = event.target as HTMLElement | null;
  if (target && target.closest('[data-soundscape-toggle="true"]')) {
    return;
  }
  void attemptStartUnifiedMix();
}

async function attemptStartUnifiedMix(): Promise<void> {
  if (isMutedState || startInFlight) return;
  startInFlight = true;
  try {
    const engine = getEngine();
    engine.setMuted(false);
    engine.setVolume(DEFAULT_VOLUME);
    const started = await engine.startUnifiedMix();
    if (started && !isMutedState) {
      isPlayingState = true;
      unbindUnlockListeners();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(PORTAL_AMBIENT_AUDIO_STARTED_EVENT));
      }
      notify();
    } else if (!isMutedState) {
      isPlayingState = engine.getIsPlaying();
      if (!isPlayingState) {
        bindUnlockListeners();
      }
      notify();
    }
  } finally {
    startInFlight = false;
  }
}

export async function toggleUnifiedSoundscape(): Promise<void> {
  const nextMuted = !isMutedState;
  isMutedState = nextMuted;
  writeStoredMuted(nextMuted);

  const engine = getEngine();
  if (nextMuted) {
    unbindUnlockListeners();
    engine.setMuted(true);
    engine.pause();
    isPlayingState = false;
    notify();
    return;
  }

  engine.setMuted(false);
  notify();
  await attemptStartUnifiedMix();
}

function handleExternalCosmicAudioStart(): void {
  if (!engineInstance) return;
  engineInstance.pause();
  isPlayingState = false;
  unbindUnlockListeners();
  notify();
}

interface AmbientAudioPlayerProps {
  active?: boolean;
}

/**
 * Headless unified background soundscape controller.
 * Blends all nature layers and the ambient astral track persistently
 * with zero floating panels or overlays.
 */
export const AmbientAudioPlayer: React.FC<AmbientAudioPlayerProps> = ({
  active = true,
}) => {
  useEffect(() => {
    if (!active) {
      if (engineInstance) {
        engineInstance.pause();
        isPlayingState = false;
        notify();
      }
      unbindUnlockListeners();
      return;
    }

    mountCount += 1;
    if (mountCount === 1) {
      isMutedState = readStoredMuted();
      const engine = getEngine();
      engine.setMuted(isMutedState);
      window.addEventListener(
        KAI_COSMIC_AUDIO_STARTED_EVENT,
        handleExternalCosmicAudioStart
      );
      if (!isMutedState) {
        void attemptStartUnifiedMix();
      }
      notify();
    }

    return () => {
      mountCount = Math.max(0, mountCount - 1);
      if (mountCount === 0) {
        unbindUnlockListeners();
        window.removeEventListener(
          KAI_COSMIC_AUDIO_STARTED_EVENT,
          handleExternalCosmicAudioStart
        );
        if (engineInstance) {
          engineInstance.dispose();
          engineInstance = null;
        }
        isPlayingState = false;
        notify();
      }
    };
  }, [active]);

  return null;
};

interface SoundscapeHeaderButtonProps {
  variant?: 'icon' | 'pill';
  className?: string;
}

export const SoundscapeHeaderButton: React.FC<SoundscapeHeaderButtonProps> = ({
  variant = 'icon',
  className = '',
}) => {
  const { language } = useApp();
  const [snapshot, setSnapshot] = useState<SoundscapeSnapshot>(() => ({
    muted: isMutedState,
    playing: isPlayingState,
  }));

  useEffect(() => {
    setSnapshot({ muted: isMutedState, playing: isPlayingState });
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  const isAudioOn = !snapshot.muted;
  const label =
    language === 'es'
      ? isAudioOn
        ? 'Silenciar ambiente'
        : 'Activar ambiente'
      : isAudioOn
      ? 'Mute ambient audio'
      : 'Unmute ambient audio';

  const shortLabel =
    language === 'es'
      ? isAudioOn
        ? 'Sonido ON'
        : 'Sonido OFF'
      : isAudioOn
      ? 'Sound ON'
      : 'Sound OFF';

  if (variant === 'pill') {
    return (
      <button
        type="button"
        data-soundscape-toggle="true"
        onClick={() => void toggleUnifiedSoundscape()}
        aria-label={label}
        aria-pressed={isAudioOn}
        title={label}
        className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border text-xs font-medium transition-corporate cursor-pointer ${
          isAudioOn
            ? 'border-[#D99A24]/60 bg-[#06489A]/15 dark:bg-[#06489A]/50 text-[#061A40] dark:text-[#FFD86A]'
            : 'border-[#061A40]/15 dark:border-[#C9CCD0]/20 text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
        } ${className}`}
      >
        {isAudioOn ? (
          <Volume2 className="w-4 h-4 shrink-0 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
        ) : (
          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>{shortLabel}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-soundscape-toggle="true"
      onClick={() => void toggleUnifiedSoundscape()}
      aria-label={label}
      aria-pressed={isAudioOn}
      title={label}
      className={`hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-corporate shrink-0 cursor-pointer ${
        isAudioOn
          ? 'border-[#D99A24]/55 bg-[#06489A]/12 dark:bg-[#06489A]/45 text-[#8A5510] dark:text-[#FFD86A] hover:border-[#D99A24]'
          : 'border-[#061A40]/20 dark:border-[#D99A24]/40 bg-[#EFECE0] dark:bg-[#0A2352] text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]'
      } ${className}`}
    >
      {isAudioOn ? (
        <Volume2 className="w-4 h-4" aria-hidden="true" />
      ) : (
        <VolumeX className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
};
