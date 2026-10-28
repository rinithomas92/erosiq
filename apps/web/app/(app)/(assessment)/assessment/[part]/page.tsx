import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { SectionIntro, SensitiveNotice } from '@/components/assessment/part-screens';
import { PrioritiesIntro } from '@/components/assessment/priorities-steps';
import { part as findPart } from '@/lib/assessment/flow';
import { getEditorState } from '@/server/loaders/assessment';

type Props = { params: Promise<{ part: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = findPart((await params).part);
  return { title: p ? p.title : 'Assessment' };
}

// 09 · Section intro  /assessment/:section; 12 · Sensitive notice (before Intimacy & Affection);
// 15 · Priorities intro (the last part; its pages are /assessment/priorities/1.. and /check).
export default async function PartPage({ params }: Props) {
  const p = findPart((await params).part);
  if (!p) notFound();
  const s = await getEditorState();
  if (!s.draft) redirect('/assessment');
  if (p.slug === 'priorities') return <PrioritiesIntro />;
  if (p.slug === 'intimacy') return <SensitiveNotice />;
  return <SectionIntro slug={p.slug} />;
}
