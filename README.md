# ELLOHIWM® UNIVERSAL ESSENCE CORPORATION

Plataforma corporativa y financiera 100 % independiente operando bajo el dominio oficial **https://www.ellohiwmuniversal.cosmic** (extensión oficial `.cosmic`), con motor propio de pagos, facturación, tesorería y checkout autohospedado (`stripeDependency: false`) y separación estricta entre la **Información de la Página Web** y la **Administración del Sistema**.

Consulte el manual técnico y operativo completo en [`DOCUMENTACION_SISTEMA.md`](./DOCUMENTACION_SISTEMA.md) o directamente dentro de la aplicación en **Administración del Sistema → Documentos** y **Centro de Integraciones → Documentación API**.

## Superficies Separadas

| Superficie | Ruta | API / Alcance |
| --- | --- | --- |
| Presentación Institucional Pública | `/` | `GET /api/public/site-info` (solo lectura pública) |
| Página Web Corporativa | `/sitio` | Información institucional, divisiones, catálogo y contacto |
| Checkout Propio Independiente | `/pay/:slug` | `GET/POST /api/ellohiwm-pay/checkout/:slug` |
| Acceso Administrativo | `/admin/login` | Autenticación privada del sistema |
| Consola de Administración | `/admin` y `/admin/:module` | Dos espacios aislados: **Administración del Sistema** e **Información Página Web** |

## Estructura del Proyecto

```text
├── DOCUMENTACION_SISTEMA.md           # Documentación integral de arquitectura, pagos, DNS y API
├── index.html                         # Metadatos SEO, OpenGraph, Twitter Cards y JSON-LD
├── server.ts                          # Servidor Express full-stack (APIs independientes + SPA)
├── server/
│   ├── independentBillingEngine.ts    # Motor propio de pagos, facturas, Radar, checkout y webhooks HMAC
│   ├── financialConnections.ts        # Tesorería corporativa y conexiones bancarias independientes
│   ├── creditsBilling.ts              # Facturación de créditos comprados (https://www.wondera.ai/create)
│   ├── cosmicRegistry.ts              # Registro .cosmic, zona DNS, CAA, DNSSEC y consultas ICANN/RDAP
│   ├── dnsSyncWebhook.ts              # Webhook en tiempo real hacia proveedores DNS cloud
│   ├── unifiedPlatform.ts             # Salud unificada y enrutamiento de checkout propio
│   └── webhooks/ellohiwmcorporation.ts # Receptor webhook con validación HMAC en tiempo constante
├── firestore.rules                    # Reglas de seguridad Firestore basadas en roles (RBAC)
└── src/
    ├── config/systemDocumentation.ts  # Catálogo bilingüe de manuales y referencia completa de API
    └── components/
        ├── public/                    # Portal web público + IndependentCheckoutPage (/pay/:slug)
        ├── auth/                      # Inicio de sesión administrativo
        └── admin/                     # Módulos separados por espacio (Sistema vs. Página Web)
```

## Variables de Entorno

Copie `.env.example` y defina las variables de servidor requeridas (nunca ingrese secretos en el navegador):

- `ELLOHIWMCORPORATION_WEBHOOK_SECRET`: Secreto HMAC-SHA256 del servidor para firmar y verificar recibos y webhooks.
- `GEMINI_API_KEY`: Clave del servidor para el Asistente Virtual de Bienestar (`POST /api/wellness-assistant`).
- `APP_URL`: URL pública oficial (`https://www.ellohiwmuniversal.cosmic`).
- `PORT`: Puerto HTTP del servidor (por defecto `3000`).

## Comandos de Verificación y Producción

```bash
# 1. Instalar dependencias
npm install

# 2. Verificar tipos TypeScript
npm run lint

# 3. Compilar para producción (genera dist/)
npm run build

# 4. Iniciar servidor en producción
NODE_ENV=production npm start
```

## Verificación Rápida de Salud

- `GET /api/health` — Disponibilidad base del servidor y dominio `www.ellohiwmuniversal.cosmic`.
- `GET /api/public/site-info` — Información pública de la página web completamente aislada del área financiera.
- `GET /api/unified/health` — Confirmación del motor independiente (`stripeDependency: false`) y mapa de superficies separadas.
- `GET /api/ellohiwm-pay/status` — Estado, KPIs y listado de procedimientos del motor de pagos y tesorería.
