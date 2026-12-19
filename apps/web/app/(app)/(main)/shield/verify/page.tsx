import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { nextStep, verifyPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'ErosShield verification' };
export const dynamic = 'force-dynamic';

// /shield/verify: the resume router. Sends the person to the first step they have not finished, so they can leave and
// come back to the same place. Passed and Needs Review go to the status screen.
export default async function VerifyRouter() {
  const { own } = await verifyPage();
  const step = nextStep(own);
  redirect(step === 'contact' ? '/shield/verify/contact' : step === 'selfie' ? '/shield/verify/selfie' : '/shield/status');
}
