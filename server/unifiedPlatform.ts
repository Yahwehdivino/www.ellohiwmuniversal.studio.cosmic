import express from 'express';
import {
  resolveWonderaCreditPricing,
  WONDERA_SERVICE_URL,
} from './creditsBilling.ts';
import {
  COMPANY_DOMAIN,
  COMPANY_ORIGIN,
  INDEPENDENT_ENGINE_NAME,
} from './independentBillingEngine.ts';

// Server-only environment variables (.env)
const getDnsKey = () => process.env.ELLOHIWMCORPORATION_DNS_API_KEY?.trim() || '';
const getDnsSecret = () => process.env.ELLOHIWMCORPORATION_DNS_API_SECRET?.trim() || '';

export const unifiedRouter = express.Router();

// 1. Create an independent checkout session bound strictly to www.ellohiwmuniversal.studio.cosmic
unifiedRouter.post('/api/unified/checkout', async (req, res) => {
  const { productId, divisionCode, domainName, creditPackId, customCredits, slug } = (req.body || {}) as {
    productId?: string;
    divisionCode?: string;
    domainName?: string;
    creditPackId?: string;
    customCredits?: number;
    slug?: string;
  };

  if (creditPackId || typeof customCredits === 'number') {
    const resolved = resolveWonderaCreditPricing(creditPackId, customCredits);
    if (resolved.ok === false) {
      res.status(400).json({ error: resolved.error });
      return;
    }
    res.json({
      ok: true,
      mode: 'independent_live',
      engine: INDEPENDENT_ENGINE_NAME,
      stripeDependency: false,
      companyDomain: COMPANY_DOMAIN,
      productId: resolved.pricing.packId,
      divisionCode: divisionCode || 'DIV-TECH',
      domainName: domainName || 'www.wondera.ai',
      linkedServiceUrl: WONDERA_SERVICE_URL,
      credits: resolved.pricing.credits,
      amountUsd: resolved.pricing.subtotalUsd,
      feeUsd: resolved.pricing.feeUsd,
      netUsd: resolved.pricing.netUsd,
      checkoutUrl: `${COMPANY_ORIGIN}/pay/wondera-ai-create`,
      successUrl: `${COMPANY_ORIGIN}/admin?checkout=credits_ok`,
    });
    return;
  }

  const cleanSlug =
    typeof slug === 'string' && slug.trim()
      ? slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-')
      : 'wondera-ai-create';

  res.json({
    ok: true,
    mode: 'independent_live',
    engine: INDEPENDENT_ENGINE_NAME,
    stripeDependency: false,
    companyDomain: COMPANY_DOMAIN,
    productId: productId || null,
    divisionCode: divisionCode || 'CORP',
    domainName: domainName || COMPANY_DOMAIN,
    linkedServiceUrl: domainName === 'www.wondera.ai' ? WONDERA_SERVICE_URL : COMPANY_ORIGIN,
    checkoutUrl: `${COMPANY_ORIGIN}/pay/${encodeURIComponent(cleanSlug)}`,
    successUrl: `${COMPANY_ORIGIN}/admin?checkout=ok`,
  });
});

const SUPPORTED_WEB_EXTENSIONS = [
  {
    tld: '.cosmic',
    domainName: 'ellohiwmuniversal',
    fullDomain: COMPANY_DOMAIN,
    status: 'active',
    isPrimary: true,
    sslSupported: true,
    dnssec: true,
    browserSearchEnabled: true,
    openSearchUrl: '/opensearch.xml',
  },
];

// 2. Exclusive .cosmic web extension registry (browser & search descriptor)
unifiedRouter.get('/api/web-extensions', (_req, res) => {
  res.json({
    domainName: 'ellohiwmuniversal',
    officialExtension: '.cosmic',
    officialDomain: COMPANY_DOMAIN,
    openSearchUrl: '/opensearch.xml',
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    extensions: SUPPORTED_WEB_EXTENSIONS,
  });
});

// 3. Consolidated configuration status (100% Independent Engine + Separated Public/Admin Surfaces)
unifiedRouter.get('/api/unified/health', (_req, res) => {
  res.json({
    ok: true,
    independentEngine: true,
    engineName: INDEPENDENT_ENGINE_NAME,
    stripeDependency: false,
    webConfigured: Boolean(getDnsKey() && getDnsSecret()),
    paymentsConfigured: true,
    creditsBillingEnabled: true,
    linkedBillingUrl: WONDERA_SERVICE_URL,
    domainName: 'ellohiwmuniversal',
    officialDomain: COMPANY_DOMAIN,
    officialExtension: '.cosmic',
    openSearchUrl: '/opensearch.xml',
    supportedExtensions: ['.cosmic'],
    separatedSurfaces: {
      publicWebsite: '/',
      publicCorporateSite: '/sitio',
      hostedCheckout: '/pay/:slug',
      systemAdministration: '/admin',
      systemAdminLogin: '/admin/login',
    },
  });
});
