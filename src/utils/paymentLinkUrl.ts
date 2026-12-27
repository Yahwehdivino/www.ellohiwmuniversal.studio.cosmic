import { BRAND } from '../config/brand';
import type { PaymentLinkConfig } from '../config/unifiedPlatformData';

export function buildCorporatePaymentUrl(link: PaymentLinkConfig): string {
  const params = new URLSearchParams({
    div: link.divisionCode,
    currency: link.currency,
    amount: String(link.amountUsd),
  });
  return `https://${BRAND.officialDomain}/pay/${encodeURIComponent(link.slug)}?${params.toString()}`;
}
