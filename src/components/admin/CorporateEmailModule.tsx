import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Forward,
  Link2,
  Mail,
  Network,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { CORPORATE_DIVISIONS } from '../../config/demoData';
import {
  DNS_ZONE_STORAGE_KEY,
  mergeOutlookRecordsIntoZone,
  OUTLOOK_COSMIC_CONFIG,
  OUTLOOK_MAILBOX_ASSOCIATIONS,
  readOutlookStatusFromStorage,
  type OutlookDnsSyncStatus,
} from '../../config/outlookCosmicMail';
import { useApp } from '../../context/AppContext';
import { AdminModuleId } from '../../types';

interface CorporateMailbox {
  id: string;
  address: string;
  ownerName: string;
  divisionCode: string;
  plan: 'Executive 50 GB' | 'Business 10 GB' | 'Alias / Group';
  usedGb: number;
  quotaGb: number;
  status: 'active' | 'suspended';
  forwardTo: string;
  outlookAccount?: string;
}

const LEGACY_STORAGE_KEY = 'ellohiwmcorporation_email_v1';
const STORAGE_KEY = 'ellohiwmcorporation_email_v2';

const DEFAULT_MAILBOXES: CorporateMailbox[] = [
  {
    id: 'mb-ceo',
    address: 'direccion@ellohiwmuniversal.cosmic',
    ownerName: BRAND.ceoAndGeo,
    divisionCode: 'CORP',
    plan: 'Executive 50 GB',
    usedGb: 14.2,
    quotaGb: 50,
    status: 'active',
    forwardTo: OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
    outlookAccount: OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
  },
  {
    id: 'mb-fashion',
    address: 'fashion@ellohiwmuniversal.cosmic',
    ownerName: 'Dirección Divine Maison Fashion',
    divisionCode: 'DIV-LUX',
    plan: 'Business 10 GB',
    usedGb: 4.6,
    quotaGb: 10,
    status: 'active',
    forwardTo: '',
  },
  {
    id: 'mb-tech',
    address: 'essencetech@ellohiwmuniversal.cosmic',
    ownerName: 'Ingeniería & Bienestar IA',
    divisionCode: 'DIV-TECH',
    plan: 'Executive 50 GB',
    usedGb: 18.9,
    quotaGb: 50,
    status: 'active',
    forwardTo: '',
  },
  {
    id: 'mb-wellness',
    address: 'wellness@ellohiwmuniversal.cosmic',
    ownerName: 'Coordinación Universal Wellness',
    divisionCode: 'DIV-WELL',
    plan: 'Business 10 GB',
    usedGb: 3.1,
    quotaGb: 10,
    status: 'active',
    forwardTo: '',
  },
  {
    id: 'mb-hope',
    address: 'fundacion@ellohiwmuniversal.cosmic',
    ownerName: 'Margarita Universal Hope Foundation',
    divisionCode: 'DIV-HOPE',
    plan: 'Executive 50 GB',
    usedGb: 9.4,
    quotaGb: 50,
    status: 'active',
    forwardTo: 'direccion@ellohiwmuniversal.cosmic',
  },
  {
    id: 'mb-studios',
    address: 'studios@ellohiwmuniversal.cosmic',
    ownerName: 'Producción Celestiar Studios',
    divisionCode: 'DIV-CINE',
    plan: 'Business 10 GB',
    usedGb: 5.8,
    quotaGb: 10,
    status: 'active',
    forwardTo: '',
  },
  {
    id: 'mb-bienesraices',
    address: 'bienesraices@ellohiwmuniversal.cosmic',
    ownerName: 'ELLOHIWM Bienes y Raíces',
    divisionCode: 'DIV-CONST',
    plan: 'Business 10 GB',
    usedGb: 2.4,
    quotaGb: 10,
    status: 'active',
    forwardTo: 'direccion@ellohiwmuniversal.cosmic',
  },
  {
    id: 'mb-cosmetologia',
    address: 'cosmetologia@ellohiwmuniversal.cosmic',
    ownerName: 'ELLOHIWM Lumière Cosmetology',
    divisionCode: 'DIV-COSM',
    plan: 'Business 10 GB',
    usedGb: 1.9,
    quotaGb: 10,
    status: 'active',
    forwardTo: 'direccion@ellohiwmuniversal.cosmic',
  },
  {
    id: 'mb-contact',
    address: 'contacto@ellohiwmuniversal.cosmic',
    ownerName: 'Canal Institucional Público',
    divisionCode: 'CORP',
    plan: 'Alias / Group',
    usedGb: 1.2,
    quotaGb: 10,
    status: 'active',
    forwardTo: 'direccion@ellohiwmuniversal.cosmic',
  },
];

function loadMailboxes(): CorporateMailbox[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as CorporateMailbox[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((m) =>
          m.address.toLowerCase() === OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail && !m.outlookAccount
            ? {
                ...m,
                forwardTo: m.forwardTo || OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
                outlookAccount: OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
              }
            : m
        );
      }
    }

    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const legacy = JSON.parse(rawLegacy) as CorporateMailbox[];
      if (Array.isArray(legacy) && legacy.length > 0) {
        const migrated = legacy.map((m) => {
          if (m.address.toLowerCase() === OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail) {
            return {
              ...m,
              forwardTo: OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
              outlookAccount: OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
            };
          }
          return m;
        });
        for (const def of DEFAULT_MAILBOXES) {
          if (!migrated.some((item) => item.address.toLowerCase() === def.address.toLowerCase())) {
            migrated.push(def);
          }
        }
        return migrated;
      }
    }
    return DEFAULT_MAILBOXES;
  } catch {
    return DEFAULT_MAILBOXES;
  }
}

interface CorporateEmailModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

export function CorporateEmailModule({ onNavigateModule }: CorporateEmailModuleProps) {
  const { language } = useApp();
  const isEs = language === 'es';

  const [mailboxes, setMailboxes] = useState<CorporateMailbox[]>(() => loadMailboxes());
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [localPart, setLocalPart] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [divisionCode, setDivisionCode] = useState('CORP');
  const [plan, setPlan] = useState<CorporateMailbox['plan']>('Business 10 GB');
  const [forwardTo, setForwardTo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedOutlookMailbox, setSelectedOutlookMailbox] = useState<string>(
    OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail
  );
  const [outlookLinkInput, setOutlookLinkInput] = useState<string>(() => {
    const initial = loadMailboxes().find(
      (m) => m.address.toLowerCase() === OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail
    );
    return (
      initial?.outlookAccount ||
      initial?.forwardTo ||
      OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount
    );
  });
  const [outlookSync, setOutlookSync] = useState<OutlookDnsSyncStatus>(
    () => readOutlookStatusFromStorage().sync
  );
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mailboxes));
    } catch {
      // Ignore storage errors
    }
  }, [mailboxes]);

  const selectedMailboxObj = useMemo(
    () => mailboxes.find((m) => m.address === selectedOutlookMailbox) || mailboxes[0],
    [mailboxes, selectedOutlookMailbox]
  );

  useEffect(() => {
    if (!selectedMailboxObj) return;
    const defaultLinked =
      OUTLOOK_MAILBOX_ASSOCIATIONS[selectedMailboxObj.address.toLowerCase()] || '';
    setOutlookLinkInput(
      selectedMailboxObj.outlookAccount || selectedMailboxObj.forwardTo || defaultLinked
    );
  }, [selectedMailboxObj]);

  const handleSaveOutlookAssociation = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = outlookLinkInput.trim().toLowerCase();
    if (cleaned && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setSyncMessage(
        isEs
          ? 'Ingrese una cuenta de correo Outlook válida (ejemplo: journeycubano@outlook.com).'
          : 'Enter a valid Outlook email address (e.g. journeycubano@outlook.com).'
      );
      window.setTimeout(() => setSyncMessage(null), 4000);
      return;
    }

    setMailboxes((prev) =>
      prev.map((m) =>
        m.address === selectedOutlookMailbox
          ? {
              ...m,
              outlookAccount: cleaned || undefined,
              forwardTo: cleaned || m.forwardTo,
            }
          : m
      )
    );
    setSyncMessage(
      cleaned
        ? isEs
          ? `Asociación guardada: ${selectedOutlookMailbox} -> ${cleaned} (reenvío y cuenta Outlook vinculados).`
          : `Association saved: ${selectedOutlookMailbox} -> ${cleaned} (forwarding & Outlook account linked).`
        : isEs
          ? `Se eliminó la cuenta Outlook externa vinculada a ${selectedOutlookMailbox}.`
          : `Cleared external Outlook account linked to ${selectedOutlookMailbox}.`
    );
    window.setTimeout(() => setSyncMessage(null), 4500);
  };

  const handleCopyOutlookParam = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSyncOutlookDns = () => {
    try {
      const { records } = readOutlookStatusFromStorage();
      if (records.length > 0) {
        const { nextRecords, addedCount, updatedCount } = mergeOutlookRecordsIntoZone(records);
        localStorage.setItem(DNS_ZONE_STORAGE_KEY, JSON.stringify(nextRecords));
        const nextStatus = readOutlookStatusFromStorage().sync;
        setOutlookSync(nextStatus);
        setSyncMessage(
          isEs
            ? `Registros Microsoft Outlook sincronizados en Zona DNS (${addedCount} agregados, ${updatedCount} actualizados).`
            : `Microsoft Outlook records synchronized to DNS Zone (${addedCount} added, ${updatedCount} updated).`
        );
      } else {
        setOutlookSync(readOutlookStatusFromStorage().sync);
        setSyncMessage(
          isEs
            ? 'La zona predeterminada .cosmic ya incluye el perfil completo de Microsoft Outlook (MX, Autodiscover, SPF y DKIM).'
            : 'The default .cosmic zone already includes the full Microsoft Outlook profile (MX, Autodiscover, SPF, and DKIM).'
        );
      }
    } catch {
      setSyncMessage(
        isEs
          ? 'No se pudo actualizar la zona DNS local para Outlook.'
          : 'Unable to update local DNS zone for Outlook.'
      );
    }
    window.setTimeout(() => setSyncMessage(null), 4000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mailboxes;
    return mailboxes.filter(
      (m) =>
        m.address.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.divisionCode.toLowerCase().includes(q)
    );
  }, [mailboxes, search]);

  const activeCount = mailboxes.filter((m) => m.status === 'active').length;
  const totalUsedGb = mailboxes.reduce((acc, m) => acc + m.usedGb, 0);
  const totalQuotaGb = mailboxes.reduce((acc, m) => acc + m.quotaGb, 0);
  const forwardersCount = mailboxes.filter((m) => Boolean(m.forwardTo)).length;

  const handleCreateMailbox = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLocal = localPart
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    if (cleanedLocal.length < 2) {
      setFormError(
        isEs
          ? 'Ingrese un nombre de buzón válido (mínimo 2 caracteres).'
          : 'Enter a valid mailbox name (minimum 2 characters).'
      );
      return;
    }
    const address = `${cleanedLocal}@ellohiwmuniversal.cosmic`;
    if (mailboxes.some((m) => m.address === address)) {
      setFormError(
        isEs
          ? 'Ya existe una cuenta de correo con esa dirección.'
          : 'A mailbox with that address already exists.'
      );
      return;
    }

    const trimmedForward = forwardTo.trim().toLowerCase();
    const isOutlookTarget =
      trimmedForward.endsWith('@outlook.com') ||
      trimmedForward.endsWith('@outlook.es') ||
      trimmedForward.endsWith('@hotmail.com') ||
      trimmedForward.endsWith('@live.com');

    const quotaGb = plan === 'Executive 50 GB' ? 50 : 10;
    const nextItem: CorporateMailbox = {
      id: `mb-${Date.now()}`,
      address,
      ownerName: ownerName.trim() || (isEs ? 'Responsable Divisional' : 'Division Lead'),
      divisionCode,
      plan,
      usedGb: 0.1,
      quotaGb,
      status: 'active',
      forwardTo: trimmedForward,
      outlookAccount: isOutlookTarget ? trimmedForward : undefined,
    };

    setMailboxes((prev) => [...prev, nextItem]);
    setLocalPart('');
    setOwnerName('');
    setForwardTo('');
    setFormError(null);
    setShowCreateForm(false);
  };

  const toggleStatus = (id: string) => {
    setMailboxes((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, status: m.status === 'active' ? 'suspended' : 'active' } : m
      )
    );
  };

  const deleteMailbox = (id: string) => {
    setMailboxes((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl p-6 surface-card-gold flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#8A5510] dark:text-[#FFD86A]">
            {isEs
              ? 'Correo Profesional · @ellohiwmuniversal.cosmic · Asociado a Microsoft Outlook'
              : 'Professional Email · @ellohiwmuniversal.cosmic · Linked to Microsoft Outlook'}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {isEs
              ? 'Buzones Corporativos .cosmic en Microsoft Outlook'
              : 'Corporate .cosmic Mailboxes on Microsoft Outlook'}
          </h3>
          <p className="text-sm text-[#2B3D5E] dark:text-[#C9CCD0] max-w-2xl">
            {isEs
              ? 'Todas las cuentas corporativas bajo la extensión @ellohiwmuniversal.cosmic operan asociadas a Microsoft Outlook (Exchange Online), con Autodiscover, MX dedicados, SPF, DKIM y DMARC vinculados a la Zona DNS.'
              : 'All corporate mailboxes under the @ellohiwmuniversal.cosmic extension operate linked to Microsoft Outlook (Exchange Online), with Autodiscover, dedicated MX, SPF, DKIM, and DMARC synced to your DNS Zone.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={OUTLOOK_COSMIC_CONFIG.outlookLiveWebmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Abrir Outlook (journeycubano)' : 'Open Outlook (journeycubano)'}</span>
          </a>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Crear buzón' : 'Create mailbox'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('dns-records')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] transition-corporate cursor-pointer whitespace-nowrap shrink-0"
          >
            <Network className="w-4 h-4 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
            <span>{isEs ? 'Registros MX / Outlook' : 'MX / Outlook DNS'}</span>
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Buzones activos' : 'Active mailboxes'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {activeCount}/{mailboxes.length}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Espacio consumido' : 'Storage consumed'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {totalUsedGb.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#536480] dark:text-[#98A9C4]">
              / {totalQuotaGb} GB
            </span>
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Reenvíos configurados' : 'Active forwarders'}
          </p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#061A40] dark:text-[#F7F4E8]">
            {forwardersCount}
          </p>
        </div>
        <div className="rounded-xl p-5 surface-card space-y-1.5">
          <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
            {isEs ? 'Cliente asociado' : 'Linked mail client'}
          </p>
          <p className="font-mono-tabular text-sm font-semibold text-[#487A35] dark:text-[#86C46D] pt-1">
            Microsoft Outlook · {outlookSync.syncedCount}/{outlookSync.totalChecks} DNS
          </p>
        </div>
      </div>

      {/* Create Mailbox Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateMailbox}
          className="rounded-xl p-6 surface-card border-[#D99A24]/45 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs ? 'Nuevo buzón corporativo' : 'New corporate mailbox'}
            </h4>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-[#536480] dark:text-[#C9CCD0] hover:underline cursor-pointer"
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2 space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Dirección institucional' : 'Institutional address'}
              </label>
              <div className="flex items-center rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] overflow-hidden">
                <input
                  type="text"
                  value={localPart}
                  onChange={(e) => setLocalPart(e.target.value)}
                  placeholder="prensa, alianzas, soporte..."
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent text-[#061A40] dark:text-[#F7F4E8] focus:outline-none"
                />
                <span className="px-3 py-2 text-xs font-mono-tabular text-[#536480] dark:text-[#98A9C4] border-l border-[#061A40]/10 dark:border-white/10 whitespace-nowrap">
                  @ellohiwmuniversal.cosmic
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Titular o departamento' : 'Owner or department'}
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={isEs ? 'Nombre o área' : 'Name or team'}
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Plan de buzón' : 'Mailbox plan'}
              </label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as CorporateMailbox['plan'])}
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="Business 10 GB">Business 10 GB</option>
                <option value="Executive 50 GB">Executive 50 GB</option>
                <option value="Alias / Group">Alias / Group</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'División asociada' : 'Linked division'}
              </label>
              <select
                value={divisionCode}
                onChange={(e) => setDivisionCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              >
                <option value="CORP">CORP · Corporación Matrix</option>
                {CORPORATE_DIVISIONS.map((div) => (
                  <option key={div.id} value={div.code}>
                    {div.code} · {isEs ? div.nameEs : div.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Reenvío opcional' : 'Optional forwarder'}
              </label>
              <input
                type="email"
                value={forwardTo}
                onChange={(e) => setForwardTo(e.target.value)}
                placeholder="direccion@ellohiwmuniversal.cosmic"
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-sm font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
              >
                <Mail className="w-4 h-4 text-[#FFD86A]" aria-hidden="true" />
                <span>{isEs ? 'Crear cuenta' : 'Create mailbox'}</span>
              </button>
            </div>
          </div>

          {formError && <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>}
        </form>
      )}

      {/* Mailboxes Directory Table */}
      <section className="rounded-xl surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#061A40]/12 dark:border-[#C9CCD0]/14 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#536480] dark:text-[#98A9C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEs ? 'Buscar buzón, titular o división...' : 'Search mailbox, owner, or division...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 bg-white dark:bg-[#041330] text-sm text-[#061A40] dark:text-[#F7F4E8] focus:outline-none focus:border-[#D99A24]"
            />
          </div>
          <button
            type="button"
            onClick={() => setMailboxes(DEFAULT_MAILBOXES)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/18 text-xs text-[#536480] dark:text-[#C9CCD0] hover:border-[#D99A24] cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEs ? 'Restablecer' : 'Reset'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#061A40]/10 dark:border-[#C9CCD0]/12 text-xs text-[#536480] dark:text-[#C9CCD0]">
                <th className="py-3 px-6 font-medium">{isEs ? 'Buzón' : 'Mailbox'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'División / Plan' : 'Division / Plan'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Cuota' : 'Quota'}</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Reenvío' : 'Forwarder'}</th>
                <th className="py-3 px-4 font-medium">Outlook</th>
                <th className="py-3 px-4 font-medium">{isEs ? 'Estado' : 'Status'}</th>
                <th className="py-3 px-6 font-medium text-right">{isEs ? 'Acciones' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#061A40]/8 dark:divide-[#C9CCD0]/10">
              {filtered.map((mb) => {
                const pct = Math.min(100, Math.round((mb.usedGb / mb.quotaGb) * 100));
                return (
                  <tr
                    key={mb.id}
                    className="hover:bg-[#061A40]/4 dark:hover:bg-white/4 transition-corporate"
                  >
                    <td className="py-3.5 px-6">
                      <p className="font-mono-tabular text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                        {mb.address}
                      </p>
                      <p className="text-xs text-[#536480] dark:text-[#98A9C4]">{mb.ownerName}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-mono-tabular text-[#8A5510] dark:text-[#FFD86A]">
                        {mb.divisionCode}
                      </p>
                      <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">{mb.plan}</p>
                    </td>
                    <td className="py-3.5 px-4 min-w-[140px]">
                      <div className="space-y-1">
                        <span className="font-mono-tabular text-xs text-[#061A40] dark:text-[#F7F4E8]">
                          {mb.usedGb.toFixed(1)} / {mb.quotaGb} GB
                        </span>
                        <div className="h-1.5 rounded-full bg-[#061A40]/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#06489A] dark:bg-[#21A8F6]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {mb.forwardTo ? (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#2B3D5E] dark:text-[#C9CCD0]">
                          <Forward className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A] shrink-0" />
                          <span className="truncate max-w-[180px]">{mb.forwardTo}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-[#536480] dark:text-[#98A9C4]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOutlookMailbox(mb.address)}
                        title={
                          mb.outlookAccount
                            ? `${mb.address} -> ${mb.outlookAccount}`
                            : 'Outlook 365'
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#06489A] dark:text-[#21A8F6] hover:underline cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D] shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[185px]">
                          {mb.outlookAccount || 'Outlook 365'}
                        </span>
                        <Edit3 className="w-3 h-3 opacity-65 shrink-0" aria-hidden="true" />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          mb.status === 'active'
                            ? 'text-[#487A35] dark:text-[#86C46D]'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {mb.status === 'active'
                          ? isEs
                            ? 'Activo'
                            : 'Active'
                          : isEs
                          ? 'Suspendido'
                          : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleStatus(mb.id)}
                          title={
                            mb.status === 'active'
                              ? isEs
                                ? 'Suspender buzón'
                                : 'Suspend mailbox'
                              : isEs
                              ? 'Reactivar buzón'
                              : 'Reactivate mailbox'
                          }
                          className="p-1.5 rounded-md border border-[#061A40]/12 dark:border-white/15 hover:border-[#D99A24] text-[#2B3D5E] dark:text-[#C9CCD0] cursor-pointer"
                        >
                          {mb.status === 'active' ? (
                            <PauseCircle className="w-3.5 h-3.5" />
                          ) : (
                            <PlayCircle className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                          )}
                        </button>
                        {mb.id !== 'mb-ceo' && (
                          <button
                            type="button"
                            onClick={() => deleteMailbox(mb.id)}
                            aria-label={isEs ? 'Eliminar buzón' : 'Delete mailbox'}
                            className="p-1.5 rounded-md text-[#536480] dark:text-[#98A9C4] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Microsoft Outlook Association & Connection Panel */}
      <section className="rounded-xl p-6 surface-card-gold space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
              <h4 className="font-display text-base font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs
                  ? 'Asociación de Extensión .cosmic con Microsoft Outlook (Exchange Online)'
                  : '.cosmic Extension Association with Microsoft Outlook (Exchange Online)'}
              </h4>
            </div>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0] max-w-3xl">
              {isEs
                ? 'Conecte cualquier buzón @ellohiwmuniversal.cosmic en Outlook para escritorio, web (outlook.office.com) o móvil mediante Autodiscover, Exchange Modern Auth o IMAP/SMTP TLS.'
                : 'Connect any @ellohiwmuniversal.cosmic mailbox in Outlook Desktop, Web (outlook.office.com), or Mobile via Autodiscover, Exchange Modern Auth, or IMAP/SMTP TLS.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncOutlookDns}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 transition-corporate cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
              <span>
                {isEs ? 'Sincronizar DNS Outlook' : 'Sync Outlook DNS'}
              </span>
            </button>
            <a
              href={OUTLOOK_COSMIC_CONFIG.webmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap"
            >
              <span>outlook.office.com</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {syncMessage && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 py-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-xs text-[#245920] dark:text-[#86C46D] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{syncMessage}</span>
          </div>
        )}

        {/* Active Association Callout */}
        <div className="rounded-lg p-4 border border-[#D99A24]/45 bg-white/80 dark:bg-[#041330]/85 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#8A5510] dark:text-[#FFD86A]">
              {isEs ? 'Asociación Activa de Dirección Corporativa' : 'Active Executive Mailbox Association'}
            </p>
            <p className="font-mono-tabular text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8] flex flex-wrap items-center gap-2">
              <span>{OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail}</span>
              <ArrowRight className="w-4 h-4 text-[#D99A24] shrink-0" aria-hidden="true" />
              <span className="text-[#06489A] dark:text-[#21A8F6]">
                {mailboxes.find((m) => m.address === OUTLOOK_COSMIC_CONFIG.primaryCorporateEmail)
                  ?.outlookAccount || OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount}
              </span>
            </p>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'Todo correo recibido en direccion@ellohiwmuniversal.cosmic se enruta y sincroniza con la cuenta Microsoft Outlook journeycubano@outlook.com (reenvío activo + alias de respuesta).'
                : 'All mail received at direccion@ellohiwmuniversal.cosmic routes and syncs to the Microsoft Outlook account journeycubano@outlook.com (active forwarder + Reply-To alias).'}
            </p>
          </div>
          <a
            href={OUTLOOK_COSMIC_CONFIG.outlookLiveWebmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 whitespace-nowrap shrink-0 self-start md:self-center"
          >
            <span>outlook.live.com</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#FFD86A]" aria-hidden="true" />
          </a>
        </div>

        {/* Mailbox Selector + Editable Outlook Association + Copyable Outlook Parameters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2B3D5E] dark:text-[#C9CCD0]">
                {isEs ? 'Buzón .cosmic para configurar en Outlook' : '.cosmic mailbox to configure in Outlook'}
              </label>
              <select
                value={selectedOutlookMailbox}
                onChange={(e) => setSelectedOutlookMailbox(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#041330] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
              >
                {mailboxes.map((mb) => (
                  <option key={mb.id} value={mb.address}>
                    {mb.address} · {mb.divisionCode}
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handleSaveOutlookAssociation}
              className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/70 dark:bg-[#041330]/75 space-y-2.5"
            >
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                <Link2 className="w-3.5 h-3.5 text-[#8A5510] dark:text-[#FFD86A]" aria-hidden="true" />
                <span>
                  {isEs
                    ? 'Cuenta Microsoft Outlook asociada / reenvío'
                    : 'Linked Microsoft Outlook account / forwarder'}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={outlookLinkInput}
                  onChange={(e) => setOutlookLinkInput(e.target.value)}
                  placeholder="journeycubano@outlook.com"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 bg-white dark:bg-[#030D22] text-xs font-mono-tabular text-[#061A40] dark:text-[#F7F4E8]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#06489A] hover:bg-[#0874D5] text-[#F7F4E8] text-xs font-medium border border-[#D99A24]/60 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isEs ? 'Asociar' : 'Link'}
                </button>
              </div>
              <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                {isEs
                  ? 'Actualiza el destino Outlook y la regla de reenvío para el buzón .cosmic seleccionado.'
                  : 'Updates the linked Outlook destination and forwarding rule for the selected .cosmic mailbox.'}
              </p>
            </form>

            <div className="rounded-lg p-3.5 border border-[#061A40]/12 dark:border-white/12 bg-white/70 dark:bg-[#041330]/75 space-y-2 text-xs">
              <p className="font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                {isEs ? 'Estado de registros DNS para Outlook' : 'Outlook DNS records status'}
              </p>
              <div className="grid grid-cols-2 gap-1.5 font-mono-tabular text-[11px]">
                {[
                  { label: 'MX Protection', ok: outlookSync.hasOutlookMx },
                  { label: 'Autodiscover', ok: outlookSync.hasAutodiscover },
                  { label: 'SPF Outlook', ok: outlookSync.hasOutlookSpf },
                  { label: 'DKIM 1 & 2', ok: outlookSync.hasDkim1 && outlookSync.hasDkim2 },
                  { label: 'DMARC Policy', ok: outlookSync.hasDmarc },
                  { label: 'SRV 443', ok: outlookSync.hasOutlookSrv },
                ].map((chk) => (
                  <span
                    key={chk.label}
                    className={`inline-flex items-center gap-1 ${
                      chk.ok
                        ? 'text-[#487A35] dark:text-[#86C46D]'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{chk.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              {
                key: 'upn',
                labelEs: 'Correo Corporativo .cosmic (Origen)',
                labelEn: 'Corporate .cosmic Email (Source)',
                value: selectedOutlookMailbox,
              },
              {
                key: 'linked-outlook',
                labelEs: 'Cuenta Outlook Asociada (Destino)',
                labelEn: 'Linked Outlook Account (Destination)',
                value:
                  selectedMailboxObj?.outlookAccount ||
                  selectedMailboxObj?.forwardTo ||
                  OUTLOOK_COSMIC_CONFIG.linkedOutlookAccount,
              },
              {
                key: 'autodiscover',
                labelEs: 'Autodiscover Exchange',
                labelEn: 'Exchange Autodiscover',
                value: `${OUTLOOK_COSMIC_CONFIG.autodiscoverHost} -> ${OUTLOOK_COSMIC_CONFIG.autodiscoverTarget}`,
              },
              {
                key: 'mx',
                labelEs: 'MX Exchange Online (Prioridad 0)',
                labelEn: 'Exchange Online MX (Priority 0)',
                value: OUTLOOK_COSMIC_CONFIG.mxPrimaryHost,
              },
              {
                key: 'imap',
                labelEs: 'Servidor Entrante IMAP (SSL/TLS)',
                labelEn: 'Incoming IMAP Server (SSL/TLS)',
                value: `${OUTLOOK_COSMIC_CONFIG.imapHost}:${OUTLOOK_COSMIC_CONFIG.imapPort}`,
              },
              {
                key: 'smtp',
                labelEs: 'Servidor Saliente SMTP (STARTTLS)',
                labelEn: 'Outgoing SMTP Server (STARTTLS)',
                value: `${OUTLOOK_COSMIC_CONFIG.smtpHost}:${OUTLOOK_COSMIC_CONFIG.smtpPort}`,
              },
            ].map((param) => (
              <div
                key={param.key}
                className="rounded-lg p-3 border border-[#061A40]/12 dark:border-white/12 bg-white/70 dark:bg-[#041330]/75 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-[#536480] dark:text-[#98A9C4]">
                    {isEs ? param.labelEs : param.labelEn}
                  </p>
                  <p className="font-mono-tabular font-medium text-[#061A40] dark:text-[#F7F4E8] truncate" title={param.value}>
                    {param.value}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyOutlookParam(param.key, param.value)}
                  aria-label={isEs ? 'Copiar parámetro' : 'Copy parameter'}
                  className="p-1.5 rounded-md border border-[#061A40]/12 dark:border-white/15 hover:border-[#D99A24] text-[#536480] dark:text-[#C9CCD0] shrink-0 cursor-pointer"
                >
                  {copiedField === param.key ? (
                    <Check className="w-3.5 h-3.5 text-[#487A35] dark:text-[#86C46D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Email Authentication Health Panel */}
      <section className="rounded-xl p-5 surface-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#487A35] dark:text-[#86C46D] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-[#061A40] dark:text-[#F7F4E8]">
              {isEs
                ? 'Integridad de Entrega Outlook y Antisuplantación (SPF · DKIM · DMARC)'
                : 'Outlook Deliverability & Anti-Spoofing Integrity (SPF · DKIM · DMARC)'}
            </h4>
            <p className="text-xs text-[#536480] dark:text-[#C9CCD0]">
              {isEs
                ? 'Las políticas TXT, Autodiscover CNAME, DKIM y registros MX de ellohiwmuniversal.cosmic para Outlook se validan en vivo desde la Zona DNS.'
                : 'TXT policies, Autodiscover CNAME, DKIM selectors, and Outlook MX records for ellohiwmuniversal.cosmic are verified live from the DNS Zone.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono-tabular text-[#487A35] dark:text-[#86C46D]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> SPF include:spf.protection.outlook.com
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> DKIM selector1 / selector2
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> DMARC p=quarantine
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateModule('dns-records')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#061A40]/15 dark:border-[#C9CCD0]/20 hover:border-[#D99A24] text-xs font-medium text-[#061A40] dark:text-[#F7F4E8] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{isEs ? 'Health Check y Zona DNS' : 'Health Check & DNS Zone'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>
    </div>
  );
}
