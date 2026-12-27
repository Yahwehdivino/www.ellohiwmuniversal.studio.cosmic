import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';

export function ThemeTransitionOverlay() {
  const { theme } = useApp();
  const [animating, setAnimating] = useState(false);
  const [displayTheme, setDisplayTheme] = useState(theme);
  const prevThemeRef = useRef(theme);

  useEffect(() => {
    if (prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    setDisplayTheme(theme);
    setAnimating(true);

    const timer = window.setTimeout(() => {
      setAnimating(false);
    }, 880);

    return () => window.clearTimeout(timer);
  }, [theme]);

  if (!animating) return null;

  const bgGradient =
    displayTheme === 'kai'
      ? 'from-[#022018] via-[#052F24] to-[#011410]'
      : displayTheme === 'dark'
        ? 'from-[#041330] via-[#061A40] to-[#020b1c]'
        : 'from-[#F7F4E8] via-[#FCFBF6] to-[#EFECE0]';

  const badgeText =
    displayTheme === 'kai'
      ? 'KAI Jade Sanctuary'
      : displayTheme === 'dark'
        ? 'Deep Obsidian Dark'
        : 'Diamond Light Mode';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
    >
      <div
        className={`absolute inset-0 bg-gradient-to-br ${bgGradient} theme-overlay-reveal`}
      />
      <div className="relative z-10 px-6 py-3 rounded-xl bg-[#04122d]/88 dark:bg-[#022018]/92 border border-[#D99A24]/60 backdrop-blur-md shadow-2xl theme-overlay-badge text-center">
        <p className="font-display text-xs font-semibold tracking-[0.2em] uppercase text-[#FFD86A]">
          {badgeText}
        </p>
      </div>
    </div>
  );
}
