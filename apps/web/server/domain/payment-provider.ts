import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// The seam between the bill and a payment provider (docs/plans/couple-report-v2.md, Phase 4). The bill logic
// never talks to Razorpay directly: it asks a PaymentProvider to make an order, to check a webhook, and to
// refund. Three implementations:
//   razorpay   the real thing (kept ready; live only with keys and PAYMENTS_MODE=razorpay or PAYMENTS_ENABLED)
//   test-stub  local orders, a signed test webhook in place of Checkout
//   mock       local orders and a practice checkout page; the active provider for local work
// Only a verified webhook ever changes a bill. Nothing here is called from the browser.

export type ProviderMode = 'razorpay' | 'test-stub' | 'mock';

export interface PaymentProvider {
  readonly mode: ProviderMode;
  createOrder(input: { sessionId: string; payerId: string; amountPaise: number; currency: string }): Promise<{ orderId: string }>;
  /** True when the body was signed with this provider's webhook secret. */
  verifyWebhook(rawBody: string, signature: string | null): boolean;
  /** Returns the provider's refund id. Throws when the provider refuses; the caller keeps the refund pending. */
  refund(paymentId: string, amountPaise: number): Promise<{ refundId: string }>;
}

/** The webhook secret: the real one, or a fixed local one for the mock and test modes (never on Vercel). */
export function webhookSecret(): string | undefined {
  if (process.env.RAZORPAY_WEBHOOK_SECRET) return process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!process.env.VERCEL_ENV && process.env.NODE_ENV !== 'production') return 'whsec_local_dev';
  return undefined;
}

export const signBody = (rawBody: string, secret = webhookSecret()): string => {
  if (!secret) throw new Error('no webhook secret to sign with');
  return createHmac('sha256', secret).update(rawBody).digest('hex');
};

function verify(rawBody: string, signature: string | null): boolean {
  const secret = webhookSecret();
  if (!secret || !signature) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
  const got = Buffer.from(signature);
  return got.length === want.length && timingSafeEqual(got, want);
}

async function razorpayPost<T>(path: string, body: unknown): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch(`https://api.razorpay.com/v1${path}`, { method: 'POST', headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Razorpay ${path} failed with ${r.status}`);
  return (await r.json()) as T;
}

export async function razorpayGet<T>(path: string): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch(`https://api.razorpay.com/v1${path}`, { headers: { authorization: `Basic ${auth}` } });
  if (!r.ok) throw new Error(`Razorpay ${path} failed with ${r.status}`);
  return (await r.json()) as T;
}

export const razorpayProvider: PaymentProvider = {
  mode: 'razorpay',
  // TODO(Razorpay go-live): live-mode keys, Checkout on the client, webhook secret from the dashboard.
  createOrder: async ({ sessionId, payerId, amountPaise, currency }) => ({
    orderId: (await razorpayPost<{ id: string }>('/orders', { amount: amountPaise, currency, receipt: sessionId.slice(0, 40), notes: { session_id: sessionId, payer_id: payerId } })).id,
  }),
  verifyWebhook: verify,
  refund: async (paymentId, amountPaise) => ({ refundId: (await razorpayPost<{ id: string }>(`/payments/${paymentId}/refund`, { amount: amountPaise })).id }),
};

const local = (mode: 'test-stub' | 'mock', prefix: string): PaymentProvider => ({
  mode,
  createOrder: async () => ({ orderId: `${prefix}${randomBytes(10).toString('hex')}` }),
  verifyWebhook: verify,
  refund: async () => ({ refundId: `rfnd_${mode}_${randomBytes(8).toString('hex')}` }),
});

export const testStubProvider = local('test-stub', 'order_test_');
export const mockProvider = local('mock', 'order_mock_');

export const PROVIDERS: Record<ProviderMode, PaymentProvider> = { razorpay: razorpayProvider, 'test-stub': testStubProvider, mock: mockProvider };

/** What the mock checkout can do, to exercise every path locally. */
export type MockOutcome = 'success' | 'fail' | 'delay' | 'duplicate' | 'abandon';
