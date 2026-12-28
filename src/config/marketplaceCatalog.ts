import { InventoryItem, SalesChannel } from './storeOperationsData';

export type MarketplaceCategory = 'marketplace' | 'ecommerce' | 'social' | 'feed';
export type FeedExportFormat = 'amazon-tsv' | 'ebay-csv' | 'shopify-csv' | 'woocommerce-csv' | 'google-xml' | 'standard-csv';

export interface MarketplacePlatformSpec {
  id: string;
  name: string;
  shortCode: string;
  accentColor: string;
  category: MarketplaceCategory;
  channelType: SalesChannel['channelType'];
  protocol: string;
  sellerPortalUrl: string;
  regions: string[];
  requiredEnvVars: string[];
  feedFormat: FeedExportFormat;
  descriptionEs: string;
  descriptionEn: string;
  syncFeatures: ('inventory' | 'orders' | 'pricing' | 'tracking')[];
}

export const MARKETPLACE_PLATFORMS: MarketplacePlatformSpec[] = [
  {
    id: 'amazon',
    name: 'Amazon Seller Central',
    shortCode: 'AMZ',
    accentColor: '#FF9900',
    category: 'marketplace',
    channelType: 'marketplace',
    protocol: 'SP-API (REST)',
    sellerPortalUrl: 'https://sellercentral.amazon.com',
    regions: ['US', 'CA', 'MX', 'ES', 'UK', 'DE', 'FR', 'IT', 'JP'],
    requiredEnvVars: ['AMAZON_SP_API_CLIENT_ID', 'AMAZON_SP_API_CLIENT_SECRET', 'AMAZON_SP_API_REFRESH_TOKEN'],
    feedFormat: 'amazon-tsv',
    descriptionEs: 'Sincronización de catálogo FBM/FBA, pedidos, inventario y guías mediante Selling Partner API y Flat File TSV.',
    descriptionEn: 'FBM/FBA catalog, orders, inventory, and tracking sync via Selling Partner API and Flat File TSV.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'ebay',
    name: 'eBay',
    shortCode: 'EBY',
    accentColor: '#0064D2',
    category: 'marketplace',
    channelType: 'marketplace',
    protocol: 'eBay Sell API (REST)',
    sellerPortalUrl: 'https://www.ebay.com/sh/ovw',
    regions: ['US', 'UK', 'DE', 'ES', 'FR', 'IT', 'AU', 'CA'],
    requiredEnvVars: ['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET', 'EBAY_REFRESH_TOKEN'],
    feedFormat: 'ebay-csv',
    descriptionEs: 'Publicación de SKU, control de stock, recepción de órdenes y actualización de rastreo en Seller Hub.',
    descriptionEn: 'SKU listing, stock control, order intake, and tracking updates via eBay Seller Hub API.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'mercadolibre',
    name: 'Mercado Libre',
    shortCode: 'MELI',
    accentColor: '#E5B800',
    category: 'marketplace',
    channelType: 'marketplace',
    protocol: 'Mercado Libre API (REST)',
    sellerPortalUrl: 'https://www.mercadolibre.com',
    regions: ['MX', 'AR', 'BR', 'CO', 'CL', 'PE', 'UY'],
    requiredEnvVars: ['MERCADOLIBRE_APP_ID', 'MERCADOLIBRE_CLIENT_SECRET', 'MERCADOLIBRE_ACCESS_TOKEN'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Presencia líder en Latinoamérica con gestión de publicaciones, preguntas, envíos y stock.',
    descriptionEn: 'Leading Latin America marketplace with listings, order sync, shipments, and inventory.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'walmart',
    name: 'Walmart Marketplace',
    shortCode: 'WMT',
    accentColor: '#0071CE',
    category: 'marketplace',
    channelType: 'marketplace',
    protocol: 'Walmart Marketplace API v3',
    sellerPortalUrl: 'https://seller.walmart.com',
    regions: ['US', 'CA', 'MX', 'CL'],
    requiredEnvVars: ['WALMART_CLIENT_ID', 'WALMART_CLIENT_SECRET'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Integración de catálogo minorista, precios competitivos, fulfillment y órdenes de Walmart.',
    descriptionEn: 'Retail catalog sync, competitive pricing, fulfillment, and Walmart order management.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'etsy',
    name: 'Etsy',
    shortCode: 'ETSY',
    accentColor: '#F1641E',
    category: 'marketplace',
    channelType: 'marketplace',
    protocol: 'Etsy Open API v3',
    sellerPortalUrl: 'https://www.etsy.com/your/shops/me/dashboard',
    regions: ['US', 'UK', 'CA', 'EU', 'Global'],
    requiredEnvVars: ['ETSY_API_KEY', 'ETSY_SHARED_SECRET'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Ideal para piezas de autor, perfumería artesanal, diseño exclusivo y ediciones limitadas.',
    descriptionEn: 'Ideal for bespoke perfumery, artisanal editions, fashion, and handcrafted creations.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'shopify',
    name: 'Shopify',
    shortCode: 'SHP',
    accentColor: '#5E8E3E',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'Shopify Admin GraphQL/REST',
    sellerPortalUrl: 'https://admin.shopify.com',
    regions: ['Global', 'US', 'ES', 'MX', 'EU'],
    requiredEnvVars: ['SHOPIFY_SHOP_DOMAIN', 'SHOPIFY_ADMIN_ACCESS_TOKEN'],
    feedFormat: 'shopify-csv',
    descriptionEs: 'Conecta tu tienda Shopify para importar/exportar catálogo, variantes, pedidos y clientes.',
    descriptionEn: 'Connect your Shopify store to sync products, variants, orders, and customers.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'woocommerce',
    name: 'WooCommerce',
    shortCode: 'WOO',
    accentColor: '#7F54B3',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'WooCommerce REST API v3',
    sellerPortalUrl: 'https://woocommerce.com',
    regions: ['Global', 'US', 'ES', 'MX', 'LATAM'],
    requiredEnvVars: ['WOOCOMMERCE_SITE_URL', 'WOOCOMMERCE_CONSUMER_KEY', 'WOOCOMMERCE_CONSUMER_SECRET'],
    feedFormat: 'woocommerce-csv',
    descriptionEs: 'Sincronización bidireccional de inventario, precios, categorías y pedidos para tiendas WordPress.',
    descriptionEn: 'Bidirectional inventory, pricing, category, and order sync for WordPress stores.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'magento',
    name: 'Magento / Adobe Commerce',
    shortCode: 'ADBE',
    accentColor: '#EE672F',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'Adobe Commerce REST API',
    sellerPortalUrl: 'https://business.adobe.com/products/magento/magento-commerce.html',
    regions: ['Global', 'US', 'EU', 'LATAM'],
    requiredEnvVars: ['MAGENTO_BASE_URL', 'MAGENTO_ACCESS_TOKEN'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Integración empresarial B2B/B2C para catálogos multidivisa y múltiples almacenes.',
    descriptionEn: 'Enterprise B2B/B2C integration for multi-currency catalogs and multi-warehouse inventory.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'bigcommerce',
    name: 'BigCommerce',
    shortCode: 'BIGC',
    accentColor: '#34313F',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'BigCommerce REST API v3',
    sellerPortalUrl: 'https://login.bigcommerce.com',
    regions: ['Global', 'US', 'EU', 'AU'],
    requiredEnvVars: ['BIGCOMMERCE_STORE_HASH', 'BIGCOMMERCE_ACCESS_TOKEN'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Comercio headless y omnicanal con sincronización de variantes, impuestos y envíos.',
    descriptionEn: 'Headless and omnichannel commerce with variant, tax, and shipping synchronization.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'prestashop',
    name: 'PrestaShop',
    shortCode: 'PSTP',
    accentColor: '#DF0067',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'PrestaShop Webservice API',
    sellerPortalUrl: 'https://www.prestashop.com',
    regions: ['ES', 'EU', 'FR', 'IT', 'LATAM'],
    requiredEnvVars: ['PRESTASHOP_SITE_URL', 'PRESTASHOP_API_KEY'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Conexión para tiendas PrestaShop europeas y latinoamericanas vía Webservice XML/JSON.',
    descriptionEn: 'Integration for European and Latin American PrestaShop storefronts via Webservice API.',
    syncFeatures: ['inventory', 'orders', 'pricing'],
  },
  {
    id: 'squarespace',
    name: 'Squarespace Commerce',
    shortCode: 'SQSP',
    accentColor: '#222222',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'Squarespace Commerce API',
    sellerPortalUrl: 'https://www.squarespace.com/commerce',
    regions: ['Global', 'US', 'EU'],
    requiredEnvVars: ['SQUARESPACE_API_KEY'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Conecta pedidos, inventario y fulfillment de tu tienda y perfil oficial en Squarespace.',
    descriptionEn: 'Connect orders, inventory, and fulfillment from your Squarespace storefront.',
    syncFeatures: ['inventory', 'orders', 'tracking'],
  },
  {
    id: 'wix',
    name: 'Wix eCommerce',
    shortCode: 'WIX',
    accentColor: '#0C6EFC',
    category: 'ecommerce',
    channelType: 'online_store',
    protocol: 'Wix eCommerce REST API',
    sellerPortalUrl: 'https://manage.wix.com',
    regions: ['Global', 'US', 'ES', 'LATAM'],
    requiredEnvVars: ['WIX_SITE_ID', 'WIX_API_KEY'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Sincronización de productos, pedidos y reservas desde tiendas creadas en Wix.',
    descriptionEn: 'Product, order, and booking synchronization from Wix eCommerce storefronts.',
    syncFeatures: ['inventory', 'orders', 'pricing'],
  },
  {
    id: 'tiktok-shop',
    name: 'TikTok Shop',
    shortCode: 'TTS',
    accentColor: '#111111',
    category: 'social',
    channelType: 'social',
    protocol: 'TikTok Shop Open API',
    sellerPortalUrl: 'https://seller.tiktokglobalshop.com',
    regions: ['US', 'UK', 'MX', 'ES', 'SEA'],
    requiredEnvVars: ['TIKTOK_SHOP_APP_KEY', 'TIKTOK_SHOP_APP_SECRET'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Venta directa en vivo y videos cortos con sincronización de stock, cupones y pedidos.',
    descriptionEn: 'Live selling and short-form video commerce with stock, promo, and order sync.',
    syncFeatures: ['inventory', 'orders', 'pricing', 'tracking'],
  },
  {
    id: 'instagram-shopping',
    name: 'Instagram Shopping',
    shortCode: 'IG',
    accentColor: '#E1306C',
    category: 'social',
    channelType: 'social',
    protocol: 'Meta Graph Commerce API',
    sellerPortalUrl: 'https://business.facebook.com/commerce',
    regions: ['Global', 'US', 'ES', 'MX', 'LATAM'],
    requiredEnvVars: ['META_CATALOG_ID', 'META_CATALOG_ACCESS_TOKEN'],
    feedFormat: 'google-xml',
    descriptionEs: 'Etiquetado de productos en Reels, Stories y Feed usando catálogo conectado a Meta Commerce.',
    descriptionEn: 'Tag products in Reels, Stories, and Feed connected through Meta Commerce Manager.',
    syncFeatures: ['inventory', 'pricing'],
  },
  {
    id: 'facebook-shops',
    name: 'Facebook Shops',
    shortCode: 'FB',
    accentColor: '#1877F2',
    category: 'social',
    channelType: 'social',
    protocol: 'Meta Graph Commerce API',
    sellerPortalUrl: 'https://business.facebook.com/commerce',
    regions: ['Global', 'US', 'ES', 'MX', 'LATAM'],
    requiredEnvVars: ['META_CATALOG_ID', 'META_CATALOG_ACCESS_TOKEN'],
    feedFormat: 'google-xml',
    descriptionEs: 'Vitrina digital en Facebook vinculada al inventario y campañas de Meta Ads.',
    descriptionEn: 'Facebook storefront synced with store inventory and Meta Ads catalogs.',
    syncFeatures: ['inventory', 'orders', 'pricing'],
  },
  {
    id: 'pinterest-shopping',
    name: 'Pinterest Shopping',
    shortCode: 'PIN',
    accentColor: '#E60023',
    category: 'social',
    channelType: 'social',
    protocol: 'Pinterest Catalogs API v5',
    sellerPortalUrl: 'https://business.pinterest.com',
    regions: ['US', 'CA', 'UK', 'ES', 'EU', 'MX'],
    requiredEnvVars: ['PINTEREST_ACCESS_TOKEN'],
    feedFormat: 'google-xml',
    descriptionEs: 'Catálogo visual con Pines de producto comprables y actualización diaria de precios.',
    descriptionEn: 'Visual product catalog with shoppable Pins and automated price/stock feed updates.',
    syncFeatures: ['inventory', 'pricing'],
  },
  {
    id: 'whatsapp-business',
    name: 'WhatsApp Business',
    shortCode: 'WA',
    accentColor: '#25D366',
    category: 'social',
    channelType: 'social',
    protocol: 'WhatsApp Cloud Catalog API',
    sellerPortalUrl: 'https://business.whatsapp.com',
    regions: ['Global', 'LATAM', 'ES', 'US', 'EU'],
    requiredEnvVars: ['WHATSAPP_BUSINESS_TOKEN', 'WHATSAPP_CATALOG_ID'],
    feedFormat: 'standard-csv',
    descriptionEs: 'Atención conversacional, catálogo móvil y cierre de pedidos directo por WhatsApp.',
    descriptionEn: 'Conversational commerce, mobile catalog, and direct order checkout via WhatsApp.',
    syncFeatures: ['inventory', 'orders'],
  },
  {
    id: 'google-shopping',
    name: 'Google Shopping',
    shortCode: 'GSC',
    accentColor: '#4285F4',
    category: 'feed',
    channelType: 'online_store',
    protocol: 'Content API for Shopping',
    sellerPortalUrl: 'https://merchants.google.com',
    regions: ['Global', 'US', 'ES', 'MX', 'EU'],
    requiredEnvVars: ['GOOGLE_MERCHANT_ID', 'GOOGLE_MERCHANT_SERVICE_ACCOUNT'],
    feedFormat: 'google-xml',
    descriptionEs: 'Exportación de feed XML compatible con Google Merchant Center y campañas Shopping/PMax.',
    descriptionEn: 'XML feed export compatible with Google Merchant Center and Shopping/PMax campaigns.',
    syncFeatures: ['inventory', 'pricing'],
  },
];

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportInventoryFeedForPlatform(
  platform: MarketplacePlatformSpec,
  inventory: InventoryItem[],
  storeBaseUrl = 'https://www.ellohiwmuniversal.studio.cosmic'
): { filename: string; rowCount: number } {
  const rows = inventory;

  if (platform.feedFormat === 'amazon-tsv') {
    const header = ['sku', 'product-id', 'product-id-type', 'title', 'price', 'quantity', 'add-delete', 'item-condition'];
    const lines = [
      header.join('\t'),
      ...rows.map((item) =>
        [
          item.sku,
          item.barcode || item.sku,
          item.barcode ? (item.barcode.length === 13 ? '4' : '1') : '1',
          `${item.name} - ${item.variant}`,
          item.unitPriceUsd.toFixed(2),
          item.stockQty,
          'a',
          '11',
        ]
          .map((cell) => String(cell).replace(/[\t\r\n]+/g, ' '))
          .join('\t')
      ),
    ];
    const filename = `ellohiwm_amazon_flatfile_${platform.id}.tsv`;
    triggerDownload(filename, lines.join('\n'), 'text/tab-separated-values;charset=utf-8');
    return { filename, rowCount: rows.length };
  }

  if (platform.feedFormat === 'ebay-csv') {
    const header = ['Action', 'CustomLabel', 'Title', 'StartPrice', 'Quantity', 'ConditionID', 'UPC', 'Description'];
    const lines = [
      header.join(','),
      ...rows.map((item) =>
        [
          'Add',
          item.sku,
          `${item.name} (${item.variant})`,
          item.unitPriceUsd.toFixed(2),
          item.stockQty,
          '1000',
          item.barcode || 'Does not apply',
          `ELLOHIWM ${item.divisionCode} — ${item.name} ${item.variant}`,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const filename = 'ellohiwm_ebay_sellerhub.csv';
    triggerDownload(filename, lines.join('\n'), 'text/csv;charset=utf-8');
    return { filename, rowCount: rows.length };
  }

  if (platform.feedFormat === 'shopify-csv') {
    const header = ['Handle', 'Title', 'Vendor', 'Type', 'Option1 Name', 'Option1 Value', 'Variant SKU', 'Variant Inventory Qty', 'Variant Price', 'Variant Barcode', 'Status'];
    const lines = [
      header.join(','),
      ...rows.map((item) => {
        const handle = item.sku.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return [
          handle,
          item.name,
          'ELLOHIWM',
          item.divisionCode,
          'Variant',
          item.variant,
          item.sku,
          item.stockQty,
          item.unitPriceUsd.toFixed(2),
          item.barcode,
          'active',
        ]
          .map(escapeCsvCell)
          .join(',');
      }),
    ];
    const filename = 'ellohiwm_shopify_products.csv';
    triggerDownload(filename, lines.join('\n'), 'text/csv;charset=utf-8');
    return { filename, rowCount: rows.length };
  }

  if (platform.feedFormat === 'woocommerce-csv') {
    const header = ['Type', 'SKU', 'Name', 'Published', 'Regular price', 'Stock', 'In stock?', 'Categories', 'GTIN/UPC/EAN'];
    const lines = [
      header.join(','),
      ...rows.map((item) =>
        [
          'simple',
          item.sku,
          `${item.name} - ${item.variant}`,
          1,
          item.unitPriceUsd.toFixed(2),
          item.stockQty,
          item.stockQty > 0 ? 1 : 0,
          item.divisionCode,
          item.barcode,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const filename = 'ellohiwm_woocommerce_products.csv';
    triggerDownload(filename, lines.join('\n'), 'text/csv;charset=utf-8');
    return { filename, rowCount: rows.length };
  }

  if (platform.feedFormat === 'google-xml') {
    const itemsXml = rows
      .map(
        (item) => `    <item>
      <g:id>${escapeXml(item.sku)}</g:id>
      <g:title>${escapeXml(`${item.name} - ${item.variant}`)}</g:title>
      <g:description>${escapeXml(`Producto oficial ELLOHIWM (${item.divisionCode})`)}</g:description>
      <g:link>${escapeXml(`${storeBaseUrl}/?sku=${encodeURIComponent(item.sku)}`)}</g:link>
      <g:availability>${item.stockQty > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${item.unitPriceUsd.toFixed(2)} USD</g:price>
      <g:brand>ELLOHIWM</g:brand>
      <g:mpn>${escapeXml(item.sku)}</g:mpn>${
        item.barcode ? `\n      <g:gtin>${escapeXml(item.barcode)}</g:gtin>` : ''
      }
      <g:condition>new</g:condition>
    </item>`
      )
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>ELLOHIWM Universal Essence Store Feed</title>
    <link>${escapeXml(storeBaseUrl)}</link>
    <description>Catalogo oficial para ${escapeXml(platform.name)}</description>
${itemsXml}
  </channel>
</rss>
`;
    const filename = `ellohiwm_${platform.id}_catalog.xml`;
    triggerDownload(filename, xml, 'application/xml;charset=utf-8');
    return { filename, rowCount: rows.length };
  }

  const header = ['SKU', 'Barcode', 'Title', 'Variant', 'Division', 'PriceUSD', 'StockQty', 'Channel'];
  const lines = [
    header.join(','),
    ...rows.map((item) =>
      [
        item.sku,
        item.barcode,
        item.name,
        item.variant,
        item.divisionCode,
        item.unitPriceUsd.toFixed(2),
        item.stockQty,
        platform.name,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  const filename = `ellohiwm_${platform.id}_feed.csv`;
  triggerDownload(filename, lines.join('\n'), 'text/csv;charset=utf-8');
  return { filename, rowCount: rows.length };
}
