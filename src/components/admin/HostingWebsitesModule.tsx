import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  DatabaseBackup,
  ExternalLink,
  Globe,
  HardDrive,
  Layers,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';

type SiteEnv = 'production' | 'staging' | 'maintenance';

interface HostedProperty {
  id: string;
  nameEs: string;
  nameEn: string;
  domain: string;
  divisionCode: string;
  env: SiteEnv;
  cdnEnabled: boolean;
  httpsForce: boolean;
  storageUsedMb: number;
  storageQuotaMb: number;
  runtime: string;
  lastDeploy: string;
  linkedAppView?: 'presentation' | 'public';
}

interface SnapshotRecord {
  id: string;
  propertyId: string;
  propertyLabel: string;
  createdAt: string;
  sizeMb: number;
  note: string;
}

const SITES_KEY = 'ellohiwmcorporation_hosting_sites_v1';
const SNAPSHOTS_KEY = 'ellohiwmcorporation_hosting_snaps_v1';

const DEFAULT_SITES: HostedProperty[] = [
  {
    id: 'site-portal',
    nameEs: 'Página Corporativa Principal ELLOHIWM®',
    nameEn: 'ELLOHIWM® Main Corporate Page',
    domain: 'www.ellohiwmuniversal.studio.cosmic',
    divisionCode: 'CORP',
    env: 'production',
    cdnEnabled: true,
    httpsForce: true,
    storageUsedMb: 412,
    storageQuotaMb: 2048,
    runtime: 'Edge SPA · Vite + TLS 1.3',
    lastDeploy: '2026-12-22 18:40',
    linkedAppView: 'public',
  },
  {
    id: 'site-kai',
    nameEs: 'Capa de Presentación Cósmica KAI',
    nameEn: 'KAI Cosmic Presentation Layer',
    domain: 'www.ellohiwmuniversal.studio.cosmic',
    divisionCode: 'KAI',
    env: 'production',
    cdnEnabled: true,
    httpsForce: true,
    storageUsedMb: 184,
    storageQuotaMb: 1024,
    runtime: 'Interactive Canvas + Web Audio 3D',
    lastDeploy: '2026-12-23 15:10',
    linkedAppView: 'presentation',
  },
  {
    id: 'site-maison',
    nameEs: 'Catálogo Divine Maison Fashion & Wellness',
    nameEn: 'Divine Maison Fashion & Wellness Showcase',
    domain: 'fashion.ellohiwmuniversal.cosmic',
    divisionCode: 'DIV-LUX / DIV-WELL',
    env: 'production',
    cdnEnabled: true,
    httpsForce: true,
    storageUsedMb: 295,
    storageQuotaMb: 1024,
    runtime: 'Managed Cloud Web · Global CDN',
    lastDeploy: '2026-12-20 11:25',
    linkedAppView: 'public',
  },
  {
    id: 'site-essencetech',
    nameEs: 'Ecosistema Digital EssenceTech & Bienestar IA',
    nameEn: 'EssenceTech Digital Ecosystem & Wellness AI',
    domain: 'essencetech.ellohiwmuniversal.cosmic',
    divisionCode: 'DIV-TECH',
    env: 'production',
    cdnEnabled: true,
    httpsForce: true,
    storageUsedMb: 520,
    storageQuotaMb: 2048,
    runtime: 'Cloud App Runtime · Node 22 + WebGL',
    lastDeploy: '2026-12-21 16:05',
    linkedAppView: 'public',
  },
  {
    id: 'site-foundation',
    nameEs: 'Santuario Digital Fundación de los Milagros',
    nameEn: 'Foundation of Miracles Digital Sanctuary',
    domain: 'fundacion.ellohiwmuniversal.cosmic',
    divisionCode: 'DIV-HOPE',
    env: 'production',
    cdnEnabled: true,
    httpsForce: true,
    storageUsedMb: 268,
    storageQuotaMb: 1024,
    runtime: 'Managed Cloud Web · Media CDN',
    lastDeploy: '2026-12-19 09:50',
    linkedAppView: 'public',
  },
  {
    id: 'site-studios',
    nameEs: 'Hub Audiovisual Celestiar Studios',
    nameEn: 'Celestiar Studios Audiovisual Hub',
    domain: 'studios.ellohiwmuniversal.cosmic',
    divisionCode: 'DIV-CINE',
    env: 'staging',
    cdnEnabled: false,
    httpsForce: true,
    storageUsedMb: 146,
    storageQuotaMb: 1024,
    runtime: 'Staging Preview Container',
    lastDeploy: '2026-12-18 14:15',
    linkedAppView: 'public',
  },
];

const DEFAULT_SNAPSHOTS: SnapshotRecord[] = [
  {
    id: 'snap-1',
    propertyId: 'site-portal',
    propertyLabel: 'www.ellohiwmuniversal.studio.cosmic',
    createdAt: '2026-12-22 18:35',
    sizeMb: 412,
    note: 'Respaldo previo a actualización institucional y sellos de distinción',
  },
  {
    id: 'snap-2',
    propertyId: 'site-kai',
    propertyLabel: 'www.ellohiwmuniversal.studio.cosmic',
    createdAt: '2026-12-23 15:02',
    sizeMb: 184,
    note: 'Instantánea KAI con constelaciones 3D y audio cósmico sincronizado',
  },
];

function loadSites(): HostedProperty[] {
  try {
    const raw = localStorage.getItem(SITES_KEY);
    if (!raw) return DEFAULT_SITES;
    const parsed = JSON.parse(raw) as HostedProperty[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SITES;
    return parsed.map((s) =>
      s.domain === 'kai.ellohiwmuniversal.cosmic' ||
      s.domain === 'www.ellohiwmuniversal.studio.cosmic/presentacion'
        ? { ...s, domain: 'www.ellohiwmuniversal.studio.cosmic' }
        : s
    );
  } catch {
    return DEFAULT_SITES;
  }
}

function loadSnapshots(): SnapshotRecord[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return DEFAULT_SNAPSHOTS;
    const parsed = JSON.parse(raw) as SnapshotRecord[];
    return Array.isArray(parsed)
      ? parsed.map((s) =>
          s.propertyLabel === 'kai.ellohiwmuniversal.cosmic' ||
          s.propertyLabel === 'www.ellohiwmuniversal.studio.cosmic/presentacion'
            ? { ...s, propertyLabel: 'www.ellohiwmuniversal.studio.cosmic' }
            : s
        )
      : DEFAULT_SNAPSHOTS;
  } catch {
    return DEFAULT_SNAPSHOTS;
  }
}

interface HostingWebsitesModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

export function HostingWebsitesModule({ onNavigateModule }: HostingWebsitesModuleProps) {
  const { language, setView } = useApp();
  const isEs = language === 'es';

  const [sites, setSites] = useState<HostedProperty[]>(() => loadSites());
  const [snapshots, setSnapshots] = useState<SnapshotRecord[]>(() => loadSnapshots());
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [selectedSnapshotSite, setSelectedSnapshotSite] = useState<string>('site-portal');
  const [snapshotNote, setSnapshotNote] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(SITES_KEY, JSON.stringify(sites));
    } catch {
      // Ignore storage quota errors
    }
  }, [sites]);

  useEffect(() => {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
    } catch {
      // Ignore storage quota errors
    }
  }, [snapshots]);

  const totalUsedMb = sites.reduce((acc, s) => acc + s.storageUsedMb, 0);
  const totalQuotaMb = sites.reduce((acc, s) => acc + s.storageQuotaMb, 0);
  const productionCount = sites.filter((s) => s.env === 'production').length;
  const cdnActiveCount = sites.filter((s) => s.cdnEnabled).length;

  const updateEnv = (id: string, env: SiteEnv) => {
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setSites((prev) =>
      prev.map((site) => (site.id === id ? { ...site, env, lastDeploy: stamp } : site))
    );
  };

  const toggleCdn = (id: string) => {
    setSites((prev) =>
      prev.map((site) => (site.id === id ? { ...site, cdnEnabled: !site.cdnEnabled } : site))
    );
  };

  const toggleHttps = (id: string) => {
    setSites((prev) =>
      prev.map((site) => (site.id === id ? { ...site, httpsForce: !site.httpsForce } : site))
    );
  };

  const handlePurgeCache = (targetLabel: string) => {
    setCacheMessage(
      isEs
        ? `Caché CDN purgada correctamente para ${targetLabel}.`
        : `CDN cache successfully purged for ${targetLabel}.`
    );
    window.setTimeout(() => setCacheMessage(null), 3500);
  };

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const target = sites.find((s) => s.id === selectedSnapshotSite) || sites[0];
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const nextSnap: SnapshotRecord = {
      id: `snap-${Date.now()}`,
      propertyId: target.id,
      propertyLabel: target.domain,
      createdAt: stamp,
      sizeMb: target.storageUsedMb,
      note:
        snapshotNote.trim() ||
        (isEs
          ? 'Instantánea manual de configuración administrativa'
          : 'Manual administrative configuration snapshot'),
    };
    setSnapshots((prev) => [nextSnap, ...prev]);
    setSnapshotNote('');
  };

  const handleReset = () => {
    setSites(DEFAULT_SITES);
    setSnapshots(DEFAULT_SNAPSHOTS);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Hosting Cloud y Sitios Web · Consola Integrada'
              : 'Cloud Hosting & Websites · Integrated Console'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Entornos Alojados de ELLOHIWM® y Capa KAI'
              : 'ELLOHIWM® Hosted Environments & KAI Layer'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Administre entornos de Producción y Staging, aceleración CDN, forzado HTTPS y puntos de restauración vinculados al CMS corporativo y al portafolio de dominios.'
              : 'Manage Production and Staging environments, CDN acceleration, forced HTTPS, and restore snapshots connected to the corporate CMS and domain portfolio.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handlePurgeCache(isEs ? 'toda la red ELLOHIWM®' : 'the entire ELLOHIWM® network')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Purgar caché global' : 'Purge global CDN'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('cms')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Abrir CMS Web' : 'Open Web CMS'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs text-[#536480] dark:text-[#C9CCD0] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Restablecer' : 'Reset'}</span>
          </button>
        </div>
      </section>

      {cacheMessage && (
        <div className="rounded-lg px-4 py-3 border border-[#487A35]/40 bg-[#487A35]/10 text-xs font-medium text-[#2E5420] dark:text-[#86C46D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{cacheMessage}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Sitios en Producción' : 'Sites in Production'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {productionCount}/{sites.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Aceleración CDN activa' : 'Active CDN acceleration'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {cdnActiveCount}/{sites.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Almacenamiento utilizado' : 'Storage allocated'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {(totalUsedMb / 1024).toFixed(2)}{' '}
            <span className="text-xs font-normal text-[#536480] dark:text-[#98A9C4]">
              / {(totalQuotaMb / 1024).toFixed(1)} GB
            </span>
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Copias de seguridad' : 'Saved snapshots'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {snapshots.length}
          </p>
        </div>
      </div>

      {/* Hosted Properties Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {sites.map((site) => {
          const pct = Math.min(100, Math.round((site.storageUsedMb / site.storageQuotaMb) * 100));
          return (
            <article key={site.id} className="rounded-xl p-5 surface-card space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {site.divisionCode === 'KAI' ? (
                        <Sparkles className="w-4 h-4 text-[#D99A24] shrink-0" aria-hidden="true" />
                      ) : (
                        <Server className="w-4 h-4 text-[#06489A] dark:text-[#21A8F6] shrink-0" aria-hidden="true" />
                      )}
                      <h4 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                        {isEs ? site.nameEs : site.nameEn}
                      </h4>
                    </div>
                    <p className="font-mono-tabular text-xs text-[#536480] dark:text-[#98A9C4] truncate">
                      {site.domain} · {site.divisionCode}
                    </p>
                  </div>

                  <select
                    value={site.env}
                    onChange={(e) => updateEnv(site.id, e.target.value as SiteEnv)}
                    aria-label={isEs ? 'Entorno de despliegue' : 'Deployment environment'}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer shrink-0 ${
                      site.env === 'production'
                        ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                        : site.env === 'staging'
                        ? 'border-[#06489A]/40 bg-[#06489A]/10 text-[#06489A] dark:text-[#21A8F6]'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <option value="production">{isEs ? 'Producción' : 'Production'}</option>
                    <option value="staging">Staging</option>
                    <option value="maintenance">{isEs ? 'Mantenimiento' : 'Maintenance'}</option>
                  </select>
                </div>

                {/* Runtime & Storage Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#536480] dark:text-[#C9CCD0]">
                    <span className="inline-flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{site.runtime}</span>
                    </span>
                    <span className="font-mono-tabular">
                      {site.storageUsedMb} MB / {site.storageQuotaMb} MB ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#061A40]/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#06489A] dark:bg-[#21A8F6]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Infrastructure Toggles */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleCdn(site.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                      site.cdnEnabled
                        ? 'border-[#06489A]/40 bg-[#06489A]/10 text-[#06489A] dark:text-[#21A8F6]'
                        : 'border-[#061A40]/15 dark:border-white/15 text-[#536480] dark:text-[#C9CCD0]'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>CDN: {site.cdnEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHttps(site.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-corporate ${
                      site.httpsForce
                        ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>HTTPS: {site.httpsForce ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePurgeCache(site.domain)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-[#061A40]/15 dark:border-[#C9CCD0]/18 hover:border-[#D99A24] text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>{isEs ? 'Purgar caché' : 'Purge cache'}</span>
                  </button>
                </div>
              </div>

              {/* Footer Links */}
              <div className="pt-3 border-t border-[#061A40]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                  {isEs ? 'Despliegue:' : 'Deploy:'} {site.lastDeploy}
                </span>
                <div className="flex items-center gap-3">
                  {site.linkedAppView && (
                    <button
                      type="button"
                      onClick={() => setView(site.linkedAppView!)}
                      className="inline-flex items-center gap-1 font-medium text-[#8A5510] dark:text-[#FFD86A] hover:underline cursor-pointer"
                    >
                      <span>{isEs ? 'Abrir vista' : 'Open view'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateModule('domains')}
                    className="inline-flex items-center gap-1 font-medium text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                  >
                    <span>{isEs ? 'Dominio' : 'Domain'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Backups & Snapshots Manager */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <DatabaseBackup className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Copias de Seguridad e Instantáneas' : 'Backups & Restore Snapshots'}
            </h4>
          </div>
          <span className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Retención local administrativa' : 'Local administrative retention'}
          </span>
        </div>

        <form
          onSubmit={handleCreateSnapshot}
          className="p-6 border-b border-[#061A40]/10 dark:border-white/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4 space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Sitio alojado' : 'Hosted property'}
            </label>
            <select
              value={selectedSnapshotSite}
              onChange={(e) => setSelectedSnapshotSite(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            >
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.domain}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-5 space-y-1">
            <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
              {isEs ? 'Nota de respaldo' : 'Snapshot note'}
            </label>
            <input
              type="text"
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder={
                isEs ? 'Ej. Previo a publicación divisional Q1' : 'e.g. Pre-release divisional publish Q1'
              }
              className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{isEs ? 'Crear respaldo' : 'Create snapshot'}</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
          {snapshots.map((snap) => (
            <div
              key={snap.id}
              className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5">
                <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  {snap.propertyLabel}
                </p>
                <p className="text-[#536480] dark:text-[#C9CCD0]">{snap.note}</p>
              </div>
              <div className="flex items-center gap-4 shrink-0 font-mono-tabular text-[#536480] dark:text-[#98A9C4]">
                <span>{snap.sizeMb} MB</span>
                <span>{snap.createdAt}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
