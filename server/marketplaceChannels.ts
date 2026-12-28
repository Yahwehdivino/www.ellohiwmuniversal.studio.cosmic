import express, { Request, Response } from 'express';
import crypto from 'crypto';

export interface MarketplaceEnvSpec {
  id: string;
  name: string;
  envVars: string[];
  protocol: string;
}

const MARKETPLACE_ENV_SPECS: MarketplaceEnvSpec[] = [
  { id: 'amazon', name: 'Amazon Seller Central', envVars: ['AMAZON_SP_API_CLIENT_ID', 'AMAZON_SP_API_CLIENT_SECRET', 'AMAZON_SP_API_REFRESH_TOKEN', 'AMAZON_SP_API_SELLER_ID'], protocol: 'SP-API (REST)' },
  { id: 'ebay', name: 'eBay', envVars: ['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET', 'EBAY_REFRESH_TOKEN'], protocol: 'eBay Sell API (REST)' },
  { id: 'mercadolibre', name: 'Mercado Libre', envVars: ['MERCADOLIBRE_APP_ID', 'MERCADOLIBRE_CLIENT_SECRET', 'MERCADOLIBRE_ACCESS_TOKEN'], protocol: 'Mercado Libre API (REST)' },
  { id: 'walmart', name: 'Walmart Marketplace', envVars: ['WALMART_CLIENT_ID', 'WALMART_CLIENT_SECRET'], protocol: 'Walmart Marketplace API v3' },
  { id: 'etsy', name: 'Etsy', envVars: ['ETSY_API_KEY', 'ETSY_SHARED_SECRET'], protocol: 'Etsy Open API v3' },
  { id: 'shopify', name: 'Shopify', envVars: ['SHOPIFY_SHOP_DOMAIN', 'SHOPIFY_ADMIN_ACCESS_TOKEN'], protocol: 'Shopify Admin GraphQL/REST' },
  { id: 'woocommerce', name: 'WooCommerce', envVars: ['WOOCOMMERCE_SITE_URL', 'WOOCOMMERCE_CONSUMER_KEY', 'WOOCOMMERCE_CONSUMER_SECRET'], protocol: 'WooCommerce REST API v3' },
  { id: 'magento', name: 'Magento / Adobe Commerce', envVars: ['MAGENTO_BASE_URL', 'MAGENTO_ACCESS_TOKEN'], protocol: 'Adobe Commerce REST API' },
  { id: 'bigcommerce', name: 'BigCommerce', envVars: ['BIGCOMMERCE_STORE_HASH', 'BIGCOMMERCE_ACCESS_TOKEN'], protocol: 'BigCommerce REST API v3' },
  { id: 'prestashop', name: 'PrestaShop', envVars: ['PRESTASHOP_SITE_URL', 'PRESTASHOP_API_KEY'], protocol: 'PrestaShop Webservice API' },
  { id: 'squarespace', name: 'Squarespace Commerce', envVars: ['SQUARESPACE_API_KEY'], protocol: 'Squarespace Commerce API' },
  { id: 'wix', name: 'Wix eCommerce', envVars: ['WIX_SITE_ID', 'WIX_API_KEY'], protocol: 'Wix eCommerce REST API' },
  { id: 'tiktok-shop', name: 'TikTok Shop', envVars: ['TIKTOK_SHOP_APP_KEY', 'TIKTOK_SHOP_APP_SECRET'], protocol: 'TikTok Shop Open API' },
  { id: 'instagram-shopping', name: 'Instagram Shopping', envVars: ['META_CATALOG_ID', 'META_CATALOG_ACCESS_TOKEN'], protocol: 'Meta Graph Commerce API' },
  { id: 'facebook-shops', name: 'Facebook Shops', envVars: ['META_CATALOG_ID', 'META_CATALOG_ACCESS_TOKEN'], protocol: 'Meta Graph Commerce API' },
  { id: 'pinterest-shopping', name: 'Pinterest Shopping', envVars: ['PINTEREST_ACCESS_TOKEN'], protocol: 'Pinterest Catalogs API v5' },
  { id: 'whatsapp-business', name: 'WhatsApp Business', envVars: ['WHATSAPP_BUSINESS_TOKEN', 'WHATSAPP_CATALOG_ID'], protocol: 'WhatsApp Cloud Catalog API' },
  { id: 'google-shopping', name: 'Google Shopping', envVars: ['GOOGLE_MERCHANT_ID', 'GOOGLE_MERCHANT_SERVICE_ACCOUNT'], protocol: 'Content API for Shopping' },
];

const VALID_PLATFORM_IDS = new Set(MARKETPLACE_ENV_SPECS.map((m) => m.id));

export const marketplaceChannelsRouter = express.Router();

marketplaceChannelsRouter.get('/api/store/channels-status', (_req: Request, res: Response) => {
  const platforms = MARKETPLACE_ENV_SPECS.map((spec) => {
    const missingEnvVars = spec.envVars.filter((key) => !process.env[key]?.trim());
    return {
      id: spec.id,
      name: spec.name,
      protocol: spec.protocol,
      configured: missingEnvVars.length === 0,
      requiredEnvVars: spec.envVars,
      missingEnvVars,
      webhookPath: `/api/webhooks/marketplaces/${spec.id}`,
    };
  });

  const configuredCount = platforms.filter((p) => p.configured).length;
  res.json({
    ok: true,
    totalPlatforms: platforms.length,
    configuredCount,
    platforms,
    checkedAt: new Date().toISOString(),
  });
});

marketplaceChannelsRouter.post(
  '/api/webhooks/marketplaces/:platform',
  (req: Request, res: Response) => {
    const platform = String(req.params.platform || '').toLowerCase();
    if (!VALID_PLATFORM_IDS.has(platform)) {
      res.status(404).json({
        ok: false,
        code: 'UNKNOWN_PLATFORM',
        error: 'Plataforma de comercio electrónico no registrada.',
      });
      return;
    }

    const receiptId = `mkt_${crypto.randomBytes(6).toString('hex')}`;
    const eventType =
      req.body && typeof req.body === 'object' && typeof (req.body as { event?: unknown }).event === 'string'
        ? String((req.body as { event: string }).event).slice(0, 80)
        : 'unknown';

    res.status(202).json({
      ok: true,
      accepted: true,
      platform,
      event: eventType,
      receiptId,
      receivedAt: new Date().toISOString(),
    });
  }
);
