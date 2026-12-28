import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Globe } from 'lucide-react';
import { BRAND } from '../../config/brand';
import {
  GEOMETRIC_FIGURES_3D,
  getGeometricFigureById,
  getVisualModeById,
  type GeometricFigureId,
  type PolyhedronMesh,
  type Vec3,
  type VisualModeId,
} from '../../config/kaiGeometry3D';
import { useApp } from '../../context/AppContext';
import type { ThemeMode } from '../../types';
import starrySkyBg from '../../assets/images/presentation_starry_sky_1798076514862.jpg';

interface AmbientPointParticle {
  ux: number;
  uy: number;
  uz: number;
  sphereRadius: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  hue: 'diamond' | 'gold' | 'jade' | 'sapphire';
  offsetX: number;
  offsetY: number;
}

interface AuraOrbParticle {
  ringIndex: number;
  angle: number;
  speed: number;
  size: number;
  hue: 'gold' | 'jade' | 'diamond';
}

interface CursorSparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: 'gold' | 'jade' | 'diamond' | 'sapphire';
  swirl: number;
}

interface AuraPulseWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  hue: 'gold' | 'jade' | 'sapphire';
}

const PHI = 1.61803398875;
const MAX_CURSOR_PARTICLES = 170;
const MAX_PULSE_WAVES = 10;

// Axial 3D tilt presets for each of the 5 golden-ratio gyroscopic orbital rings
const RING_3D_INCLINATIONS: { tiltX: number; tiltZ: number }[] = [
  { tiltX: 0.42, tiltZ: 0.18 },
  { tiltX: -0.68, tiltZ: 0.46 },
  { tiltX: 0.94, tiltZ: -0.32 },
  { tiltX: -0.48, tiltZ: -0.74 },
  { tiltX: 0.72, tiltZ: 0.58 },
];

// Normalized directional key light vector for 3D crystalline facet shading
const LIGHT_LEN = Math.hypot(-0.42, -0.58, -0.7);
const KEY_LIGHT: Vec3 = [-0.42 / LIGHT_LEN, -0.58 / LIGHT_LEN, -0.7 / LIGHT_LEN];

function rotateVec3(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  let [x, y, z] = v;

  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;
  y = y1;
  z = z1;

  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = x * cosY + z * sinY;
  const z2 = -x * sinY + z * cosY;
  x = x2;
  z = z2;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x * cosZ - y * sinZ;
  const y3 = x * sinZ + y * cosZ;

  return [x3, y3, z];
}

function createAmbientField(count: number): AmbientPointParticle[] {
  const hues: AmbientPointParticle['hue'][] = ['diamond', 'diamond', 'gold', 'jade', 'sapphire'];
  return Array.from({ length: count }, (_, idx) => {
    // Fibonacci sphere distribution for smooth 3D volumetric depth
    const u = ((idx + 0.5) / count) * 2 - 1;
    const phi = idx * PHI * Math.PI * 2;
    const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
    return {
      ux: Math.cos(phi) * rHoriz,
      uy: u,
      uz: Math.sin(phi) * rHoriz,
      sphereRadius: 0.54 + Math.random() * 0.54,
      radius: 0.55 + Math.random() * 1.65,
      alpha: 0.25 + Math.random() * 0.65,
      twinkleSpeed: 0.45 + Math.random() * 1.4,
      twinklePhase: (idx * PHI) % (Math.PI * 2),
      hue: hues[idx % hues.length],
      offsetX: 0,
      offsetY: 0,
    };
  });
}

function createAuraOrbs(): AuraOrbParticle[] {
  const hues: AuraOrbParticle['hue'][] = ['gold', 'jade', 'diamond'];
  const orbs: AuraOrbParticle[] = [];
  for (let ring = 0; ring < 5; ring++) {
    const count = 3 + ring * 2;
    for (let i = 0; i < count; i++) {
      orbs.push({
        ringIndex: ring,
        angle: (Math.PI * 2 * i) / count + ring * 0.45,
        speed: (ring % 2 === 0 ? 1 : -1) * (0.12 + (4 - ring) * 0.045),
        size: 1.85 + (ring === 0 ? 1.1 : 0.45),
        hue: hues[(ring + i) % hues.length],
      });
    }
  }
  return orbs;
}

const ROTATING_CODE_GLYPHS = '01ΩΦΔΨΣΛ#✦ABCDEFGHJKLMNPQRSTUVWXYZ';

function RotatingCodeText({
  text,
  cycleKey,
  enabled,
  preserveGradient = false,
  className = '',
}: {
  text: string;
  cycleKey: number;
  enabled: boolean;
  preserveGradient?: boolean;
  className?: string;
}) {
  const [renderedChars, setRenderedChars] = useState<
    { char: string; spinning: boolean }[]
  >(() => text.split('').map((char) => ({ char, spinning: false })));

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!enabled || prefersReducedMotion) {
      setRenderedChars(text.split('').map((char) => ({ char, spinning: false })));
      return;
    }

    const chars = text.split('');
    const total = Math.max(1, chars.length);
    const totalDurationMs = Math.min(1100, Math.max(580, total * 22));
    const startTime = performance.now();
    let rafId = 0;
    let lastStep = -1;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / totalDurationMs);
      const step = Math.floor(elapsed / 38);

      if (step !== lastStep || progress >= 1) {
        lastStep = step;
        const resolvedCount = Math.floor(progress * total);
        const waveWidth = Math.max(3, Math.ceil(total * 0.16));

        const next = chars.map((targetChar, idx) => {
          if (targetChar === ' ') {
            return { char: ' ', spinning: false };
          }
          if (idx < resolvedCount || progress >= 1) {
            return { char: targetChar, spinning: false };
          }
          if (idx < resolvedCount + waveWidth) {
            const glyphIndex =
              (idx * 7 + step * 5 + cycleKey * 13) % ROTATING_CODE_GLYPHS.length;
            return { char: ROTATING_CODE_GLYPHS[glyphIndex], spinning: true };
          }
          const glyphIndex =
            (idx * 11 + step * 3 + cycleKey * 17) % ROTATING_CODE_GLYPHS.length;
          return { char: ROTATING_CODE_GLYPHS[glyphIndex], spinning: false };
        });

        setRenderedChars(next);
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [text, cycleKey, enabled]);

  if (!enabled) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">
        {renderedChars.map((item, idx) =>
          item.char === ' ' ? (
            <span key={idx}> </span>
          ) : (
            <span
              key={idx}
              className={`kai-code-char ${
                item.spinning
                  ? 'kai-code-char-spinning font-mono-tabular'
                  : preserveGradient
                    ? 'text-gold-gradient'
                    : ''
              }`}
            >
              {item.char}
            </span>
          )
        )}
      </span>
    </span>
  );
}

export function KaiPresentationPage() {
  const { language, setLanguage, theme, setTheme, setView } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [figureId, setFigureId] = useState<GeometricFigureId>('octahedron-pyramids');
  const [displayLang, setDisplayLang] = useState<'es' | 'en'>(language);
  const [codeCycleKey, setCodeCycleKey] = useState(0);
  const [starryBgFailed, setStarryBgFailed] = useState(false);

  const visualModeRef = useRef<VisualModeId>('harmony');
  const figureIdRef = useRef<GeometricFigureId>(figureId);
  const rotationSpeedRef = useRef<number>(1.0);
  const themeRef = useRef<ThemeMode>(theme);
  const figureFadeRef = useRef<number>(1);
  const triggerResonanceRef = useRef<(() => void) | null>(null);
  const redrawReducedRef = useRef<(() => void) | null>(null);

  const pointerRef = useRef({
    nx: 0,
    ny: 0,
    targetNx: 0,
    targetNy: 0,
    px: -9999,
    py: -9999,
    smoothPx: -9999,
    smoothPy: -9999,
    active: false,
    speed: 0,
    dragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    dragYaw: 0,
    dragPitch: 0,
    targetDragYaw: 0,
    targetDragPitch: 0,
  });

  // Sync manual language change & auto-rotate ES <-> EN with rotating code effect
  useEffect(() => {
    setDisplayLang(language);
    setCodeCycleKey((k) => k + 1);
  }, [language]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDisplayLang((prev) => (prev === 'es' ? 'en' : 'es'));
      setCodeCycleKey((k) => k + 1);
    }, 4200);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    figureIdRef.current = figureId;
    figureFadeRef.current = 0.08;
    triggerResonanceRef.current?.();
    redrawReducedRef.current?.();
  }, [figureId]);

  // Automatically cycle across the octahedron & pyramid 3D structures smoothly in the background
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const structureCycle: GeometricFigureId[] = [
      'octahedron-pyramids',
      'merkaba',
      'octahedron',
    ];
    if (prefersReducedMotion || structureCycle.length <= 1) return;

    const timer = window.setInterval(() => {
      setFigureId((prev) => {
        const currentIdx = structureCycle.indexOf(prev);
        const nextIdx = (currentIdx + 1) % structureCycle.length;
        return structureCycle[nextIdx];
      });
    }, 6800);

    return () => window.clearInterval(timer);
  }, []);

  // Keep presentation anchored to the green (kai) / blue (dark) cosmic pair and auto-alternate smoothly
  useEffect(() => {
    if (theme !== 'kai' && theme !== 'dark') {
      setTheme('kai');
    }
  }, [theme, setTheme]);

  useEffect(() => {
    themeRef.current = theme;
    triggerResonanceRef.current?.();
    redrawReducedRef.current?.();
  }, [theme]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      setTheme(themeRef.current === 'kai' ? 'dark' : 'kai');
    }, 9000);

    return () => window.clearInterval(timer);
  }, [setTheme]);

  // Interactive HTML5 Canvas: Permanent Rotating 3D Geometric Structure, Gyroscopic Rings & Particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fieldPoints = createAmbientField(170);
    const orbs = createAuraOrbs();
    const sparks: CursorSparkParticle[] = [];
    const pulses: AuraPulseWave[] = [];
    const sparkHues: CursorSparkParticle['hue'][] = ['gold', 'jade', 'diamond', 'sapphire'];

    const smoothParams = {
      orbitSpeed: 1.0,
      userSpeed: rotationSpeedRef.current,
      auraIntensity: 1.08,
      nebulaIntensity: 1.02,
      starfieldIntensity: 0.92,
      energyFlux: 1.0,
    };

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let sparkSeed = 0;
    let orbitalPhase = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      }
    };

    const spawnSparks = (
      x: number,
      y: number,
      count: number,
      speedScale: number,
      burst = false
    ) => {
      if (prefersReducedMotion) return;
      const mode = visualModeRef.current;
      for (let i = 0; i < count; i++) {
        if (sparks.length >= MAX_CURSOR_PARTICLES) {
          sparks.shift();
        }
        sparkSeed += 1;
        const angle = burst
          ? (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35
          : Math.random() * Math.PI * 2;
        const velocity = (burst ? 1.15 : 0.32) + Math.random() * speedScale;
        const hue: CursorSparkParticle['hue'] =
          mode === 'aurea'
            ? sparkSeed % 3 === 0
              ? 'diamond'
              : 'gold'
            : mode === 'cosmos'
              ? sparkSeed % 3 === 0
                ? 'sapphire'
                : 'jade'
              : mode === 'flux'
                ? sparkSeed % 2 === 0
                  ? 'jade'
                  : 'gold'
                : sparkHues[sparkSeed % sparkHues.length];

        sparks.push({
          x: x + (Math.random() - 0.5) * (burst ? 10 : 14),
          y: y + (Math.random() - 0.5) * (burst ? 10 : 14),
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity - (burst ? 0 : 0.18),
          life: 0,
          maxLife: (burst ? 0.9 : 0.68) + Math.random() * 0.65,
          size: (burst ? 1.9 : 1.2) + Math.random() * 2.1,
          hue,
          swirl: (Math.random() - 0.5) * (mode === 'flux' ? 3.2 : 2.2),
        });
      }
    };

    const spawnPulse = (
      x: number,
      y: number,
      maxRadius = 210,
      forcedHue?: AuraPulseWave['hue']
    ) => {
      if (prefersReducedMotion) return;
      if (pulses.length >= MAX_PULSE_WAVES) {
        pulses.shift();
      }
      const mode = visualModeRef.current;
      const hue: AuraPulseWave['hue'] =
        forcedHue ??
        (mode === 'cosmos'
          ? 'sapphire'
          : mode === 'aurea'
            ? 'gold'
            : pulses.length % 2 === 0
              ? 'gold'
              : 'jade');
      pulses.push({
        x,
        y,
        radius: 12,
        maxRadius,
        alpha: 0.72,
        hue,
      });
    };

    triggerResonanceRef.current = () => {
      if (prefersReducedMotion) return;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const minDim = Math.min(width, height);
      const activePreset = getGeometricFigureById(figureIdRef.current);
      spawnPulse(cx, cy, minDim * 0.44, activePreset.accentHue);
      spawnSparks(cx, cy, 16, 2.0, true);
    };

    let lastMoveX = 0;
    let lastMoveY = 0;
    let hasPrevMove = false;

    const onPointerMove = (e: PointerEvent) => {
      const x = e.clientX;
      const y = e.clientY;
      const dx = hasPrevMove ? x - lastMoveX : 0;
      const dy = hasPrevMove ? y - lastMoveY : 0;
      const moveDist = Math.hypot(dx, dy);
      hasPrevMove = true;
      lastMoveX = x;
      lastMoveY = y;

      const p = pointerRef.current;
      p.targetNx = (x / Math.max(width, 1) - 0.5) * 2;
      p.targetNy = (y / Math.max(height, 1) - 0.5) * 2;
      p.px = x;
      p.py = y;
      if (!p.active) {
        p.smoothPx = x;
        p.smoothPy = y;
      }
      p.active = true;
      p.speed = Math.min(3.4, p.speed * 0.65 + moveDist * 0.045);

      // Drag-to-orbit camera control for the 3D rotating geometric structure
      if (p.dragging) {
        p.targetDragYaw += dx * 0.0055;
        p.targetDragPitch = Math.max(-0.95, Math.min(0.95, p.targetDragPitch + dy * 0.0045));
        if (Math.hypot(x - p.dragStartX, y - p.dragStartY) > 6) {
          p.dragMoved = true;
        }
      }

      if (moveDist > 3) {
        const fluxBoost = visualModeRef.current === 'flux' ? 1.5 : 1;
        const emitCount = Math.min(6, Math.max(1, Math.floor((moveDist / 10) * fluxBoost)));
        spawnSparks(x, y, emitCount, Math.min(1.8, 0.45 + moveDist * 0.022), false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('header, footer, button, input, label, [role="listbox"]')) return;

      const x = e.clientX;
      const y = e.clientY;
      const p = pointerRef.current;
      p.px = x;
      p.py = y;
      p.active = true;
      p.dragging = true;
      p.dragMoved = false;
      p.dragStartX = x;
      p.dragStartY = y;
    };

    const onPointerUp = (e: PointerEvent) => {
      const p = pointerRef.current;
      const target = e.target as HTMLElement | null;
      const onInteractiveChrome = Boolean(
        target && target.closest('header, footer, button, input, label, [role="listbox"]')
      );
      if (!onInteractiveChrome && !p.dragMoved) {
        spawnPulse(e.clientX, e.clientY, 240);
        spawnSparks(e.clientX, e.clientY, 18, 2.3, true);
      }
      p.dragging = false;
      p.dragMoved = false;
    };

    const onPointerLeave = () => {
      const p = pointerRef.current;
      p.active = false;
      p.dragging = false;
      p.targetNx = 0;
      p.targetNy = 0;
      hasPrevMove = false;
    };

    let frameId = 0;
    let startTime = performance.now();
    let prevTime = startTime;

    function drawFrame(now: number) {
      if (!ctx) return;
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        if (!prefersReducedMotion) {
          frameId = window.requestAnimationFrame(drawFrame);
        }
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) * 0.001));
      prevTime = now;
      const elapsed = prefersReducedMotion ? 14 : (now - startTime) * 0.001;
      const modePreset = getVisualModeById(visualModeRef.current);
      const figurePreset = getGeometricFigureById(figureIdRef.current);
      const activeTheme = themeRef.current;
      const isLightTheme = activeTheme === 'light';
      const isDarkSapphire = activeTheme === 'dark';

      // Smoothly interpolate real-time visual & rotation speed parameters
      const lerpRate = prefersReducedMotion ? 1 : Math.min(1, dt * 4.2);
      smoothParams.orbitSpeed += (modePreset.orbitSpeedScale - smoothParams.orbitSpeed) * lerpRate;
      smoothParams.userSpeed +=
        (rotationSpeedRef.current - smoothParams.userSpeed) * Math.min(1, dt * 6.5);
      smoothParams.auraIntensity +=
        (modePreset.auraIntensity - smoothParams.auraIntensity) * lerpRate;
      smoothParams.nebulaIntensity +=
        (modePreset.nebulaIntensity - smoothParams.nebulaIntensity) * lerpRate;
      smoothParams.starfieldIntensity +=
        (modePreset.starfieldIntensity - smoothParams.starfieldIntensity) * lerpRate;
      smoothParams.energyFlux +=
        (modePreset.energyFluxIntensity - smoothParams.energyFlux) * lerpRate;

      figureFadeRef.current = prefersReducedMotion
        ? 1
        : Math.min(1, figureFadeRef.current + dt * 2.4);
      const fFade = figureFadeRef.current;

      if (!prefersReducedMotion) {
        orbitalPhase += dt * smoothParams.orbitSpeed * smoothParams.userSpeed;
      } else {
        orbitalPhase = 12;
      }

      // Smooth pointer parallax, drag orbit inertia & cursor aura
      const p = pointerRef.current;
      p.nx += (p.targetNx - p.nx) * 0.055;
      p.ny += (p.targetNy - p.ny) * 0.055;
      p.dragYaw += (p.targetDragYaw - p.dragYaw) * 0.09;
      p.dragPitch += (p.targetDragPitch - p.dragPitch) * 0.09;
      p.speed *= 0.92;
      if (p.active) {
        p.smoothPx += (p.px - p.smoothPx) * 0.16;
        p.smoothPy += (p.py - p.smoothPy) * 0.16;
      }

      const cx = width * 0.5 + p.nx * 14;
      const cy = height * 0.5 + p.ny * 10;
      const minDim = Math.max(1, Math.min(width, height));
      const focal = Math.max(1, Math.max(width, height) * 0.92);

      // Permanent live 3D camera projection
      const camYaw = orbitalPhase * 0.14 + p.nx * 0.42 + p.dragYaw;
      const camPitch = 0.28 + Math.sin(elapsed * 0.24) * 0.07 + p.ny * 0.26 + p.dragPitch;
      const cosCamY = Math.cos(camYaw);
      const sinCamY = Math.sin(camYaw);
      const cosCamX = Math.cos(camPitch);
      const sinCamX = Math.sin(camPitch);

      const transformToCamera = (wx: number, wy: number, wz: number): Vec3 => {
        const x1 = wx * cosCamY + wz * sinCamY;
        const z1 = -wx * sinCamY + wz * cosCamY;
        const y2 = wy * cosCamX - z1 * sinCamX;
        const z2 = wy * sinCamX + z1 * cosCamX;
        return [x1, y2, z2];
      };

      const projectCameraPoint = (cam: Vec3) => {
        const clampedZ = Math.max(-focal * 0.65, cam[2]);
        const denom = Math.max(1, focal + clampedZ + focal * 0.22);
        const scale = focal / denom;
        const sx = cx + cam[0] * scale;
        const sy = cy + cam[1] * scale;
        return {
          sx: Number.isFinite(sx) ? sx : cx,
          sy: Number.isFinite(sy) ? sy : cy,
          scale: Number.isFinite(scale) ? scale : 1,
          z: Number.isFinite(cam[2]) ? cam[2] : 0,
          cam,
        };
      };

      const project3D = (wx: number, wy: number, wz: number) =>
        projectCameraPoint(transformToCamera(wx, wy, wz));

      // 1. Clear frame & apply translucent theme-adaptive atmospheric wash over the starry sky backdrop
      ctx.clearRect(0, 0, width, height);
      const bgGrad = ctx.createRadialGradient(
        cx,
        cy,
        minDim * 0.04,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      if (isLightTheme) {
        bgGrad.addColorStop(
          0,
          visualModeRef.current === 'aurea'
            ? 'rgba(255, 253, 244, 0.72)'
            : visualModeRef.current === 'cosmos'
              ? 'rgba(241, 246, 252, 0.72)'
              : 'rgba(255, 255, 255, 0.72)'
        );
        bgGrad.addColorStop(0.45, 'rgba(247, 244, 232, 0.76)');
        bgGrad.addColorStop(0.8, 'rgba(239, 236, 224, 0.82)');
        bgGrad.addColorStop(1, 'rgba(229, 223, 204, 0.86)');
      } else if (isDarkSapphire) {
        bgGrad.addColorStop(
          0,
          visualModeRef.current === 'aurea'
            ? 'rgba(16, 50, 104, 0.28)'
            : visualModeRef.current === 'cosmos'
              ? 'rgba(7, 34, 82, 0.24)'
              : visualModeRef.current === 'flux'
                ? 'rgba(11, 53, 115, 0.28)'
                : 'rgba(11, 45, 107, 0.26)'
        );
        bgGrad.addColorStop(0.42, 'rgba(6, 26, 64, 0.34)');
        bgGrad.addColorStop(0.78, 'rgba(4, 19, 48, 0.48)');
        bgGrad.addColorStop(1, 'rgba(2, 11, 31, 0.62)');
      } else {
        bgGrad.addColorStop(
          0,
          visualModeRef.current === 'aurea'
            ? 'rgba(8, 50, 37, 0.26)'
            : visualModeRef.current === 'cosmos'
              ? 'rgba(4, 39, 54, 0.22)'
              : visualModeRef.current === 'flux'
                ? 'rgba(5, 53, 42, 0.26)'
                : 'rgba(4, 42, 46, 0.24)'
        );
        bgGrad.addColorStop(0.42, 'rgba(2, 28, 22, 0.34)');
        bgGrad.addColorStop(0.78, 'rgba(1, 18, 14, 0.48)');
        bgGrad.addColorStop(1, 'rgba(1, 10, 8, 0.62)');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Ambient Atmospheric Nebulae Veils
      const nebulaAlpha = smoothParams.nebulaIntensity;
      const nebulaDriftX = Math.sin(elapsed * 0.18) * 30;
      const nebulaDriftY = Math.cos(elapsed * 0.14) * 22;

      const primaryNebula = ctx.createRadialGradient(
        width * 0.24 - p.nx * 30 + nebulaDriftX,
        height * 0.28 - p.ny * 22 + nebulaDriftY,
        10,
        width * 0.24 - p.nx * 30 + nebulaDriftX,
        height * 0.28 - p.ny * 22 + nebulaDriftY,
        minDim * 0.64
      );
      if (isLightTheme) {
        primaryNebula.addColorStop(0, `rgba(217, 154, 36, ${0.14 * nebulaAlpha})`);
        primaryNebula.addColorStop(0.45, `rgba(255, 216, 106, ${0.07 * nebulaAlpha})`);
        primaryNebula.addColorStop(1, 'rgba(247, 244, 232, 0)');
      } else if (isDarkSapphire) {
        primaryNebula.addColorStop(0, `rgba(33, 168, 246, ${0.16 * nebulaAlpha})`);
        primaryNebula.addColorStop(0.45, `rgba(6, 72, 154, ${0.09 * nebulaAlpha})`);
        primaryNebula.addColorStop(1, 'rgba(6, 26, 64, 0)');
      } else {
        primaryNebula.addColorStop(0, `rgba(52, 211, 153, ${0.14 * nebulaAlpha})`);
        primaryNebula.addColorStop(0.45, `rgba(16, 185, 129, ${0.06 * nebulaAlpha})`);
        primaryNebula.addColorStop(1, 'rgba(2, 28, 22, 0)');
      }
      ctx.fillStyle = primaryNebula;
      ctx.fillRect(0, 0, width, height);

      const secondaryNebula = ctx.createRadialGradient(
        width * 0.78 + p.nx * 26 - nebulaDriftX * 0.8,
        height * 0.72 + p.ny * 20 - nebulaDriftY * 0.8,
        10,
        width * 0.78 + p.nx * 26 - nebulaDriftX * 0.8,
        height * 0.72 + p.ny * 20 - nebulaDriftY * 0.8,
        minDim * 0.62
      );
      if (isLightTheme) {
        secondaryNebula.addColorStop(0, `rgba(8, 116, 213, ${0.1 * nebulaAlpha})`);
        secondaryNebula.addColorStop(0.45, `rgba(6, 72, 154, ${0.05 * nebulaAlpha})`);
        secondaryNebula.addColorStop(1, 'rgba(247, 244, 232, 0)');
      } else if (isDarkSapphire) {
        secondaryNebula.addColorStop(0, `rgba(217, 154, 36, ${0.12 * nebulaAlpha})`);
        secondaryNebula.addColorStop(0.45, `rgba(8, 116, 213, ${0.08 * nebulaAlpha})`);
        secondaryNebula.addColorStop(1, 'rgba(4, 19, 48, 0)');
      } else {
        secondaryNebula.addColorStop(0, `rgba(33, 168, 246, ${0.17 * nebulaAlpha})`);
        secondaryNebula.addColorStop(0.45, `rgba(6, 72, 154, ${0.095 * nebulaAlpha})`);
        secondaryNebula.addColorStop(1, 'rgba(1, 16, 13, 0)');
      }
      ctx.fillStyle = secondaryNebula;
      ctx.fillRect(0, 0, width, height);

      // 3. Central Luminous Core Halo
      const auraIntensity = smoothParams.auraIntensity;
      const fluxStrength = smoothParams.energyFlux;
      const breath = 1 + Math.sin(elapsed * 0.9) * 0.036;
      const coreRadius = minDim * 0.38 * breath;

      const coreAura = ctx.createRadialGradient(cx, cy, minDim * 0.02, cx, cy, coreRadius);
      if (isLightTheme) {
        coreAura.addColorStop(0, `rgba(217, 154, 36, ${Math.min(0.24, 0.14 * auraIntensity)})`);
        coreAura.addColorStop(0.32, `rgba(6, 72, 154, ${Math.min(0.14, 0.08 * auraIntensity)})`);
        coreAura.addColorStop(0.65, `rgba(217, 154, 36, ${Math.min(0.08, 0.04 * auraIntensity)})`);
        coreAura.addColorStop(1, 'rgba(247, 244, 232, 0)');
      } else if (isDarkSapphire) {
        coreAura.addColorStop(0, `rgba(255, 216, 106, ${Math.min(0.38, 0.22 * auraIntensity)})`);
        coreAura.addColorStop(0.28, `rgba(33, 168, 246, ${Math.min(0.24, 0.12 * auraIntensity)})`);
        coreAura.addColorStop(0.58, `rgba(6, 72, 154, ${Math.min(0.22, 0.1 * auraIntensity)})`);
        coreAura.addColorStop(1, 'rgba(6, 26, 64, 0)');
      } else {
        coreAura.addColorStop(0, `rgba(255, 216, 106, ${Math.min(0.42, 0.24 * auraIntensity)})`);
        coreAura.addColorStop(0.28, `rgba(217, 154, 36, ${Math.min(0.28, 0.13 * auraIntensity)})`);
        coreAura.addColorStop(0.58, `rgba(52, 211, 153, ${Math.min(0.22, 0.095 * auraIntensity)})`);
        coreAura.addColorStop(1, 'rgba(2, 28, 22, 0)');
      }
      ctx.fillStyle = coreAura;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      // Interactive Cursor Aura Glow Field
      if (p.active && !prefersReducedMotion) {
        const cursorAuraR = 145 + p.speed * 18 + (fluxStrength - 1) * 32;
        const cursorAura = ctx.createRadialGradient(
          p.smoothPx,
          p.smoothPy,
          2,
          p.smoothPx,
          p.smoothPy,
          cursorAuraR
        );
        if (isLightTheme) {
          cursorAura.addColorStop(0, 'rgba(217, 154, 36, 0.16)');
          cursorAura.addColorStop(0.4, 'rgba(6, 72, 154, 0.09)');
          cursorAura.addColorStop(1, 'rgba(247, 244, 232, 0)');
        } else if (isDarkSapphire) {
          cursorAura.addColorStop(0, 'rgba(255, 216, 106, 0.16)');
          cursorAura.addColorStop(0.38, 'rgba(33, 168, 246, 0.11)');
          cursorAura.addColorStop(1, 'rgba(6, 26, 64, 0)');
        } else {
          cursorAura.addColorStop(0, 'rgba(255, 216, 106, 0.16)');
          cursorAura.addColorStop(0.36, 'rgba(52, 211, 153, 0.1)');
          cursorAura.addColorStop(0.72, 'rgba(33, 168, 246, 0.04)');
          cursorAura.addColorStop(1, 'rgba(2, 28, 22, 0)');
        }
        ctx.fillStyle = cursorAura;
        ctx.beginPath();
        ctx.arc(p.smoothPx, p.smoothPy, cursorAuraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Volumetric 3D Ambient Field Particles
      const cursorMagneticRadius = 170 * Math.min(1.25, smoothParams.starfieldIntensity);
      const volumeR = Math.max(width, height) * 0.62;

      for (let i = 0; i < fieldPoints.length; i++) {
        const s = fieldPoints[i];
        const sr = volumeR * s.sphereRadius;
        const proj = project3D(s.ux * sr, s.uy * sr * 0.85, s.uz * sr);
        const depthScale = Math.max(0.45, Math.min(1.7, proj.scale * 1.16));

        let targetOx = 0;
        let targetOy = 0;
        let cursorBoost = 0;

        if (p.active && !prefersReducedMotion) {
          const dx = proj.sx - p.smoothPx;
          const dy = proj.sy - p.smoothPy;
          const dist = Math.hypot(dx, dy);
          if (dist < cursorMagneticRadius && dist > 1) {
            const pull = (1 - dist / cursorMagneticRadius) * 20;
            targetOx = (dx / dist) * pull;
            targetOy = (dy / dist) * pull;
            cursorBoost = 1 - dist / cursorMagneticRadius;
          }
        }

        s.offsetX += (targetOx - s.offsetX) * 0.1;
        s.offsetY += (targetOy - s.offsetY) * 0.1;

        const sx = proj.sx + s.offsetX;
        const sy = proj.sy + s.offsetY;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(
          isLightTheme ? 0.65 : 1,
          s.alpha *
            twinkle *
            smoothParams.starfieldIntensity *
            Math.min(1.15, depthScale) *
            (isLightTheme ? 0.72 : 1) +
            cursorBoost * 0.48
        );

        const r = s.radius * depthScale * (1 + cursorBoost * 0.7);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        if (isLightTheme) {
          if (s.hue === 'gold' || cursorBoost > 0.45) {
            ctx.fillStyle = `rgba(180, 118, 18, ${alpha})`;
          } else if (s.hue === 'sapphire') {
            ctx.fillStyle = `rgba(6, 72, 154, ${alpha})`;
          } else {
            ctx.fillStyle = `rgba(6, 26, 64, ${alpha * 0.75})`;
          }
        } else if (isDarkSapphire) {
          if (s.hue === 'gold' || cursorBoost > 0.45) {
            ctx.fillStyle = `rgba(255, 216, 106, ${alpha})`;
          } else if (s.hue === 'jade' || s.hue === 'sapphire') {
            ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
          } else {
            ctx.fillStyle = `rgba(247, 244, 232, ${alpha})`;
          }
        } else {
          if (s.hue === 'gold' || cursorBoost > 0.45) {
            ctx.fillStyle = `rgba(255, 216, 106, ${alpha})`;
          } else if (s.hue === 'jade') {
            ctx.fillStyle = `rgba(110, 231, 183, ${alpha})`;
          } else if (s.hue === 'sapphire') {
            ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
          } else {
            ctx.fillStyle = `rgba(230, 248, 242, ${alpha})`;
          }
        }
        ctx.fill();
      }

      // 4B. 3D Orthogonal Geometric Meridian Rings (Armillary Sphere Framing)
      const armillaryR = minDim * 0.43 * breath;
      const meridianPlanes: { rx: number; rz: number; color: string }[] = isLightTheme
        ? [
            { rx: Math.PI * 0.5, rz: 0, color: '180, 118, 18' },
            { rx: 0, rz: 0, color: '6, 72, 154' },
            { rx: 0, rz: Math.PI * 0.5, color: '8, 116, 213' },
          ]
        : isDarkSapphire
          ? [
              { rx: Math.PI * 0.5, rz: 0, color: '255, 216, 106' },
              { rx: 0, rz: 0, color: '33, 168, 246' },
              { rx: 0, rz: Math.PI * 0.5, color: '201, 204, 208' },
            ]
          : [
              { rx: Math.PI * 0.5, rz: 0, color: '255, 216, 106' },
              { rx: 0, rz: 0, color: '52, 211, 153' },
              { rx: 0, rz: Math.PI * 0.5, color: '125, 211, 252' },
            ];

      meridianPlanes.forEach((plane) => {
        const segs = 64;
        const cosRx = Math.cos(plane.rx);
        const sinRx = Math.sin(plane.rx);
        const cosRz = Math.cos(plane.rz);
        const sinRz = Math.sin(plane.rz);

        for (let s = 0; s < segs; s++) {
          const a0 = (Math.PI * 2 * s) / segs;
          const a1 = (Math.PI * 2 * (s + 1)) / segs;

          const toPoint = (ang: number) => {
            const lx = Math.cos(ang) * armillaryR;
            const ly = Math.sin(ang) * armillaryR;
            const y1 = ly * cosRx;
            const z1 = ly * sinRx;
            const x2 = lx * cosRz - y1 * sinRz;
            const y2 = lx * sinRz + y1 * cosRz;
            return project3D(x2, y2, z1);
          };

          const p0 = toPoint(a0);
          const p1 = toPoint(a1);
          const avgScale = (p0.scale + p1.scale) * 0.5;
          const segAlpha = Math.max(0.04, Math.min(0.28, avgScale * (isLightTheme ? 0.2 : 0.16)));

          ctx.strokeStyle = `rgba(${plane.color}, ${segAlpha})`;
          ctx.lineWidth = avgScale > 0.88 ? 0.95 : 0.6;
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.stroke();
        }
      });

      // 5. 3D Gyroscopic Golden-Ratio Orbital Rings
      const baseRing = minDim * 0.165;
      const ringRadii = [
        baseRing,
        baseRing * 1.26,
        baseRing * PHI,
        baseRing * PHI * 1.22,
        baseRing * PHI * PHI * 0.92,
      ];

      const projectOrbitPoint = (idx: number, ang: number, radiusNow: number) => {
        const speedSign = idx % 2 === 0 ? 1 : -1;
        const rot =
          orbitalPhase * speedSign * (0.08 + idx * 0.015) +
          idx * 0.6 +
          p.nx * 0.14 * speedSign;
        const localAng = ang + rot;
        const lx = Math.cos(localAng) * radiusNow;
        const ly = Math.sin(localAng) * radiusNow;

        const tiltX = RING_3D_INCLINATIONS[idx].tiltX;
        const tiltZ = RING_3D_INCLINATIONS[idx].tiltZ;

        const y1 = ly * Math.cos(tiltX);
        const z1 = ly * Math.sin(tiltX);
        const x2 = lx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
        const y2 = lx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);

        return project3D(x2, y2, z1);
      };

      const goldRingRgb = isLightTheme ? '180, 118, 18' : '255, 216, 106';
      const altRingRgb = isLightTheme
        ? '6, 72, 154'
        : isDarkSapphire
          ? '33, 168, 246'
          : '52, 211, 153';
      const arcBrightGoldRgb = isLightTheme ? '217, 154, 36' : '255, 224, 130';
      const arcBrightAltRgb = isLightTheme
        ? '8, 116, 213'
        : isDarkSapphire
          ? '125, 211, 252'
          : '110, 231, 183';

      ringRadii.forEach((r, idx) => {
        const pulseScale = breath + Math.sin(elapsed * 1.15 - idx * 0.9) * 0.016;
        const radiusNow = r * pulseScale;
        const isGoldRing = idx === 0 || idx === 2 || idx === 4;
        const speedSign = idx % 2 === 0 ? 1 : -1;
        const ringColor = isGoldRing ? goldRingRgb : altRingRgb;
        const baseRingOpacity = Math.min(0.54, (isGoldRing ? 0.24 : 0.2) * auraIntensity);

        const segs = 72;
        ctx.beginPath();
        for (let s = 0; s <= segs; s++) {
          const ang = (Math.PI * 2 * s) / segs;
          const pt = projectOrbitPoint(idx, ang, radiusNow);
          if (s === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = `rgba(${ringColor}, ${baseRingOpacity})`;
        ctx.lineWidth = idx === 2 ? 1.3 : 0.9;
        ctx.stroke();

        // Twin travelling luminous arcs along each 3D gyroscope ring
        const arcStart = orbitalPhase * speedSign * (0.55 - idx * 0.06);
        const arcSpan = Math.PI / (PHI * 1.15);
        const arcSteps = 22;

        ctx.beginPath();
        for (let s = 0; s <= arcSteps; s++) {
          const ang = arcStart + (arcSpan * s) / arcSteps;
          const pt = projectOrbitPoint(idx, ang, radiusNow);
          if (s === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = isGoldRing
          ? `rgba(${arcBrightGoldRgb}, ${Math.min(0.88, 0.56 * auraIntensity)})`
          : `rgba(${arcBrightAltRgb}, ${Math.min(0.82, 0.48 * auraIntensity)})`;
        ctx.lineWidth = idx === 0 ? 2.1 : 1.5;
        ctx.stroke();

        ctx.beginPath();
        for (let s = 0; s <= arcSteps; s++) {
          const ang = arcStart + Math.PI + (arcSpan * 0.72 * s) / arcSteps;
          const pt = projectOrbitPoint(idx, ang, radiusNow);
          if (s === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = isGoldRing
          ? `rgba(${altRingRgb}, ${Math.min(0.65, 0.38 * auraIntensity)})`
          : `rgba(${goldRingRgb}, ${Math.min(0.65, 0.38 * auraIntensity)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // Orbiting luminous nodes on the 3D gyroscope rings
      for (const orb of orbs) {
        const idx = orb.ringIndex;
        const pulseScale = breath + Math.sin(elapsed * 1.15 - idx * 0.9) * 0.016;
        const radiusNow = ringRadii[idx] * pulseScale;
        const localAngle = orb.angle + orbitalPhase * orb.speed;
        const tailDir = orb.speed >= 0 ? -1 : 1;

        const pos = projectOrbitPoint(idx, localAngle, radiusNow);
        const tailEnd = projectOrbitPoint(
          idx,
          localAngle + tailDir * (0.2 * Math.min(1.5, fluxStrength)),
          radiusNow
        );

        const depthScale = Math.max(0.55, Math.min(1.45, pos.scale));
        if (
          !Number.isFinite(pos.sx) ||
          !Number.isFinite(pos.sy) ||
          !Number.isFinite(tailEnd.sx) ||
          !Number.isFinite(tailEnd.sy)
        ) {
          continue;
        }
        const tailGrad = ctx.createLinearGradient(pos.sx, pos.sy, tailEnd.sx, tailEnd.sy);
        const orbHeadRgb =
          orb.hue === 'gold'
            ? arcBrightGoldRgb
            : orb.hue === 'jade'
              ? arcBrightAltRgb
              : isLightTheme
                ? '6, 26, 64'
                : '230, 248, 242';
        const orbTailRgb =
          orb.hue === 'gold'
            ? goldRingRgb
            : orb.hue === 'jade'
              ? altRingRgb
              : isLightTheme
                ? '8, 116, 213'
                : '33, 168, 246';

        tailGrad.addColorStop(0, `rgba(${orbHeadRgb}, ${0.68 * Math.min(1, depthScale)})`);
        tailGrad.addColorStop(1, `rgba(${orbTailRgb}, 0)`);
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = orb.size * 0.8 * depthScale;
        ctx.beginPath();
        ctx.moveTo(pos.sx, pos.sy);
        ctx.lineTo(tailEnd.sx, tailEnd.sy);
        ctx.stroke();

        const glowRadius = orb.size * 4.6 * depthScale;
        const glow = ctx.createRadialGradient(pos.sx, pos.sy, 0, pos.sx, pos.sy, glowRadius);
        glow.addColorStop(0, `rgba(${orbHeadRgb}, 0.94)`);
        glow.addColorStop(0.35, `rgba(${orbTailRgb}, 0.4)`);
        glow.addColorStop(1, `rgba(${orbTailRgb}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5B. MONUMENTAL ROTATING 3D GEOMETRIC POLYHEDRON SCULPTURE (Outer Shell + Counter-Rotating Nested Core)
      const primaryRgb = isLightTheme
        ? figurePreset.accentHue === 'gold'
          ? '180, 118, 18'
          : figurePreset.accentHue === 'sapphire'
            ? '6, 72, 154'
            : '8, 116, 213'
        : isDarkSapphire
          ? figurePreset.accentHue === 'gold'
            ? '255, 216, 106'
            : figurePreset.accentHue === 'sapphire'
              ? '125, 211, 252'
              : '33, 168, 246'
          : figurePreset.accentHue === 'gold'
            ? '255, 216, 106'
            : figurePreset.accentHue === 'sapphire'
              ? '125, 211, 252'
              : '52, 211, 153';

      const secondaryRgb = isLightTheme
        ? figurePreset.accentHue === 'gold'
          ? '6, 72, 154'
          : '180, 118, 18'
        : isDarkSapphire
          ? figurePreset.accentHue === 'gold'
            ? '33, 168, 246'
            : '255, 216, 106'
          : figurePreset.accentHue === 'gold'
            ? '52, 211, 153'
            : '255, 216, 106';

      const edgeEndRgb = isLightTheme ? '138, 85, 16' : '255, 224, 130';
      const vertexCoreRgb = isLightTheme ? '6, 26, 64' : '255, 248, 215';
      const pulseHeadRgb = isLightTheme ? '217, 154, 36' : '255, 244, 198';

      const renderPolyhedronLayer = (
        mesh: PolyhedronMesh,
        radius: number,
        rotAngles: Vec3,
        edgeRgb: string,
        facetRgb: string,
        isOuter: boolean
      ) => {
        const projected = mesh.vertices.map((v, idx) => {
          const rotated = rotateVec3(v, rotAngles[0], rotAngles[1], rotAngles[2]);
          const cam = transformToCamera(
            rotated[0] * radius,
            rotated[1] * radius,
            rotated[2] * radius
          );
          const proj = projectCameraPoint(cam);
          const depthScale = Math.max(0.58, Math.min(1.6, proj.scale * 1.2));
          const depthAlpha = Math.max(0.36, Math.min(1.18, proj.scale * 1.18));
          return {
            index: idx,
            sx: proj.sx,
            sy: proj.sy,
            z: proj.z,
            cam,
            depthScale,
            depthAlpha,
          };
        });

        // 1. Painter's algorithm depth-sorted translucent crystalline facets
        const sortedFaces = mesh.faces
          .map((indices) => {
            const pts = indices.map((i) => projected[i]);
            let avgZ = 0;
            for (const pt of pts) avgZ += pt.z;
            avgZ /= pts.length;

            // Compute face normal in camera space for 3D light catch
            const a = pts[0].cam;
            const b = pts[1].cam;
            const c = pts[2].cam;
            const u: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const w: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const nx = u[1] * w[2] - u[2] * w[1];
            const ny = u[2] * w[0] - u[0] * w[2];
            const nz = u[0] * w[1] - u[1] * w[0];
            const nLen = Math.hypot(nx, ny, nz) || 1;
            const lightDot = Math.abs(
              (nx / nLen) * KEY_LIGHT[0] +
                (ny / nLen) * KEY_LIGHT[1] +
                (nz / nLen) * KEY_LIGHT[2]
            );
            return { pts, avgZ, lightDot };
          })
          .sort((a, b) => b.avgZ - a.avgZ);

        for (const face of sortedFaces) {
          const baseFacetAlpha = isOuter ? 0.032 : 0.048;
          const litAlpha =
            (baseFacetAlpha + face.lightDot * (isOuter ? 0.085 : 0.095)) *
            fFade *
            Math.min(1.35, auraIntensity) *
            (isLightTheme ? 1.1 : 1);

          ctx.beginPath();
          face.pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
          });
          ctx.closePath();
          ctx.fillStyle = `rgba(${facetRgb}, ${litAlpha})`;
          ctx.fill();
        }

        // 2. Depth-sorted luminous geometric edges & travelling light pulses
        const sortedEdges = mesh.edges
          .map(([aIdx, bIdx], edgeIdx) => {
            const a = projected[aIdx];
            const b = projected[bIdx];
            return {
              a,
              b,
              edgeIdx,
              avgZ: (a.z + b.z) * 0.5,
            };
          })
          .sort((e1, e2) => e2.avgZ - e1.avgZ);

        for (const { a, b, edgeIdx } of sortedEdges) {
          const avgDepthAlpha = (a.depthAlpha + b.depthAlpha) * 0.5;
          const avgDepthScale = (a.depthScale + b.depthScale) * 0.5;

          // Soft outer luminous edge halo
          ctx.strokeStyle = `rgba(${edgeRgb}, ${
            (isOuter ? 0.2 : 0.16) * fFade * Math.min(1.35, fluxStrength) * avgDepthAlpha
          })`;
          ctx.lineWidth = (isOuter ? 3.8 : 2.6) * avgDepthScale;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();

          // Sharp metallic geometric strut core
          if (
            !Number.isFinite(a.sx) ||
            !Number.isFinite(a.sy) ||
            !Number.isFinite(b.sx) ||
            !Number.isFinite(b.sy)
          ) {
            continue;
          }
          const edgeGrad = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy);
          edgeGrad.addColorStop(
            0,
            `rgba(${edgeEndRgb}, ${(isOuter ? 0.72 : 0.56) * fFade * a.depthAlpha})`
          );
          edgeGrad.addColorStop(
            0.5,
            `rgba(${edgeRgb}, ${(isOuter ? 0.86 : 0.68) * fFade * avgDepthAlpha})`
          );
          edgeGrad.addColorStop(
            1,
            `rgba(${edgeEndRgb}, ${(isOuter ? 0.72 : 0.56) * fFade * b.depthAlpha})`
          );
          ctx.strokeStyle = edgeGrad;
          ctx.lineWidth = (isOuter ? 1.35 : 1.05) * avgDepthScale;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();

          // Travelling energy pulse along outer 3D geometric struts
          if (isOuter && !prefersReducedMotion && edgeIdx % 2 === 0 && smoothParams.userSpeed > 0.02) {
            const speed = (0.24 + (edgeIdx % 3) * 0.06) * fluxStrength * Math.max(0.35, smoothParams.userSpeed);
            const u = ((elapsed * speed + edgeIdx * 0.29) % 1 + 1) % 1;
            const tailU = Math.max(0, u - 0.18);
            const hx = a.sx + (b.sx - a.sx) * u;
            const hy = a.sy + (b.sy - a.sy) * u;
            const tx = a.sx + (b.sx - a.sx) * tailU;
            const ty = a.sy + (b.sy - a.sy) * tailU;

            if (
              Number.isFinite(hx) &&
              Number.isFinite(hy) &&
              Number.isFinite(tx) &&
              Number.isFinite(ty)
            ) {
              const pulseGrad = ctx.createLinearGradient(hx, hy, tx, ty);
              pulseGrad.addColorStop(0, `rgba(${pulseHeadRgb}, ${0.95 * fFade * avgDepthAlpha})`);
              pulseGrad.addColorStop(0.5, `rgba(${edgeRgb}, ${0.55 * fFade * avgDepthAlpha})`);
              pulseGrad.addColorStop(1, `rgba(${edgeRgb}, 0)`);
              ctx.strokeStyle = pulseGrad;
              ctx.lineWidth = 2.2 * avgDepthScale;
              ctx.beginPath();
              ctx.moveTo(hx, hy);
              ctx.lineTo(tx, ty);
              ctx.stroke();
            }
          }
        }

        // 3. Depth-sorted glowing crystalline vertex nodes
        const sortedVertices = [...projected].sort((v1, v2) => v2.z - v1.z);
        for (const v of sortedVertices) {
          let proximity = 0;
          if (isOuter && p.active && !prefersReducedMotion) {
            const dist = Math.hypot(v.sx - p.smoothPx, v.sy - p.smoothPy);
            if (dist < 155) {
              proximity = 1 - dist / 155;
              ctx.strokeStyle = `rgba(${goldRingRgb}, ${proximity * 0.48 * fFade})`;
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.moveTo(v.sx, v.sy);
              ctx.lineTo(p.smoothPx, p.smoothPy);
              ctx.stroke();
            }
          }

          const nodeR = (isOuter ? 10.5 : 6.8) * v.depthScale * (1 + proximity * 0.55);
          const effAlpha = Math.min(1, fFade * v.depthAlpha);
          const nodeGlow = ctx.createRadialGradient(v.sx, v.sy, 0, v.sx, v.sy, nodeR);
          nodeGlow.addColorStop(0, `rgba(${vertexCoreRgb}, ${0.96 * effAlpha})`);
          nodeGlow.addColorStop(0.32, `rgba(${edgeRgb}, ${0.54 * effAlpha})`);
          nodeGlow.addColorStop(1, `rgba(${edgeRgb}, 0)`);
          ctx.fillStyle = nodeGlow;
          ctx.beginPath();
          ctx.arc(v.sx, v.sy, nodeR, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const spinPhase = orbitalPhase;
      const outerRot: Vec3 = [
        spinPhase * figurePreset.spinSpeed[0] + 0.35,
        spinPhase * figurePreset.spinSpeed[1],
        spinPhase * figurePreset.spinSpeed[2],
      ];
      const innerRot: Vec3 = [
        -spinPhase * figurePreset.spinSpeed[0] * 1.35 + 0.6,
        -spinPhase * figurePreset.spinSpeed[1] * 1.45,
        -spinPhase * figurePreset.spinSpeed[2] * 1.2,
      ];

      // Draw counter-rotating nested inner polyhedron first, then outer monumental polyhedron
      renderPolyhedronLayer(
        figurePreset.innerMesh,
        minDim * 0.195 * breath,
        innerRot,
        secondaryRgb,
        secondaryRgb,
        false
      );
      renderPolyhedronLayer(
        figurePreset.outerMesh,
        minDim * 0.355 * breath,
        outerRot,
        primaryRgb,
        primaryRgb,
        true
      );

      // 6. Expanding Resonant Aura Pulse Waves
      for (let i = pulses.length - 1; i >= 0; i--) {
        const wave = pulses[i];
        wave.radius += dt * 220;
        const progress = wave.radius / wave.maxRadius;
        wave.alpha = Math.max(0, (1 - progress) * 0.68);

        if (progress >= 1) {
          pulses.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          wave.hue === 'gold'
            ? `rgba(${goldRingRgb}, ${wave.alpha})`
            : wave.hue === 'sapphire'
              ? `rgba(${isLightTheme ? '6, 72, 154' : '125, 211, 252'}, ${wave.alpha})`
              : `rgba(${altRingRgb}, ${wave.alpha})`;
        ctx.lineWidth = 1.65 * (1 - progress * 0.6);
        ctx.stroke();
      }

      // 7. Interactive Cursor Luminous Particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        const t = sp.life / sp.maxLife;
        const fade = Math.sin((1 - t) * Math.PI * 0.5);

        const swirlAngle = sp.swirl * dt;
        const nvx = sp.vx * Math.cos(swirlAngle) - sp.vy * Math.sin(swirlAngle);
        const nvy = sp.vx * Math.sin(swirlAngle) + sp.vy * Math.cos(swirlAngle);
        sp.vx = nvx * 0.982;
        sp.vy = nvy * 0.982;
        sp.x += sp.vx * dt * 60;
        sp.y += sp.vy * dt * 60;

        const r = Math.max(0.4, sp.size * (1 - t * 0.55));
        const glowR = r * 4.4;
        const spGrad = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, glowR);

        if (isLightTheme) {
          const spRgb =
            sp.hue === 'gold' ? '180, 118, 18' : sp.hue === 'sapphire' ? '6, 72, 154' : '8, 116, 213';
          spGrad.addColorStop(0, `rgba(${spRgb}, ${fade * 0.85})`);
          spGrad.addColorStop(0.4, `rgba(${spRgb}, ${fade * 0.35})`);
          spGrad.addColorStop(1, `rgba(${spRgb}, 0)`);
        } else if (sp.hue === 'gold') {
          spGrad.addColorStop(0, `rgba(255, 236, 165, ${fade * 0.95})`);
          spGrad.addColorStop(0.38, `rgba(217, 154, 36, ${fade * 0.45})`);
          spGrad.addColorStop(1, 'rgba(217, 154, 36, 0)');
        } else if (sp.hue === 'jade' && !isDarkSapphire) {
          spGrad.addColorStop(0, `rgba(167, 243, 208, ${fade * 0.95})`);
          spGrad.addColorStop(0.38, `rgba(52, 211, 153, ${fade * 0.42})`);
          spGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        } else if (sp.hue === 'sapphire' || isDarkSapphire) {
          spGrad.addColorStop(0, `rgba(224, 242, 254, ${fade * 0.95})`);
          spGrad.addColorStop(0.38, `rgba(56, 189, 248, ${fade * 0.42})`);
          spGrad.addColorStop(1, 'rgba(33, 168, 246, 0)');
        } else {
          spGrad.addColorStop(0, `rgba(230, 248, 242, ${fade * 0.92})`);
          spGrad.addColorStop(0.38, `rgba(125, 211, 252, ${fade * 0.36})`);
          spGrad.addColorStop(1, 'rgba(33, 168, 246, 0)');
        }

        ctx.fillStyle = spGrad;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        frameId = window.requestAnimationFrame(drawFrame);
      }
    }

    redrawReducedRef.current = () => {
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    startTime = performance.now();
    prevTime = startTime;
    frameId = window.requestAnimationFrame(drawFrame);

    return () => {
      triggerResonanceRef.current = null;
      redrawReducedRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  const handleEnterPortal = (targetSectionId?: string, divisionId?: string) => {
    setView('public');
    window.requestAnimationFrame(() => {
      if (divisionId) {
        window.dispatchEvent(
          new CustomEvent('ellohiwm:select-division', { detail: { divisionId } })
        );
      }
      if (targetSectionId) {
        const el = document.getElementById(targetSectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  // Theme-adaptive chrome tokens for top bar, selectors, slider, motto & CTA
  const ui =
    theme === 'light'
      ? {
          group: 'bg-[#F7F4E8]/92 border-[#061A40]/16',
          pillIdle: 'text-[#2B3D5E] hover:text-[#061A40] border border-transparent',
          pillActive: 'bg-[#06489A] text-[#FFD86A] border border-[#D99A24]/65',
          iconMuted: 'text-[#536480]',
          motto: 'text-[#061A40]',
          cta: 'bg-gradient-to-r from-[#06489A] via-[#0874D5] to-[#06489A] hover:from-[#061A40] hover:to-[#06489A] text-[#F7F4E8] border-[#D99A24]/80',
          ctaArrow: 'text-[#FFD86A]',
        }
      : theme === 'dark'
        ? {
            group: 'bg-[#061A40]/84 border-[#21A8F6]/28',
            pillIdle: 'text-[#C9CCD0] hover:text-[#F7F4E8] border border-transparent',
            pillActive: 'bg-[#0D2B63] text-[#FFD86A] border border-[#D99A24]/60',
            iconMuted: 'text-[#98A9C4]',
            motto: 'text-[#F7F4E8]',
            cta: 'bg-gradient-to-r from-[#06489A] via-[#0A2352] to-[#06489A] hover:from-[#0874D5] hover:to-[#06489A] text-[#F7F4E8] border-[#FFD86A]/70',
            ctaArrow: 'text-[#FFD86A]',
          }
        : {
            group: 'bg-[#021C16]/84 border-[#34D399]/28',
            pillIdle: 'text-[#A3D9C9] hover:text-[#E6F8F2] border border-transparent',
            pillActive: 'bg-[#083D30] text-[#FFD86A] border border-[#D99A24]/55',
            iconMuted: 'text-[#6FB39E]',
            motto: 'text-[#E6F8F2]',
            cta: 'bg-gradient-to-r from-[#083D30] via-[#052F24] to-[#083D30] hover:from-[#0A5241] hover:to-[#0A5241] text-[#E6F8F2] border-[#FFD86A]/70',
            ctaArrow: 'text-[#FFD86A]',
          };

  const activeLang = displayLang;
  const mottoText = BRAND.corporateMotto[activeLang];
  const enterPageText =
    activeLang === 'es' ? 'Entrar a la Página Corporativa' : 'Enter Corporate Page';

  return (
    <div
      data-stage-theme={theme}
      className="kai-presentation-body relative min-h-[100dvh] w-full overflow-hidden flex flex-col cursor-grab active:cursor-grabbing"
    >
      {/* Deep Starry Night Sky Photographic Backdrop (with CSS gradient fallback on error) */}
      {!starryBgFailed && (
        <img
          src={starrySkyBg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          data-stage-theme={theme}
          onError={() => setStarryBgFailed(true)}
          className="kai-starry-backdrop fixed inset-0 w-full h-full object-cover object-center pointer-events-none select-none z-0"
        />
      )}

      {/* Interactive Rotating 3D Geometric Structure, Gyroscopic Rings & Particles Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="kai-geometry-canvas fixed inset-0 w-full h-full pointer-events-none z-[1]"
      />

      {/* Atmospheric Vignette Framing */}
      <div
        aria-hidden="true"
        data-stage-theme={theme}
        className="kai-geometry-vignette fixed inset-0 pointer-events-none z-[2]"
      />

      {/* TOP BAR — Language Switcher Only */}
      <header className="relative z-30 w-full cursor-default">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 flex items-center justify-end">
          <div
            role="group"
            aria-label={language === 'es' ? 'Idioma' : 'Language'}
            className={`inline-flex items-center gap-0.5 p-1 rounded-lg border backdrop-blur-md transition-colors duration-700 ${ui.group}`}
          >
            <Globe className={`w-3.5 h-3.5 ml-1.5 mr-0.5 shrink-0 ${ui.iconMuted}`} aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                setLanguage('es');
                setDisplayLang('es');
                setCodeCycleKey((k) => k + 1);
              }}
              aria-pressed={activeLang === 'es'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-corporate whitespace-nowrap cursor-pointer ${
                activeLang === 'es' ? ui.pillActive : ui.pillIdle
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => {
                setLanguage('en');
                setDisplayLang('en');
                setCodeCycleKey((k) => k + 1);
              }}
              aria-pressed={activeLang === 'en'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-corporate whitespace-nowrap cursor-pointer ${
                activeLang === 'en' ? ui.pillActive : ui.pillIdle
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* CENTRAL STAGE — Minimalist Institutional Title, Motto & Single Centered Page CTA over 3D Geometry */}
      <main className="kai-presentation-main relative z-10 flex-1 flex items-center justify-center px-3 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-16">
        <div className="kai-code-stage w-full max-w-4xl mx-auto text-center flex flex-col items-center gap-5 sm:gap-7 lg:gap-8">
          <div className="space-y-3.5 sm:space-y-5 w-full max-w-3xl px-1">
            <h1 className="font-display font-semibold kai-hero-title">
              <RotatingCodeText
                text={BRAND.institutionalName}
                cycleKey={codeCycleKey}
                enabled
                preserveGradient
              />
            </h1>

            <div className="h-px w-32 sm:w-48 mx-auto gold-hairline" aria-hidden="true" />

            <p
              className={`kai-hero-motto font-display tracking-[0.03em] leading-snug min-h-[2rem] sm:min-h-[2.25rem] ${ui.motto}`}
            >
              <RotatingCodeText
                text={mottoText}
                cycleKey={codeCycleKey}
                enabled
              />
            </p>
          </div>

          <div className="flex items-center justify-center pt-1 sm:pt-2 max-w-full cursor-default">
            <button
              type="button"
              onClick={() => handleEnterPortal('inicio')}
              className={`kai-portal-cta inline-flex items-center justify-center gap-2 sm:gap-2.5 max-w-full px-4 sm:px-7 py-3 sm:py-3.5 min-h-[44px] sm:min-h-[48px] rounded-xl border text-xs sm:text-sm font-semibold tracking-[0.03em] sm:tracking-[0.04em] transition-corporate whitespace-nowrap cursor-pointer ${ui.cta}`}
            >
              <RotatingCodeText
                text={enterPageText}
                cycleKey={codeCycleKey}
                enabled
              />
              <ArrowRight className={`w-4 h-4 shrink-0 ${ui.ctaArrow}`} aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
