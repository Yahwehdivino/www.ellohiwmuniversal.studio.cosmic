import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  ExternalLink,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { AdminModuleId } from '../../types';

interface CommerceCorporateOsModuleProps {
  onNavigateModule: (id: AdminModuleId) => void;
}

type CorporateAreaId =
  | 'Comercio'
  | 'Dominios'
  | 'Web y hosting'
  | 'Seguridad'
  | 'Comunicaciones'
  | 'Marketing e IA'
  | 'Corporación';

interface DemoOrder {
  id: string;
  customer: string;
  product: string;
  amount: number;
  status: number;
  createdAt: string;
}

interface DynamicField {
  key: string;
  labelEs: string;
  labelEn: string;
  type: 'text' | 'number' | 'email' | 'select';
  required?: boolean;
  placeholderEs?: string;
  placeholderEn?: string;
  options?: string[];
}

interface ScreenEntry {
  id: string;
  createdAt: string;
  values: Record<string, string>;
}

const ORDERS_STORAGE_KEY = 'ellohiwm_commerce_os_orders_v1';
const ENTRIES_STORAGE_KEY = 'ellohiwm_commerce_os_entries_v1';

const AREA_LABELS_EN: Record<CorporateAreaId, string> = {
  Comercio: 'Commerce',
  Dominios: 'Domains',
  'Web y hosting': 'Web & Hosting',
  Seguridad: 'Security',
  Comunicaciones: 'Communications',
  'Marketing e IA': 'Marketing & AI',
  Corporación: 'Corporation',
};

const SERVICES: Record<CorporateAreaId, string[]> = {
  Comercio: [
    'Resumen comercial',
    'Productos y variantes',
    'Categorías',
    'Inventario',
    'Carritos',
    'Pedidos',
    'Pagos y transacciones',
    'Envíos y seguimiento',
    'Devoluciones',
    'Reembolsos',
    'Impuestos',
    'Cupones',
    'Suscripciones',
    'Facturación',
    'Clientes',
    'Canales de venta',
    'Terminal virtual',
    'Enlaces de pago',
    'Informes',
  ],
  Dominios: [
    'Búsqueda de dominios',
    'Cartera de dominios',
    'Registro y renovación',
    'Transferencias',
    'DNS y nameservers',
    'Redirecciones',
    'Privacidad y protección',
    'Valoración y subastas',
    'Extensiones y dominios masivos',
  ],
  'Web y hosting': [
    'Constructor de sitios',
    'Tienda online',
    'WordPress administrado',
    'Hosting web',
    'VPS y servidores',
    'Aplicaciones web',
    'Copias de seguridad',
    'Monitorización',
  ],
  Seguridad: [
    'Certificados SSL',
    'SSL administrado',
    'Seguridad web',
    'Firewall y protección',
    'Restauración de copias',
    'Auditoría',
  ],
  Comunicaciones: [
    'Correo empresarial',
    'Microsoft 365',
    'Campañas de email',
    'Formularios y contactos',
    'Notificaciones',
  ],
  'Marketing e IA': [
    'Airo y asistente IA',
    'SEO',
    'Redes sociales',
    'Campañas',
    'Analítica',
    'Marca y diseño',
  ],
  Corporación: [
    'Usuarios y roles',
    'Divisiones',
    'Proyectos',
    'Documentos',
    'Integraciones',
    'Configuración',
  ],
};

const ORDER_STATES_ES = [
  'Borrador',
  'Pendiente de pago',
  'Pagado',
  'En preparación',
  'Enviado',
  'Entregado',
  'Completado',
];

const ORDER_STATES_EN = [
  'Draft',
  'Pending Payment',
  'Paid',
  'Preparing',
  'Shipped',
  'Delivered',
  'Completed',
];

const SCREEN_MODULE_MAP: Record<string, { moduleId: AdminModuleId; labelEs: string; labelEn: string }> = {
  'Resumen comercial': {
    moduleId: 'ellohiwmcorporation-commerce',
    labelEs: 'Comercio y Facturación',
    labelEn: 'Commerce & Billing',
  },
  'Productos y variantes': {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Categorías: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Inventario: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Carritos: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Pedidos: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  'Pagos y transacciones': {
    moduleId: 'ellohiwmcorporation-payments',
    labelEs: 'Motor de Pagos',
    labelEn: 'Payments Engine',
  },
  'Envíos y seguimiento': {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Devoluciones: {
    moduleId: 'ellohiwmcorporation-payments',
    labelEs: 'Motor de Pagos',
    labelEn: 'Payments Engine',
  },
  Reembolsos: {
    moduleId: 'ellohiwmcorporation-payments',
    labelEs: 'Motor de Pagos',
    labelEn: 'Payments Engine',
  },
  Impuestos: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Cupones: {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  Suscripciones: {
    moduleId: 'ellohiwmcorporation-commerce',
    labelEs: 'Comercio y Facturación',
    labelEn: 'Commerce & Billing',
  },
  Facturación: {
    moduleId: 'ellohiwmcorporation-commerce',
    labelEs: 'Comercio y Facturación',
    labelEn: 'Commerce & Billing',
  },
  Clientes: {
    moduleId: 'ellohiwmcorporation-commerce',
    labelEs: 'Comercio y Facturación',
    labelEn: 'Commerce & Billing',
  },
  'Canales de venta': {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  'Terminal virtual': {
    moduleId: 'ellohiwmcorporation-payments',
    labelEs: 'Motor de Pagos',
    labelEn: 'Payments Engine',
  },
  'Enlaces de pago': {
    moduleId: 'ellohiwmcorporation-commerce',
    labelEs: 'Comercio y Facturación',
    labelEn: 'Commerce & Billing',
  },
  Informes: {
    moduleId: 'billing',
    labelEs: 'Facturación y Accesos',
    labelEn: 'Billing & Delegates',
  },
  'Búsqueda de dominios': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'Cartera de dominios': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'Registro y renovación': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  Transferencias: {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'DNS y nameservers': {
    moduleId: 'dns-records',
    labelEs: 'Zona DNS',
    labelEn: 'DNS Zone',
  },
  Redirecciones: {
    moduleId: 'dns-records',
    labelEs: 'Zona DNS',
    labelEn: 'DNS Zone',
  },
  'Privacidad y protección': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'Valoración y subastas': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'Extensiones y dominios masivos': {
    moduleId: 'domains',
    labelEs: 'Dominios y Productos',
    labelEn: 'Domains & Products',
  },
  'Constructor de sitios': {
    moduleId: 'cms',
    labelEs: 'Contenido Web (CMS)',
    labelEn: 'Web Content (CMS)',
  },
  'Tienda online': {
    moduleId: 'ellohiwmcorporation-store',
    labelEs: 'Tienda e Inventario',
    labelEn: 'Store & Inventory',
  },
  'WordPress administrado': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  'Hosting web': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  'VPS y servidores': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  'Aplicaciones web': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  'Copias de seguridad': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  Monitorización: {
    moduleId: 'unified-hub',
    labelEs: 'Plataforma EllohiwmCorporation',
    labelEn: 'EllohiwmCorporation Platform',
  },
  'Certificados SSL': {
    moduleId: 'ssl-certificate',
    labelEs: 'Seguridad y SSL',
    labelEn: 'Security & SSL',
  },
  'SSL administrado': {
    moduleId: 'ssl-certificate',
    labelEs: 'Seguridad y SSL',
    labelEn: 'Security & SSL',
  },
  'Seguridad web': {
    moduleId: 'ssl-certificate',
    labelEs: 'Seguridad y SSL',
    labelEn: 'Security & SSL',
  },
  'Firewall y protección': {
    moduleId: 'ssl-certificate',
    labelEs: 'Seguridad y SSL',
    labelEn: 'Security & SSL',
  },
  'Restauración de copias': {
    moduleId: 'hosting',
    labelEs: 'Hosting y Sitios Web',
    labelEn: 'Hosting & Websites',
  },
  Auditoría: {
    moduleId: 'ssl-certificate',
    labelEs: 'Seguridad y SSL',
    labelEn: 'Security & SSL',
  },
  'Correo empresarial': {
    moduleId: 'email',
    labelEs: 'Correo Corporativo',
    labelEn: 'Corporate Email',
  },
  'Microsoft 365': {
    moduleId: 'email',
    labelEs: 'Correo Corporativo',
    labelEn: 'Corporate Email',
  },
  'Campañas de email': {
    moduleId: 'marketing',
    labelEs: 'Marketing y SEO',
    labelEn: 'Marketing & SEO',
  },
  'Formularios y contactos': {
    moduleId: 'cms',
    labelEs: 'Contenido Web (CMS)',
    labelEn: 'Web Content (CMS)',
  },
  Notificaciones: {
    moduleId: 'notifications',
    labelEs: 'Notificaciones',
    labelEn: 'Notifications',
  },
  'Airo y asistente IA': {
    moduleId: 'wellness-ai',
    labelEs: 'Asistente IA',
    labelEn: 'AI Assistant',
  },
  SEO: {
    moduleId: 'marketing',
    labelEs: 'Marketing y SEO',
    labelEn: 'Marketing & SEO',
  },
  'Redes sociales': {
    moduleId: 'marketing',
    labelEs: 'Marketing y SEO',
    labelEn: 'Marketing & SEO',
  },
  Campañas: {
    moduleId: 'marketing',
    labelEs: 'Marketing y SEO',
    labelEn: 'Marketing & SEO',
  },
  Analítica: {
    moduleId: 'marketing',
    labelEs: 'Marketing y SEO',
    labelEn: 'Marketing & SEO',
  },
  'Marca y diseño': {
    moduleId: 'settings',
    labelEs: 'Configuración',
    labelEn: 'Settings',
  },
  'Usuarios y roles': {
    moduleId: 'users',
    labelEs: 'Usuarios y Roles',
    labelEn: 'Users & Roles',
  },
  Divisiones: {
    moduleId: 'projects',
    labelEs: 'Proyectos y Divisiones',
    labelEn: 'Projects & Divisions',
  },
  Proyectos: {
    moduleId: 'projects',
    labelEs: 'Proyectos',
    labelEn: 'Projects',
  },
  Documentos: {
    moduleId: 'documents',
    labelEs: 'Documentación',
    labelEn: 'Documentation',
  },
  Integraciones: {
    moduleId: 'ellohiwmcorporation-developers',
    labelEs: 'Desarrolladores y API',
    labelEn: 'Developers & API',
  },
  Configuración: {
    moduleId: 'settings',
    labelEs: 'Configuración',
    labelEn: 'Settings',
  },
};

function fieldsFor(group: CorporateAreaId, screen: string): DynamicField[] {
  const lower = screen.toLowerCase();

  if (lower.includes('canales')) {
    return [
      {
        key: 'channel',
        labelEs: 'Canal de venta',
        labelEn: 'Sales Channel',
        type: 'text',
        required: true,
        placeholderEs: 'Tienda web, B2B, POS',
        placeholderEn: 'Web Store, B2B, POS',
      },
      {
        key: 'endpoint',
        labelEs: 'Dominio o URL',
        labelEn: 'Domain or URL',
        type: 'text',
        required: true,
        placeholderEs: 'ellohiwmuniversal.cosmic',
        placeholderEn: 'ellohiwmuniversal.cosmic',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Activo', 'En revisión', 'Pausado'],
      },
    ];
  }

  if (lower.includes('producto') || lower.includes('categor') || lower.includes('inventario')) {
    return [
      {
        key: 'name',
        labelEs: 'Nombre / SKU',
        labelEn: 'Name / SKU',
        type: 'text',
        required: true,
        placeholderEs: 'ELH-PROD-01',
        placeholderEn: 'ELH-PROD-01',
      },
      {
        key: 'category',
        labelEs: 'Categoría',
        labelEn: 'Category',
        type: 'text',
        required: true,
        placeholderEs: 'Tecnología / Servicios',
        placeholderEn: 'Technology / Services',
      },
      {
        key: 'stock',
        labelEs: 'Existencias',
        labelEn: 'Stock',
        type: 'number',
        required: true,
        placeholderEs: '25',
        placeholderEn: '25',
      },
      {
        key: 'price',
        labelEs: 'Precio USD',
        labelEn: 'Price USD',
        type: 'number',
        required: true,
        placeholderEs: '199.00',
        placeholderEn: '199.00',
      },
    ];
  }

  if (lower.includes('carrito') || lower.includes('pedido')) {
    return [
      {
        key: 'reference',
        labelEs: 'Referencia',
        labelEn: 'Reference',
        type: 'text',
        required: true,
        placeholderEs: 'ORD-2026-001',
        placeholderEn: 'ORD-2026-001',
      },
      {
        key: 'customer',
        labelEs: 'Cliente',
        labelEn: 'Customer',
        type: 'text',
        required: true,
        placeholderEs: 'Nombre o empresa',
        placeholderEn: 'Name or company',
      },
      {
        key: 'amount',
        labelEs: 'Importe USD',
        labelEn: 'Amount USD',
        type: 'number',
        required: true,
        placeholderEs: '450.00',
        placeholderEn: '450.00',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Borrador', 'Pendiente de pago', 'Pagado', 'Completado'],
      },
    ];
  }

  if (
    lower.includes('pago') ||
    lower.includes('devoluc') ||
    lower.includes('reembolso') ||
    lower.includes('impuesto') ||
    lower.includes('cupón') ||
    lower.includes('cupon') ||
    lower.includes('suscrip') ||
    lower.includes('factur') ||
    lower.includes('terminal') ||
    lower.includes('enlace')
  ) {
    return [
      {
        key: 'concept',
        labelEs: 'Concepto / Referencia',
        labelEn: 'Concept / Reference',
        type: 'text',
        required: true,
        placeholderEs: 'Factura o liquidación',
        placeholderEn: 'Invoice or settlement',
      },
      {
        key: 'method',
        labelEs: 'Método / Tipo',
        labelEn: 'Method / Type',
        type: 'select',
        required: true,
        options: ['Liquidación Corporativa', 'Transferencia', 'Tarjeta / Terminal', 'Suscripción'],
      },
      {
        key: 'amount',
        labelEs: 'Importe USD',
        labelEn: 'Amount USD',
        type: 'number',
        required: true,
        placeholderEs: '1200.00',
        placeholderEn: '1200.00',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Registrado', 'Verificado', 'Liquidado', 'Pendiente'],
      },
    ];
  }

  if (lower.includes('dns')) {
    return [
      {
        key: 'host',
        labelEs: 'Host / Subdominio',
        labelEn: 'Host / Subdomain',
        type: 'text',
        required: true,
        placeholderEs: '@ o www',
        placeholderEn: '@ or www',
      },
      {
        key: 'type',
        labelEs: 'Tipo de registro',
        labelEn: 'Record Type',
        type: 'select',
        required: true,
        options: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'],
      },
      {
        key: 'target',
        labelEs: 'Destino / Valor',
        labelEn: 'Target / Value',
        type: 'text',
        required: true,
        placeholderEs: 'ellohiwmuniversal.cosmic',
        placeholderEn: 'ellohiwmuniversal.cosmic',
      },
      {
        key: 'ttl',
        labelEs: 'TTL (seg)',
        labelEn: 'TTL (sec)',
        type: 'number',
        required: true,
        placeholderEs: '3600',
        placeholderEn: '3600',
      },
    ];
  }

  if (group === 'Dominios') {
    return [
      {
        key: 'domain',
        labelEs: 'Dominio',
        labelEn: 'Domain',
        type: 'text',
        required: true,
        placeholderEs: 'ellohiwm.ai',
        placeholderEn: 'ellohiwm.ai',
      },
      {
        key: 'owner',
        labelEs: 'Titular / División',
        labelEn: 'Owner / Division',
        type: 'text',
        required: true,
        placeholderEs: 'ELLOHIWM Universal Essence',
        placeholderEn: 'ELLOHIWM Universal Essence',
      },
      {
        key: 'renewal',
        labelEs: 'Renovación',
        labelEn: 'Renewal',
        type: 'text',
        required: false,
        placeholderEs: '2027-12-31',
        placeholderEn: '2027-12-31',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Activo', 'Protegido', 'Pendiente DNS', 'En transferencia'],
      },
    ];
  }

  if (group === 'Web y hosting' || group === 'Seguridad') {
    return [
      {
        key: 'service',
        labelEs: 'Servicio / Activo',
        labelEn: 'Service / Asset',
        type: 'text',
        required: true,
        placeholderEs: 'Nodo principal / Certificado TLS',
        placeholderEn: 'Primary Node / TLS Certificate',
      },
      {
        key: 'domain',
        labelEs: 'Dominio asociado',
        labelEn: 'Associated Domain',
        type: 'text',
        required: true,
        placeholderEs: 'ellohiwmuniversal.cosmic',
        placeholderEn: 'ellohiwmuniversal.cosmic',
      },
      {
        key: 'owner',
        labelEs: 'Responsable',
        labelEn: 'Owner',
        type: 'text',
        required: false,
        placeholderEs: 'Infraestructura COSMIC',
        placeholderEn: 'COSMIC Infrastructure',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Operativo', 'Verificado', 'En mantenimiento', 'Auditoría'],
      },
    ];
  }

  if (group === 'Comunicaciones' || lower.includes('cliente') || lower.includes('usuario')) {
    return [
      {
        key: 'name',
        labelEs: 'Nombre / Cuenta',
        labelEn: 'Name / Account',
        type: 'text',
        required: true,
        placeholderEs: 'Dirección Ejecutiva',
        placeholderEn: 'Executive Office',
      },
      {
        key: 'email',
        labelEs: 'Correo electrónico',
        labelEn: 'Email Address',
        type: 'email',
        required: true,
        placeholderEs: 'direccion@ellohiwmuniversal.cosmic',
        placeholderEn: 'direccion@ellohiwmuniversal.cosmic',
      },
      {
        key: 'role',
        labelEs: 'Rol / Segmento',
        labelEn: 'Role / Segment',
        type: 'text',
        required: true,
        placeholderEs: 'Corporativo / Cliente VIP',
        placeholderEn: 'Corporate / VIP Client',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Activo', 'Verificado', 'Pendiente'],
      },
    ];
  }

  if (lower.includes('envío') || lower.includes('envio')) {
    return [
      {
        key: 'tracking',
        labelEs: 'Referencia de envío',
        labelEn: 'Shipment Reference',
        type: 'text',
        required: true,
        placeholderEs: 'TRK-ELH-9041',
        placeholderEn: 'TRK-ELH-9041',
      },
      {
        key: 'carrier',
        labelEs: 'Operador logístico',
        labelEn: 'Carrier',
        type: 'text',
        required: true,
        placeholderEs: 'Logística Corporativa',
        placeholderEn: 'Corporate Logistics',
      },
      {
        key: 'destination',
        labelEs: 'Destino',
        labelEn: 'Destination',
        type: 'text',
        required: true,
        placeholderEs: 'Ciudad / País',
        placeholderEn: 'City / Country',
      },
      {
        key: 'status',
        labelEs: 'Estado',
        labelEn: 'Status',
        type: 'select',
        required: true,
        options: ['Preparado', 'En tránsito', 'Entregado'],
      },
    ];
  }

  return [
    {
      key: 'title',
      labelEs: 'Registro / Título',
      labelEn: 'Record / Title',
      type: 'text',
      required: true,
      placeholderEs: 'Nombre del registro',
      placeholderEn: 'Record title',
    },
    {
      key: 'owner',
      labelEs: 'Responsable',
      labelEn: 'Owner',
      type: 'text',
      required: true,
      placeholderEs: 'Dirección / División',
      placeholderEn: 'Leadership / Division',
    },
    {
      key: 'detail',
      labelEs: 'Detalle operativo',
      labelEn: 'Operational Detail',
      type: 'text',
      required: false,
      placeholderEs: 'Notas o alcance',
      placeholderEn: 'Notes or scope',
    },
    {
      key: 'status',
      labelEs: 'Estado',
      labelEn: 'Status',
      type: 'select',
      required: true,
      options: ['Activo', 'En proceso', 'Completado'],
    },
  ];
}

function loadOrders(): DemoOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadEntries(): Record<string, ScreenEntry[]> {
  try {
    const raw = localStorage.getItem(ENTRIES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const CommerceCorporateOsModule: React.FC<CommerceCorporateOsModuleProps> = ({
  onNavigateModule,
}) => {
  const { language } = useApp();
  const { profile } = useAuth();
  const isEs = language === 'es';

  const [section, setSection] = useState<CorporateAreaId>('Comercio');
  const [selectedScreen, setSelectedScreen] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [filterByStep, setFilterByStep] = useState<boolean>(false);

  const [orders, setOrders] = useState<DemoOrder[]>(() => loadOrders());
  const [entries, setEntries] = useState<Record<string, ScreenEntry[]>>(() => loadEntries());

  const [customerInput, setCustomerInput] = useState('');
  const [productInput, setProductInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [connectionInfo, setConnectionInfo] = useState<{
    checking: boolean;
    ok: boolean | null;
    summary: string;
  }>({ checking: false, ok: null, summary: '' });

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [entries]);

  const orderStates = isEs ? ORDER_STATES_ES : ORDER_STATES_EN;
  const areaList = Object.keys(SERVICES) as CorporateAreaId[];

  const activeFields = useMemo(() => {
    if (!selectedScreen) return [];
    return fieldsFor(section, selectedScreen);
  }, [section, selectedScreen]);

  const screenKey = selectedScreen ? `${section}::${selectedScreen}` : '';
  const currentEntries = screenKey ? entries[screenKey] ?? [] : [];

  const openScreen = (screenName: string) => {
    const schema = fieldsFor(section, screenName);
    const initial: Record<string, string> = {};
    schema.forEach((f) => {
      initial[f.key] = f.type === 'select' && f.options?.length ? f.options[0] : '';
    });
    setFormValues(initial);
    setEditingEntryId(null);
    setConfirmDeleteEntryId(null);
    setConnectionInfo({ checking: false, ok: null, summary: '' });
    setStatusMessage('');
    setSelectedScreen(screenName);
  };

  const handleSelectArea = (area: CorporateAreaId) => {
    setSection(area);
    setSelectedScreen(null);
    setCatalogSearch('');
    setEditingEntryId(null);
    setConfirmDeleteEntryId(null);
    setStatusMessage('');
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const customer = customerInput.trim();
    const product = productInput.trim();
    const amount = Number(amountInput);

    if (!customer || !product || !Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      setStatusMessage(
        isEs
          ? 'Revisa los datos del pedido: cliente, producto e importe entre 0.01 y 100,000 USD.'
          : 'Please check order fields: customer, product, and amount between 0.01 and 100,000 USD.'
      );
      return;
    }

    const nextNum = orders.length + 1;
    const newOrder: DemoOrder = {
      id: `COS-${String(nextNum).padStart(4, '0')}`,
      customer,
      product,
      amount,
      status: activeStep,
      createdAt: new Date().toISOString(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCustomerInput('');
    setProductInput('');
    setAmountInput('');
    setStatusMessage(
      isEs
        ? `Pedido ${newOrder.id} registrado en memoria local del Centro de Operaciones (${orderStates[newOrder.status]}).`
        : `Order ${newOrder.id} saved in Operations Center local ledger (${orderStates[newOrder.status]}).`
    );
  };

  const handleAdvanceOrder = (id: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id && o.status < orderStates.length - 1 ? { ...o, status: o.status + 1 } : o))
    );
    setStatusMessage(
      isEs ? `Estado del pedido ${id} actualizado.` : `Order ${id} stage updated.`
    );
  };

  const handleCancelOrder = (id: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: orderStates.length - 1 } : o))
    );
    setStatusMessage(
      isEs
        ? `Pedido ${id} cerrado sin devolución financiera automática.`
        : `Order ${id} closed without automatic financial refund.`
    );
  };

  const handleDeleteOrder = (id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    setConfirmDeleteOrderId(null);
    setStatusMessage(isEs ? `Pedido ${id} eliminado.` : `Order ${id} removed.`);
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenKey) return;

    for (const f of activeFields) {
      const val = (formValues[f.key] ?? '').trim();
      if (f.required && !val) {
        setStatusMessage(
          isEs
            ? `Completa el campo obligatorio: ${f.labelEs}.`
            : `Please complete required field: ${f.labelEn}.`
        );
        return;
      }
      if (f.type === 'number' && val && !Number.isFinite(Number(val))) {
        setStatusMessage(
          isEs
            ? `El campo ${f.labelEs} debe ser un número válido.`
            : `${f.labelEn} must be a valid number.`
        );
        return;
      }
    }

    const cleaned: Record<string, string> = {};
    activeFields.forEach((f) => {
      cleaned[f.key] = (formValues[f.key] ?? '').trim();
    });

    const newEntry: ScreenEntry = {
      id: `REC-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      createdAt: new Date().toISOString(),
      values: cleaned,
    };

    setEntries((prev) => ({
      ...prev,
      [screenKey]: [newEntry, ...(prev[screenKey] ?? [])],
    }));

    const reset: Record<string, string> = {};
    activeFields.forEach((f) => {
      reset[f.key] = f.type === 'select' && f.options?.length ? f.options[0] : '';
    });
    setFormValues(reset);
    setStatusMessage(
      isEs
        ? `Registro ${newEntry.id} guardado en ${selectedScreen}.`
        : `Record ${newEntry.id} saved in ${selectedScreen}.`
    );
  };

  const startEditEntry = (entry: ScreenEntry) => {
    setEditingEntryId(entry.id);
    setEditValues({ ...entry.values });
    setConfirmDeleteEntryId(null);
  };

  const saveEditEntry = (entryId: string) => {
    if (!screenKey) return;
    setEntries((prev) => ({
      ...prev,
      [screenKey]: (prev[screenKey] ?? []).map((item) =>
        item.id === entryId ? { ...item, values: { ...editValues } } : item
      ),
    }));
    setEditingEntryId(null);
    setStatusMessage(
      isEs ? `Registro ${entryId} actualizado.` : `Record ${entryId} updated.`
    );
  };

  const deleteEntry = (entryId: string) => {
    if (!screenKey) return;
    setEntries((prev) => ({
      ...prev,
      [screenKey]: (prev[screenKey] ?? []).filter((item) => item.id !== entryId),
    }));
    setConfirmDeleteEntryId(null);
    setStatusMessage(
      isEs ? `Registro ${entryId} eliminado.` : `Record ${entryId} deleted.`
    );
  };

  const handleCheckConnection = async () => {
    setConnectionInfo({
      checking: true,
      ok: null,
      summary: isEs ? 'Verificando conectividad de plataforma...' : 'Checking platform connectivity...',
    });

    const endpoint =
      section === 'Dominios' ? '/api/cosmic/dns-zone' : '/api/unified/health';

    const start = performance.now();
    try {
      const res = await fetch(endpoint);
      const elapsed = Math.round(performance.now() - start);
      if (res.ok) {
        const msg = isEs
          ? `Conexión verificada (${endpoint}) · ${elapsed} ms · Plataforma ELLOHIWM® operativa.`
          : `Connection verified (${endpoint}) · ${elapsed} ms · ELLOHIWM® platform operational.`;
        setConnectionInfo({ checking: false, ok: true, summary: msg });
        setStatusMessage(msg);
      } else {
        const msg = isEs
          ? `Endpoint ${endpoint} respondió HTTP ${res.status}. Operando en registro local.`
          : `Endpoint ${endpoint} returned HTTP ${res.status}. Operating in local ledger mode.`;
        setConnectionInfo({ checking: false, ok: false, summary: msg });
        setStatusMessage(msg);
      }
    } catch {
      const msg = isEs
        ? 'No se pudo contactar el endpoint remoto. Los registros permanecen guardados en almacenamiento local seguro.'
        : 'Unable to reach remote endpoint. Records remain stored safely in local workspace storage.';
      setConnectionInfo({ checking: false, ok: false, summary: msg });
      setStatusMessage(msg);
    }
  };

  const totalOrderAmount = useMemo(
    () => orders.reduce((acc, o) => acc + o.amount, 0),
    [orders]
  );

  const completedOrdersCount = useMemo(
    () => orders.filter((o) => o.status === orderStates.length - 1).length,
    [orders, orderStates.length]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filterByStep && o.status !== activeStep) return false;
      if (!orderSearch.trim()) return true;
      const q = orderSearch.toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.product.toLowerCase().includes(q)
      );
    });
  }, [orders, filterByStep, activeStep, orderSearch]);

  const totalServicesCount = useMemo(
    () => Object.values(SERVICES).reduce((acc, list) => acc + list.length, 0),
    []
  );

  const mappedInfo = selectedScreen ? SCREEN_MODULE_MAP[selectedScreen] : undefined;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B8801C] dark:text-[#FFD86A]">
              {isEs
                ? 'CENTRO DE OPERACIONES · COSMIC · 7 ÁREAS · 59 FUNCIONES'
                : 'OPERATIONS CENTER · COSMIC · 7 AREAS · 59 MODULES'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061A40] dark:text-[#F7F4E8] mt-1 tracking-tight">
              {selectedScreen
                ? selectedScreen
                : section === 'Comercio'
                ? isEs
                  ? 'ELLOHIWM Commerce & Corporate OS'
                  : 'ELLOHIWM Commerce & Corporate OS'
                : isEs
                ? section
                : AREA_LABELS_EN[section]}
            </h2>
            <p className="text-sm text-[#495670] dark:text-[#C9CCD0] mt-1.5 max-w-3xl">
              {isEs
                ? 'Panel modular corporativo integrado en Acceso Privado. Gestiona flujos locales persistentes y accede directamente a los módulos operativos conectados de ELLOHIWM®.'
                : 'Modular corporate suite integrated into Private Access. Manage persistent local workflows and jump directly into live connected ELLOHIWM® platform modules.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-xs font-medium text-[#495670] dark:text-[#C9CCD0] font-mono-tabular">
              {totalServicesCount} {isEs ? 'pantallas' : 'screens'} · {Object.keys(SCREEN_MODULE_MAP).length}{' '}
              {isEs ? 'vinculadas' : 'linked'}
            </span>
            <button
              type="button"
              onClick={() => onNavigateModule('unified-hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {isEs ? 'Hub Unificado' : 'Unified Hub'}
            </button>
          </div>
        </div>

        {/* 7 Corporate Area Navigation Tabs */}
        <nav
          aria-label={isEs ? 'Áreas corporativas' : 'Corporate areas'}
          className="mt-5 pt-4 border-t border-[#061A40]/10 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {areaList.map((area) => {
            const isActive = section === area;
            const areaCount = SERVICES[area].length;
            return (
              <button
                key={area}
                type="button"
                onClick={() => handleSelectArea(area)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D99A24] ${
                  isActive
                    ? 'bg-[#06489A] text-white'
                    : 'text-[#061A40] dark:text-[#C9CCD0] hover:bg-[#061A40]/5 dark:hover:bg-white/10'
                }`}
              >
                {isEs ? area : AREA_LABELS_EN[area]}{' '}
                <span className="opacity-70 font-mono-tabular">({areaCount})</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live Status Message Strip */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="surface-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 border border-[#D99A24]/40 dark:border-[#FFD86A]/40"
        >
          <p className="text-sm font-medium text-[#061A40] dark:text-[#FFD86A]">{statusMessage}</p>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="text-xs text-[#495670] dark:text-[#C9CCD0] hover:text-[#061A40] dark:hover:text-white cursor-pointer shrink-0"
            aria-label={isEs ? 'Cerrar aviso' : 'Dismiss notice'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* VIEW 1: SCREEN DETAIL CRUD */}
      {selectedScreen ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedScreen(null);
                setEditingEntryId(null);
                setConfirmDeleteEntryId(null);
                setStatusMessage('');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {isEs ? `Volver a ${section}` : `Back to ${AREA_LABELS_EN[section]}`}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckConnection}
                disabled={connectionInfo.checking}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#D99A24]/50 text-[#061A40] dark:text-[#FFD86A] hover:bg-[#D99A24]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${connectionInfo.checking ? 'animate-spin' : ''}`} />
                {isEs ? 'Comprobar conexión' : 'Check Connection'}
              </button>

              {mappedInfo && (
                <button
                  type="button"
                  onClick={() => onNavigateModule(mappedInfo.moduleId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#06489A] text-white hover:bg-[#0874D5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {isEs
                    ? `Abrir ${mappedInfo.labelEs}`
                    : `Open ${mappedInfo.labelEn}`}
                </button>
              )}
            </div>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card rounded-xl p-4">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Registros guardados' : 'Saved Records'}
              </p>
              <p className="font-display text-2xl font-bold text-[#061A40] dark:text-[#FFD86A] font-mono-tabular mt-1">
                {currentEntries.length}
              </p>
            </div>
            <div className="surface-card rounded-xl p-4">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Módulo vinculado' : 'Linked Module'}
              </p>
              <p className="font-display text-lg font-bold text-[#061A40] dark:text-[#F7F4E8] mt-1 truncate">
                {mappedInfo
                  ? isEs
                    ? mappedInfo.labelEs
                    : mappedInfo.labelEn
                  : isEs
                  ? 'Registro independiente'
                  : 'Standalone Registry'}
              </p>
            </div>
            <div className="surface-card rounded-xl p-4">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Permisos de sesión' : 'Session Permissions'}
              </p>
              <p className="font-display text-lg font-bold text-[#061A40] dark:text-[#F7F4E8] mt-1 capitalize">
                {profile?.role ?? 'admin'}
              </p>
            </div>
            <div className="surface-card rounded-xl p-4">
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Estado de enlace' : 'Link Status'}
              </p>
              <p className="font-display text-lg font-bold text-[#061A40] dark:text-[#F7F4E8] mt-1">
                {connectionInfo.ok === true
                  ? isEs
                    ? 'Verificado'
                    : 'Verified'
                  : connectionInfo.ok === false
                  ? isEs
                    ? 'Modo local'
                    : 'Local Mode'
                  : isEs
                  ? 'Listo · Local + API'
                  : 'Ready · Local + API'}
              </p>
            </div>
          </div>

          {connectionInfo.summary && (
            <p className="text-xs text-[#495670] dark:text-[#C9CCD0] font-mono-tabular px-1">
              {connectionInfo.summary}
            </p>
          )}

          {/* Create Record Form */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-[#061A40] dark:text-[#FFD86A]">
              {isEs ? `Nuevo registro en ${selectedScreen}` : `New Record in ${selectedScreen}`}
            </h3>
            <p className="text-xs text-[#495670] dark:text-[#C9CCD0] mt-1">
              {isEs
                ? 'Los datos se guardan automáticamente en el espacio local persistente del Acceso Privado.'
                : 'Entries are persisted automatically in your Private Access local workspace storage.'}
            </p>

            <form
              onSubmit={handleCreateEntry}
              className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
            >
              {activeFields.map((field) => (
                <label key={field.key} className="flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                  <span>
                    {isEs ? field.labelEs : field.labelEn}
                    {field.required ? ' *' : ''}
                  </span>
                  {field.type === 'select' ? (
                    <select
                      value={formValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                    >
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type}
                      step={field.type === 'number' ? 'any' : undefined}
                      required={field.required}
                      value={formValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={isEs ? field.placeholderEs : field.placeholderEn}
                      className="px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 placeholder:text-[#495670]/60 dark:placeholder:text-[#C9CCD0]/50 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                    />
                  )}
                </label>
              ))}

              <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isEs ? 'Guardar registro' : 'Save Record'}
                </button>
              </div>
            </form>
          </section>

          {/* Records Table */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-lg font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Registros administrativos' : 'Administrative Records'}
              </h3>
              <span className="text-xs text-[#495670] dark:text-[#C9CCD0] font-mono-tabular">
                {currentEntries.length} {isEs ? 'elementos' : 'items'}
              </span>
            </div>

            {currentEntries.length === 0 ? (
              <p className="text-sm text-[#495670] dark:text-[#C9CCD0] py-6 text-center border-t border-[#061A40]/10 dark:border-white/10">
                {isEs
                  ? 'Aún no hay registros en esta pantalla. Crea el primero usando el formulario superior.'
                  : 'No records in this screen yet. Add the first entry using the form above.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#061A40]/15 dark:border-white/15 text-[11px] uppercase tracking-wider text-[#495670] dark:text-[#C9CCD0]">
                      <th className="py-3 pr-4 font-semibold">ID</th>
                      {activeFields.map((f) => (
                        <th key={f.key} className="py-3 pr-4 font-semibold">
                          {isEs ? f.labelEs : f.labelEn}
                        </th>
                      ))}
                      <th className="py-3 text-right font-semibold">
                        {isEs ? 'Acciones' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#061A40]/10 dark:divide-white/10 text-sm">
                    {currentEntries.map((entry) => {
                      const isEditing = editingEntryId === entry.id;
                      const isConfirmingDelete = confirmDeleteEntryId === entry.id;
                      return (
                        <tr key={entry.id} className="hover:bg-[#061A40]/[0.02] dark:hover:bg-white/[0.03]">
                          <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                            {entry.id}
                          </td>
                          {activeFields.map((f) => (
                            <td key={f.key} className="py-3 pr-4 text-[#061A40] dark:text-[#F7F4E8]">
                              {isEditing ? (
                                f.type === 'select' ? (
                                  <select
                                    value={editValues[f.key] ?? ''}
                                    onChange={(e) =>
                                      setEditValues((prev) => ({
                                        ...prev,
                                        [f.key]: e.target.value,
                                      }))
                                    }
                                    className="px-2 py-1.5 rounded text-xs bg-white dark:bg-[#041330] border border-[#061A40]/25 dark:border-white/25 w-full"
                                  >
                                    {(f.options ?? []).map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type={f.type}
                                    step={f.type === 'number' ? 'any' : undefined}
                                    value={editValues[f.key] ?? ''}
                                    onChange={(e) =>
                                      setEditValues((prev) => ({
                                        ...prev,
                                        [f.key]: e.target.value,
                                      }))
                                    }
                                    className="px-2 py-1.5 rounded text-xs bg-white dark:bg-[#041330] border border-[#061A40]/25 dark:border-white/25 w-full"
                                  />
                                )
                              ) : (
                                <span className={f.type === 'number' ? 'font-mono-tabular' : ''}>
                                  {entry.values[f.key] || '—'}
                                </span>
                              )}
                            </td>
                          ))}
                          <td className="py-3 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => saveEditEntry(entry.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#06489A] text-white hover:bg-[#0874D5] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  {isEs ? 'Guardar' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingEntryId(null)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                                >
                                  {isEs ? 'Cancelar' : 'Cancel'}
                                </button>
                              </div>
                            ) : isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => deleteEntry(entry.id)}
                                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                                >
                                  {isEs ? 'Confirmar' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteEntryId(null)}
                                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                                >
                                  {isEs ? 'No' : 'No'}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditEntry(entry)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[#061A40]/15 dark:border-white/15 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  {isEs ? 'Editar' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteEntryId(entry.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {isEs ? 'Eliminar' : 'Delete'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : section === 'Comercio' ? (
        /* VIEW 2: COMMERCE OVERVIEW */
        <div className="space-y-6">
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Pedidos locales' : 'Local Orders'}
              </p>
              <p className="font-display text-3xl font-bold text-[#061A40] dark:text-[#FFD86A] font-mono-tabular mt-1">
                {orders.length}
              </p>
            </div>
            <div className="surface-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Importe acumulado' : 'Cumulative Amount'}
              </p>
              <p className="font-display text-3xl font-bold text-[#061A40] dark:text-[#FFD86A] font-mono-tabular mt-1">
                {totalOrderAmount.toLocaleString(isEs ? 'es-ES' : 'en-US', {
                  style: 'currency',
                  currency: 'USD',
                })}
              </p>
            </div>
            <div className="surface-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Módulos integrados' : 'Integrated Modules'}
              </p>
              <p className="font-display text-3xl font-bold text-[#061A40] dark:text-[#F7F4E8] font-mono-tabular mt-1">
                {SERVICES.Comercio.length}
              </p>
            </div>
            <div className="surface-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#495670] dark:text-[#C9CCD0]">
                {isEs ? 'Pedidos completados' : 'Completed Orders'}
              </p>
              <p className="font-display text-3xl font-bold text-[#061A40] dark:text-[#F7F4E8] font-mono-tabular mt-1">
                {completedOrdersCount}
              </p>
            </div>
          </div>

          {/* 7-Stage Order Lifecycle Panel + Create Order Form */}
          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#061A40] dark:text-[#FFD86A]">
                  {isEs ? 'Flujo completo de pedidos' : 'End-to-End Order Lifecycle'}
                </h3>
                <p className="text-xs text-[#495670] dark:text-[#C9CCD0] mt-0.5">
                  {isEs
                    ? 'Selecciona una fase para inspeccionar o crear pedidos directamente en ese estado.'
                    : 'Select any stage to inspect or create orders directly in that phase.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFilterByStep((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterByStep
                    ? 'bg-[#D99A24] text-[#061A40] border-[#D99A24]'
                    : 'border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10'
                }`}
              >
                {filterByStep
                  ? isEs
                    ? `Filtrando: ${orderStates[activeStep]}`
                    : `Filtering: ${orderStates[activeStep]}`
                  : isEs
                  ? 'Filtrar tabla por fase'
                  : 'Filter table by stage'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {orderStates.map((label, idx) => {
                const countInStage = orders.filter((o) => o.status === idx).length;
                const isCurrent = activeStep === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'bg-[#D99A24]/20 dark:bg-[#79531A] border-[#D99A24] dark:border-[#FFD86A] text-[#061A40] dark:text-[#F7F4E8]'
                        : 'bg-transparent border-[#061A40]/15 dark:border-white/15 text-[#495670] dark:text-[#C9CCD0] hover:border-[#06489A] dark:hover:border-[#FFD86A]/50'
                    }`}
                  >
                    <span className="font-mono-tabular">{idx + 1}.</span> {label}{' '}
                    <span className="opacity-70 font-mono-tabular">({countInStage})</span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleCreateOrder}
              className="pt-4 border-t border-[#061A40]/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
            >
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                <span>{isEs ? 'Cliente' : 'Customer'}</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={customerInput}
                  onChange={(e) => setCustomerInput(e.target.value)}
                  placeholder={isEs ? 'Nombre o razón social' : 'Name or company'}
                  className="px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                <span>{isEs ? 'Producto o servicio' : 'Product or Service'}</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={productInput}
                  onChange={(e) => setProductInput(e.target.value)}
                  placeholder={isEs ? 'Descripción del servicio' : 'Service description'}
                  className="px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#061A40] dark:text-[#F7F4E8]">
                <span>{isEs ? 'Importe USD' : 'Amount USD'}</span>
                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="250.00"
                  className="px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/20 dark:border-white/20 font-mono-tabular focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#FFD86A] text-[#F7F4E8] dark:text-[#061A40] hover:bg-[#06489A] dark:hover:bg-[#E7B542] transition-colors whitespace-nowrap shrink-0 cursor-pointer h-[42px]"
              >
                <Plus className="w-4 h-4" />
                {isEs ? 'Crear pedido' : 'Create Order'}
              </button>
            </form>
          </section>

          {/* Orders Table */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h3 className="font-display text-lg font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Pedidos registrados' : 'Registered Orders'}
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#495670] dark:text-[#C9CCD0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder={isEs ? 'Buscar pedido o cliente...' : 'Search order or customer...'}
                  className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/15 dark:border-white/15 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
                />
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <p className="text-sm text-[#495670] dark:text-[#C9CCD0] py-6 text-center border-t border-[#061A40]/10 dark:border-white/10">
                {orders.length === 0
                  ? isEs
                    ? 'Todavía no hay pedidos registrados. Crea el primero desde el flujo superior.'
                    : 'No orders registered yet. Create the first one using the form above.'
                  : isEs
                  ? 'No hay pedidos que coincidan con el filtro actual.'
                  : 'No orders match the current filter.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#061A40]/15 dark:border-white/15 text-[11px] uppercase tracking-wider text-[#495670] dark:text-[#C9CCD0]">
                      <th className="py-3 pr-4 font-semibold">{isEs ? 'Referencia' : 'Reference'}</th>
                      <th className="py-3 pr-4 font-semibold">{isEs ? 'Cliente' : 'Customer'}</th>
                      <th className="py-3 pr-4 font-semibold">{isEs ? 'Producto' : 'Product'}</th>
                      <th className="py-3 pr-4 font-semibold">{isEs ? 'Importe' : 'Amount'}</th>
                      <th className="py-3 pr-4 font-semibold">{isEs ? 'Estado' : 'Stage'}</th>
                      <th className="py-3 text-right font-semibold">{isEs ? 'Acciones' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#061A40]/10 dark:divide-white/10 text-sm">
                    {filteredOrders.map((order) => {
                      const confirming = confirmDeleteOrderId === order.id;
                      return (
                        <tr key={order.id} className="hover:bg-[#061A40]/[0.02] dark:hover:bg-white/[0.03]">
                          <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold text-[#06489A] dark:text-[#FFD86A] whitespace-nowrap">
                            {order.id}
                          </td>
                          <td className="py-3 pr-4 text-[#061A40] dark:text-[#F7F4E8] font-medium">
                            {order.customer}
                          </td>
                          <td className="py-3 pr-4 text-[#495670] dark:text-[#C9CCD0]">
                            {order.product}
                          </td>
                          <td className="py-3 pr-4 font-mono-tabular font-semibold text-[#061A40] dark:text-[#F7F4E8] whitespace-nowrap">
                            {order.amount.toFixed(2)} USD
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-[#061A40] dark:text-[#FFD86A] whitespace-nowrap">
                            {order.status + 1}. {orderStates[order.status]}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            {confirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(order.id)}
                                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                                >
                                  {isEs ? 'Confirmar' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOrderId(null)}
                                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] cursor-pointer"
                                >
                                  {isEs ? 'Cancelar' : 'Cancel'}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {order.status < orderStates.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleAdvanceOrder(order.id)}
                                    className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#06489A] text-white hover:bg-[#0874D5] cursor-pointer"
                                  >
                                    {isEs ? 'Siguiente estado' : 'Next Stage'}
                                  </button>
                                )}
                                {order.status < 3 && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelOrder(order.id)}
                                    className="px-2.5 py-1.5 rounded-md text-xs font-semibold border border-[#061A40]/20 dark:border-white/20 text-[#061A40] dark:text-[#F7F4E8] hover:bg-[#061A40]/5 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    {isEs ? 'Cerrar' : 'Close'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOrderId(order.id)}
                                  aria-label={isEs ? 'Eliminar pedido' : 'Delete order'}
                                  className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 19 Commerce Functions Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? 'Funciones de comercio' : 'Commerce Functions'}
              </h3>
              <span className="text-xs text-[#495670] dark:text-[#C9CCD0] font-mono-tabular">
                {SERVICES.Comercio.length} {isEs ? 'pantallas' : 'screens'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {SERVICES.Comercio.map((serviceName) => {
                const count = (entries[`Comercio::${serviceName}`] ?? []).length;
                const mapped = SCREEN_MODULE_MAP[serviceName];
                return (
                  <div
                    key={serviceName}
                    className="surface-card rounded-xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <h4 className="font-display text-base font-bold text-[#061A40] dark:text-[#F7F4E8]">
                        {serviceName}
                      </h4>
                      <p className="text-xs text-[#495670] dark:text-[#C9CCD0] mt-1">
                        {isEs ? 'Registros' : 'Records'}: <span className="font-mono-tabular font-semibold">{count}</span>
                        {mapped ? ` · ${isEs ? mapped.labelEs : mapped.labelEn}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openScreen(serviceName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#06489A] text-white hover:bg-[#06489A] dark:hover:bg-[#0874D5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isEs ? 'Abrir pantalla' : 'Open Screen'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {mapped && (
                        <button
                          type="button"
                          onClick={() => onNavigateModule(mapped.moduleId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#06489A] dark:text-[#FFD86A] hover:bg-[#06489A]/10 dark:hover:bg-[#FFD86A]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {isEs ? 'Módulo activo' : 'Live Module'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        /* VIEW 3: CATALOG FOR OTHER 6 CORPORATE AREAS */
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#061A40] dark:text-[#FFD86A]">
                {isEs ? `Catálogo de ${section}` : `${AREA_LABELS_EN[section]} Catalog`}
              </h3>
              <p className="text-xs text-[#495670] dark:text-[#C9CCD0] mt-0.5">
                {isEs
                  ? 'Abre la pantalla administrativa para gestionar registros o accede directamente al módulo conectado.'
                  : 'Open the administrative screen to manage records or jump directly into the connected live module.'}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#495670] dark:text-[#C9CCD0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder={isEs ? 'Filtrar servicios...' : 'Filter services...'}
                className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#041330] text-[#061A40] dark:text-[#F7F4E8] border border-[#061A40]/15 dark:border-white/15 focus-visible:outline-2 focus-visible:outline-[#D99A24]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {SERVICES[section]
              .filter((s) =>
                !catalogSearch.trim()
                  ? true
                  : s.toLowerCase().includes(catalogSearch.trim().toLowerCase())
              )
              .map((serviceName) => {
                const count = (entries[`${section}::${serviceName}`] ?? []).length;
                const mapped = SCREEN_MODULE_MAP[serviceName];
                return (
                  <div
                    key={serviceName}
                    className="surface-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <h4 className="font-display text-base font-bold text-[#061A40] dark:text-[#F7F4E8]">
                        {serviceName}
                      </h4>
                      <p className="text-xs text-[#495670] dark:text-[#C9CCD0] mt-1">
                        {isEs ? 'Registros' : 'Records'}:{' '}
                        <span className="font-mono-tabular font-semibold">{count}</span>
                        {mapped ? ` · ${isEs ? mapped.labelEs : mapped.labelEn}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openScreen(serviceName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#061A40] dark:bg-[#06489A] text-white hover:bg-[#06489A] dark:hover:bg-[#0874D5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isEs ? 'Abrir pantalla' : 'Open Screen'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {mapped && (
                        <button
                          type="button"
                          onClick={() => onNavigateModule(mapped.moduleId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#06489A] dark:text-[#FFD86A] hover:bg-[#06489A]/10 dark:hover:bg-[#FFD86A]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {isEs ? 'Ir al módulo' : 'Open Module'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
