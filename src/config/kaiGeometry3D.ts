import type { ConstellationId, StellarModeId } from './kaiConstellations';

export type GeometricFigureId =
  | 'octahedron-pyramids'
  | 'icosahedron'
  | 'merkaba'
  | 'octahedron'
  | 'metatron-cube'
  | 'dodecahedron';

export type VisualModeId = StellarModeId;

export type Vec3 = [number, number, number];

export interface PolyhedronMesh {
  vertices: Vec3[];
  edges: [number, number][];
  faces: number[][];
}

export interface GeometricFigurePreset {
  id: GeometricFigureId;
  audioProfileId: ConstellationId;
  nameEs: string;
  nameEn: string;
  subtitleEs: string;
  subtitleEn: string;
  tuningHz: string;
  accentHue: 'gold' | 'jade' | 'sapphire';
  outerMesh: PolyhedronMesh;
  innerMesh: PolyhedronMesh;
  spinSpeed: Vec3;
  previewVertices: [number, number][];
  previewEdges: [number, number][];
}

export interface VisualModePreset {
  id: VisualModeId;
  labelEs: string;
  labelEn: string;
  summaryEs: string;
  summaryEn: string;
  orbitSpeedScale: number;
  auraIntensity: number;
  nebulaIntensity: number;
  starfieldIntensity: number;
  energyFluxIntensity: number;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const INV_PHI = 1 / PHI;

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function buildEdgesByMinDistance(vertices: Vec3[], tolerance = 0.04): [number, number][] {
  let minD = Infinity;
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = dist3(vertices[i], vertices[j]);
      if (d > 1e-4 && d < minD) minD = d;
    }
  }
  const edges: [number, number][] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      if (Math.abs(dist3(vertices[i], vertices[j]) - minD) <= tolerance) {
        edges.push([i, j]);
      }
    }
  }
  return edges;
}

function buildTriangleFacesFromEdges(vertices: Vec3[], edges: [number, number][]): number[][] {
  const adj = new Set<string>();
  for (const [a, b] of edges) {
    adj.add(`${a}-${b}`);
    adj.add(`${b}-${a}`);
  }
  const faces: number[][] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      if (!adj.has(`${i}-${j}`)) continue;
      for (let k = j + 1; k < vertices.length; k++) {
        if (adj.has(`${i}-${k}`) && adj.has(`${j}-${k}`)) {
          faces.push([i, j, k]);
        }
      }
    }
  }
  return faces;
}

function createIcosahedronMesh(): PolyhedronMesh {
  const raw: Vec3[] = [
    [0, 1, PHI],
    [0, -1, PHI],
    [0, 1, -PHI],
    [0, -1, -PHI],
    [1, PHI, 0],
    [-1, PHI, 0],
    [1, -PHI, 0],
    [-1, -PHI, 0],
    [PHI, 0, 1],
    [-PHI, 0, 1],
    [PHI, 0, -1],
    [-PHI, 0, -1],
  ];
  const vertices = raw.map(normalize);
  const edges = buildEdgesByMinDistance(vertices, 0.05);
  const faces = buildTriangleFacesFromEdges(vertices, edges);
  return { vertices, edges, faces };
}

function createOctahedronMesh(): PolyhedronMesh {
  const vertices: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const edges = buildEdgesByMinDistance(vertices, 0.05);
  const faces = buildTriangleFacesFromEdges(vertices, edges);
  return { vertices, edges, faces };
}

function createCubeMesh(withDiagonals = false): PolyhedronMesh {
  const raw: Vec3[] = [
    [-1, -1, -1],
    [1, -1, -1],
    [1, 1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ];
  const vertices = raw.map(normalize);
  const baseEdges: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const diagonalEdges: [number, number][] = withDiagonals
    ? [
        [0, 2],
        [4, 6],
        [0, 5],
        [2, 7],
        [1, 6],
        [3, 4],
      ]
    : [];
  const faces: number[][] = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [1, 2, 6, 5],
    [3, 0, 4, 7],
  ];
  return {
    vertices,
    edges: [...baseEdges, ...diagonalEdges],
    faces,
  };
}

function createMerkabaMesh(): PolyhedronMesh {
  // Interlocking dual 3D regular tetrahedra (Stella Octangula)
  const raw: Vec3[] = [
    // Tetrahedron A (indices 0..3)
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    // Tetrahedron B (indices 4..7)
    [-1, -1, -1],
    [-1, 1, 1],
    [1, -1, 1],
    [1, 1, -1],
  ];
  const vertices = raw.map(normalize);
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
    [4, 5],
    [4, 6],
    [4, 7],
    [5, 6],
    [5, 7],
    [6, 7],
  ];
  const faces: number[][] = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
    [4, 5, 6],
    [4, 5, 7],
    [4, 6, 7],
    [5, 6, 7],
  ];
  return { vertices, edges, faces };
}

function createDodecahedronMesh(): PolyhedronMesh {
  const raw: Vec3[] = [
    // 8 cube vertices
    [1, 1, 1],
    [1, 1, -1],
    [1, -1, 1],
    [1, -1, -1],
    [-1, 1, 1],
    [-1, 1, -1],
    [-1, -1, 1],
    [-1, -1, -1],
    // 4 in YZ plane
    [0, INV_PHI, PHI],
    [0, INV_PHI, -PHI],
    [0, -INV_PHI, PHI],
    [0, -INV_PHI, -PHI],
    // 4 in XY plane
    [INV_PHI, PHI, 0],
    [INV_PHI, -PHI, 0],
    [-INV_PHI, PHI, 0],
    [-INV_PHI, -PHI, 0],
    // 4 in XZ plane
    [PHI, 0, INV_PHI],
    [PHI, 0, -INV_PHI],
    [-PHI, 0, INV_PHI],
    [-PHI, 0, -INV_PHI],
  ];
  const vertices = raw.map(normalize);
  const edges = buildEdgesByMinDistance(vertices, 0.05);

  // Dual normals of dodecahedron faces are the 12 vertices of the icosahedron
  const faceNormals = createIcosahedronMesh().vertices;
  const faces: number[][] = faceNormals.map((normal) => {
    const scored = vertices
      .map((v, idx) => ({ idx, v, d: dot(v, normal) }))
      .sort((a, b) => b.d - a.d)
      .slice(0, 5);

    // Order the 5 vertices cyclically around the face normal
    const ref: Vec3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const tangent = normalize(cross(ref, normal));
    const bitangent = normalize(cross(normal, tangent));

    scored.sort((a, b) => {
      const angA = Math.atan2(dot(a.v, bitangent), dot(a.v, tangent));
      const angB = Math.atan2(dot(b.v, bitangent), dot(b.v, tangent));
      return angA - angB;
    });

    return scored.map((s) => s.idx);
  });

  return { vertices, edges, faces };
}

function projectPreview2D(mesh: PolyhedronMesh, yaw = 0.58, pitch = 0.42): [number, number][] {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);

  return mesh.vertices.map(([x, y, z]) => {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const scale = 2.8 / (2.8 + z2 * 0.45);
    return [0.5 + x1 * scale * 0.36, 0.5 + y2 * scale * 0.36];
  });
}

const ICOSAHEDRON = createIcosahedronMesh();
const OCTAHEDRON = createOctahedronMesh();
const CUBE_PLAIN = createCubeMesh(false);
const CUBE_METATRON = createCubeMesh(true);
const MERKABA = createMerkabaMesh();
const DODECAHEDRON = createDodecahedronMesh();

export const GEOMETRIC_FIGURES_3D: GeometricFigurePreset[] = [
  {
    id: 'octahedron-pyramids',
    audioProfileId: 'cassiopeia',
    nameEs: 'Octaedro y Pirámides',
    nameEn: 'Octahedron & Pyramids',
    subtitleEs: 'Octaedro de doble pirámide con núcleo Merkaba entrelazado · 528 Hz',
    subtitleEn: 'Double-pyramid octahedron with interlocking Merkaba core · 528 Hz',
    tuningHz: '528 Hz',
    accentHue: 'gold',
    outerMesh: OCTAHEDRON,
    innerMesh: MERKABA,
    spinSpeed: [0.14, 0.3, -0.07],
    previewVertices: projectPreview2D(OCTAHEDRON, 0.62, 0.46),
    previewEdges: OCTAHEDRON.edges,
  },
  {
    id: 'icosahedron',
    audioProfileId: 'kai',
    nameEs: 'Icosaedro Áureo',
    nameEn: 'Golden Icosahedron',
    subtitleEs: 'Poliedro de 20 facetas en proporción áurea · 432 Hz',
    subtitleEn: '20-facet golden-ratio polyhedron · 432 Hz',
    tuningHz: '432 Hz',
    accentHue: 'gold',
    outerMesh: ICOSAHEDRON,
    innerMesh: OCTAHEDRON,
    spinSpeed: [0.16, 0.28, 0.08],
    previewVertices: projectPreview2D(ICOSAHEDRON, 0.55, 0.38),
    previewEdges: ICOSAHEDRON.edges,
  },
  {
    id: 'merkaba',
    audioProfileId: 'orion',
    nameEs: 'Estrella Merkaba',
    nameEn: 'Merkaba Star',
    subtitleEs: 'Doble tetraedro entrelazado en rotación 3D · 256 Hz',
    subtitleEn: 'Interlocking dual 3D tetrahedra · 256 Hz',
    tuningHz: '256 Hz',
    accentHue: 'sapphire',
    outerMesh: MERKABA,
    innerMesh: OCTAHEDRON,
    spinSpeed: [0.19, -0.32, 0.11],
    previewVertices: projectPreview2D(MERKABA, 0.52, 0.44),
    previewEdges: MERKABA.edges,
  },
  {
    id: 'octahedron',
    audioProfileId: 'cassiopeia',
    nameEs: 'Octaedro Cristalino',
    nameEn: 'Crystal Octahedron',
    subtitleEs: 'Prisma de 8 facetas con núcleo cúbico dual · 528 Hz',
    subtitleEn: '8-facet prism with dual cubic core · 528 Hz',
    tuningHz: '528 Hz',
    accentHue: 'jade',
    outerMesh: OCTAHEDRON,
    innerMesh: CUBE_PLAIN,
    spinSpeed: [0.14, 0.34, -0.09],
    previewVertices: projectPreview2D(OCTAHEDRON, 0.62, 0.46),
    previewEdges: OCTAHEDRON.edges,
  },
  {
    id: 'metatron-cube',
    audioProfileId: 'lyra',
    nameEs: 'Cubo Geométrico 3D',
    nameEn: '3D Sacred Cube',
    subtitleEs: 'Estructura cúbica diagonal con núcleo icosaédrico · 639 Hz',
    subtitleEn: 'Diagonal cubic lattice with icosahedral core · 639 Hz',
    tuningHz: '639 Hz',
    accentHue: 'gold',
    outerMesh: CUBE_METATRON,
    innerMesh: ICOSAHEDRON,
    spinSpeed: [0.18, 0.26, 0.12],
    previewVertices: projectPreview2D(CUBE_METATRON, 0.68, 0.48),
    previewEdges: CUBE_METATRON.edges,
  },
  {
    id: 'dodecahedron',
    audioProfileId: 'pleiades',
    nameEs: 'Dodecaedro Armónico',
    nameEn: 'Harmonic Dodecahedron',
    subtitleEs: '12 pentágonos áureos con núcleo Merkaba · 741 Hz',
    subtitleEn: '12 golden pentagons with Merkaba core · 741 Hz',
    tuningHz: '741 Hz',
    accentHue: 'sapphire',
    outerMesh: DODECAHEDRON,
    innerMesh: MERKABA,
    spinSpeed: [0.13, -0.24, 0.1],
    previewVertices: projectPreview2D(DODECAHEDRON, 0.56, 0.4),
    previewEdges: DODECAHEDRON.edges,
  },
];

export const VISUAL_MODES: VisualModePreset[] = [
  {
    id: 'harmony',
    labelEs: 'Armonía',
    labelEn: 'Harmony',
    summaryEs: 'Equilibrio entre figuras geométricas 3D, auras áureas y rotación armónica',
    summaryEn: 'Balance of 3D geometric figures, golden auras, and harmonic rotation',
    orbitSpeedScale: 1.0,
    auraIntensity: 1.08,
    nebulaIntensity: 1.02,
    starfieldIntensity: 0.92,
    energyFluxIntensity: 1.0,
  },
  {
    id: 'aurea',
    labelEs: 'Áureas',
    labelEn: 'Golden',
    summaryEs: 'Realza la geometría áurea, aristas luminosas y facetas doradas',
    summaryEn: 'Amplifies golden geometry, luminous edges, and faceted gold highlights',
    orbitSpeedScale: 1.14,
    auraIntensity: 1.45,
    nebulaIntensity: 0.9,
    starfieldIntensity: 0.85,
    energyFluxIntensity: 1.24,
  },
  {
    id: 'cosmos',
    labelEs: 'Profundo',
    labelEn: 'Deep 3D',
    summaryEs: 'Profundiza el volumen espacial 3D y las facetas cristalinas',
    summaryEn: 'Deepens 3D spatial depth and crystalline facet reflections',
    orbitSpeedScale: 0.84,
    auraIntensity: 0.88,
    nebulaIntensity: 1.32,
    starfieldIntensity: 1.25,
    energyFluxIntensity: 0.92,
  },
  {
    id: 'flux',
    labelEs: 'Flujo',
    labelEn: 'Flux',
    summaryEs: 'Acelera la rotación 3D, los pulsos geométricos y la energía dinámica',
    summaryEn: 'Accelerates 3D rotation, geometric edge pulses, and kinetic energy',
    orbitSpeedScale: 1.52,
    auraIntensity: 1.28,
    nebulaIntensity: 1.16,
    starfieldIntensity: 1.05,
    energyFluxIntensity: 1.68,
  },
];

export function getGeometricFigureById(id: GeometricFigureId): GeometricFigurePreset {
  return GEOMETRIC_FIGURES_3D.find((f) => f.id === id) ?? GEOMETRIC_FIGURES_3D[0];
}

export function getVisualModeById(id: VisualModeId): VisualModePreset {
  return VISUAL_MODES.find((m) => m.id === id) ?? VISUAL_MODES[0];
}
