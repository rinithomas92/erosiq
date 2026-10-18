import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AssessmentIntro } from '@/components/assessment/assessment-intro';
import { getEditorState } from '@/server/loaders/assessment';

export const metadata: Metadata = { title: 'Your compatibility assessment' };

// 08 · Assessment intro  /assessment (wireframe 08): time, autosave, privacy, the 8 parts.
export default async function AssessmentIntroPage() {
  const s = await getEditorState();
  // A finished assessment is reviewed and updated from My assessment.
  if (!s.draft && s.status === 'COMPLETED') redirect('/assessment/me');
  return <AssessmentIntro hasDraft={Boolean(s.draft)} />;
}
