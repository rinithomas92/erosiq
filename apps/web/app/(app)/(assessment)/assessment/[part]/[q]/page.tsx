import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { NeedsPage } from '@/components/assessment/needs-page';
import { PrioritiesPage } from '@/components/assessment/priorities-page';
import { PRIORITY_PAGES, PrioritiesStep } from '@/components/assessment/priorities-steps';
import { SectionComplete } from '@/components/assessment/part-screens';
import { QuestionScreen } from '@/components/assessment/question-screen';
import { part as findPart } from '@/lib/assessment/flow';
import { getEditorState, getOwnCustomQuestions } from '@/server/loaders/assessment';

type Props = { params: Promise<{ part: string; q: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { part, q } = await params;
  const p = findPart(part);
  if (!p) return { title: 'Assessment' };
  if (q === 'done') return { title: `${p.title} complete` };
  if (q === 'boundaries') return { title: 'Needs & non-negotiables' };
  if (q === 'check') return { title: 'Priorities: one last check' };
  return { title: `${p.title}, question ${q}` };
}

// 10–11 · Questions  /assessment/:section/:q. The same pattern also carries 13 · Section complete
// (`done`) and 14 · Needs & non-negotiables (`needs/boundaries`), which have no route of their own.
export default async function QuestionPage({ params }: Props) {
  const { part, q } = await params;
  const p = findPart(part);
  if (!p) notFound();
  const s = await getEditorState();
  if (!s.draft) redirect('/assessment');
  if (p.slug === 'priorities') {
    if (q === 'check') return <PrioritiesPage />;
    const k = Number(q);
    if (!Number.isInteger(k) || k < 1 || k > PRIORITY_PAGES) notFound();
    return <PrioritiesStep n={k} />;
  }
  if (q === 'done') return <SectionComplete slug={p.slug} />;
  if (q === 'boundaries') {
    if (p.slug !== 'needs') notFound();
    return <NeedsPage customQuestions={await getOwnCustomQuestions()} />;
  }
  const n = Number(q);
  if (!Number.isInteger(n) || n < 1 || n > 200) notFound();
  return <QuestionScreen slug={p.slug} q={n} />;
}
