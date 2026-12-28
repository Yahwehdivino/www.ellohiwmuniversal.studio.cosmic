import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Landmark,
  Pencil,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  API_ENDPOINT_DOCS,
  buildFullDocumentationMarkdown,
  DocDomainCategory,
  DOCUMENTATION_SECTIONS,
  DocumentationSection,
} from '../../config/systemDocumentation';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  createDocumentRecord,
  deleteDocumentRecord,
  updateDocumentRecord,
} from '../../services/dataService';
import { CorporateDocument, DocumentAccessLevel, DocumentCategory } from '../../types';
import { Modal } from '../ui/Modal';
import { OperatingAgreementView } from './OperatingAgreementView';
import { SunbizLegalVaultPanel } from './SunbizLegalVaultPanel';

interface DocumentsModuleProps {
  documents: CorporateDocument[];
  setDocuments: React.Dispatch<React.SetStateAction<CorporateDocument[]>>;
  onReload: () => Promise<void>;
}

const CATEGORIES: DocumentCategory[] = ['governance', 'technical', 'branding', 'legal'];
const ACCESS_LEVELS: DocumentAccessLevel[] = ['public', 'internal', 'confidential'];

const SYSTEM_DOC_CATEGORIES: { id: 'all' | DocDomainCategory; es: string; en: string }[] = [
  { id: 'all', es: 'Todas', en: 'All' },
  { id: 'architecture', es: 'Arquitectura', en: 'Architecture' },
  { id: 'payments', es: 'Pagos & Checkout', en: 'Payments & Checkout' },
  { id: 'banking', es: 'Tesorería', en: 'Banking' },
  { id: 'credits', es: 'Créditos Wondera', en: 'Wondera Credits' },
  { id: 'dns-domain', es: 'Dominio .cosmic & DNS', en: '.cosmic & DNS' },
  { id: 'security', es: 'Seguridad', en: 'Security' },
  { id: 'operations', es: 'Operación', en: 'Operations' },
];

export function DocumentsModule({ documents, setDocuments, onReload }: DocumentsModuleProps) {
  const { language, t } = useApp();
  const isEs = language === 'es';
  const { profile, isDemoSession } = useAuth();

  const [activeTab, setActiveTab] = useState<
    'operating-agreement' | 'sunbiz' | 'manuals' | 'repository'
  >('operating-agreement');
  const [docSearch, setDocSearch] = useState('');
  const [docCategory, setDocCategory] = useState<'all' | DocDomainCategory>('all');
  const [expandedId, setExpandedId] = useState<string>(DOCUMENTATION_SECTIONS[0]?.id || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Corporate custom repository states
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CorporateDocument | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('governance');
  const [summary, setSummary] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [version, setVersion] = useState('1.0');
  const [accessLevel, setAccessLevel] = useState<DocumentAccessLevel>('internal');

  const filteredSections = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return DOCUMENTATION_SECTIONS.filter((sec) => {
      const matchesCat = docCategory === 'all' || sec.category === docCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      const haystack = [
        sec.code,
        sec.titleEs,
        sec.titleEn,
        sec.summaryEs,
        sec.summaryEn,
        ...sec.highlightsEs,
        ...sec.highlightsEn,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [docSearch, docCategory]);

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      const matchesCat = categoryFilter === 'all' || d.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.version.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [documents, search, categoryFilter]);

  const handleDownloadMarkdown = () => {
    const md = buildFullDocumentationMarkdown(language);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isEs
      ? 'DOCUMENTACION_SISTEMA_ELLOHIWM.md'
      : 'ELLOHIWM_SYSTEM_DOCUMENTATION.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      domain: 'www.ellohiwmuniversal.studio.cosmic',
      stripeDependency: false,
      sections: DOCUMENTATION_SECTIONS,
      apiEndpoints: API_ENDPOINT_DOCS,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ellohiwm-system-documentation.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopySection = async (sec: DocumentationSection) => {
    const highlights = (isEs ? sec.highlightsEs : sec.highlightsEn).map((h) => `- ${h}`).join('\n');
    const procedures = sec.procedures
      .map((p) => {
        const steps = (isEs ? p.stepsEs : p.stepsEn)
          .map((s, idx) => `${idx + 1}. ${s}`)
          .join('\n');
        return `${isEs ? p.titleEs : p.titleEn}\n${steps}`;
      })
      .join('\n\n');
    const text = [
      `${sec.code} · ${isEs ? sec.titleEs : sec.titleEn} (v${sec.version})`,
      isEs ? sec.summaryEs : sec.summaryEn,
      '',
      highlights,
      '',
      procedures,
      sec.sampleSnippet ? `\n${sec.sampleSnippet}` : '',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(sec.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === sec.id ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('governance');
    setSummary('');
    setReferenceUrl('');
    setVersion('1.0');
    setAccessLevel('internal');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (docItem: CorporateDocument) => {
    setEditing(docItem);
    setTitle(docItem.title);
    setCategory(docItem.category);
    setSummary(docItem.summary);
    setReferenceUrl(docItem.referenceUrl);
    setVersion(docItem.version);
    setAccessLevel(docItem.accessLevel);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      setErrorMsg(
        isEs
          ? 'Indique título y resumen del documento.'
          : 'Please provide document title and summary.'
      );
      return;
    }

    if (referenceUrl.trim() && !/^https?:\/\//i.test(referenceUrl.trim())) {
      setErrorMsg(
        isEs
          ? 'La URL de referencia debe comenzar por https:// o http://.'
          : 'Reference URL must start with https:// or http://.'
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      if (isDemoSession) {
        if (editing) {
          setDocuments((prev) =>
            prev.map((item) =>
              item.id === editing.id
                ? { ...item, title, category, summary, referenceUrl, version, accessLevel }
                : item
            )
          );
        } else {
          setDocuments((prev) => [
            {
              id: `local-doc-${Date.now()}`,
              title,
              category,
              summary,
              referenceUrl,
              version,
              accessLevel,
              ownerId: profile?.uid || 'demo-admin',
              ownerName: profile?.displayName || 'Demo',
              isDemo: true,
            },
            ...prev,
          ]);
        }
      } else {
        if (editing) {
          await updateDocumentRecord(editing.id, {
            title,
            category,
            summary,
            referenceUrl,
            version,
            accessLevel,
          });
        } else {
          await createDocumentRecord({
            title,
            category,
            summary,
            referenceUrl,
            version,
            accessLevel,
            ownerName: profile?.displayName || 'Usuario',
          });
        }
        await onReload();
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving document');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docItem: CorporateDocument) => {
    if (isDemoSession) {
      setDocuments((prev) => prev.filter((item) => item.id !== docItem.id));
      return;
    }
    await deleteDocumentRecord(docItem.id);
    await onReload();
  };

  const inputClass =
    'w-full rounded-lg px-3.5 py-2 text-sm bg-[#FCFBF6] dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-[#C9CCD0]/22 focus:border-[#0874D5] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Centro de Documentación Oficial · www.ellohiwmuniversal.studio.cosmic'
              : 'Official Documentation Center · www.ellohiwmuniversal.studio.cosmic'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Documentación Completa del Sistema Independiente y Repositorio Corporativo'
              : 'Complete Independent System Documentation & Corporate Repository'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-3xl">
            {isEs
              ? 'Consulte, copie o exporte los manuales oficiales de arquitectura separada, motor independiente de pagos y checkout (sin Stripe), tesorería bancaria, créditos Wondera AI, dominio .cosmic/DNS/Outlook y seguridad HMAC-SHA256.'
              : 'Browse, copy, or export official manuals covering separated surfaces, standalone payments & checkout (zero Stripe), corporate banking, Wondera AI credits, .cosmic DNS/Outlook, and HMAC-SHA256 security.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar Manual (.md)' : 'Export Manual (.md)'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg border border-[#061A40]/18 dark:border-[#C9CCD0]/22 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Exportar JSON' : 'Export JSON'}</span>
          </button>
        </div>
      </section>

      {/* Primary Sub-Tabs: Official System Manuals vs Custom Corporate Repository */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 pb-3">
        <div className="inline-flex flex-wrap items-center gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'operating-agreement'}
            onClick={() => setActiveTab('operating-agreement')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
              activeTab === 'operating-agreement'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <Scale className="w-4 h-4" aria-hidden="true" />
            <span>{isEs ? 'Operating Agreement' : 'Operating Agreement'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sunbiz'}
            onClick={() => setActiveTab('sunbiz')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
              activeTab === 'sunbiz'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <Landmark className="w-4 h-4" aria-hidden="true" />
            <span>{isEs ? 'Florida Sunbiz' : 'Florida Sunbiz'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'manuals'}
            onClick={() => setActiveTab('manuals')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
              activeTab === 'manuals'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>
              {isEs
                ? `Manuales Oficiales (${DOCUMENTATION_SECTIONS.length})`
                : `Official Manuals (${DOCUMENTATION_SECTIONS.length})`}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'repository'}
            onClick={() => setActiveTab('repository')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
              activeTab === 'repository'
                ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                : 'border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
            }`}
          >
            <FolderOpen className="w-4 h-4" aria-hidden="true" />
            <span>
              {isEs
                ? `Repositorio Corporativo (${documents.length})`
                : `Corporate Repository (${documents.length})`}
            </span>
          </button>
        </div>

        <div className="inline-flex items-center gap-2 text-xs text-[#2E5420] dark:text-[#86C46D]">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-mono-tabular">
            {isEs
              ? `${DOCUMENTATION_SECTIONS.length} manuales · ${API_ENDPOINT_DOCS.length} endpoints documentados`
              : `${DOCUMENTATION_SECTIONS.length} manuals · ${API_ENDPOINT_DOCS.length} documented endpoints`}
          </span>
        </div>
      </div>

      {/* TAB 0: Official Corporate Operating Agreement */}
      {activeTab === 'operating-agreement' && <OperatingAgreementView />}

      {/* TAB 0B: Florida Sunbiz Association & Encrypted Legal Vault */}
      {activeTab === 'sunbiz' && <SunbizLegalVaultPanel />}

      {/* TAB 1: Official Interactive System Documentation */}
      {activeTab === 'manuals' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536480] dark:text-[#C9CCD0]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder={
                  isEs
                    ? 'Buscar en manuales (pagos, checkout, DNS, Outlook, HMAC...)'
                    : 'Search manuals (payments, checkout, DNS, Outlook, HMAC...)'
                }
                aria-label={isEs ? 'Buscar documentación' : 'Search documentation'}
                className={`${inputClass} pl-10`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SYSTEM_DOC_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setDocCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-corporate cursor-pointer whitespace-nowrap ${
                    docCategory === cat.id
                      ? 'bg-[#06489A] text-[#F7F4E8] border-[#D99A24]/60'
                      : 'border-[#061A40]/14 dark:border-[#C9CCD0]/16 text-[#2B3D5E] dark:text-[#C9CCD0] hover:border-[#D99A24]'
                  }`}
                >
                  {isEs ? cat.es : cat.en}
                </button>
              ))}
            </div>
          </div>

          {filteredSections.length === 0 ? (
            <div className="rounded-xl p-10 surface-card text-center text-sm text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'No se encontraron secciones que coincidan con su búsqueda.'
                : 'No documentation sections matched your search.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSections.map((sec) => {
                const isOpen = expandedId === sec.id;
                const highlights = isEs ? sec.highlightsEs : sec.highlightsEn;
                return (
                  <article key={sec.id} className="rounded-xl surface-card overflow-hidden">
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? '' : sec.id)}
                        aria-expanded={isOpen}
                        className="flex-1 text-left flex items-start gap-3 cursor-pointer"
                      >
                        <span className="font-mono-tabular text-xs font-semibold px-2 py-1 rounded bg-[#06489A]/12 dark:bg-[#21A8F6]/15 text-[#06489A] dark:text-[#FFD86A] shrink-0 mt-0.5">
                          {sec.code}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                            {isEs ? sec.titleEs : sec.titleEn}
                          </h4>
                          <p className="text-xs text-[#536480] dark:text-[#C9CCD0] leading-relaxed">
                            {isEs ? sec.summaryEs : sec.summaryEn}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <span className="text-[11px] font-mono-tabular px-2 py-1 rounded border border-[#061A40]/14 dark:border-[#C9CCD0]/18 text-[#536480] dark:text-[#C9CCD0]">
                          v{sec.version}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopySection(sec)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#061A40]/16 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                        >
                          {copiedId === sec.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                              <span>{isEs ? 'Copiado' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" />
                              <span>{isEs ? 'Copiar' : 'Copy'}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? '' : sec.id)}
                          aria-label={isOpen ? 'Colapsar' : 'Expandir'}
                          className="p-2 rounded-md border border-[#061A40]/14 dark:border-[#C9CCD0]/18 text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="px-6 pb-6 pt-3 border-t border-[#061A40]/10 dark:border-[#C9CCD0]/12 space-y-5 bg-[#FCFBF6]/50 dark:bg-[#041330]/40">
                        <div className="space-y-2">
                          <h5 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A5510] dark:text-[#FFD86A]">
                            {isEs ? 'Especificaciones y Alcance' : 'Specifications & Scope'}
                          </h5>
                          <ul className="space-y-1.5 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] list-disc pl-5 leading-relaxed">
                            {highlights.map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {sec.procedures.map((proc) => (
                            <div
                              key={proc.titleEs}
                              className="rounded-lg p-4 border border-[#061A40]/12 dark:border-[#C9CCD0]/15 bg-[#FCFBF6] dark:bg-[#061A40]/70 space-y-2.5"
                            >
                              <h6 className="text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                                {isEs ? proc.titleEs : proc.titleEn}
                              </h6>
                              <ol className="space-y-1.5 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] list-decimal pl-4 leading-relaxed">
                                {(isEs ? proc.stepsEs : proc.stepsEn).map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          ))}
                        </div>

                        {sec.sampleSnippet && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#536480] dark:text-[#98A9C4]">
                              {isEs ? 'Referencia técnica' : 'Technical reference'}
                            </p>
                            <pre className="p-4 rounded-lg bg-[#041330] text-[#E6ECF5] border border-[#D99A24]/25 font-mono-tabular text-xs overflow-x-auto leading-relaxed">
                              {sec.sampleSnippet}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Existing Corporate Documents Repository (CRUD) */}
      {activeTab === 'repository' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536480] dark:text-[#C9CCD0]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('common.search')}
                  aria-label={t('common.search')}
                  className={`${inputClass} pl-10`}
                />
              </div>

              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFECE0] dark:bg-[#0A2352] border border-[#061A40]/12 dark:border-[#C9CCD0]/15 overflow-x-auto"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'all'}
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-[#06489A] text-[#F7F4E8]'
                      : 'text-[#2B3D5E] dark:text-[#C9CCD0]'
                  }`}
                >
                  {t('common.all')}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-[#06489A] text-[#F7F4E8]'
                        : 'text-[#2B3D5E] dark:text-[#C9CCD0]'
                    }`}
                  >
                    {t(`doc.cat.${cat}`)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 transition-corporate whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
              <span>{t('dash.newDocument')}</span>
            </button>
          </div>

          <div className="rounded-xl surface-card overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-[#536480] dark:text-[#C9CCD0]">{t('common.empty')}</p>
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 rounded-lg border border-[#D99A24]/50 text-xs font-medium text-[#8A5510] dark:text-[#FFD86A] cursor-pointer"
                >
                  {t('dash.newDocument')}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 text-xs text-[#536480] dark:text-[#C9CCD0]">
                      <th className="py-3.5 px-5 font-medium">
                        {isEs ? 'Documento' : 'Document'}
                      </th>
                      <th className="py-3.5 px-4 font-medium">
                        {isEs ? 'Categoría' : 'Category'}
                      </th>
                      <th className="py-3.5 px-4 font-medium">
                        {isEs ? 'Acceso' : 'Access'}
                      </th>
                      <th className="py-3.5 px-4 font-medium">
                        {isEs ? 'Versión' : 'Version'}
                      </th>
                      <th className="py-3.5 px-5 font-medium text-right">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
                    {filtered.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                      >
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-[#061A40] dark:text-[#F7F4E8]">
                            {item.title}
                          </p>
                          <p className="text-xs text-[#536480] dark:text-[#C9CCD0] line-clamp-1 mt-0.5">
                            {item.summary}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                          {t(`doc.cat.${item.category}`)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#8A5510] dark:text-[#FFD86A] whitespace-nowrap">
                          {t(`doc.acc.${item.accessLevel}`)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0] whitespace-nowrap">
                          {item.version}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {item.referenceUrl && (
                              <a
                                href={item.referenceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={isEs ? 'Abrir enlace' : 'Open link'}
                                className="p-2 rounded-md text-[#06489A] dark:text-[#21A8F6] hover:bg-[#06489A]/10"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label={t('common.edit')}
                              className="p-2 rounded-md text-[#2B3D5E] dark:text-[#C9CCD0] hover:text-[#06489A] dark:hover:text-[#FFD86A] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(item)}
                              aria-label={t('common.delete')}
                              className="p-2 rounded-md text-[#536480] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? isEs
              ? 'Editar documento'
              : 'Edit document'
            : t('dash.newDocument')
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="doc-title" className="block text-xs font-medium mb-1">
              {isEs ? 'Título' : 'Title'} *
            </label>
            <input
              id="doc-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="doc-category" className="block text-xs font-medium mb-1">
                {isEs ? 'Categoría' : 'Category'}
              </label>
              <select
                id="doc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`doc.cat.${cat}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="doc-access" className="block text-xs font-medium mb-1">
                {isEs ? 'Nivel de acceso' : 'Access level'}
              </label>
              <select
                id="doc-access"
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value as DocumentAccessLevel)}
                className={inputClass}
              >
                {ACCESS_LEVELS.map((acc) => (
                  <option key={acc} value={acc}>
                    {t(`doc.acc.${acc}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="doc-version" className="block text-xs font-medium mb-1">
                {isEs ? 'Versión' : 'Version'}
              </label>
              <input
                id="doc-version"
                type="text"
                maxLength={24}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="doc-url" className="block text-xs font-medium mb-1">
              {isEs ? 'Enlace seguro de referencia (opcional)' : 'Secure reference URL (optional)'}
            </label>
            <input
              id="doc-url"
              type="url"
              maxLength={500}
              placeholder="https://..."
              value={referenceUrl}
              onChange={(e) => setReferenceUrl(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="doc-summary" className="block text-xs font-medium mb-1">
              {isEs ? 'Resumen ejecutivo' : 'Executive summary'} *
            </label>
            <textarea
              id="doc-summary"
              rows={4}
              required
              maxLength={800}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={inputClass}
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-300">
              {errorMsg}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#061A40]/20 dark:border-[#C9CCD0]/22 text-sm cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 cursor-pointer"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
