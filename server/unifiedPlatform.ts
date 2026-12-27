import express from 'express';
import {
  resolveWonderaCreditPricing,
  WONDERA_SERVICE_URL,
} from './creditsBilling.ts';

// Server-only environment variables (.env)
const getPaySecret = () => process.env.ELLOHIWMCORPORATION_SECRET_KEY?.trim() || '';
const getDnsKey = () => process.env.ELLOHIWMCORPORATION_DNS_API_KEY?.trim() || '';
const getDnsSecret = () => process.env.ELLOHIWMCORPORATION_DNS_API_SECRET?.trim() || '';

export const unifiedRouter = express.Router();

// 1. Create a checkout session linked to a corporate division, domain, or Wondera AI credits pack
unifiedRouter.post('/api/unified/checkout', async (req, res) => {
  const { productId, divisionCode, domainName, creditPackId, customCredits } = (req.body || {}) as {
    productId?: string;
    divisionCode?: string;
    domainName?: string;
    creditPackId?: string;
    customCredits?: number;
  };

  if (creditPackId || typeof customCredits === 'number') {
    const resolved = resolveWonderaCreditPricing(creditPackId, customCredits);
    if (resolved.ok === false) {
      res.status(400).json({ error: resolved.error });
      return;
    }
    res.json({
      mode: getPaySecret() ? 'live' : 'credits_billing',
      productId: resolved.pricing.packId,
      divisionCode: divisionCode || 'DIV-TECH',
      domainName: domainName || 'www.wondera.ai',
      linkedServiceUrl: WONDERA_SERVICE_URL,
      credits: resolved.pricing.credits,
      amountUsd: resolved.pricing.subtotalUsd,
      feeUsd: resolved.pricing.feeUsd,
      netUsd: resolved.pricing.netUsd,
      successUrl: 'https://www.ellohiwmuniversal.cosmic/acceso?checkout=credits_ok',
    });
    return;
  }

  if (!getPaySecret()) {
    res.status(503).json({
      error: 'Configure ELLOHIWMCORPORATION_SECRET_KEY on server.',
    });
    return;
  }

  // Production hook: ellohiwmcorporation.checkout.sessions.create({ metadata: { divisionCode, domainName } })
  res.json({
    mode: 'template',
    productId: productId || null,
    divisionCode: divisionCode || null,
    domainName: domainName || null,
    linkedServiceUrl: domainName === 'www.wondera.ai' ? WONDERA_SERVICE_URL : null,
    successUrl: 'https://www.ellohiwmuniversal.cosmic/acceso?checkout=ok',
  });
});

const SUPPORTED_WEB_EXTENSIONS = [
  {
    tld: '.cosmic',
    domainName: 'ellohiwmuniversal',
    fullDomain: 'www.ellohiwmuniversal.cosmic',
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
    officialDomain: 'www.ellohiwmuniversal.cosmic',
    openSearchUrl: '/opensearch.xml',
    nameservers: ['ns1.ellohiwncorporation.cosmic', 'ns2.ellohiwmuniversal.cosmic'],
    extensions: SUPPORTED_WEB_EXTENSIONS,
  });
});

// 3. Consolidated configuration status (Domains + Payments + Wondera Credits Billing)
unifiedRouter.get('/api/unified/health', (_req, res) => {
  res.json({
    webConfigured: Boolean(getDnsKey() && getDnsSecret()),
    paymentsConfigured: Boolean(getPaySecret()),
    creditsBillingEnabled: true,
    linkedBillingUrl: WONDERA_SERVICE_URL,
    domainName: 'ellohiwmuniversal',
    officialExtension: '.cosmic',
    openSearchUrl: '/opensearch.xml',
    supportedExtensions: ['.cosmic'],
  });
});
