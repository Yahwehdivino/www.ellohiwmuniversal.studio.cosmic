import crypto from 'crypto';
import type { RequestHandler } from 'express';

function verifyWebhookSignature(payload: unknown, signatureHeader: string, secret: string): boolean {
  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '');
  if (!/^[a-f0-9]{64}$/i.test(normalizedSig)) {
    return false;
  }
  const serialized = JSON.stringify(payload ?? {});
  const expectedHex = crypto.createHmac('sha256', secret).update(serialized).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(normalizedSig.toLowerCase(), 'hex');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export const ellohiwmCorporationWebhookHandler: RequestHandler = async (req, res) => {
  const sig = req.header('x-ellohiwmcorporation-signature');
  const webhookSecret = process.env.ELLOHIWMCORPORATION_WEBHOOK_SECRET?.trim();

  if (!sig || !webhookSecret) {
    res.status(400).json({ error: 'Missing signature or webhook secret' });
    return;
  }

  if (!verifyWebhookSignature(req.body, sig, webhookSecret)) {
    res.status(401).json({ error: 'Invalid webhook signature' });
    return;
  }

  const event = (req.body || {}) as { type?: string; data?: Record<string, unknown> };

  switch (event.type) {
    case 'payment_intent.succeeded':
      // Record confirmed charge and issue receipt
      break;
    case 'credits.purchased':
      // Register purchased Wondera AI credits awaiting charge settlement
      break;
    case 'credits.charged':
      // Reconcile settled Wondera AI credits invoice and transaction ledger
      break;
    case 'invoice.paid':
      // Synchronize hosting or domain renewal in EllohiwmCorporation
      break;
    case 'customer.subscription.updated':
      // Update MRR state / division access
      break;
    case 'charge.dispute.created':
      // Raise priority alert in Radar and Disputes
      break;
    default:
      break;
  }

  res.status(200).json({ received: true, eventType: event.type || 'unknown' });
};
