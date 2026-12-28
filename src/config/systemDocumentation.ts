export type DocDomainCategory =
  | 'architecture'
  | 'payments'
  | 'banking'
  | 'credits'
  | 'dns-domain'
  | 'security'
  | 'operations';

export interface DocumentationProcedure {
  titleEs: string;
  titleEn: string;
  stepsEs: string[];
  stepsEn: string[];
}

export interface DocumentationSection {
  id: string;
  code: string;
  category: DocDomainCategory;
  version: string;
  surface: 'system' | 'web' | 'shared';
  titleEs: string;
  titleEn: string;
  summaryEs: string;
  summaryEn: string;
  highlightsEs: string[];
  highlightsEn: string[];
  procedures: DocumentationProcedure[];
  sampleSnippet?: string;
}

export interface ApiEndpointDoc {
  id: string;
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  group:
    | 'public-web'
    | 'independent-pay'
    | 'financial-connections'
    | 'credits-billing'
    | 'cosmic-dns'
    | 'webhooks-health';
  surface: 'Público Web' | 'Sistema Admin' | 'Webhook';
  summaryEs: string;
  summaryEn: string;
  requestExample?: string;
  responseSummaryEs: string;
  responseSummaryEn: string;
}

export const DOCUMENTATION_SECTIONS: DocumentationSection[] = [
  {
    id: 'architecture-separation',
    code: 'DOC-01',
    category: 'architecture',
    version: '2.0.0',
    surface: 'shared',
    titleEs: 'Arquitectura Independiente y Separación Web vs. Administración del Sistema',
    titleEn: 'Independent Architecture & Public Website vs. System Administration Separation',
    summaryEs:
      'Define la separación estricta entre la información pública del portal corporativo de ELLOHIWM® UNIVERSAL ESSENCE CORPORATION y la consola privada de administración del sistema bajo el dominio oficial www.ellohiwmuniversal.studio.cosmic.',
    summaryEn:
      'Defines the strict separation between the public corporate website of ELLOHIWM® UNIVERSAL ESSENCE CORPORATION and the private system administration console under the official domain www.ellohiwmuniversal.studio.cosmic.',
    highlightsEs: [
      'Superficie Pública Web (/ y /sitio): contenido institucional, divisiones, catálogo público, manifiesto y contacto, alimentado exclusivamente por GET /api/public/site-info.',
      'Checkout Autohospedado Independiente (/pay/:slug): pantalla propia de cobro de la compañía sobre www.ellohiwmuniversal.studio.cosmic, sin pasarelas externas ni dependencia de Stripe.',
      'Consola de Administración (/admin/login y /admin/:module): separada por rutas URL reales y dividida internamente en dos espacios aislados: "Administración del Sistema" e "Información Página Web".',
      'Aislamiento de datos: la API pública nunca expone saldos, tarjetas, facturas, clientes, webhooks ni parámetros internos de tesorería.',
    ],
    highlightsEn: [
      'Public Web Surface (/ and /sitio): institutional presentation, divisions, public catalog, manifesto, and contact powered solely by GET /api/public/site-info.',
      'Self-Hosted Independent Checkout (/pay/:slug): company-owned payment checkout hosted on www.ellohiwmuniversal.studio.cosmic with zero Stripe or third-party gateway dependency.',
      'Administration Console (/admin/login and /admin/:module): separated by real URL routes and split internally into two isolated workspaces: "System Administration" and "Website Information".',
      'Data isolation: the public API never exposes balances, cards, invoices, customers, webhooks, or internal treasury parameters.',
    ],
    procedures: [
      {
        titleEs: 'Navegación entre superficies separadas',
        titleEn: 'Navigating between separated surfaces',
        stepsEs: [
          'Portal de presentación institucional: acceder a / en https://www.ellohiwmuniversal.studio.cosmic/.',
          'Página web corporativa completa: acceder a /sitio para consultar divisiones, servicios, manifiesto y contacto.',
          'Checkout propio de un enlace de pago: abrir /pay/<slug> (por ejemplo /pay/wondera-ai-create).',
          'Acceso administrativo privado: iniciar sesión en /admin/login para operar /admin y alternar entre "Administración del Sistema" e "Información Página Web".',
        ],
        stepsEn: [
          'Institutional showcase portal: navigate to / at https://www.ellohiwmuniversal.studio.cosmic/.',
          'Full corporate website: navigate to /sitio for divisions, services, manifesto, and contact.',
          'Self-hosted payment link checkout: open /pay/<slug> (e.g. /pay/wondera-ai-create).',
          'Private admin access: sign in at /admin/login to operate /admin and switch between "System Administration" and "Website Information".',
        ],
      },
    ],
    sampleSnippet: `Rutas Oficiales · www.ellohiwmuniversal.studio.cosmic
├── /                  → Presentación institucional pública
├── /sitio             → Información de la Página Web corporativa
├── /pay/:slug         → Checkout propio independiente de la compañía
├── /admin/login       → Acceso autenticado de administración
└── /admin/:module     → Consola administrativa (Espacio Sistema | Espacio Página Web)`,
  },
  {
    id: 'independent-payments-engine',
    code: 'DOC-02',
    category: 'payments',
    version: '2.0.0',
    surface: 'system',
    titleEs: 'Motor Independiente de Pagos, Facturación, Suscripciones y Checkout Propio',
    titleEn: 'Independent Payments, Billing, Subscriptions & Self-Hosted Checkout Engine',
    summaryEs:
      'Documentación completa del motor ELLOHIWM® Independent Payment & Treasury Core (server/independentBillingEngine.ts), encargado de procesar cobros directos, reembolsos, clientes, productos, suscripciones, facturas, enlaces de pago, transferencias y reglas antifraude Radar con 0 % dependencia de Stripe.',
    summaryEn:
      'Complete documentation for ELLOHIWM® Independent Payment & Treasury Core (server/independentBillingEngine.ts), handling direct charges, refunds, customers, products, subscriptions, invoices, payment links, payouts, and Radar anti-fraud rules with zero Stripe dependency.',
    highlightsEs: [
      'Cálculo autoritativo en servidor: tarifas de procesamiento, montos netos, balances disponibles y totales MRR/ARR se calculan exclusivamente en el backend.',
      'Motor Radar antifraude integrado: evalúa cada transacción antes de liquidarla (bloqueo por monto alto, verificación CVC/AVS y revisión manual configurable en tiempo real).',
      'Recibos firmados HMAC-SHA256: cada cobro, reembolso, factura pagada y transferencia genera un comprobante criptográfico verificable emitido por www.ellohiwmuniversal.studio.cosmic.',
      'Checkout propio en /pay/:slug: resuelve la oferta directamente desde el servidor, liquida el pago, emite factura pagada (INV-WEB-XXXX) y despacha evento webhook checkout.session.completed.',
    ],
    highlightsEn: [
      'Server-authoritative math: processing fees, net totals, available balances, and MRR/ARR are calculated strictly on the backend.',
      'Built-in Radar anti-fraud engine: evaluates every charge before settlement (high-amount block, CVC/AVS check, and configurable live review rules).',
      'HMAC-SHA256 signed receipts: every charge, refund, paid invoice, and payout issues a verifiable cryptographic receipt from www.ellohiwmuniversal.studio.cosmic.',
      'Self-hosted checkout at /pay/:slug: loads the canonical offer from server, settles payment, issues a paid invoice (INV-WEB-XXXX), and dispatches checkout.session.completed.',
    ],
    procedures: [
      {
        titleEs: 'Procedimiento de cobro directo y reembolso independiente',
        titleEn: 'Direct charge & independent refund procedure',
        stepsEs: [
          'Abrir Administración del Sistema → Pagos & Radar.',
          'Registrar cliente, monto en USD, método (tarjeta, ACH, SEPA o billetera) y descripción; el sistema envía POST /api/ellohiwm-pay/charges.',
          'El servidor ejecuta las reglas Radar activas, liquida el cobro (ch_ell_...) y firma el recibo criptográfico (rcpt_...).',
          'Para reembolsar, pulsar Reembolsar en la transacción; POST /api/ellohiwm-pay/charges/:id/refund actualiza el saldo disponible y emite charge.refunded.',
        ],
        stepsEn: [
          'Open System Administration → Payments & Radar.',
          'Enter customer, USD amount, method (card, ACH, SEPA, or wallet), and description; the UI calls POST /api/ellohiwm-pay/charges.',
          'The server runs active Radar rules, settles the charge (ch_ell_...), and signs the cryptographic receipt (rcpt_...).',
          'To refund, click Refund on the transaction; POST /api/ellohiwm-pay/charges/:id/refund updates available balance and emits charge.refunded.',
        ],
      },
      {
        titleEs: 'Procedimiento de Enlaces de Pago y Checkout Autohospedado',
        titleEn: 'Payment Links & Self-Hosted Checkout procedure',
        stepsEs: [
          'Abrir Administración del Sistema → Facturación & Comercio → Enlaces de pago.',
          'Crear un enlace indicando producto, slug único y monto USD (POST /api/ellohiwm-pay/payment-links).',
          'Pulsar "Abrir Checkout Propio" para navegar a /pay/<slug> bajo www.ellohiwmuniversal.studio.cosmic.',
          'Al completar el formulario de pago, POST /api/ellohiwm-pay/checkout/:slug/complete valida el monto canónico, genera factura pagada y muestra el recibo HMAC-SHA256.',
        ],
        stepsEn: [
          'Open System Administration → Billing & Commerce → Payment Links.',
          'Create a link with product name, unique slug, and USD amount (POST /api/ellohiwm-pay/payment-links).',
          'Click "Open Own Checkout" to navigate to /pay/<slug> under www.ellohiwmuniversal.studio.cosmic.',
          'Submitting the checkout calls POST /api/ellohiwm-pay/checkout/:slug/complete using canonical server pricing, issues a paid invoice, and shows the HMAC-SHA256 receipt.',
        ],
      },
    ],
    sampleSnippet: `POST /api/ellohiwm-pay/charges
{
  "customerName": "Corporación Aliada",
  "customerEmail": "finanzas@aliado.cosmic",
  "amountUsd": 250,
  "currency": "USD",
  "method": "card",
  "description": "Licencia Corporativa .cosmic"
}`,
  },
  {
    id: 'independent-banking-fc',
    code: 'DOC-03',
    category: 'banking',
    version: '2.0.0',
    surface: 'system',
    titleEs: 'Tesorería Corporativa y Conexiones Bancarias Independientes',
    titleEn: 'Corporate Treasury & Independent Financial Connections',
    summaryEs:
      'Procedimientos propios de vinculación de cuentas bancarias corporativas, sesiones de autorización, actualización de saldos/movimientos, control de titularidad y transferencias (payouts) sin dependencias externas.',
    summaryEn:
      'Standalone procedures for corporate bank account linking, authorization sessions, balance/transaction refreshes, ownership checks, and treasury payouts with zero external dependencies.',
    highlightsEs: [
      'Sesiones de enlace bancario propias (fcsess_ell_...) con permisos granulares: balances, ownership, payment_method y transactions.',
      'Registro y administración de cuentas de tesorería (fca_ell_...) en servidor mediante /api/fc/accounts.',
      'Actualización inmediata de saldos y movimientos bancarios con trazabilidad de fecha y estado (POST /api/fc/accounts/:id/refresh).',
      'Desconexión segura y reconexión auditada de cuentas sin pérdida de historial.',
    ],
    highlightsEn: [
      'Own bank linking sessions (fcsess_ell_...) with granular permissions: balances, ownership, payment_method, and transactions.',
      'Server-backed corporate treasury account registry (fca_ell_...) via /api/fc/accounts.',
      'On-demand balance and transaction refreshes with timestamp and status audit (POST /api/fc/accounts/:id/refresh).',
      'Safe disconnect and audited reconnect without losing historical metadata.',
    ],
    procedures: [
      {
        titleEs: 'Vinculación y conciliación de cuenta bancaria de tesorería',
        titleEn: 'Linking & reconciling a corporate treasury bank account',
        stepsEs: [
          'Abrir Administración del Sistema → Conexiones Bancarias.',
          'Crear una sesión de vinculación seleccionando permisos requeridos (POST /api/fc/sessions).',
          'Vincular la cuenta institucional indicando banco, últimos 4 dígitos, categoría y titular (POST /api/fc/accounts).',
          'Ejecutar actualización de saldo o movimientos cuando se requiera conciliación (POST /api/fc/accounts/:id/refresh).',
        ],
        stepsEn: [
          'Open System Administration → Financial Connections.',
          'Create a linking session selecting required permissions (POST /api/fc/sessions).',
          'Link the institutional account specifying bank, last 4 digits, category, and owner (POST /api/fc/accounts).',
          'Trigger balance or transaction refresh whenever reconciliation is needed (POST /api/fc/accounts/:id/refresh).',
        ],
      },
    ],
    sampleSnippet: `POST /api/fc/accounts
{
  "institutionName": "Tesorería Corporativa ELLOHIWM",
  "displayName": "Cuenta Operativa Principal",
  "last4": "8842",
  "category": "cash",
  "subcategory": "checking",
  "currency": "USD"
}`,
  },
  {
    id: 'wondera-credits-billing',
    code: 'DOC-04',
    category: 'credits',
    version: '1.4.0',
    surface: 'system',
    titleEs: 'Facturación de Créditos Comprados e Integración Wondera AI',
    titleEn: 'Purchased Credits Billing & Wondera AI Integration',
    summaryEs:
      'Cubre el catálogo canónico de paquetes de créditos vinculados a https://www.wondera.ai/create, la liquidación de créditos comprados pendientes, la emisión de facturas firmadas y los reembolsos trazables.',
    summaryEn:
      'Covers the canonical credit packs catalog linked to https://www.wondera.ai/create, settlement of purchased credits, signed invoice issuance, and traceable refunds.',
    highlightsEs: [
      'Servicio vinculado oficial: https://www.wondera.ai/create integrado directamente en el panel de pagos, dominios y renovaciones.',
      'Catálogo autoritativo en servidor (GET /api/credits/catalog) con tarifas por paquete y precio unitario canónico de $0.01 USD por crédito.',
      'Liquidación de créditos ya comprados mediante POST /api/credits/settle-purchased, evitando precios manipulados desde el cliente.',
      'Soporte completo para reembolsos auditados en POST /api/credits/refund.',
    ],
    highlightsEn: [
      'Official linked service: https://www.wondera.ai/create integrated directly across payments, domains, and renewals.',
      'Server-authoritative catalog (GET /api/credits/catalog) with pack tiers and canonical $0.01 USD per-credit unit pricing.',
      'Settlement of already-purchased credits via POST /api/credits/settle-purchased, preventing client-side price tampering.',
      'Full support for audited refunds via POST /api/credits/refund.',
    ],
    procedures: [
      {
        titleEs: 'Cobro de créditos comprados en Wondera AI',
        titleEn: 'Settling purchased Wondera AI credits',
        stepsEs: [
          'Acceder a Administración del Sistema → Pagos & Radar (o Renovaciones & Facturación).',
          'Seleccionar el servicio vinculado https://www.wondera.ai/create y elegir paquete de catálogo o cantidad exacta de créditos comprados.',
          'Confirmar el cobro: el servidor valida cantidad y importe, emite la transacción y factura numerada y devuelve el recibo firmado.',
          'Consultar el historial de liquidaciones o ejecutar reembolso si corresponde.',
        ],
        stepsEn: [
          'Open System Administration → Payments & Radar (or Billing & Renewals).',
          'Select the linked service https://www.wondera.ai/create and choose a catalog pack or exact purchased credit count.',
          'Confirm settlement: the server validates count and pricing, issues the transaction and numbered invoice, and returns the signed receipt.',
          'Inspect settlement history or execute a refund when required.',
        ],
      },
    ],
    sampleSnippet: `POST /api/credits/settle-purchased
{
  "serviceUrl": "https://www.wondera.ai/create",
  "creditsCount": 5000,
  "customerName": "Estudio Creativo ELLOHIWM",
  "customerEmail": "creativo@ellohiwmuniversal.cosmic",
  "paymentMethod": "card"
}`,
  },
  {
    id: 'cosmic-dns-outlook-sync',
    code: 'DOC-05',
    category: 'dns-domain',
    version: '1.8.0',
    surface: 'web',
    titleEs: 'Dominio Oficial .cosmic, Registros DNS, CAA, DNSSEC, ICANN, Outlook y Sync Webhooks',
    titleEn: 'Official .cosmic Domain, DNS Records, CAA, DNSSEC, ICANN, Outlook & Sync Webhooks',
    summaryEs:
      'Manual operativo de la infraestructura web de www.ellohiwmuniversal.studio.cosmic: gestión de zona DNS (A, AAAA, CNAME, MX, TXT, CAA, SRV), validación de autoridades certificadoras, exportación BIND/JSON, consulta RDAP/ICANN, chequeo de salud DNSSEC, correo corporativo en Microsoft Outlook y webhook de sincronización en tiempo real.',
    summaryEn:
      'Operational manual for www.ellohiwmuniversal.studio.cosmic web infrastructure: DNS zone management (A, AAAA, CNAME, MX, TXT, CAA, SRV), CA validation, BIND/JSON export, ICANN/RDAP lookup, DNSSEC live health checks, Microsoft Outlook corporate email, and real-time sync webhooks.',
    highlightsEs: [
      'Validación interactiva CAA para DigiCert, Let’s Encrypt y Sectigo, previniendo emisiones no autorizadas de certificados TLS.',
      'Exportación inmediata de toda la zona .cosmic en formato estándar BIND (.zone) y JSON estructurado.',
      'Verificador en vivo de salud DNS + validación de cadena DNSSEC (GET/POST /api/cosmic/health-check) y consultas ICANN/RDAP (GET /api/rdap/domain/:domain).',
      'Asociación completa del correo corporativo @ellohiwmuniversal.cosmic con Microsoft Outlook (registros MX, SPF, DKIM, DMARC y Autodiscover).',
      'Webhook automatizado de sincronización DNS en tiempo real hacia proveedores cloud (Cloudflare, AWS Route 53, Google Cloud DNS y Azure DNS) con firma HMAC-SHA256.',
    ],
    highlightsEn: [
      'Interactive CAA validation for DigiCert, Let’s Encrypt, and Sectigo to prevent unauthorized TLS certificate issuance.',
      'One-click export of the complete .cosmic zone in standard BIND (.zone) and structured JSON formats.',
      'Live DNS health check + DNSSEC verification (GET/POST /api/cosmic/health-check) and ICANN/RDAP lookups (GET /api/rdap/domain/:domain).',
      'Complete corporate email association (@ellohiwmuniversal.cosmic) with Microsoft Outlook (MX, SPF, DKIM, DMARC, and Autodiscover records).',
      'Automated real-time DNS sync webhook to external cloud providers (Cloudflare, AWS Route 53, Google Cloud DNS, and Azure DNS) with HMAC-SHA256 signing.',
    ],
    procedures: [
      {
        titleEs: 'Verificación DNSSEC, exportación de zona y sincronización cloud',
        titleEn: 'DNSSEC verification, zone export & cloud sync',
        stepsEs: [
          'Cambiar al espacio "Información Página Web" en el panel lateral y abrir Registros DNS (.cosmic).',
          'Agregar o validar registros CAA por autoridad emisora (DigiCert, Let’s Encrypt o Sectigo) y verificar los registros de Microsoft Outlook.',
          'Ejecutar el chequeo de salud en vivo para comprobar latencia, resolución y estado DNSSEC de todos los registros activos.',
          'Exportar la zona en formato BIND o JSON, o disparar la sincronización en tiempo real mediante el webhook de proveedores cloud.',
        ],
        stepsEn: [
          'Switch to the "Website Information" workspace in the sidebar and open DNS Records (.cosmic).',
          'Add or validate CAA records per certificate authority (DigiCert, Let’s Encrypt, or Sectigo) and verify Microsoft Outlook records.',
          'Run the live health check to verify latency, resolution, and DNSSEC status across all active records.',
          'Export the zone in BIND or JSON format, or trigger real-time synchronization through the cloud provider webhook.',
        ],
      },
    ],
    sampleSnippet: `; Zona Oficial .cosmic (extracto BIND)
$ORIGIN ellohiwmuniversal.cosmic.
@     300 IN A     34.117.186.192
www   300 IN CNAME ellohiwmuniversal.cosmic.
@     300 IN MX 0  ellohiwmuniversal-cosmic.mail.protection.outlook.com.
@     300 IN CAA 0 issue "digicert.com"`,
  },
  {
    id: 'security-webhooks-rbac',
    code: 'DOC-06',
    category: 'security',
    version: '2.0.0',
    surface: 'system',
    titleEs: 'Seguridad Criptográfica, Webhooks HMAC-SHA256 y Control de Acceso (RBAC)',
    titleEn: 'Cryptographic Security, HMAC-SHA256 Webhooks & Role-Based Access Control (RBAC)',
    summaryEs:
      'Estándares de protección aplicados en toda la plataforma: firma de webhooks con secreto de servidor, comparación en tiempo constante, saneamiento de entradas, protección anti-SSRF, cabeceras HTTP y reglas Firestore RBAC.',
    summaryEn:
      'Security standards enforced platform-wide: server-secret webhook signing, constant-time signature verification, input sanitization, SSRF protection, HTTP security headers, and Firestore RBAC rules.',
    highlightsEs: [
      'Firma HMAC-SHA256 con verificación en tiempo constante (crypto.timingSafeEqual) en todos los webhooks internos (/api/webhooks/ellohiwmcorporation-payments, /api/webhooks/ellohiwmcorporation-web y /api/webhooks/unified).',
      'Cero secretos en navegador: todas las claves y secretos de firma viven exclusivamente en variables de entorno del servidor (.env).',
      'Protección contra SSRF en webhooks DNS externos: validación estricta de esquemas HTTPS y bloqueo de direcciones IP privadas/loopback.',
      'Control de acceso basado en roles (RBAC) en Firestore (firestore.rules): lectura pública acotada solo a información institucional y escritura restringida a administradores autenticados.',
    ],
    highlightsEn: [
      'HMAC-SHA256 signing with constant-time verification (crypto.timingSafeEqual) across all internal webhooks (/api/webhooks/ellohiwmcorporation-payments, /api/webhooks/ellohiwmcorporation-web, /api/webhooks/unified).',
      'Zero browser secrets: all signing secrets and credentials reside exclusively in server environment variables (.env).',
      'SSRF protection on external DNS webhooks: strict HTTPS scheme validation and private/loopback IP blocking.',
      'Firestore Role-Based Access Control (firestore.rules): public reads scoped strictly to institutional data and writes restricted to authenticated admins.',
    ],
    procedures: [
      {
        titleEs: 'Verificación de firma HMAC-SHA256 en endpoints webhook',
        titleEn: 'Verifying HMAC-SHA256 signatures on webhook endpoints',
        stepsEs: [
          'Leer el encabezado x-ellohiwm-signature enviado en cada solicitud webhook.',
          'Calcular HMAC-SHA256 sobre el cuerpo JSON serializado usando ELLOHIWMCORPORATION_WEBHOOK_SECRET.',
          'Comparar ambos hashes usando comparación en tiempo constante (timingSafeEqual) antes de procesar el evento.',
          'Probar el despacho y verificación en vivo desde Administración del Sistema → Centro de Integraciones → Webhooks y Eventos.',
        ],
        stepsEn: [
          'Read the x-ellohiwm-signature header included on each webhook request.',
          'Compute HMAC-SHA256 over the serialized JSON body using ELLOHIWMCORPORATION_WEBHOOK_SECRET.',
          'Compare both digests using constant-time equality (timingSafeEqual) before processing the event.',
          'Test live signing and dispatch from System Administration → Integration Center → Webhooks & Events.',
        ],
      },
    ],
    sampleSnippet: `Encabezados de Verificación Webhook:
x-ellohiwm-signature: <hmac-sha256-hex>
x-ellohiwm-domain: www.ellohiwmuniversal.studio.cosmic
Content-Type: application/json`,
  },
  {
    id: 'operations-deployment',
    code: 'DOC-07',
    category: 'operations',
    version: '2.0.0',
    surface: 'system',
    titleEs: 'Operación, Variables de Entorno y Despliegue en Producción',
    titleEn: 'Operations, Environment Variables & Production Deployment',
    summaryEs:
      'Guía práctica para instalar dependencias, configurar variables de entorno, validar tipos y compilación, verificar la salud de los servicios y operar el servidor Express + Vite en producción sobre puerto 3000.',
    summaryEn:
      'Practical guide for installing dependencies, configuring environment variables, running type checks and production builds, verifying service health, and operating the Express + Vite server on port 3000.',
    highlightsEs: [
      'Variables recomendadas en servidor: ELLOHIWMCORPORATION_WEBHOOK_SECRET, GEMINI_API_KEY, APP_URL=https://www.ellohiwmuniversal.studio.cosmic y PORT=3000.',
      'Verificación rápida de estado: GET /api/health y GET /api/unified/health confirman modo independiente (stripeDependency: false) y rutas separadas.',
      'Redirección canónica 301 automática en producción de ellohiwmuniversal.cosmic hacia https://www.ellohiwmuniversal.studio.cosmic.',
      'Compilación verificada con npm run lint (tsc --noEmit) y npm run build (Vite SPA + assets estáticos).',
    ],
    highlightsEn: [
      'Recommended server variables: ELLOHIWMCORPORATION_WEBHOOK_SECRET, GEMINI_API_KEY, APP_URL=https://www.ellohiwmuniversal.studio.cosmic, and PORT=3000.',
      'Quick health verification: GET /api/health and GET /api/unified/health confirm standalone mode (stripeDependency: false) and separated surfaces.',
      'Automatic 301 canonical redirect in production from ellohiwmuniversal.cosmic to https://www.ellohiwmuniversal.studio.cosmic.',
      'Verified build pipeline using npm run lint (tsc --noEmit) and npm run build (Vite SPA + static assets).',
    ],
    procedures: [
      {
        titleEs: 'Lista de verificación previa a producción',
        titleEn: 'Pre-production checklist',
        stepsEs: [
          'Ejecutar npm install para asegurar dependencias actualizadas.',
          'Configurar .env con ELLOHIWMCORPORATION_WEBHOOK_SECRET (mínimo 32 bytes aleatorios) y APP_URL=https://www.ellohiwmuniversal.studio.cosmic.',
          'Ejecutar npm run lint y npm run build sin errores.',
          'Iniciar el servidor (npm start) y verificar respuestas HTTP 200 en /api/health, /api/public/site-info, /api/unified/health y /api/ellohiwm-pay/status.',
        ],
        stepsEn: [
          'Run npm install to ensure all dependencies are up to date.',
          'Configure .env with ELLOHIWMCORPORATION_WEBHOOK_SECRET (at least 32 random bytes) and APP_URL=https://www.ellohiwmuniversal.studio.cosmic.',
          'Run npm run lint and npm run build with zero errors.',
          'Start the server (npm start) and verify HTTP 200 responses on /api/health, /api/public/site-info, /api/unified/health, and /api/ellohiwm-pay/status.',
        ],
      },
    ],
    sampleSnippet: `# Comandos oficiales de verificación y producción
npm install
npm run lint
npm run build
NODE_ENV=production npm start`,
  },
];

export const API_ENDPOINT_DOCS: ApiEndpointDoc[] = [
  // Public Website (Separated)
  {
    id: 'public-site-info',
    method: 'GET',
    path: '/api/public/site-info',
    group: 'public-web',
    surface: 'Público Web',
    summaryEs: 'Información institucional pública de solo lectura (separada de administración y finanzas).',
    summaryEn: 'Read-only public institutional website information (strictly isolated from admin/finance).',
    responseSummaryEs: 'Marca oficial, rutas públicas, divisiones y correo corporativo sin datos financieros.',
    responseSummaryEn: 'Official brand, public routes, divisions, and corporate email with zero financial data.',
  },
  {
    id: 'web-extensions',
    method: 'GET',
    path: '/api/web-extensions',
    group: 'public-web',
    surface: 'Público Web',
    summaryEs: 'Devuelve la extensión oficial .cosmic y metadatos de resolución web.',
    summaryEn: 'Returns the official .cosmic extension and web resolution metadata.',
    responseSummaryEs: 'Dominio oficial www.ellohiwmuniversal.studio.cosmic, OpenSearch y extensión .cosmic.',
    responseSummaryEn: 'Official domain www.ellohiwmuniversal.studio.cosmic, OpenSearch, and .cosmic extension.',
  },
  // Independent Payment & Treasury Engine
  {
    id: 'pay-status',
    method: 'GET',
    path: '/api/ellohiwm-pay/status',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Estado del motor independiente de pagos, KPIs financieros y lista de procedimientos activos.',
    summaryEn: 'Independent payment engine status, financial KPIs, and active server procedures.',
    responseSummaryEs: 'stripeDependency: false, selfHostedCheckout: true, hmacSigningEnabled: true y métricas.',
    responseSummaryEn: 'stripeDependency: false, selfHostedCheckout: true, hmacSigningEnabled: true, and metrics.',
  },
  {
    id: 'pay-ledger',
    method: 'GET',
    path: '/api/ellohiwm-pay/ledger',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Libro mayor completo del sistema independiente (transacciones, clientes, facturas, enlaces, payouts, Radar y eventos).',
    summaryEn: 'Complete independent system ledger (transactions, customers, invoices, links, payouts, Radar, and events).',
    responseSummaryEs: 'Colecciones operativas y totales calculados en servidor.',
    responseSummaryEn: 'Operational collections and server-calculated totals.',
  },
  {
    id: 'pay-charges',
    method: 'POST',
    path: '/api/ellohiwm-pay/charges',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Ejecuta un cobro directo independiente con evaluación antifraude Radar y recibo firmado HMAC-SHA256.',
    summaryEn: 'Executes an independent direct charge with Radar anti-fraud evaluation and HMAC-SHA256 receipt.',
    requestExample: '{"customerName":"Cliente","customerEmail":"cliente@dominio.cosmic","amountUsd":250,"currency":"USD","method":"card","description":"Servicio Corporativo"}',
    responseSummaryEs: 'Transacción ch_ell_..., tarifa, monto neto, recibo firmado y evento webhook.',
    responseSummaryEn: 'Transaction ch_ell_..., fee, net amount, signed receipt, and webhook event.',
  },
  {
    id: 'pay-refund',
    method: 'POST',
    path: '/api/ellohiwm-pay/charges/:id/refund',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Reembolsa una transacción liquidada y actualiza automáticamente los saldos del libro mayor.',
    summaryEn: 'Refunds a settled transaction and automatically updates ledger balances.',
    requestExample: '{"reason":"solicitud_cliente"}',
    responseSummaryEs: 'ID re_ell_..., firma HMAC-SHA256 y evento charge.refunded.',
    responseSummaryEn: 'ID re_ell_..., HMAC-SHA256 signature, and charge.refunded event.',
  },
  {
    id: 'pay-customers',
    method: 'POST',
    path: '/api/ellohiwm-pay/customers',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Crea un nuevo cliente corporativo en el registro independiente.',
    summaryEn: 'Creates a new corporate customer in the independent registry.',
    requestExample: '{"name":"Empresa Aliada","email":"pagos@aliada.cosmic","country":"US"}',
    responseSummaryEs: 'Registro cus_ell_... vinculado al dominio oficial.',
    responseSummaryEn: 'Record cus_ell_... bound to the official domain.',
  },
  {
    id: 'pay-products',
    method: 'POST',
    path: '/api/ellohiwm-pay/products',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Registra un producto o servicio facturable con precio canónico y recurrencia.',
    summaryEn: 'Registers a billable product or service with canonical price and billing interval.',
    requestExample: '{"name":"Plan Corporativo .cosmic","unitAmountUsd":149,"billingInterval":"month","divisionCode":"02"}',
    responseSummaryEs: 'Producto prod_ell_... disponible para facturas, suscripciones y checkout.',
    responseSummaryEn: 'Product prod_ell_... ready for invoices, subscriptions, and checkout.',
  },
  {
    id: 'pay-subscriptions',
    method: 'POST',
    path: '/api/ellohiwm-pay/subscriptions',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Crea una suscripción recurrente y actualiza el cálculo de MRR y ARR en servidor.',
    summaryEn: 'Creates a recurring subscription and updates server-side MRR and ARR calculations.',
    requestExample: '{"customerName":"Cliente","productName":"Plan Mensual","amountUsd":99,"interval":"month"}',
    responseSummaryEs: 'Suscripción sub_ell_... activa y evento customer.subscription.created.',
    responseSummaryEn: 'Active subscription sub_ell_... and customer.subscription.created event.',
  },
  {
    id: 'pay-subscriptions-patch',
    method: 'PATCH',
    path: '/api/ellohiwm-pay/subscriptions/:id',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Cambia el estado de una suscripción (active, past_due, trialing o canceled).',
    summaryEn: 'Updates subscription lifecycle status (active, past_due, trialing, or canceled).',
    requestExample: '{"status":"canceled"}',
    responseSummaryEs: 'Suscripción actualizada y nuevos KPIs MRR/ARR.',
    responseSummaryEn: 'Updated subscription and recalculated MRR/ARR KPIs.',
  },
  {
    id: 'pay-invoices',
    method: 'POST',
    path: '/api/ellohiwm-pay/invoices',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Emite una factura corporativa numerada (INV-ELL-XXXX) lista para cobro.',
    summaryEn: 'Issues a numbered corporate invoice (INV-ELL-XXXX) ready for settlement.',
    requestExample: '{"customerName":"Cliente","productName":"Consultoría","amountUsd":450,"dueDate":"2027-01-15"}',
    responseSummaryEs: 'Factura in_ell_... en estado open con fecha de vencimiento.',
    responseSummaryEn: 'Invoice in_ell_... in open status with due date.',
  },
  {
    id: 'pay-invoices-pay',
    method: 'POST',
    path: '/api/ellohiwm-pay/invoices/:id/pay',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Liquida inmediatamente una factura abierta generando transacción, recibo HMAC y evento invoice.paid.',
    summaryEn: 'Immediately settles an open invoice generating a transaction, HMAC receipt, and invoice.paid event.',
    requestExample: '{"method":"card"}',
    responseSummaryEs: 'Factura en estado paid, transacción liquidada y recibo firmado.',
    responseSummaryEn: 'Paid invoice, settled transaction, and signed receipt.',
  },
  {
    id: 'pay-links',
    method: 'POST',
    path: '/api/ellohiwm-pay/payment-links',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Publica un enlace de pago autohospedado en https://www.ellohiwmuniversal.studio.cosmic/pay/:slug.',
    summaryEn: 'Publishes a self-hosted payment link at https://www.ellohiwmuniversal.studio.cosmic/pay/:slug.',
    requestExample: '{"productName":"Suscripción Anual","slug":"plan-anual","amountUsd":990,"currency":"USD"}',
    responseSummaryEs: 'Enlace plink_ell_... con URL propia lista para compartir.',
    responseSummaryEn: 'Link plink_ell_... with ready-to-share company checkout URL.',
  },
  {
    id: 'pay-checkout-get',
    method: 'GET',
    path: '/api/ellohiwm-pay/checkout/:slug',
    group: 'independent-pay',
    surface: 'Público Web',
    summaryEs: 'Obtiene la oferta canónica de un enlace de pago para renderizar el checkout propio /pay/:slug.',
    summaryEn: 'Fetches canonical offer details for rendering the self-hosted /pay/:slug checkout page.',
    responseSummaryEs: 'Detalles del producto, monto oficial y dominio procesador.',
    responseSummaryEn: 'Product details, canonical amount, and processing domain.',
  },
  {
    id: 'pay-checkout-complete',
    method: 'POST',
    path: '/api/ellohiwm-pay/checkout/:slug/complete',
    group: 'independent-pay',
    surface: 'Público Web',
    summaryEs: 'Liquida un pago desde el checkout autohospedado usando el precio autoritativo del servidor.',
    summaryEn: 'Completes payment from self-hosted checkout using server-authoritative pricing.',
    requestExample: '{"payerName":"Ana Morales","payerEmail":"ana@empresa.cosmic","method":"card"}',
    responseSummaryEs: 'Transacción ch_chk_..., factura INV-WEB-XXXX y recibo HMAC-SHA256 verificado.',
    responseSummaryEn: 'Transaction ch_chk_..., invoice INV-WEB-XXXX, and verified HMAC-SHA256 receipt.',
  },
  {
    id: 'pay-payouts',
    method: 'POST',
    path: '/api/ellohiwm-pay/payouts',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Programa una transferencia bancaria de tesorería validando contra el saldo disponible real.',
    summaryEn: 'Schedules a corporate treasury payout validated against real available balance.',
    requestExample: '{"destination":"Ellohiwm Treasury •••• 8842","amountUsd":150,"currency":"USD"}',
    responseSummaryEs: 'Transferencia po_ell_..., fecha estimada de llegada y evento payout.paid.',
    responseSummaryEn: 'Payout po_ell_..., estimated arrival date, and payout.paid event.',
  },
  {
    id: 'pay-radar',
    method: 'PATCH',
    path: '/api/ellohiwm-pay/radar/:id',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Activa o desactiva una regla antifraude Radar en tiempo real.',
    summaryEn: 'Enables or disables a Radar anti-fraud rule in real time.',
    requestExample: '{"enabled":true}',
    responseSummaryEs: 'Regla actualizada inmediatamente en el motor de evaluación.',
    responseSummaryEn: 'Rule immediately updated inside the live evaluation engine.',
  },
  {
    id: 'pay-disputes',
    method: 'POST',
    path: '/api/ellohiwm-pay/disputes/:id/status',
    group: 'independent-pay',
    surface: 'Sistema Admin',
    summaryEs: 'Actualiza el estado de una disputa o contracargo (under_review, won o lost).',
    summaryEn: 'Updates dispute or chargeback resolution state (under_review, won, or lost).',
    requestExample: '{"status":"under_review"}',
    responseSummaryEs: 'Registro de disputa actualizado con fecha de auditoría.',
    responseSummaryEn: 'Updated dispute record with audit timestamp.',
  },
  // Financial Connections
  {
    id: 'fc-sessions',
    method: 'POST',
    path: '/api/fc/sessions',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Crea una sesión independiente de autorización bancaria para vincular cuentas.',
    summaryEn: 'Creates an independent bank authorization session for linking accounts.',
    requestExample: '{"accountHolderType":"customer","permissions":["balances","ownership","transactions"]}',
    responseSummaryEs: 'Sesión fcsess_ell_... lista para enlazar cuentas corporativas.',
    responseSummaryEn: 'Session fcsess_ell_... ready to link corporate accounts.',
  },
  {
    id: 'fc-accounts-get',
    method: 'GET',
    path: '/api/fc/accounts',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Lista todas las cuentas bancarias vinculadas y sus sesiones de tesorería.',
    summaryEn: 'Lists all linked corporate bank accounts and treasury sessions.',
    responseSummaryEs: 'Cuentas fca_ell_..., saldos, titularidad y estado de actualización.',
    responseSummaryEn: 'Accounts fca_ell_..., balances, ownership, and refresh status.',
  },
  {
    id: 'fc-accounts-post',
    method: 'POST',
    path: '/api/fc/accounts',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Registra una nueva cuenta bancaria en la tesorería independiente de la compañía.',
    summaryEn: 'Registers a new bank account in the company’s independent treasury.',
    requestExample: '{"institutionName":"Banco Corporativo","displayName":"Tesorería","last4":"7741","category":"cash","subcategory":"checking"}',
    responseSummaryEs: 'Cuenta fca_ell_... activa con propietario corporativo.',
    responseSummaryEn: 'Active account fca_ell_... with corporate owner details.',
  },
  {
    id: 'fc-accounts-refresh',
    method: 'POST',
    path: '/api/fc/accounts/:id/refresh',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Actualiza saldos y/o movimientos bancarios de una cuenta vinculada.',
    summaryEn: 'Refreshes balances and/or transactions for a linked bank account.',
    requestExample: '{"features":["balance","transactions"]}',
    responseSummaryEs: 'Cuenta actualizada con nueva marca temporal de conciliación.',
    responseSummaryEn: 'Updated account with fresh reconciliation timestamp.',
  },
  {
    id: 'fc-accounts-disconnect',
    method: 'POST',
    path: '/api/fc/accounts/:id/disconnect',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Desconecta de forma segura una cuenta bancaria manteniendo su historial.',
    summaryEn: 'Safely disconnects a bank account while preserving its audit trail.',
    responseSummaryEs: 'Cuenta marcada como disconnected.',
    responseSummaryEn: 'Account marked as disconnected.',
  },
  {
    id: 'fc-accounts-reconnect',
    method: 'POST',
    path: '/api/fc/accounts/:id/reconnect',
    group: 'financial-connections',
    surface: 'Sistema Admin',
    summaryEs: 'Reactiva una cuenta bancaria previamente desconectada.',
    summaryEn: 'Reactivates a previously disconnected corporate bank account.',
    responseSummaryEs: 'Cuenta restaurada a estado active.',
    responseSummaryEn: 'Account restored to active status.',
  },
  // Wondera Credits Billing
  {
    id: 'credits-catalog',
    method: 'GET',
    path: '/api/credits/catalog',
    group: 'credits-billing',
    surface: 'Sistema Admin',
    summaryEs: 'Devuelve paquetes oficiales y precio unitario para facturación de créditos de Wondera AI.',
    summaryEn: 'Returns official packs and canonical unit pricing for Wondera AI credits billing.',
    responseSummaryEs: 'URL vinculada https://www.wondera.ai/create y paquetes canónicos.',
    responseSummaryEn: 'Linked URL https://www.wondera.ai/create and canonical packs.',
  },
  {
    id: 'credits-charge',
    method: 'POST',
    path: '/api/credits/charge',
    group: 'credits-billing',
    surface: 'Sistema Admin',
    summaryEs: 'Cobra un paquete oficial de créditos del catálogo.',
    summaryEn: 'Charges an official credit pack from the catalog.',
    requestExample: '{"packId":"wondera-pro-5k","customerName":"Equipo AI","customerEmail":"ai@ellohiwmuniversal.cosmic"}',
    responseSummaryEs: 'Cargo liquidado, factura y recibo firmado.',
    responseSummaryEn: 'Settled charge, invoice, and signed receipt.',
  },
  {
    id: 'credits-settle',
    method: 'POST',
    path: '/api/credits/settle-purchased',
    group: 'credits-billing',
    surface: 'Sistema Admin',
    summaryEs: 'Liquida una cantidad exacta de créditos ya comprados para https://www.wondera.ai/create.',
    summaryEn: 'Settles an exact quantity of already-purchased credits for https://www.wondera.ai/create.',
    requestExample: '{"creditsCount":2500,"customerName":"Estudio","customerEmail":"ops@ellohiwmuniversal.cosmic"}',
    responseSummaryEs: 'Liquidación autoritativa con cálculo de monto en servidor y factura.',
    responseSummaryEn: 'Authoritative settlement with server-calculated pricing and invoice.',
  },
  {
    id: 'credits-refund',
    method: 'POST',
    path: '/api/credits/refund',
    group: 'credits-billing',
    surface: 'Sistema Admin',
    summaryEs: 'Emite un reembolso auditado sobre una liquidación de créditos.',
    summaryEn: 'Issues an audited refund for a credits billing settlement.',
    requestExample: '{"chargeId":"crd_...","reason":"ajuste_consumo"}',
    responseSummaryEs: 'Confirmación de reembolso y ajuste de estado.',
    responseSummaryEn: 'Refund confirmation and status update.',
  },
  // Cosmic Domain, DNS, ICANN & Sync
  {
    id: 'cosmic-rdap',
    method: 'GET',
    path: '/api/rdap/domain/:domain',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Consulta de estado de registro ICANN/RDAP para dominios bajo la extensión .cosmic.',
    summaryEn: 'ICANN/RDAP live registration status lookup for domains under the .cosmic extension.',
    responseSummaryEs: 'Estado de registro, registrador, servidores de nombres y eventos.',
    responseSummaryEn: 'Registration status, registrar, nameservers, and lifecycle events.',
  },
  {
    id: 'cosmic-zone',
    method: 'GET',
    path: '/api/cosmic/dns-zone',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Devuelve la zona DNS oficial de .cosmic (A, CNAME, MX Outlook, TXT, CAA y SRV).',
    summaryEn: 'Returns the official .cosmic DNS zone (A, CNAME, Outlook MX, TXT, CAA, and SRV).',
    responseSummaryEs: 'Registros autoritativos listos para inspección o exportación BIND/JSON.',
    responseSummaryEn: 'Authoritative records ready for inspection or BIND/JSON export.',
  },
  {
    id: 'cosmic-resolve',
    method: 'GET',
    path: '/api/cosmic/resolve',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Resuelve consultas DNS específicas por nombre de host y tipo de registro.',
    summaryEn: 'Resolves specific DNS queries by hostname and record type.',
    responseSummaryEs: 'Respuesta DNS estructurada con TTL y valor resuelto.',
    responseSummaryEn: 'Structured DNS answer with TTL and resolved target.',
  },
  {
    id: 'cosmic-health-check',
    method: 'POST',
    path: '/api/cosmic/health-check',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Ejecuta ping y validación en vivo de todos los registros DNS activos y estado DNSSEC.',
    summaryEn: 'Runs live health check across all active DNS records and verifies DNSSEC status.',
    responseSummaryEs: 'Latencia por registro, salud global y validación de cadena DNSSEC.',
    responseSummaryEn: 'Per-record latency, overall health, and DNSSEC chain validation.',
  },
  {
    id: 'cosmic-dns-sync-status',
    method: 'GET',
    path: '/api/cosmic/dns-sync/status',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Consulta estado y proveedores configurados para sincronización webhook DNS en tiempo real.',
    summaryEn: 'Checks status and configured providers for real-time DNS sync webhooks.',
    responseSummaryEs: 'Proveedores soportados, historial de entregas y última sincronización.',
    responseSummaryEn: 'Supported providers, delivery history, and last sync state.',
  },
  {
    id: 'cosmic-dns-sync-webhook',
    method: 'POST',
    path: '/api/cosmic/dns-sync/webhook',
    group: 'cosmic-dns',
    surface: 'Sistema Admin',
    summaryEs: 'Sincroniza registros DNS .cosmic con proveedores cloud externos firmando la carga con HMAC-SHA256.',
    summaryEn: 'Synchronizes .cosmic DNS records with external cloud providers using HMAC-SHA256 signing.',
    requestExample: '{"provider":"cloudflare","targetUrl":"https://api.example.com/dns-hook","records":[]}',
    responseSummaryEs: 'Resultado de entrega, firma criptográfica y código HTTP.',
    responseSummaryEn: 'Delivery result, cryptographic signature, and HTTP status.',
  },
  // Webhooks, Unified & Health
  {
    id: 'pay-webhook-dispatch',
    method: 'POST',
    path: '/api/ellohiwm-pay/webhooks/dispatch',
    group: 'webhooks-health',
    surface: 'Webhook',
    summaryEs: 'Firma con HMAC-SHA256 y despacha un evento webhook verificado en el servidor.',
    summaryEn: 'Signs with HMAC-SHA256 and dispatches a verified webhook event on the server.',
    requestExample: '{"provider":"ellohiwmcorporation_pay","type":"checkout.session.completed"}',
    responseSummaryEs: 'Evento verificado (verified: true) con firma HMAC-SHA256.',
    responseSummaryEn: 'Verified event (verified: true) with HMAC-SHA256 signature.',
  },
  {
    id: 'webhook-unified',
    method: 'POST',
    path: '/api/webhooks/unified',
    group: 'webhooks-health',
    surface: 'Webhook',
    summaryEs: 'Receptor webhook unificado con validación de firma en tiempo constante (timingSafeEqual).',
    summaryEn: 'Unified webhook receiver with constant-time signature validation (timingSafeEqual).',
    responseSummaryEs: 'Confirmación 200 OK si la firma HMAC-SHA256 es válida; 401 si falla.',
    responseSummaryEn: '200 OK acknowledgement if HMAC-SHA256 is valid; 401 on mismatch.',
  },
  {
    id: 'unified-checkout',
    method: 'POST',
    path: '/api/unified/checkout',
    group: 'webhooks-health',
    surface: 'Sistema Admin',
    summaryEs: 'Genera URL de checkout independiente bajo www.ellohiwmuniversal.studio.cosmic/pay/:slug.',
    summaryEn: 'Generates an independent checkout URL under www.ellohiwmuniversal.studio.cosmic/pay/:slug.',
    responseSummaryEs: 'mode: independent_live, stripeDependency: false y checkoutUrl oficial.',
    responseSummaryEn: 'mode: independent_live, stripeDependency: false, and official checkoutUrl.',
  },
  {
    id: 'unified-health',
    method: 'GET',
    path: '/api/unified/health',
    group: 'webhooks-health',
    surface: 'Sistema Admin',
    summaryEs: 'Diagnóstico integral del motor independiente, superficies separadas y servicios activos.',
    summaryEn: 'Comprehensive health diagnostic for the independent engine, separated surfaces, and active services.',
    responseSummaryEs: 'Estado del dominio, motor independiente, Wondera AI y mapa de superficies.',
    responseSummaryEn: 'Domain status, independent engine, Wondera AI, and separated surface map.',
  },
  {
    id: 'api-health',
    method: 'GET',
    path: '/api/health',
    group: 'webhooks-health',
    surface: 'Público Web',
    summaryEs: 'Comprobación base de disponibilidad del servidor Express y dominio .cosmic.',
    summaryEn: 'Baseline availability check for the Express server and .cosmic domain.',
    responseSummaryEs: 'ok: true, domain: www.ellohiwmuniversal.studio.cosmic y modo de ejecución.',
    responseSummaryEn: 'ok: true, domain: www.ellohiwmuniversal.studio.cosmic, and runtime mode.',
  },
];

export function buildFullDocumentationMarkdown(language: 'es' | 'en'): string {
  const isEs = language === 'es';
  const lines: string[] = [
    isEs
      ? '# Documentación Integral del Sistema Independiente — ELLOHIWM® UNIVERSAL ESSENCE CORPORATION'
      : '# Complete Independent System Documentation — ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
    '',
    isEs
      ? '- **Dominio Oficial**: `https://www.ellohiwmuniversal.studio.cosmic` (Extensión `.cosmic`)'
      : '- **Official Domain**: `https://www.ellohiwmuniversal.studio.cosmic` (Extension `.cosmic`)',
    isEs
      ? '- **Motor de Pagos**: `ELLOHIWM® Independent Payment & Treasury Core` (`stripeDependency: false`)'
      : '- **Payment Engine**: `ELLOHIWM® Independent Payment & Treasury Core` (`stripeDependency: false`)',
    isEs
      ? '- **Separación de Superficies**: Web Pública (`/`, `/sitio`) · Checkout Propio (`/pay/:slug`) · Administración (`/admin`)'
      : '- **Surface Separation**: Public Website (`/`, `/sitio`) · Self-Hosted Checkout (`/pay/:slug`) · Administration (`/admin`)',
    '',
  ];

  for (const section of DOCUMENTATION_SECTIONS) {
    lines.push(`## ${section.code} · ${isEs ? section.titleEs : section.titleEn}`);
    lines.push('');
    lines.push(isEs ? section.summaryEs : section.summaryEn);
    lines.push('');
    lines.push(isEs ? '### Puntos clave' : '### Key Highlights');
    for (const h of isEs ? section.highlightsEs : section.highlightsEn) {
      lines.push(`- ${h}`);
    }
    lines.push('');
    for (const proc of section.procedures) {
      lines.push(`### ${isEs ? proc.titleEs : proc.titleEn}`);
      const steps = isEs ? proc.stepsEs : proc.stepsEn;
      steps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
      lines.push('');
    }
    if (section.sampleSnippet) {
      lines.push('```text');
      lines.push(section.sampleSnippet);
      lines.push('```');
      lines.push('');
    }
  }

  lines.push(isEs ? '## Referencia Completa de API y Procedimientos' : '## Complete API & Procedures Reference');
  lines.push('');
  lines.push(
    isEs
      ? '| Método | Endpoint | Superficie | Descripción |'
      : '| Method | Endpoint | Surface | Description |'
  );
  lines.push('| --- | --- | --- | --- |');
  for (const ep of API_ENDPOINT_DOCS) {
    lines.push(
      `| \`${ep.method}\` | \`${ep.path}\` | ${ep.surface} | ${isEs ? ep.summaryEs : ep.summaryEn} |`
    );
  }
  lines.push('');

  return lines.join('\n');
}
