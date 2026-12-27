export type StellarModeId = 'harmony' | 'aurea' | 'cosmos' | 'flux';

export type ConstellationId = 'kai' | 'orion' | 'cassiopeia' | 'lyra' | 'pleiades';

export type CosmicViewMode = 'zenith' | '3d';

export interface ConstellationStar {
  name: string;
  /** Normalized viewport X (0..1) */
  x: number;
  /** Normalized viewport Y (0..1) */
  y: number;
  /** Normalized 3D celestial depth (-1..1, negative = closer to observer) */
  z: number;
  /** Visual magnitude weight (0.7..1.6) */
  magnitude: number;
  hue: 'diamond' | 'gold' | 'jade' | 'sapphire';
}

export interface ConstellationPreset {
  id: ConstellationId;
  nameEs: string;
  nameEn: string;
  subtitleEs: string;
  subtitleEn: string;
  tuningHz: string;
  accentHue: 'gold' | 'jade' | 'sapphire';
  stars: ConstellationStar[];
  /** Index pairs into `stars` defining constellation filaments and energy channels */
  edges: [number, number][];
}

export interface StellarModePreset {
  id: StellarModeId;
  labelEs: string;
  labelEn: string;
  summaryEs: string;
  summaryEn: string;
  /** Multiplier for orbital angular speed */
  orbitSpeedScale: number;
  /** Multiplier for aura glow luminance */
  auraIntensity: number;
  /** Multiplier for deep space nebula opacity */
  nebulaIntensity: number;
  /** Multiplier for starfield brightness & connection range */
  starfieldIntensity: number;
  /** Multiplier for flowing energy pulses & ribbon streams */
  energyFluxIntensity: number;
}

export const STELLAR_MODES: StellarModePreset[] = [
  {
    id: 'harmony',
    labelEs: 'Armonía',
    labelEn: 'Harmony',
    summaryEs: 'Equilibrio áureo jade y dorado en resonancia estable',
    summaryEn: 'Balanced jade and golden-ratio resonance',
    orbitSpeedScale: 1.0,
    auraIntensity: 1.08,
    nebulaIntensity: 1.04,
    starfieldIntensity: 1.0,
    energyFluxIntensity: 1.0,
  },
  {
    id: 'aurea',
    labelEs: 'Áureas',
    labelEn: 'Auras',
    summaryEs: 'Expansión solar de anillos φ 1.618 y rayos radiantes',
    summaryEn: 'Expanded φ 1.618 golden rings and solar rays',
    orbitSpeedScale: 0.92,
    auraIntensity: 1.42,
    nebulaIntensity: 0.82,
    starfieldIntensity: 0.94,
    energyFluxIntensity: 1.22,
  },
  {
    id: 'cosmos',
    labelEs: 'Cosmos',
    labelEn: 'Cosmos',
    summaryEs: 'Nebulosas zafiro profundas y filamentos estelares ampliados',
    summaryEn: 'Deep sapphire nebulae and amplified star filaments',
    orbitSpeedScale: 0.85,
    auraIntensity: 0.86,
    nebulaIntensity: 1.38,
    starfieldIntensity: 1.34,
    energyFluxIntensity: 1.12,
  },
  {
    id: 'flux',
    labelEs: 'Flujo',
    labelEn: 'Flux',
    summaryEs: 'Corrientes energéticas vivas y pulsos cuánticos acelerados',
    summaryEn: 'Live energy streams and accelerated harmonic pulses',
    orbitSpeedScale: 1.52,
    auraIntensity: 1.24,
    nebulaIntensity: 1.18,
    starfieldIntensity: 1.15,
    energyFluxIntensity: 1.78,
  },
];

export const CONSTELLATION_PRESETS: ConstellationPreset[] = [
  {
    id: 'kai',
    nameEs: 'Armonía KAI',
    nameEn: 'KAI Harmony',
    subtitleEs: 'Geometría áurea pentagonal · 432 Hz',
    subtitleEn: 'Golden pentagonal geometry · 432 Hz',
    tuningHz: '432 Hz',
    accentHue: 'jade',
    stars: [
      { name: 'Kai Zenith', x: 0.50, y: 0.16, z: -0.52, magnitude: 1.45, hue: 'gold' },
      { name: 'Aurea Borealis', x: 0.73, y: 0.27, z: 0.34, magnitude: 1.15, hue: 'jade' },
      { name: 'Essence East', x: 0.84, y: 0.50, z: -0.28, magnitude: 1.25, hue: 'gold' },
      { name: 'Nadir Jade', x: 0.71, y: 0.73, z: 0.55, magnitude: 1.1, hue: 'sapphire' },
      { name: 'Kai Nadir', x: 0.50, y: 0.80, z: -0.44, magnitude: 1.2, hue: 'jade' },
      { name: 'Solis Occident', x: 0.29, y: 0.73, z: 0.48, magnitude: 1.15, hue: 'gold' },
      { name: 'Essence West', x: 0.16, y: 0.50, z: -0.36, magnitude: 1.3, hue: 'diamond' },
      { name: 'Aurea Aurora', x: 0.27, y: 0.27, z: 0.42, magnitude: 1.18, hue: 'jade' },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 0],
      [0, 2],
      [2, 5],
      [5, 7],
      [7, 1],
    ],
  },
  {
    id: 'orion',
    nameEs: 'Orión',
    nameEn: 'Orion',
    subtitleEs: 'Cinturón estelar ecuatorial · 256 Hz',
    subtitleEn: 'Equatorial stellar belt · 256 Hz',
    tuningHz: '256 Hz',
    accentHue: 'gold',
    stars: [
      { name: 'Meissa', x: 0.50, y: 0.15, z: 0.46, magnitude: 1.1, hue: 'diamond' },
      { name: 'Betelgeuse', x: 0.21, y: 0.26, z: -0.58, magnitude: 1.55, hue: 'gold' },
      { name: 'Bellatrix', x: 0.79, y: 0.27, z: -0.24, magnitude: 1.32, hue: 'sapphire' },
      { name: 'Alnitak', x: 0.37, y: 0.50, z: 0.22, magnitude: 1.28, hue: 'diamond' },
      { name: 'Alnilam', x: 0.50, y: 0.48, z: 0.62, magnitude: 1.4, hue: 'gold' },
      { name: 'Mintaka', x: 0.63, y: 0.46, z: 0.14, magnitude: 1.25, hue: 'sapphire' },
      { name: 'Saiph', x: 0.25, y: 0.75, z: 0.36, magnitude: 1.22, hue: 'jade' },
      { name: 'Rigel', x: 0.76, y: 0.74, z: -0.48, magnitude: 1.58, hue: 'sapphire' },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 5],
      [3, 4],
      [4, 5],
      [3, 6],
      [5, 7],
      [6, 7],
    ],
  },
  {
    id: 'cassiopeia',
    nameEs: 'Casiopea',
    nameEn: 'Cassiopeia',
    subtitleEs: 'Corona celeste septentrional · 528 Hz',
    subtitleEn: 'Northern celestial crown · 528 Hz',
    tuningHz: '528 Hz',
    accentHue: 'gold',
    stars: [
      { name: 'Caph', x: 0.14, y: 0.34, z: -0.45, magnitude: 1.32, hue: 'diamond' },
      { name: 'Schedar', x: 0.31, y: 0.68, z: 0.32, magnitude: 1.48, hue: 'gold' },
      { name: 'Gamma Cas', x: 0.50, y: 0.21, z: -0.55, magnitude: 1.44, hue: 'jade' },
      { name: 'Ruchbah', x: 0.69, y: 0.69, z: 0.44, magnitude: 1.32, hue: 'sapphire' },
      { name: 'Segin', x: 0.86, y: 0.31, z: -0.30, magnitude: 1.26, hue: 'diamond' },
      { name: 'Achird', x: 0.23, y: 0.20, z: 0.52, magnitude: 1.0, hue: 'gold' },
      { name: 'Marfak', x: 0.78, y: 0.19, z: 0.46, magnitude: 1.05, hue: 'jade' },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [5, 0],
      [5, 2],
      [2, 6],
      [6, 4],
    ],
  },
  {
    id: 'lyra',
    nameEs: 'Lira',
    nameEn: 'Lyra',
    subtitleEs: 'Arpa armónica de Vega · 639 Hz',
    subtitleEn: 'Harmonic harp of Vega · 639 Hz',
    tuningHz: '639 Hz',
    accentHue: 'sapphire',
    stars: [
      { name: 'Vega', x: 0.21, y: 0.22, z: -0.64, magnitude: 1.62, hue: 'sapphire' },
      { name: 'Epsilon Lyrae', x: 0.38, y: 0.17, z: -0.22, magnitude: 1.15, hue: 'diamond' },
      { name: 'Zeta Lyrae', x: 0.43, y: 0.34, z: 0.18, magnitude: 1.2, hue: 'jade' },
      { name: 'Delta Lyrae', x: 0.66, y: 0.26, z: 0.45, magnitude: 1.18, hue: 'gold' },
      { name: 'Sheliak', x: 0.58, y: 0.74, z: -0.16, magnitude: 1.35, hue: 'gold' },
      { name: 'Sulafat', x: 0.80, y: 0.64, z: 0.52, magnitude: 1.34, hue: 'sapphire' },
      { name: 'Aladfar', x: 0.82, y: 0.34, z: -0.32, magnitude: 1.12, hue: 'jade' },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 3],
      [2, 4],
      [3, 6],
      [4, 5],
      [5, 6],
      [3, 5],
    ],
  },
  {
    id: 'pleiades',
    nameEs: 'Pléyades',
    nameEn: 'Pleiades',
    subtitleEs: 'Cúmulo Siete Hermanas · 741 Hz',
    subtitleEn: 'Seven Sisters cluster · 741 Hz',
    tuningHz: '741 Hz',
    accentHue: 'jade',
    stars: [
      { name: 'Alcyone', x: 0.25, y: 0.29, z: -0.54, magnitude: 1.52, hue: 'sapphire' },
      { name: 'Atlas', x: 0.14, y: 0.48, z: 0.24, magnitude: 1.32, hue: 'diamond' },
      { name: 'Pleione', x: 0.19, y: 0.67, z: -0.30, magnitude: 1.2, hue: 'jade' },
      { name: 'Electra', x: 0.37, y: 0.75, z: 0.48, magnitude: 1.36, hue: 'gold' },
      { name: 'Sterope', x: 0.50, y: 0.17, z: 0.56, magnitude: 1.14, hue: 'diamond' },
      { name: 'Maia', x: 0.65, y: 0.24, z: -0.44, magnitude: 1.38, hue: 'sapphire' },
      { name: 'Taygeta', x: 0.80, y: 0.35, z: 0.34, magnitude: 1.28, hue: 'jade' },
      { name: 'Merope', x: 0.85, y: 0.56, z: -0.38, magnitude: 1.34, hue: 'gold' },
      { name: 'Celaeno', x: 0.71, y: 0.73, z: 0.42, magnitude: 1.22, hue: 'sapphire' },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 3],
      [0, 5],
      [1, 3],
      [5, 8],
    ],
  },
];

export function getConstellationById(id: ConstellationId): ConstellationPreset {
  return CONSTELLATION_PRESETS.find((c) => c.id === id) ?? CONSTELLATION_PRESETS[0];
}

export function getStellarModeById(id: StellarModeId): StellarModePreset {
  return STELLAR_MODES.find((m) => m.id === id) ?? STELLAR_MODES[0];
}
