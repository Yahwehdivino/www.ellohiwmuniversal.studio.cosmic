import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  GitBranch,
  Globe,
  Monitor,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { MicrosoftStoreOAuthPanel } from './MicrosoftStoreOAuthPanel';

type StoreTargetId = 'microsoft-store' | 'apple-app-store' | 'google-play';

interface AppBranchConfig {
  divisionId: string;
  divisionCode: string;
  divisionName: string;
  appName: string;
  shortName: string;
  version: string;
  buildNumber: number;
  gitBranch: string;
  cloudOrigin: string;
  appSubdomain: string;
  canonicalDomain: string;
  firebaseProjectId: string;
  androidPackageName: string;
  appleBundleId: string;
  microsoftPackageIdentity: string;
  enabledStores: Record<StoreTargetId, boolean>;
  updatedAt: string;
}

interface AssetCheck {
  key: string;
  path: string;
  labelEs: string;
  labelEn: string;
  exists: boolean;
  sizeBytes: number;
}

interface StoreTargetStatus {
  id: StoreTargetId;
  nameEs: string;
  nameEn: string;
  format: string;
  identifier: string;
  associationPath: string;
  portalUrl: string;
  enabled: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  credentialsReady: boolean;
  status: 'disabled' | 'ready_for_submission' | 'awaiting_store_credentials' | 'assets_incomplete';
}

interface StatusReport {
  ok: boolean;
  config: AppBranchConfig;
  cloud: {
    connected: boolean;
    firebaseProjectId: string;
    canonicalDomain: string;
    appSubdomain: string;
    serviceWorkerPath: string;
    manifestPath: string;
    wellKnownPaths: string[];
  };
  assets: AssetCheck[];
  assetReadinessPct: number;
  stores: StoreTargetStatus[];
  checkedAt: string;
}

export function EssenceAppCloudModule() {
  const { language } = useApp();
  const isEs = language === 'es';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState<StatusReport | null>(null);
  const [draft, setDraft] = useState<AppBranchConfig | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/essencetech/app-branch/status');
      if (!res.ok) throw new Error('HTTP error');
      const data = (await res.json()) as StatusReport;
      setReport(data);
      setDraft(data.config);
    } catch {
      setNotice({
        kind: 'err',
        text: isEs
          ? 'No se pudo cargar el estado de la rama App & Nube.'
          : 'Could not load App & Cloud branch status.',
      });
    } finally {
      setLoading(false);
    }
  }, [isEs]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/essencetech/app-branch/association', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: draft.appName,
          shortName: draft.shortName,
          gitBranch: draft.gitBranch,
          version: draft.version,
          buildNumber: draft.buildNumber,
          cloudOrigin: draft.cloudOrigin,
          androidPackageName: draft.androidPackageName,
          appleBundleId: draft.appleBundleId,
          microsoftPackageIdentity: draft.microsoftPackageIdentity,
          enabledStores: draft.enabledStores,
        }),
      });
      const data = (await res.json()) as StatusReport & { error?: string };
      if (!res.ok || !data.ok) {
        setNotice({
          kind: 'err',
          text: data.error || (isEs ? 'Error al guardar la asociación.' : 'Failed to save association.'),
        });
        return;
      }
      setReport(data);
      setDraft(data.config);
      setNotice({
        kind: 'ok',
        text: isEs
          ? 'Asociación DIV-TECH → Rama App → Nube guardada correctamente.'
          : 'DIV-TECH → App Branch → Cloud association saved.',
      });
    } catch {
      setNotice({
        kind: 'err',
        text: isEs ? 'Error de red al guardar.' : 'Network error while saving.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ellohiwmuniversal.studio.cosmic';
  const inputCls =
    'w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs text-[#061A40] dark:text-[#F7F4E8]';

  const storeIcon = (id: StoreTargetId) => {
    if (id === 'microsoft-store') return Monitor;
    return Smartphone;
  };

  const statusBadge = (status: StoreTargetStatus['status']) => {
    if (status === 'ready_for_submission') {
      return {
        label: isEs ? 'Lista para enviar' : 'Ready to submit',
        cls: 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]',
        Icon: CheckCircle2,
      };
    }
    if (status === 'disabled') {
      return {
        label: isEs ? 'Deshabilitada' : 'Disabled',
        cls: 'border-[#061A40]/15 bg-[#061A40]/5 text-[#536480] dark:border-[#C9CCD0]/20 dark:bg-white/5 dark:text-[#98A9C4]',
        Icon: AlertCircle,
      };
    }
    if (status === 'assets_incomplete') {
      return {
        label: isEs ? 'Activos incompletos' : 'Assets incomplete',
        cls: 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]',
        Icon: AlertCircle,
      };
    }
    return {
      label: isEs ? 'Pendiente credenciales tienda' : 'Store credentials pending',
      cls: 'border-[#D99A24]/45 bg-[#D99A24]/10 text-[#8A5510] dark:text-[#FFD86A]',
      Icon: AlertCircle,
    };
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold border border-[#D99A24]/45 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8A5510] dark:text-[#FFD86A]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>DIV-TECH · ELLOHIWM EssenceTech</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Rama de App y Publicación en la Nube'
                : 'App Branch & Cloud Store Publishing'}
            </h2>
            <p className="text-xs text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
              {isEs
                ? 'Asocia oficialmente la División de Tecnología (ELLOHIWM EssenceTech) con la rama de aplicación ELLOHIWM Essence App, conectada a la nube corporativa y preparada para empaquetado en Microsoft Store (MSIX), Apple App Store (iOS/Capacitor) y Google Play (Android/TWA).'
                : 'Links the Technology & Innovation Division (ELLOHIWM EssenceTech) to the ELLOHIWM Essence App branch, connected to corporate cloud services and prepared for Microsoft Store (MSIX), Apple App Store (iOS/Capacitor), and Google Play (Android/TWA).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/25 bg-white/80 dark:bg-[#041330] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEs ? 'Verificar estado' : 'Refresh status'}</span>
            </button>
          </div>
        </div>

        {/* Association Flow Strip */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            {
              step: '01',
              title: isEs ? 'División Tecnología' : 'Technology Division',
              value: 'DIV-TECH · EssenceTech',
              sub: isEs ? 'División corporativa 02' : 'Corporate division 02',
              Icon: Sparkles,
            },
            {
              step: '02',
              title: isEs ? 'Rama de App' : 'App Branch',
              value: draft?.gitBranch || 'app/essencetech-store-release',
              sub: `${draft?.appName || 'ELLOHIWM Essence App'} · v${draft?.version || '1.0.0'}`,
              Icon: GitBranch,
            },
            {
              step: '03',
              title: isEs ? 'Nube Corporativa' : 'Cloud Link',
              value: report?.cloud.canonicalDomain || 'www.ellohiwmuniversal.studio.cosmic',
              sub: report?.cloud.firebaseProjectId || 'ai-studio-52a67c79-1d1c-4117-ba83-b7d03f812d4e',
              Icon: Cloud,
            },
            {
              step: '04',
              title: isEs ? 'Activos de Tienda' : 'Store Package Assets',
              value: report ? `${report.assetReadinessPct}%` : '—',
              sub: report
                ? `${report.assets.filter((a) => a.exists).length}/${report.assets.length} ${
                    isEs ? 'archivos verificados' : 'verified files'
                  }`
                : isEs
                ? 'Verificando…'
                : 'Checking…',
              Icon: Globe,
            },
          ].map((node) => {
            const NodeIcon = node.Icon;
            return (
              <div
                key={node.step}
                className="rounded-lg p-3.5 bg-white/80 dark:bg-[#041330]/85 border border-[#061A40]/10 dark:border-[#C9CCD0]/15 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                  <span>{node.step} · {node.title}</span>
                  <NodeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </div>
                <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                  {node.value}
                </p>
                <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] truncate">
                  {node.sub}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-lg px-4 py-2.5 text-xs border ${
            notice.kind === 'ok'
              ? 'border-[#487A35]/40 bg-[#487A35]/10 text-[#2E5420] dark:text-[#86C46D]'
              : 'border-[#B8281A]/40 bg-[#B8281A]/10 text-[#B8281A] dark:text-[#F48A7E]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Store Targets: Microsoft Store, Apple App Store, Google Play */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(report?.stores || []).map((store) => {
          const Icon = storeIcon(store.id);
          const badge = statusBadge(store.status);
          const BadgeIcon = badge.Icon;
          const configTarget =
            store.id === 'microsoft-store'
              ? 'microsoft-msix'
              : store.id === 'apple-app-store'
              ? 'ios-capacitor'
              : 'twa-android';
          const assocUrl = `${origin}${store.associationPath}`;

          return (
            <section
              key={store.id}
              className="rounded-xl p-5 surface-card border border-[#061A40]/12 dark:border-[#C9CCD0]/15 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#06489A] dark:text-[#66C4FF] shrink-0" />
                    <h3 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8] truncate">
                      {isEs ? store.nameEs : store.nameEn}
                    </h3>
                  </div>
                  <p className="font-mono-tabular text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    {store.format}
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={draft?.enabledStores[store.id] ?? store.enabled}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            enabledStores: { ...prev.enabledStores, [store.id]: e.target.checked },
                          }
                        : prev
                    )
                  }
                  aria-label={store.nameEs}
                  className="mt-1 cursor-pointer"
                />
              </div>

              <span
                className={`inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular font-medium ${badge.cls}`}
              >
                <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{badge.label}</span>
              </span>

              <div className="space-y-2 text-[11px]">
                <div>
                  <p className="text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Identificador de paquete' : 'Package / Bundle ID'}
                  </p>
                  <p className="font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] break-all">
                    {store.identifier}
                  </p>
                </div>

                <div>
                  <p className="text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? 'Endpoint de verificación' : 'Domain association endpoint'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <code className="font-mono-tabular text-[10px] text-[#06489A] dark:text-[#66C4FF] truncate flex-1">
                      {store.associationPath}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(store.id, assocUrl)}
                      className="p-1 rounded border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] cursor-pointer shrink-0"
                      aria-label={`Copy ${store.associationPath}`}
                    >
                      {copiedKey === store.id ? (
                        <Check className="w-3 h-3 text-[#2E5420] dark:text-[#86C46D]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {store.missingEnvVars.length > 0 && (
                  <div className="rounded-lg p-2.5 bg-[#061A40]/[0.04] dark:bg-white/[0.04] space-y-1">
                    <p className="text-[10px] uppercase tracking-[0.1em] text-[#8A5510] dark:text-[#FFD86A] font-mono-tabular">
                      {isEs ? 'Variables pendientes (Settings > Secrets)' : 'Pending secrets (Settings > Secrets)'}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#2B3D5E] dark:text-[#C9CCD0] break-all">
                      {store.missingEnvVars.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-auto pt-2 border-t border-[#061A40]/8 dark:border-[#C9CCD0]/12 flex flex-wrap gap-2">
                <a
                  href={`/api/essencetech/app-branch/config/${configTarget}`}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEs ? 'Descargar config' : 'Download config'}</span>
                </a>
                <a
                  href={store.associationPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 text-xs text-[#061A40] dark:text-[#F7F4E8] hover:border-[#D99A24]"
                >
                  <span>{isEs ? 'Ver JSON' : 'Inspect JSON'}</span>
                </a>
              </div>
            </section>
          );
        })}
      </div>

      {/* Microsoft Store OAuth 2.0 & Direct Publishing */}
      <MicrosoftStoreOAuthPanel />

      {/* App Branch & Cloud Configuration Form + Verified Asset Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 rounded-xl p-6 surface-card space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Configuración de Rama y Asociación en la Nube' : 'Branch & Cloud Association Settings'}
            </h3>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !draft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] text-[#F7F4E8] text-xs font-medium hover:bg-[#053A7D] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? (isEs ? 'Guardando…' : 'Saving…') : isEs ? 'Guardar asociación' : 'Save association'}</span>
            </button>
          </div>

          {draft && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Nombre oficial de la App' : 'Official App Name'}
                </span>
                <input
                  value={draft.appName}
                  onChange={(e) => setDraft({ ...draft, appName: e.target.value })}
                  className={inputCls}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Nombre corto (máx. 12 caract.)' : 'Short name (max 12 chars)'}
                </span>
                <input
                  maxLength={12}
                  value={draft.shortName}
                  onChange={(e) => setDraft({ ...draft, shortName: e.target.value })}
                  className={inputCls}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'Rama Git de publicación' : 'Release Git Branch'}
                </span>
                <input
                  value={draft.gitBranch}
                  onChange={(e) => setDraft({ ...draft, gitBranch: e.target.value })}
                  className={`${inputCls} font-mono-tabular`}
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                    {isEs ? 'Versión (semver)' : 'Version (semver)'}
                  </span>
                  <input
                    value={draft.version}
                    onChange={(e) => setDraft({ ...draft, version: e.target.value })}
                    className={`${inputCls} font-mono-tabular`}
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">Build</span>
                  <input
                    type="number"
                    min={1}
                    value={draft.buildNumber}
                    onChange={(e) => setDraft({ ...draft, buildNumber: Number(e.target.value) || 1 })}
                    className={`${inputCls} font-mono-tabular`}
                  />
                </label>
              </div>

              <label className="space-y-1 text-xs md:col-span-2">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  {isEs ? 'URL HTTPS de origen en la nube' : 'Cloud HTTPS Origin URL'}
                </span>
                <input
                  value={draft.cloudOrigin}
                  onChange={(e) => setDraft({ ...draft, cloudOrigin: e.target.value })}
                  className={`${inputCls} font-mono-tabular`}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  Android Package ID
                </span>
                <input
                  value={draft.androidPackageName}
                  onChange={(e) => setDraft({ ...draft, androidPackageName: e.target.value })}
                  className={`${inputCls} font-mono-tabular`}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  Apple Bundle ID
                </span>
                <input
                  value={draft.appleBundleId}
                  onChange={(e) => setDraft({ ...draft, appleBundleId: e.target.value })}
                  className={`${inputCls} font-mono-tabular`}
                />
              </label>

              <label className="space-y-1 text-xs md:col-span-2">
                <span className="font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                  Microsoft Store Package Identity
                </span>
                <input
                  value={draft.microsoftPackageIdentity}
                  onChange={(e) => setDraft({ ...draft, microsoftPackageIdentity: e.target.value })}
                  className={`${inputCls} font-mono-tabular`}
                />
              </label>
            </div>
          )}
        </section>

        <section className="xl:col-span-5 rounded-xl p-6 surface-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Activos Verificados en Disco' : 'Verified Package Assets'}
            </h3>
            <span className="font-mono-tabular text-xs font-semibold text-[#2E5420] dark:text-[#86C46D]">
              {report ? `${report.assetReadinessPct}%` : '—'}
            </span>
          </div>

          <div className="divide-y divide-[#061A40]/10 dark:divide-[#C9CCD0]/12">
            {(report?.assets || []).map((asset) => (
              <div key={asset.key} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {asset.exists ? (
                    <CheckCircle2 className="w-4 h-4 text-[#2E5420] dark:text-[#86C46D] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#B8281A] dark:text-[#F48A7E] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-[#061A40] dark:text-[#F7F4E8] truncate">
                      {isEs ? asset.labelEs : asset.labelEn}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] truncate">
                      {asset.path}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] text-[#536480] dark:text-[#98A9C4] shrink-0">
                  {asset.exists ? `${Math.round(asset.sizeBytes / 1024)} KB` : '—'}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-lg p-3 bg-[#061A40]/[0.04] dark:bg-white/[0.04] text-[11px] text-[#2B3D5E] dark:text-[#C9CCD0] space-y-1">
            <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Nota de publicación externa:' : 'External store submission note:'}
            </p>
            <p>
              {isEs
                ? 'La rama de app y sus activos PWA/well-known ya están listos en la nube. El envío final requiere cuentas de desarrollador activas y firma de certificados en Microsoft Partner Center, Apple Developer y Google Play Console.'
                : 'The app branch and PWA/well-known assets are live in the cloud. Final store submission requires active developer accounts and signing certificates in Microsoft Partner Center, Apple Developer, and Google Play Console.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
