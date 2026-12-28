import { useState } from 'react';
import {
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DivisionTemplate } from '../../config/demoData';
import { useApp } from '../../context/AppContext';
import {
  DivisionFeatureFilter,
  DivisionFilterState,
  DivisionIdentityAxis,
  DivisionSortKey,
  countActiveDivisionFilters,
  countAdvancedDivisionFilters,
} from '../../utils/divisionFilters';

interface DivisionsFilterBarProps {
  divisions: DivisionTemplate[];
  filters: DivisionFilterState;
  onChange: (next: DivisionFilterState) => void;
  onReset: () => void;
  matchedDivisionsCount: number;
  matchedServicesCount: number;
}

export function DivisionsFilterBar({
  divisions,
  filters,
  onChange,
  onReset,
  matchedDivisionsCount,
  matchedServicesCount,
}: DivisionsFilterBarProps) {
  const { language } = useApp();
  const isEs = language === 'es';
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const activeCount = countActiveDivisionFilters(filters);
  const advancedCount = countAdvancedDivisionFilters(filters);

  const update = (patch: Partial<DivisionFilterState>) => {
    onChange({ ...filters, ...patch });
  };

  const axisOptions: { value: DivisionIdentityAxis; labelEs: string; labelEn: string }[] = [
    { value: 'all', labelEs: 'Todos los ejes', labelEn: 'All axes' },
    { value: 'gold', labelEs: 'Lujo, Cosmetología e Impacto Social', labelEn: 'Luxury, Cosmetology & Social Impact' },
    { value: 'blue', labelEs: 'Tecnología, Bienes y Raíces y Audiovisual', labelEn: 'Technology, Real Estate & Audiovisual' },
    { value: 'green', labelEs: 'Bienestar Natural', labelEn: 'Natural Wellness' },
  ];

  const featureOptions: { value: DivisionFeatureFilter; labelEs: string; labelEn: string }[] = [
    { value: 'all', labelEs: 'Todas las divisiones', labelEn: 'All divisions' },
    { value: 'has-programs', labelEs: 'Con programas institucionales', labelEn: 'With institutional programs' },
    { value: 'has-note', labelEs: 'Con nota regulatoria / legal', labelEn: 'With regulatory / legal note' },
    { value: 'five-plus-areas', labelEs: '5 o más áreas estratégicas', labelEn: '5+ strategic areas' },
  ];

  const sortOptions: { value: DivisionSortKey; labelEs: string; labelEn: string }[] = [
    { value: 'official', labelEs: 'Orden oficial (01–07)', labelEn: 'Official order (01–07)' },
    { value: 'name-asc', labelEs: 'Nombre (A–Z)', labelEn: 'Name (A–Z)' },
    { value: 'name-desc', labelEs: 'Nombre (Z–A)', labelEn: 'Name (Z–A)' },
    { value: 'scope-desc', labelEs: 'Más áreas estratégicas', labelEn: 'Most strategic areas' },
    { value: 'code-asc', labelEs: 'Código (A–Z)', labelEn: 'Code (A–Z)' },
  ];

  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (filters.query.trim()) {
    activeChips.push({
      key: 'query',
      label: `${isEs ? 'Texto' : 'Text'}: "${filters.query.trim()}"`,
      onClear: () => update({ query: '' }),
    });
  }
  if (filters.selectedCode !== 'all') {
    const matchedDiv = divisions.find((d) => d.code === filters.selectedCode);
    activeChips.push({
      key: 'code',
      label: matchedDiv
        ? `${matchedDiv.code} · ${isEs ? matchedDiv.nameEs : matchedDiv.nameEn}`
        : filters.selectedCode,
      onClear: () => update({ selectedCode: 'all' }),
    });
  }
  if (filters.axis !== 'all') {
    const opt = axisOptions.find((o) => o.value === filters.axis);
    activeChips.push({
      key: 'axis',
      label: opt ? (isEs ? opt.labelEs : opt.labelEn) : filters.axis,
      onClear: () => update({ axis: 'all' }),
    });
  }
  if (filters.feature !== 'all') {
    const opt = featureOptions.find((o) => o.value === filters.feature);
    activeChips.push({
      key: 'feature',
      label: opt ? (isEs ? opt.labelEs : opt.labelEn) : filters.feature,
      onClear: () => update({ feature: 'all' }),
    });
  }
  if (filters.sort !== 'official') {
    const opt = sortOptions.find((o) => o.value === filters.sort);
    activeChips.push({
      key: 'sort',
      label: `${isEs ? 'Orden' : 'Sort'}: ${opt ? (isEs ? opt.labelEs : opt.labelEn) : filters.sort}`,
      onClear: () => update({ sort: 'official' }),
    });
  }

  return (
    <section
      aria-label={isEs ? 'Buscador y filtros de divisiones' : 'Divisions search and filters'}
      className="no-print pt-8 lg:pt-10 pb-2 section-veil"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl p-5 sm:p-6 surface-card-gold space-y-5">
          {/* Top Row: Search Input + Advanced Filters Toggle + Counter */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="divisions-search-input" className="sr-only">
                {isEs
                  ? 'Buscar en las siete divisiones corporativas'
                  : 'Search across the seven corporate divisions'}
              </label>
              <Search
                className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="divisions-search-input"
                type="search"
                value={filters.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder={
                  isEs
                    ? 'Buscar por división, código, servicio, programa, área estratégica o lema…'
                    : 'Search by division, code, service, program, strategic area, or motto…'
                }
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[#FCFBF6] dark:bg-[#041330] border border-[#061A40]/18 dark:border-[#D99A24]/35 focus:border-[#D99A24] focus:outline-none focus:ring-2 focus:ring-[#D99A24]/35 text-sm text-[#061A40] dark:text-[#F7F4E8] placeholder:text-[#536480] dark:placeholder:text-[#9CA3AF] transition-corporate"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={() => update({ query: '' })}
                  aria-label={isEs ? 'Limpiar búsqueda' : 'Clear search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md inline-flex items-center justify-center text-[#536480] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-[#FFD86A] hover:bg-[#061A40]/8 dark:hover:bg-white/10 transition-corporate cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                aria-expanded={advancedOpen}
                aria-controls="divisions-advanced-filters-panel"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border text-xs font-semibold transition-corporate whitespace-nowrap cursor-pointer ${
                  advancedOpen || advancedCount > 0
                    ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/75'
                    : 'bg-[#EFECE0]/85 dark:bg-[#041330]/90 text-[#061A40] dark:text-[#F7F4E8] border-[#061A40]/18 dark:border-[#D99A24]/35 hover:border-[#D99A24]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Filtros avanzados' : 'Advanced filters'}</span>
                {advancedCount > 0 && (
                  <span className="font-mono-tabular px-1.5 py-0.5 rounded bg-[#FFD86A] text-[#041330] text-[11px] font-bold leading-none">
                    {advancedCount}
                  </span>
                )}
              </button>

              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border border-[#061A40]/18 dark:border-[#D99A24]/35 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#FFD86A] transition-corporate whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEs ? 'Limpiar' : 'Reset'}</span>
                </button>
              )}

              <div className="px-3.5 py-2 min-h-[44px] rounded-xl border border-[#061A40]/12 dark:border-[#34D399]/30 bg-[#EFECE0]/65 dark:bg-[#041330]/70 flex flex-col justify-center text-right leading-tight">
                <span className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#34D399]">
                  {matchedDivisionsCount} / {divisions.length}{' '}
                  {isEs ? 'divisiones' : 'divisions'}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#C9CCD0]">
                  {matchedServicesCount} {isEs ? 'servicios' : 'services'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Division Code Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#34D399] mr-1">
              {isEs ? 'División:' : 'Division:'}
            </span>
            <button
              type="button"
              onClick={() => update({ selectedCode: 'all' })}
              aria-pressed={filters.selectedCode === 'all'}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-corporate cursor-pointer ${
                filters.selectedCode === 'all'
                  ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/75'
                  : 'bg-[#FCFBF6]/80 dark:bg-[#041330]/75 text-[#2B3D5E] dark:text-[#C9CCD0] border-[#061A40]/14 dark:border-[#D99A24]/25 hover:border-[#D99A24]/60'
              }`}
            >
              {isEs ? 'Todas' : 'All'}
            </button>
            {divisions.map((div) => {
              const isActive = filters.selectedCode === div.code;
              return (
                <button
                  key={div.id}
                  type="button"
                  onClick={() =>
                    update({ selectedCode: isActive ? 'all' : div.code })
                  }
                  aria-pressed={isActive}
                  title={isEs ? div.nameEs : div.nameEn}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-corporate cursor-pointer inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/75'
                      : 'bg-[#FCFBF6]/80 dark:bg-[#041330]/75 text-[#2B3D5E] dark:text-[#C9CCD0] border-[#061A40]/14 dark:border-[#D99A24]/25 hover:border-[#D99A24]/60'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#8A5510] dark:text-[#FFD86A]">
                    {div.index}
                  </span>
                  <span className="font-mono-tabular">{div.code}</span>
                </button>
              );
            })}
          </div>

          {/* Collapsible Advanced Filters Panel */}
          {advancedOpen && (
            <div
              id="divisions-advanced-filters-panel"
              className="filter-panel-enter pt-5 border-t border-[#061A40]/12 dark:border-[#D99A24]/25 grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="divisions-axis-select"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]"
                >
                  {isEs ? 'Eje corporativo' : 'Corporate axis'}
                </label>
                <select
                  id="divisions-axis-select"
                  value={filters.axis}
                  onChange={(e) =>
                    update({ axis: e.target.value as DivisionIdentityAxis })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#FCFBF6] dark:bg-[#041330] border border-[#061A40]/18 dark:border-[#D99A24]/35 focus:border-[#D99A24] focus:outline-none text-sm text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                >
                  {axisOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isEs ? opt.labelEs : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="divisions-feature-select"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]"
                >
                  {isEs ? 'Criterio del expediente' : 'Dossier criteria'}
                </label>
                <select
                  id="divisions-feature-select"
                  value={filters.feature}
                  onChange={(e) =>
                    update({ feature: e.target.value as DivisionFeatureFilter })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#FCFBF6] dark:bg-[#041330] border border-[#061A40]/18 dark:border-[#D99A24]/35 focus:border-[#D99A24] focus:outline-none text-sm text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                >
                  {featureOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isEs ? opt.labelEs : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="divisions-sort-select"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]"
                >
                  {isEs ? 'Ordenar resultados' : 'Sort results'}
                </label>
                <select
                  id="divisions-sort-select"
                  value={filters.sort}
                  onChange={(e) =>
                    update({ sort: e.target.value as DivisionSortKey })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#FCFBF6] dark:bg-[#041330] border border-[#061A40]/18 dark:border-[#D99A24]/35 focus:border-[#D99A24] focus:outline-none text-sm text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                >
                  {sortOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isEs ? opt.labelEs : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Active Filters Summary Row */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#061A40]/10 dark:border-[#D99A24]/20">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#536480] dark:text-[#C9CCD0]">
                {isEs ? 'Activos:' : 'Active:'}
              </span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onClear}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#D99A24]/45 bg-[#D99A24]/10 dark:bg-[#34D399]/10 text-xs font-medium text-[#061A40] dark:text-[#FFE37D] hover:border-[#D99A24] transition-corporate cursor-pointer"
                >
                  <span className="max-w-[240px] truncate">{chip.label}</span>
                  <X className="w-3 h-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
