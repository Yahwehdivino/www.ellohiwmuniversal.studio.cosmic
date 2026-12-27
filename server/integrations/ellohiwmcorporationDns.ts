export interface DnsRecordInput {
  type: 'A' | 'CNAME' | 'MX' | 'TXT';
  name: string;
  data: string;
  ttl: number;
}

export async function syncDomainDnsRecord(domain: string, record: DnsRecordInput) {
  const apiKey = process.env.ELLOHIWMCORPORATION_DNS_API_KEY?.trim();
  const apiSecret = process.env.ELLOHIWMCORPORATION_DNS_API_SECRET?.trim();

  if (!apiKey || !apiSecret) {
    throw new Error(
      'ELLOHIWMCORPORATION_DNS_API_KEY and ELLOHIWMCORPORATION_DNS_API_SECRET are required on server.'
    );
  }

  const endpoint = `https://api.ellohiwmcorporation.cosmic/v1/domains/${encodeURIComponent(
    domain
  )}/records/${record.type}/${encodeURIComponent(record.name)}`;

  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `sso-key ${apiKey}:${apiSecret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([{ data: record.data, ttl: record.ttl }]),
  });

  if (!response.ok) {
    throw new Error(`EllohiwmCorporation DNS sync failed with status ${response.status}`);
  }

  return { ok: true, domain, record };
}
