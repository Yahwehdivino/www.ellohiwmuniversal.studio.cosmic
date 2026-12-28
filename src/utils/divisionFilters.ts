import { DivisionTemplate } from '../config/demoData';
import { CorporateService, Language } from '../types';

export type DivisionSortKey =
  | 'official'
  | 'name-asc'
  | 'name-desc'
  | 'scope-desc'
  | 'code-asc';

export type DivisionIdentityAxis = 'all' | 'gold' | 'blue' | 'green';

export type DivisionFeatureFilter =
  | 'all'
  | 'has-programs'
  | 'has-note'
  | 'five-plus-areas';

export interface DivisionFilterState {
  query: string;
  selectedCode: string;
  axis: DivisionIdentityAxis;
  feature: DivisionFeatureFilter;
  sort: DivisionSortKey;
}

export const DEFAULT_DIVISION_FILTERS: DivisionFilterState = {
  query: '',
  selectedCode: 'all',
  axis: 'all',
  feature: 'all',
  sort: 'official',
};

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function countActiveDivisionFilters(state: DivisionFilterState): number {
  let count = 0;
  if (state.query.trim().length > 0) count += 1;
  if (state.selectedCode !== 'all') count += 1;
  if (state.axis !== 'all') count += 1;
  if (state.feature !== 'all') count += 1;
  if (state.sort !== 'official') count += 1;
  return count;
}

export function countAdvancedDivisionFilters(state: DivisionFilterState): number {
  let count = 0;
  if (state.axis !== 'all') count += 1;
  if (state.feature !== 'all') count += 1;
  if (state.sort !== 'official') count += 1;
  return count;
}

export function doesServiceMatchDivision(
  service: CorporateService,
  division: DivisionTemplate
): boolean {
  const svcDiv = normalizeSearchText(service.division);
  const nameEs = normalizeSearchText(division.nameEs);
  const nameEn = normalizeSearchText(division.nameEn);
  const idToken = normalizeSearchText(division.id.replace(/-/g, ' '));

  if (!svcDiv) return false;
  return (
    svcDiv === nameEs ||
    svcDiv === nameEn ||
    svcDiv.includes(nameEs) ||
    nameEs.includes(svcDiv) ||
    svcDiv.includes(nameEn) ||
    nameEn.includes(svcDiv) ||
    (idToken.length >= 4 && svcDiv.includes(idToken))
  );
}

function buildDivisionSearchCorpus(
  division: DivisionTemplate,
  services: CorporateService[]
): string {
  const linkedServices = services.filter(
    (svc) => svc.active && doesServiceMatchDivision(svc, division)
  );

  const chunks: string[] = [
    division.index,
    division.code,
    division.nameEs,
    division.nameEn,
    division.subtitleEs,
    division.subtitleEn,
    division.mottoEs,
    division.mottoEn,
    division.summaryEs,
    division.summaryEn,
    ...division.paragraphsEs,
    ...division.paragraphsEn,
    ...division.scopeEs,
    ...division.scopeEn,
  ];

  if (division.programs) {
    for (const prog of division.programs) {
      chunks.push(prog.nameEs, prog.nameEn);
      if (prog.detailEs) chunks.push(prog.detailEs);
      if (prog.detailEn) chunks.push(prog.detailEn);
    }
  }

  if (division.noteEs) chunks.push(division.noteEs);
  if (division.noteEn) chunks.push(division.noteEn);

  for (const svc of linkedServices) {
    chunks.push(svc.titleEs, svc.titleEn, svc.descriptionEs, svc.descriptionEn, svc.division);
  }

  return normalizeSearchText(chunks.join(' '));
}

export function filterAndSortDivisions(
  divisions: DivisionTemplate[],
  state: DivisionFilterState,
  services: CorporateService[],
  language: Language
): DivisionTemplate[] {
  const terms = normalizeSearchText(state.query)
    .split(/\s+/)
    .filter(Boolean);

  const filtered = divisions.filter((division) => {
    if (state.selectedCode !== 'all' && division.code !== state.selectedCode) {
      return false;
    }

    if (state.axis !== 'all' && division.accent !== state.axis) {
      return false;
    }

    if (state.feature === 'has-programs' && !(division.programs && division.programs.length > 0)) {
      return false;
    }
    if (state.feature === 'has-note' && !(division.noteEs || division.noteEn)) {
      return false;
    }
    if (state.feature === 'five-plus-areas' && division.scopeEs.length < 5) {
      return false;
    }

    if (terms.length > 0) {
      const corpus = buildDivisionSearchCorpus(division, services);
      return terms.every((term) => corpus.includes(term));
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const nameA = language === 'es' ? a.nameEs : a.nameEn;
    const nameB = language === 'es' ? b.nameEs : b.nameEn;
    switch (state.sort) {
      case 'name-asc':
        return nameA.localeCompare(nameB, language);
      case 'name-desc':
        return nameB.localeCompare(nameA, language);
      case 'scope-desc':
        return b.scopeEs.length - a.scopeEs.length || a.index.localeCompare(b.index);
      case 'code-asc':
        return a.code.localeCompare(b.code, language);
      case 'official':
      default:
        return a.index.localeCompare(b.index);
    }
  });

  return sorted;
}

export function buildFilterSummaryLabel(
  state: DivisionFilterState,
  language: Language
): string {
  const isEs = language === 'es';
  const parts: string[] = [];

  if (state.query.trim()) {
    parts.push(`${isEs ? 'Búsqueda' : 'Search'}: "${state.query.trim()}"`);
  }
  if (state.selectedCode !== 'all') {
    parts.push(`${isEs ? 'Código' : 'Code'}: ${state.selectedCode}`);
  }
  if (state.axis !== 'all') {
    const axisLabel =
      state.axis === 'gold'
        ? isEs
          ? 'Lujo, Cosmetología e Impacto Social'
          : 'Luxury, Cosmetology & Social Impact'
        : state.axis === 'blue'
          ? isEs
            ? 'Tecnología, Bienes y Raíces y Audiovisual'
            : 'Technology, Real Estate & Audiovisual'
          : isEs
            ? 'Bienestar Natural'
            : 'Natural Wellness';
    parts.push(`${isEs ? 'Eje' : 'Axis'}: ${axisLabel}`);
  }
  if (state.feature !== 'all') {
    const featLabel =
      state.feature === 'has-programs'
        ? isEs
          ? 'Con programas institucionales'
          : 'With institutional programs'
        : state.feature === 'has-note'
          ? isEs
            ? 'Con marco regulatorio / legal'
            : 'With regulatory / legal note'
          : isEs
            ? '5 o más áreas estratégicas'
            : '5+ strategic areas';
    parts.push(featLabel);
  }
  if (state.sort !== 'official') {
    const sortLabel =
      state.sort === 'name-asc'
        ? isEs
          ? 'Nombre A–Z'
          : 'Name A–Z'
        : state.sort === 'name-desc'
          ? isEs
            ? 'Nombre Z–A'
            : 'Name Z–A'
          : state.sort === 'scope-desc'
            ? isEs
              ? 'Más áreas estratégicas'
              : 'Most strategic areas'
            : isEs
              ? 'Código A–Z'
              : 'Code A–Z';
    parts.push(`${isEs ? 'Orden' : 'Sort'}: ${sortLabel}`);
  }

  return parts.join(' · ');
}
