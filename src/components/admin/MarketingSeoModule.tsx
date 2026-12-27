import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Megaphone,
  RotateCcw,
  Save,
  SearchCheck,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';

interface SeoRouteEntry {
  id: string;
  path: string;
  divisionCode: string;
  title: string;
  metaDescription: string;
  indexed: boolean;
  priority: string;
}

const STORAGE_KEY = 'ellohiwmcorporation_seo_routes_v1';

const DEFAULT_ROUTES: SeoRouteEntry[] = [
  {
    id: 'seo-home',
    path: '/',
    divisionCode: 'CORP',
    title: 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION · Ideas que Trascienden',
    metaDescription:
      'Corporación multidivisional de proyección internacional: alta perfumería, bienestar integral, tecnología EssenceTech, producción audiovisual y Fundación de los Milagros.',
    indexed: true,
    priority: '1.0',
  },
  {
    id: 'seo-kai',
    path: '/kai',
    divisionCode: 'KAI',
    title: 'Capa de Presentación Cósmica KAI · ELLOHIWM®',
    metaDescription:
      'Experiencia interactiva de constelaciones 3D, auras armónicas y audio cósmico sincronizado de ELLOHIWM®.',
    indexed: true,
    priority: '0.9',
  },
  {
    id: 'seo-maison',
    path: '/#divisiones',
    divisionCode: 'DIV-LUX',
    title: 'ELLOHIWM DIVINE MAISON FASHION · Alta Perfumería, Moda y Lujo',
    metaDescription:
      'Fragancias de autor, diseño contemporáneo y experiencias sensoriales de excelencia artesanal.',
    indexed: true,
    priority: '0.9',
  },
  {
    id: 'seo-tech',
    path: '/#tecnologia',
    divisionCode: 'DIV-TECH',
    title: 'ELLOHIWM EssenceTech · Inteligencia Aplicada al Bienestar',
    metaDescription:
      'Essence App, Essence Band y plataformas digitales diseñadas con privacidad y propósito humano.',
    indexed: true,
    priority: '0.8',
  },
  {
    id: 'seo-wellness',
    path: '/#creaciones',
    divisionCode: 'DIV-WELL',
    title: 'ELLOHIWM Universal Wellness · Bienestar y Autocuidado Natural',
    metaDescription:
      'Aceites esenciales, mezclas botánicas y cuidado corporal con transparencia de ingredientes.',
    indexed: true,
    priority: '0.8',
  },
  {
    id: 'seo-hope',
    path: '/#consejo',
    divisionCode: 'DIV-HOPE',
    title: 'MARGARITA UNIVERSAL HOPE FOUNDATION · Fundación de los Milagros',
    metaDescription:
      'Programas humanitarios Hope Kids, Hope Women, Hope Angels y Hope Labs para mujeres, niños y familias.',
    indexed: true,
    priority: '0.9',
  },
  {
    id: 'seo-studios',
    path: '/#servicios',
    divisionCode: 'DIV-CINE',
    title: 'ELLOHIWM CELESTIAR STUDIOS · Producción Audiovisual y Entretenimiento',
    metaDescription:
      'Narración cinematográfica, arte visual y experiencias creativas internacionales.',
    indexed: true,
    priority: '0.7',
  },
];

function loadRoutes(): SeoRouteEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROUTES;
    const parsed = JSON.parse(raw) as SeoRouteEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ROUTES;
  } catch {
    return DEFAULT_ROUTES;
  }
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface MarketingSeoModuleProps {
  inquiriesCount: number;
  onNavigateModule: (id: AdminModuleId) => void;
}

export function MarketingSeoModule({
  inquiriesCount,
  onNavigateModule,
}: MarketingSeoModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [routes, setRoutes] = useState<SeoRouteEntry[]>(() => loadRoutes());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Campaign UTM Builder
  const [utmTarget, setUtmTarget] = useState('/#divisiones');
  const [utmSource, setUtmSource] = useState('linkedin');
  const [utmMedium, setUtmMedium] = useState('institutional');
  const [utmCampaign, setUtmCampaign] = useState('lanzamiento_2026');
  const [copiedUtm, setCopiedUtm] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
    } catch {
      // Ignore storage quota errors
    }
  }, [routes]);

  const indexedCount = routes.filter((r) => r.indexed).length;
  const optimalTitlesCount = routes.filter((r) => r.title.length >= 25 && r.title.length <= 70).length;

  const startEdit = (entry: SeoRouteEntry) => {
    setEditingId(entry.id);
    setDraftTitle(entry.title);
    setDraftDesc(entry.metaDescription);
  };

  const saveEdit = (id: string) => {
    setRoutes((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              title: draftTitle.trim() || r.title,
              metaDescription: draftDesc.trim() || r.metaDescription,
            }
          : r
      )
    );
    setEditingId(null);
    setSavedNotice(isEs ? 'Metadatos SEO actualizados localmente.' : 'SEO metadata updated locally.');
    window.setTimeout(() => setSavedNotice(null), 2500);
  };

  const toggleIndex = (id: string) => {
    setRoutes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, indexed: !r.indexed } : r))
    );
  };

  const handleDownloadSitemap = () => {
    const today = new Date().toISOString().slice(0, 10);
    const urlsXml = routes
      .filter((r) => r.indexed)
      .map(
        (r) => `  <url>
    <loc>${BRAND.officialUrl}${r.path === '/' ? '' : r.path}</loc>
    <lastmod>${today}</lastmod>
    <priority>${r.priority}</priority>
  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
    downloadTextFile('sitemap.xml', xml, 'application/xml;charset=utf-8');
  };

  const handleDownloadRobots = () => {
    const robots = `User-agent: *
Allow: /
Disallow: /admin

Sitemap: ${BRAND.officialUrl}/sitemap.xml
`;
    downloadTextFile('robots.txt', robots, 'text/plain;charset=utf-8');
  };

  const builtUtmUrl = (() => {
    const base = `${BRAND.officialUrl}${utmTarget}`;
    const [pathPart, hashPart] = base.split('#');
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    const query = params.toString();
    return `${pathPart}${query ? `?${query}` : ''}${hashPart ? `#${hashPart}` : ''}`;
  })();

  const copyUtm = () => {
    navigator.clipboard.writeText(builtUtmUrl);
    setCopiedUtm(true);
    window.setTimeout(() => setCopiedUtm(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Marketing Digital, SEO y Presencia · Estructura EllohiwmCorporation'
              : 'Digital Marketing, SEO & Presence · EllohiwmCorporation Architecture'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Posicionamiento por División, Sitemap y Campañas'
              : 'Divisional SEO, Sitemap & Campaign Studio'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Controle la indexación en buscadores, metadatos OpenGraph, generación de sitemap.xml/robots.txt y enlaces UTM para cada división de ELLOHIWM®.'
              : 'Control search engine indexability, OpenGraph metadata, sitemap.xml/robots.txt exports, and tracked UTM links for every ELLOHIWM® division.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadSitemap}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>sitemap.xml</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadRobots}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>robots.txt</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('cms')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
            <span>{isEs ? 'Bandeja CMS' : 'CMS Inbox'}</span>
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Rutas indexables' : 'Indexable routes'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {indexedCount}/{routes.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Títulos SEO óptimos' : 'Optimal SEO titles'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {optimalTitlesCount}/{routes.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Dominio canónico' : 'Canonical domain'}
          </p>
          <p className="font-mono-tabular text-xs font-semibold text-[#06489A] dark:text-[#21A8F6] pt-2 truncate">
            {BRAND.officialDomain}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Consultas recibidas' : 'Captured inquiries'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {inquiriesCount}
          </p>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-lg px-4 py-2.5 border border-[#487A35]/40 bg-[#487A35]/10 text-xs font-medium text-[#2E5420] dark:text-[#86C46D]">
          {savedNotice}
        </div>
      )}

      {/* SEO Route Table / Inline Editor */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <SearchCheck className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6]" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Metadatos SEO por Sección y División' : 'SEO Metadata by Section & Division'}
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setRoutes(DEFAULT_ROUTES)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-xs text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Restablecer' : 'Reset'}</span>
          </button>
        </div>

        <div className="divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/10">
          {routes.map((entry) => {
            const isEditing = editingId === entry.id;
            return (
              <div key={entry.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-tabular text-xs font-semibold text-[#8A5510] dark:text-[#FFD86A] shrink-0">
                      {entry.divisionCode}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] truncate">
                      {BRAND.officialUrl}
                      {entry.path === '/' ? '' : entry.path}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleIndex(entry.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                        entry.indexed
                          ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                          : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                      }`}
                    >
                      {entry.indexed ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{entry.indexed ? 'Index' : 'NoIndex'}</span>
                    </button>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="px-2.5 py-1 rounded-md border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                      >
                        {isEs ? 'Editar SEO' : 'Edit SEO'}
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                        {isEs ? 'Título SEO' : 'SEO Title'} ({draftTitle.length} car.)
                      </label>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                        {isEs ? 'Meta descripción' : 'Meta description'} ({draftDesc.length} car.)
                      </label>
                      <textarea
                        rows={2}
                        value={draftDesc}
                        onChange={(e) => setDraftDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-white/15 text-xs font-medium text-[#536480] dark:text-[#C9CCD0] cursor-pointer"
                      >
                        {isEs ? 'Cancelar' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(entry.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-[#FFD86A]" />
                        <span>{isEs ? 'Guardar' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#06489A] dark:text-[#21A8F6]">
                      {entry.title}
                    </p>
                    <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                      {entry.metaDescription}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Campaign UTM Link Studio */}
      <section className="rounded-xl p-6 surface-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Generador de Enlaces de Campaña (UTM)' : 'Campaign Link Builder (UTM)'}
            </h4>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('domains')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
          >
            <span>{isEs ? 'Ver portafolio de dominios' : 'View domain portfolio'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Sección destino' : 'Destination route'}
            </label>
            <select
              value={utmTarget}
              onChange={(e) => setUtmTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            >
              {routes.map((r) => (
                <option key={r.id} value={r.path}>
                  {r.divisionCode} · {r.path}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              utm_source
            </label>
            <input
              type="text"
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              utm_medium
            </label>
            <input
              type="text"
              value={utmMedium}
              onChange={(e) => setUtmMedium(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              utm_campaign
            </label>
            <input
              type="text"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#061A40]/5 dark:bg-white/5 border border-[#061A40]/10 dark:border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0" aria-hidden="true" />
            <code className="font-mono-tabular text-xs text-[#061A40] dark:text-[#F7F4E8] truncate">
              {builtUtmUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={copyUtm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedUtm ? <Check className="w-3.5 h-3.5 text-[#FFD86A]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUtm ? (isEs ? 'Copiado' : 'Copied') : (isEs ? 'Copiar enlace' : 'Copy link')}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
