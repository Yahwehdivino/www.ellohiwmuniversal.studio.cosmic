export type PublicSlideId =
  | 'presentacion'
  | 'nosotros'
  | 'estructura'
  | 'divisiones'
  | 'fundacion'
  | 'tecnologia'
  | 'contactenos';

export interface PublicSlideMeta {
  id: PublicSlideId;
  index: string;
  labelEs: string;
  labelEn: string;
  titleEs: string;
  titleEn: string;
  focusEs: string;
  focusEn: string;
  tableTitleEs: string;
  tableTitleEn: string;
}

export const PUBLIC_SLIDES: PublicSlideMeta[] = [
  {
    id: 'presentacion',
    index: '01',
    labelEs: 'Presentación',
    labelEn: 'Presentation',
    titleEs: 'Arquitectura del Emblema Oficial',
    titleEn: 'Official Emblem Architecture',
    focusEs: 'Simbología de ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
    focusEn: 'Symbolism of ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
    tableTitleEs: 'Arquitectura del Emblema Oficial',
    tableTitleEn: 'Official Emblem Architecture',
  },
  {
    id: 'nosotros',
    index: '02',
    labelEs: 'Nosotros',
    labelEn: 'About Us',
    titleEs: 'Identidad, Manifiesto y Certificaciones',
    titleEn: 'Identity, Manifesto & Certifications',
    focusEs: 'Misión, visión, valores institucionales y estándares internacionales',
    focusEn: 'Mission, vision, institutional values & international standards',
    tableTitleEs: 'Nosotros · Identidad Corporativa',
    tableTitleEn: 'About Us · Corporate Identity',
  },
  {
    id: 'estructura',
    index: '03',
    labelEs: 'Estructura',
    labelEn: 'Structure',
    titleEs: 'Gobierno Directivo y Parte Corporativa',
    titleEn: 'Executive Governance & Corporate Wing',
    focusEs: 'Consejo Directivo, dirección ejecutiva y sesión fotográfica corporativa',
    focusEn: 'Executive Council, leadership seats & corporate photo session',
    tableTitleEs: 'Tabla 03 · Consejo Directivo y Gobierno Corporativo',
    tableTitleEn: 'Table 03 · Executive Council & Corporate Governance',
  },
  {
    id: 'divisiones',
    index: '04',
    labelEs: 'Divisiones',
    labelEn: 'Divisions',
    titleEs: 'Ecosistema de Cinco Divisiones y Servicios',
    titleEn: 'Five Divisions Ecosystem & Services',
    focusEs: 'Cinco divisiones especializadas, buscador avanzado y catálogo activo',
    focusEn: 'Five specialized divisions, advanced search & active catalog',
    tableTitleEs: 'Tabla 04 · Matriz Comparativa de Divisiones Corporativas',
    tableTitleEn: 'Table 04 · Corporate Divisions Comparison Matrix',
  },
  {
    id: 'fundacion',
    index: '05',
    labelEs: 'Fundación',
    labelEn: 'Foundation',
    titleEs: 'Margarita Universal Hope Foundation',
    titleEn: 'Margarita Universal Hope Foundation',
    focusEs: 'Fundación de los Milagros, pilares de atención y galería interactiva',
    focusEn: 'Foundation of Miracles, care pillars & interactive gallery',
    tableTitleEs: 'Tabla 05 · Pilares de la Fundación de los Milagros',
    tableTitleEn: 'Table 05 · Pillars of the Foundation of Miracles',
  },
  {
    id: 'tecnologia',
    index: '06',
    labelEs: 'Tecnología',
    labelEn: 'Technology',
    titleEs: 'EssenceTech, Innovación y Plataforma Digital',
    titleEn: 'EssenceTech, Innovation & Digital Platform',
    focusEs: 'Programas tecnológicos, IA ética y experiencia interactiva',
    focusEn: 'Technology programs, ethical AI & interactive platform',
    tableTitleEs: 'Tabla 06 · Portafolio Tecnológico y Capacidades',
    tableTitleEn: 'Table 06 · Technology Portfolio & Capabilities',
  },
  {
    id: 'contactenos',
    index: '07',
    labelEs: 'Contáctenos',
    labelEn: 'Contact Us',
    titleEs: 'Canales Oficiales y Atención Institucional',
    titleEn: 'Official Channels & Institutional Inquiries',
    focusEs: 'Formulario directo, alianzas corporativas y comunicaciones oficiales',
    focusEn: 'Direct inquiry form, corporate alliances & official communications',
    tableTitleEs: 'Contáctenos · Atención Directa',
    tableTitleEn: 'Contact Us · Direct Support',
  },
];

export const NAVIGATE_SLIDE_EVENT = 'ellohiwm:navigate-slide';
export const ACTIVE_SLIDE_CHANGED_EVENT = 'ellohiwm:active-slide-changed';

export interface NavigateSlideDetail {
  slideId: PublicSlideId;
  targetAnchor?: string;
}

export function getSlideFromHash(rawHash: string): {
  slideId: PublicSlideId;
  targetAnchor?: string;
} | null {
  const clean = rawHash.replace(/^#/, '').trim().toLowerCase();
  if (!clean) return null;

  switch (clean) {
    case 'presentacion':
    case 'inicio':
    case 'simbologia':
      return { slideId: 'presentacion', targetAnchor: clean === 'presentacion' ? undefined : clean };
    case 'nosotros':
    case 'manifiesto':
    case 'certificaciones':
      return {
        slideId: 'nosotros',
        targetAnchor: clean === 'nosotros' ? undefined : clean,
      };
    case 'estructura':
    case 'gobierno-directivo':
    case 'consejo-directivo':
      return { slideId: 'estructura' };
    case 'divisiones':
    case 'servicios':
      return { slideId: 'divisiones', targetAnchor: clean === 'servicios' ? 'servicios' : undefined };
    case 'fundacion':
    case 'consejo-fundacion':
      return { slideId: 'fundacion' };
    case 'tecnologia':
    case 'informacion':
      return { slideId: 'tecnologia', targetAnchor: clean === 'informacion' ? 'informacion' : undefined };
    case 'contactenos':
    case 'contacto':
      return { slideId: 'contactenos' };
    default:
      return null;
  }
}

export function dispatchNavigateSlide(slideId: PublicSlideId, targetAnchor?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<NavigateSlideDetail>(NAVIGATE_SLIDE_EVENT, {
      detail: { slideId, targetAnchor },
    })
  );
}
