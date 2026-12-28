# Documentación Integral del Sistema Independiente
## ELLOHIWM® UNIVERSAL ESSENCE CORPORATION

- **Dominio Oficial**: `https://www.ellohiwmuniversal.cosmic` (Extensión `.cosmic`)
- **Motor Financiero**: `ELLOHIWM® Independent Payment & Treasury Core v2.0.0-standalone`
- **Dependencia de Stripe o pasarelas externas**: **Ninguna (`stripeDependency: false`)**
- **Servicio de Créditos Vinculado**: `https://www.wondera.ai/create`
- **Correo Corporativo**: Asociado a Microsoft Outlook (`@ellohiwmuniversal.cosmic`)

---

## 1. Arquitectura y Separación de Superficies

El sistema separa estrictamente la información pública de la página web de las operaciones internas de administración y finanzas, tanto en el enrutamiento de URL como en la capa de API y dentro de la consola administrativa:

```text
https://www.ellohiwmuniversal.cosmic
├── /                  → Presentación institucional pública (solo lectura)
├── /sitio             → Página web corporativa completa (divisiones, catálogo, manifiesto, contacto)
├── /pay/:slug         → Checkout propio autohospedado de la compañía (sin Stripe)
├── /admin/login       → Portal de autenticación administrativa
└── /admin/:module     → Consola administrativa con selector de 2 espacios aislados:
    ├── [Administración del Sistema]
    │   ├── Panel Principal (Dashboard)
    │   ├── Centro Unificado
    │   ├── Pagos & Radar (cobros directos, reembolsos, payouts, antifraude, disputas)
    │   ├── Conexiones Bancarias (tesorería y cuentas vinculadas)
    │   ├── Facturación & Comercio (productos, suscripciones, facturas, enlaces /pay/:slug)
    │   ├── Tienda Omnicanal (pedidos, inventario, POS, cupones, envíos, impuestos, citas)
    │   ├── Centro de Integraciones & Documentación API (webhooks HMAC y variables)
    │   ├── Renovaciones & Créditos (Wondera AI y licencias)
    │   ├── Documentos (Manuales oficiales del sistema + Repositorio corporativo)
    │   └── Usuarios, Proyectos, Bienestar IA, Notificaciones, Perfil y Ajustes
    └── [Información Página Web]
        ├── CMS Corporativo (Misión, Visión, Valores, Historia y Servicios públicos)
        ├── Marketing y SEO
        ├── Dominios (.cosmic y dominio vinculado Wondera)
        ├── Hosting y Rendimiento
        ├── Registros DNS (.cosmic, CAA, BIND/JSON, ICANN/RDAP, DNSSEC, Sync Webhook)
        ├── Certificado SSL/TLS
        └── Correo Corporativo (Microsoft Outlook)
```

### Aislamiento de API Pública vs. Sistema
- `GET /api/public/site-info` devuelve exclusivamente identidad corporativa, rutas públicas y datos de contacto de solo lectura (`separatedFromAdmin: true`), sin exponer jamás saldos, tarjetas, clientes, facturas ni secretos.
- Todas las operaciones financieras y administrativas se ejecutan en rutas dedicadas del servidor (`/api/ellohiwm-pay/*`, `/api/fc/*`, `/api/credits/*`, `/api/cosmic/*`).

---

## 2. Motor Independiente de Pagos, Facturación y Checkout Propio

Reside en `server/independentBillingEngine.ts` y opera directamente bajo `www.ellohiwmuniversal.cosmic`:

- **Cobros directos (`POST /api/ellohiwm-pay/charges`)**: calcula tarifas y monto neto en servidor, aplica reglas Radar antifraude antes de liquidar, emite transacción `ch_ell_...`, firma recibo criptográfico `rcpt_...` con HMAC-SHA256 y despacha evento `charge.succeeded`.
- **Reembolsos (`POST /api/ellohiwm-pay/charges/:id/refund`)**: revierte una transacción liquidada, actualiza balances disponibles y genera comprobante firmado `re_ell_...` junto al evento `charge.refunded`.
- **Productos, Clientes y Suscripciones**: creación y gestión en servidor con recálculo automático de ingresos recurrentes (MRR y ARR).
- **Facturas con cobro inmediato (`POST /api/ellohiwm-pay/invoices/:id/pay`)**: liquida facturas abiertas (`INV-ELL-XXXX`) generando recibo firmado y evento `invoice.paid`.
- **Enlaces de pago y Checkout Autohospedado (`/pay/:slug`)**:
  1. Se crea el enlace en `POST /api/ellohiwm-pay/payment-links`.
  2. El cliente accede a `https://www.ellohiwmuniversal.cosmic/pay/<slug>`.
  3. La página consulta `GET /api/ellohiwm-pay/checkout/:slug` para obtener el importe canónico.
  4. Al confirmar el pago, `POST /api/ellohiwm-pay/checkout/:slug/complete` liquida la transacción (`ch_chk_...`), emite factura pagada (`INV-WEB-XXXX`), devuelve el recibo firmado HMAC-SHA256 y despacha `checkout.session.completed`.
- **Transferencias de Tesorería (`POST /api/ellohiwm-pay/payouts`)**: verifica en servidor que el monto no exceda el saldo disponible real antes de emitir `po_ell_...`.
- **Motor Radar y Disputas**: activación/desactivación en tiempo real de reglas antifraude (`PATCH /api/ellohiwm-pay/radar/:id`) y resolución de contracargos (`POST /api/ellohiwm-pay/disputes/:id/status`).

---

## 3. Tesorería y Conexiones Bancarias Independientes

Reside en `server/financialConnections.ts`:

- `POST /api/fc/sessions`: abre una sesión corporativa de vinculación bancaria (`fcsess_ell_...`) con permisos granulares (`balances`, `ownership`, `payment_method`, `transactions`).
- `GET /api/fc/accounts` y `POST /api/fc/accounts`: lista y vincula cuentas de tesorería institucionales (`fca_ell_...`).
- `POST /api/fc/accounts/:id/refresh`: actualiza saldos y movimientos bancarios con sello de tiempo de auditoría.
- `POST /api/fc/accounts/:id/disconnect` y `POST /api/fc/accounts/:id/reconnect`: desconexión segura y reactivación sin pérdida de trazabilidad.

---

## 4. Cobro de Créditos Comprados e Integración Wondera AI

Reside en `server/creditsBilling.ts`, vinculado a **`https://www.wondera.ai/create`**:

- `GET /api/credits/catalog`: expone paquetes oficiales y tarifa unitaria canónica (`$0.01 USD` por crédito).
- `POST /api/credits/charge`: procesa la compra de un paquete oficial con importe calculado exclusivamente en servidor.
- `POST /api/credits/settle-purchased`: liquida créditos ya comprados por cantidad exacta, generando factura numerada y recibo firmado.
- `POST /api/credits/refund`: registra reembolsos auditados de cargos de créditos.

---

## 5. Dominio Oficial `.cosmic`, DNS, CAA, DNSSEC, ICANN, Outlook y Sync Webhooks

Reside en `server/cosmicRegistry.ts` y `server/dnsSyncWebhook.ts`:

- **Registros DNS completos**: soporte para `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `CAA` y `SRV`.
- **Validación CAA por CA**: formularios interactivos para validar autorización específica de **DigiCert**, **Let's Encrypt** y **Sectigo**.
- **Exportación de zona**: descarga directa de todos los registros `.cosmic` en formato **BIND Zone File (`.zone`)** y **JSON**.
- **ICANN / RDAP (`GET /api/rdap/domain/:domain`)**: verificación en vivo del estado de registro de la extensión `.cosmic` y evolución histórica en gráficos Recharts.
- **Chequeo de salud en vivo y DNSSEC (`GET/POST /api/cosmic/health-check`)**: ping automatizado a todos los registros activos y verificación de estado DNSSEC.
- **Correo Corporativo en Microsoft Outlook**: registros preconfigurados `MX`, `SPF`, `DKIM`, `DMARC` y `Autodiscover` para operar correo corporativo `@ellohiwmuniversal.cosmic` en Outlook.
- **Webhook de sincronización DNS en tiempo real (`POST /api/cosmic/dns-sync/webhook`)**: sincronización firmada HMAC-SHA256 hacia Cloudflare, AWS Route 53, Google Cloud DNS y Azure DNS con validación anti-SSRF.

---

## 6. Seguridad, Criptografía y Control de Acceso

1. **Firmas HMAC-SHA256 y verificación en tiempo constante**: todos los recibos y webhooks usan `crypto.createHmac('sha256', ...)` y `crypto.timingSafeEqual` en `server/independentBillingEngine.ts` y `server/webhooks/ellohiwmcorporation.ts`.
2. **Validación autoritativa en servidor**: precios, tarifas, saldos de payout y reglas Radar se aplican únicamente en el backend.
3. **Protección de secretos**: las claves residen únicamente en `.env` del servidor; nunca se solicitan ni exponen claves secretas en la interfaz del navegador.
4. **Cabeceras de seguridad HTTP**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva y redirección canónica 301 hacia `https://www.ellohiwmuniversal.cosmic` en producción.
5. **Reglas Firestore RBAC (`firestore.rules`)**: acceso público restringido a lectura institucional y modificaciones restringidas a cuentas administrativas autorizadas.

---

## 7. Referencia Rápida de Endpoints

| Método | Ruta | Módulo | Superficie |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Salud base | Público Web |
| `GET` | `/api/public/site-info` | Información Página Web | Público Web |
| `GET` | `/api/web-extensions` | Extensión `.cosmic` | Público Web |
| `GET` | `/api/unified/health` | Diagnóstico integral | Sistema Admin |
| `POST` | `/api/unified/checkout` | Generación checkout propio | Sistema Admin |
| `GET` | `/api/ellohiwm-pay/status` | Estado motor independiente | Sistema Admin |
| `GET` | `/api/ellohiwm-pay/ledger` | Libro mayor completo | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/charges` | Cobro directo + Radar | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/charges/:id/refund` | Reembolso independiente | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/customers` | Alta de cliente | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/products` | Alta de producto | Sistema Admin |
| `POST` / `PATCH` | `/api/ellohiwm-pay/subscriptions` | Suscripciones y MRR/ARR | Sistema Admin |
| `POST` / `PATCH` | `/api/ellohiwm-pay/invoices` | Facturas y estados | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/invoices/:id/pay` | Cobro inmediato de factura | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/payment-links` | Enlaces `/pay/:slug` | Sistema Admin |
| `GET` / `POST` | `/api/ellohiwm-pay/checkout/:slug` | Checkout propio y liquidación | Público Web |
| `POST` | `/api/ellohiwm-pay/payouts` | Transferencias de tesorería | Sistema Admin |
| `PATCH` | `/api/ellohiwm-pay/radar/:id` | Reglas antifraude Radar | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/disputes/:id/status` | Gestión de disputas | Sistema Admin |
| `POST` | `/api/ellohiwm-pay/webhooks/dispatch` | Firma y despacho webhook | Webhook |
| `POST` | `/api/webhooks/unified` | Receptor webhook HMAC | Webhook |
| `POST` / `GET` | `/api/fc/sessions`, `/api/fc/accounts` | Tesorería y cuentas bancarias | Sistema Admin |
| `POST` | `/api/fc/accounts/:id/refresh` | Conciliación saldos/tx | Sistema Admin |
| `POST` | `/api/fc/accounts/:id/disconnect` / `reconnect` | Ciclo de vida bancario | Sistema Admin |
| `GET` / `POST` | `/api/credits/*` | Créditos Wondera AI | Sistema Admin |
| `GET` / `POST` | `/api/rdap/*`, `/api/cosmic/*` | ICANN, DNS, DNSSEC y Sync | Sistema Admin |

---

## 8. Variables de Entorno y Despliegue

```env
ELLOHIWMCORPORATION_WEBHOOK_SECRET=reemplazar_por_secreto_aleatorio_de_32_bytes
GEMINI_API_KEY=su_clave_gemini_en_servidor
APP_URL=https://www.ellohiwmuniversal.cosmic
PORT=3000
```

```bash
npm install
npm run lint
npm run build
NODE_ENV=production npm start
```
