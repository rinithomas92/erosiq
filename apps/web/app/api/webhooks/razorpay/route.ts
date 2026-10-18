import { handleRazorpayWebhook } from '@/server/domain/payments';

// POST /api/webhooks/razorpay (technical architecture - mvp.md, Payments step 4): signature-verified
// order.paid / payment.captured. The raw body is what Razorpay signed, so it is read as text.
export const runtime = 'nodejs';

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000) return new Response(null, { status: 413 });
  let outcome;
  try {
    outcome = await handleRazorpayWebhook(raw, req.headers.get('x-razorpay-signature'), req.headers.get('x-razorpay-event-id'));
  } catch (e) {
    console.error('razorpay webhook failed', { name: (e as Error).name });
    return new Response(null, { status: 500 }); // Razorpay retries
  }
  if (outcome === 'bad-signature') return new Response(null, { status: 401 });
  return Response.json({ ok: true });
}
