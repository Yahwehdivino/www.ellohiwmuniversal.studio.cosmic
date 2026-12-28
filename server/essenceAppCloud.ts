import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export type StoreTargetId = 'microsoft-store' | 'apple-app-store' | 'google-play';

interface AppBranchConfig {
  divisionId: 'essencetech';
  divisionCode: 'DIV-TECH';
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

const config: AppBranchConfig = {
  divisionId: 'essencetech',
  divisionCode: 'DIV-TECH',
  divisionName: 'ELLOHIWM EssenceTech',
  appName: 'ELLOHIWM Essence App',
  shortName: 'ELLOHIWM',
  version: '1.0.0',
  buildNumber: 1,
  gitBranch: 'app/essencetech-store-release',
  cloudOrigin: 'https://www.ellohiwmuniversal.studio.cosmic',
  appSubdomain: 'app.ellohiwmuniversal.cosmic',
  canonicalDomain: 'www.ellohiwmuniversal.studio.cosmic',
  firebaseProjectId: 'ai-studio-52a67c79-1d1c-4117-ba83-b7d03f812d4e',
  androidPackageName: 'cosmic.ellohiwmuniversal.essenceapp',
  appleBundleId: 'cosmic.ellohiwmuniversal.essenceapp',
  microsoftPackageIdentity: 'ELLOHIWM.EssenceApp',
  enabledStores: {
    'microsoft-store': true,
    'apple-app-store': true,
    'google-play': true,
  },
  updatedAt: new Date().toISOString(),
};

const STORE_REQUIRED_ENV: Record<StoreTargetId, readonly string[]> = {
  'microsoft-store': [
    'MICROSOFT_STORE_TENANT_ID',
    'MICROSOFT_STORE_CLIENT_ID',
    'MICROSOFT_STORE_CLIENT_SECRET',
    'MICROSOFT_STORE_APP_ID',
  ],
  'apple-app-store': [
    'APPLE_TEAM_ID',
    'APPLE_BUNDLE_ID',
    'APP_STORE_CONNECT_KEY_ID',
    'APP_STORE_CONNECT_ISSUER_ID',
  ],
  'google-play': [
    'ANDROID_PACKAGE_NAME',
    'ANDROID_SHA256_CERT_FINGERPRINTS',
    'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON',
  ],
};

// Bounded per-IP rate limiter for updates (12 req/min)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 12;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX) return false;
  existing.count += 1;
  return true;
}

const BRANCH_REGEX = /^[a-z0-9][a-z0-9._/-]{2,63}$/i;
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
const PACKAGE_ID_REGEX = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+){1,6}$/;
const SHA256_FP_REGEX = /^([A-F0-9]{2}:){31}[A-F0-9]{2}$/;

function checkPublicAsset(relPath: string): { exists: boolean; sizeBytes: number } {
  const full = path.join(PUBLIC_DIR, relPath);
  if (!full.startsWith(PUBLIC_DIR)) return { exists: false, sizeBytes: 0 };
  try {
    const stat = fs.statSync(full);
    return { exists: stat.isFile(), sizeBytes: stat.size };
  } catch {
    return { exists: false, sizeBytes: 0 };
  }
}

function getAndroidFingerprints(): string[] {
  const raw = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => SHA256_FP_REGEX.test(s));
}

function buildAssetLinksPayload() {
  const packageName = (process.env.ANDROID_PACKAGE_NAME || '').trim() || config.androidPackageName;
  const fingerprints = getAndroidFingerprints();
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

function buildAppleAssociationPayload() {
  const teamId = (process.env.APPLE_TEAM_ID || '').trim();
  const bundleId = (process.env.APPLE_BUNDLE_ID || '').trim() || config.appleBundleId;
  const appId = teamId ? `${teamId}.${bundleId}` : null;

  return {
    applinks: {
      apps: [],
      details: appId
        ? [
            {
              appID: appId,
              appIDs: [appId],
              paths: ['/', '/admin/*', '/diapositivas/*'],
            },
          ]
        : [],
    },
    webcredentials: {
      apps: appId ? [appId] : [],
    },
  };
}

function getMissingEnvForStore(storeId: StoreTargetId): string[] {
  return STORE_REQUIRED_ENV[storeId].filter((name) => !process.env[name]?.trim());
}

function buildTwaManifest() {
  let host = 'www.ellohiwmuniversal.studio.cosmic';
  try {
    host = new URL(config.cloudOrigin).hostname;
  } catch {
    // keep default
  }
  return {
    packageId: config.androidPackageName,
    host,
    name: config.appName,
    launcherName: config.shortName,
    display: 'standalone',
    themeColor: '#061A40',
    navigationColor: '#061A40',
    navigationColorDark: '#041330',
    backgroundColor: '#061A40',
    enableNotifications: true,
    startUrl: '/',
    iconUrl: `${config.cloudOrigin}/pwa-512x512.png`,
    maskableIconUrl: `${config.cloudOrigin}/pwa-maskable-512x512.png`,
    webManifestUrl: `${config.cloudOrigin}/manifest.webmanifest`,
    appVersionName: config.version,
    appVersionCode: config.buildNumber,
    signingKey: {
      path: './android.keystore',
      alias: 'ellohiwm-essence-key',
    },
    shortcuts: [],
    generatorApp: 'bubblewrap-cli',
  };
}

function buildCapacitorConfig() {
  return {
    appId: config.appleBundleId,
    appName: config.appName,
    webDir: 'dist',
    bundledWebRuntime: false,
    server: {
      url: config.cloudOrigin,
      cleartext: false,
      allowNavigation: [
        'www.ellohiwmuniversal.studio.cosmic',
        'app.ellohiwmuniversal.cosmic',
        'ellohiwmuniversal.cosmic',
      ],
    },
    ios: {
      scheme: 'ELLOHIWM Essence',
      contentInset: 'automatic',
      preferredContentMode: 'mobile',
    },
    android: {
      allowMixedContent: false,
      backgroundColor: '#061A40',
    },
  };
}

function buildMicrosoftStoreConfig() {
  return {
    packageId: config.microsoftPackageIdentity,
    name: config.appName,
    publisher: 'CN=ELLOHIWM UNIVERSAL ESSENCE CORPORATION',
    publisherDisplayName: 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
    version: `${config.version}.0`,
    startUrl: `${config.cloudOrigin}/`,
    manifestUrl: `${config.cloudOrigin}/manifest.webmanifest`,
    iconUrl: `${config.cloudOrigin}/pwa-512x512.png`,
    backgroundColor: '#061A40',
    themeColor: '#061A40',
    languages: ['es-ES', 'en-US'],
    packagingFormat: 'MSIX (PWABuilder / Windows 10 & 11)',
    gitBranch: config.gitBranch,
  };
}

function buildStatusReport() {
  const assetFiles = [
    { key: 'manifest', path: '/manifest.webmanifest', rel: 'manifest.webmanifest', labelEs: 'Web App Manifest', labelEn: 'Web App Manifest' },
    { key: 'serviceWorker', path: '/sw.js', rel: 'sw.js', labelEs: 'Service Worker (Offline)', labelEn: 'Service Worker (Offline)' },
    { key: 'icon192', path: '/pwa-192x192.png', rel: 'pwa-192x192.png', labelEs: 'Icono PWA 192×192 PNG', labelEn: 'PWA Icon 192×192 PNG' },
    { key: 'icon512', path: '/pwa-512x512.png', rel: 'pwa-512x512.png', labelEs: 'Icono PWA 512×512 PNG', labelEn: 'PWA Icon 512×512 PNG' },
    { key: 'iconMaskable', path: '/pwa-maskable-512x512.png', rel: 'pwa-maskable-512x512.png', labelEs: 'Icono Maskable Android (512×512)', labelEn: 'Android Maskable Icon (512×512)' },
    { key: 'appleTouchIcon', path: '/apple-touch-icon.png', rel: 'apple-touch-icon.png', labelEs: 'Apple Touch Icon 180×180 PNG', labelEn: 'Apple Touch Icon 180×180 PNG' },
  ].map((item) => ({
    ...item,
    ...checkPublicAsset(item.rel),
  }));

  const readyAssets = assetFiles.filter((a) => a.exists).length;
  const assetReadinessPct = Math.round((readyAssets / assetFiles.length) * 100);

  const stores = (['microsoft-store', 'apple-app-store', 'google-play'] as StoreTargetId[]).map(
    (id) => {
      const missingEnvVars = getMissingEnvForStore(id);
      const credentialsReady = missingEnvVars.length === 0;
      const meta =
        id === 'microsoft-store'
          ? {
              nameEs: 'Microsoft Store (Windows)',
              nameEn: 'Microsoft Store (Windows)',
              format: 'MSIX / PWABuilder',
              identifier: config.microsoftPackageIdentity,
              associationPath: '/manifest.webmanifest',
              portalUrl: 'https://partner.microsoft.com/dashboard',
            }
          : id === 'apple-app-store'
          ? {
              nameEs: 'Apple App Store (iOS / iPadOS)',
              nameEn: 'Apple App Store (iOS / iPadOS)',
              format: 'IPA / Capacitor + Universal Links',
              identifier: config.appleBundleId,
              associationPath: '/.well-known/apple-app-site-association',
              portalUrl: 'https://appstoreconnect.apple.com/',
            }
          : {
              nameEs: 'Google Play Store (Android)',
              nameEn: 'Google Play Store (Android)',
              format: 'AAB / TWA (Bubblewrap) + Asset Links',
              identifier: config.androidPackageName,
              associationPath: '/.well-known/assetlinks.json',
              portalUrl: 'https://play.google.com/console/',
            };

      return {
        id,
        ...meta,
        enabled: config.enabledStores[id],
        requiredEnvVars: [...STORE_REQUIRED_ENV[id]],
        missingEnvVars,
        credentialsReady,
        status: !config.enabledStores[id]
          ? 'disabled'
          : credentialsReady && readyAssets === assetFiles.length
          ? 'ready_for_submission'
          : readyAssets === assetFiles.length
          ? 'awaiting_store_credentials'
          : 'assets_incomplete',
      };
    }
  );

  return {
    ok: true,
    config: { ...config },
    cloud: {
      connected: true,
      firebaseProjectId: config.firebaseProjectId,
      canonicalDomain: config.canonicalDomain,
      appSubdomain: config.appSubdomain,
      serviceWorkerPath: '/sw.js',
      manifestPath: '/manifest.webmanifest',
      wellKnownPaths: [
        '/.well-known/assetlinks.json',
        '/.well-known/apple-app-site-association',
      ],
      envStatus: {
        hasAndroidFingerprint: getAndroidFingerprints().length > 0,
        hasAppleTeamId: Boolean(process.env.APPLE_TEAM_ID?.trim()),
        hasMicrosoftAppId: Boolean(process.env.MICROSOFT_STORE_APP_ID?.trim()),
      },
    },
    assets: assetFiles,
    assetReadinessPct,
    stores,
    checkedAt: new Date().toISOString(),
  };
}

export const essenceAppCloudRouter = express.Router();

// Standard well-known store domain association endpoints
essenceAppCloudRouter.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json(buildAssetLinksPayload());
});

essenceAppCloudRouter.get(
  '/.well-known/apple-app-site-association',
  (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json(buildAppleAssociationPayload());
  }
);

// App Branch & Cloud readiness status
essenceAppCloudRouter.get('/api/essencetech/app-branch/status', (_req: Request, res: Response) => {
  res.json(buildStatusReport());
});

// Downloadable packaging manifests for Microsoft Store, Apple iOS/Capacitor, and Android TWA
essenceAppCloudRouter.get(
  '/api/essencetech/app-branch/config/:target',
  (req: Request, res: Response) => {
    const target = String(req.params.target || '').trim().toLowerCase();
    if (target === 'twa-android') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="twa-manifest.json"');
      res.send(JSON.stringify(buildTwaManifest(), null, 2));
      return;
    }
    if (target === 'ios-capacitor') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="capacitor.config.json"');
      res.send(JSON.stringify(buildCapacitorConfig(), null, 2));
      return;
    }
    if (target === 'microsoft-msix') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="pwabuilder-windows.json"');
      res.send(JSON.stringify(buildMicrosoftStoreConfig(), null, 2));
      return;
    }
    res.status(404).json({ ok: false, error: 'Config target not found.' });
  }
);

// Update App Branch & Cloud association metadata
essenceAppCloudRouter.put(
  '/api/essencetech/app-branch/association',
  (req: Request, res: Response) => {
    if (!checkRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ ok: false, error: 'Demasiadas solicitudes.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Cuerpo JSON inválido.' });
      return;
    }

    if (typeof body.appName === 'string' && body.appName.trim().length >= 3) {
      config.appName = body.appName.trim().slice(0, 64);
    }

    if (typeof body.shortName === 'string' && body.shortName.trim().length >= 2) {
      config.shortName = body.shortName.trim().slice(0, 12);
    }

    if (typeof body.gitBranch === 'string') {
      const candidate = body.gitBranch.trim();
      if (!BRANCH_REGEX.test(candidate)) {
        res.status(400).json({ ok: false, error: 'Nombre de rama Git inválido.' });
        return;
      }
      config.gitBranch = candidate;
    }

    if (typeof body.version === 'string') {
      const candidate = body.version.trim();
      if (!SEMVER_REGEX.test(candidate)) {
        res.status(400).json({ ok: false, error: 'Versión inválida (usa formato semver x.y.z).' });
        return;
      }
      config.version = candidate;
    }

    if (typeof body.buildNumber === 'number' && Number.isFinite(body.buildNumber)) {
      config.buildNumber = Math.max(1, Math.min(999999, Math.floor(body.buildNumber)));
    }

    if (typeof body.cloudOrigin === 'string') {
      try {
        const parsed = new URL(body.cloudOrigin.trim());
        if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
          res.status(400).json({ ok: false, error: 'La URL de nube debe usar HTTPS.' });
          return;
        }
        config.cloudOrigin = parsed.origin;
      } catch {
        res.status(400).json({ ok: false, error: 'URL de nube inválida.' });
        return;
      }
    }

    if (typeof body.androidPackageName === 'string') {
      const pkg = body.androidPackageName.trim();
      if (!PACKAGE_ID_REGEX.test(pkg)) {
        res.status(400).json({ ok: false, error: 'Package ID Android inválido.' });
        return;
      }
      config.androidPackageName = pkg;
    }

    if (typeof body.appleBundleId === 'string') {
      const bid = body.appleBundleId.trim();
      if (!PACKAGE_ID_REGEX.test(bid)) {
        res.status(400).json({ ok: false, error: 'Bundle ID Apple inválido.' });
        return;
      }
      config.appleBundleId = bid;
    }

    if (typeof body.microsoftPackageIdentity === 'string') {
      const mid = body.microsoftPackageIdentity.trim();
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(mid)) {
        res.status(400).json({ ok: false, error: 'Package Identity de Microsoft Store inválido.' });
        return;
      }
      config.microsoftPackageIdentity = mid;
    }

    if (body.enabledStores && typeof body.enabledStores === 'object') {
      const raw = body.enabledStores as Record<string, unknown>;
      for (const id of ['microsoft-store', 'apple-app-store', 'google-play'] as StoreTargetId[]) {
        if (typeof raw[id] === 'boolean') {
          config.enabledStores[id] = raw[id] as boolean;
        }
      }
    }

    config.updatedAt = new Date().toISOString();
    res.json(buildStatusReport());
  }
);
