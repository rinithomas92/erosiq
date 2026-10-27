import type { ReactNode } from 'react';
import { AssessmentHeader } from '@/components/assessment/assessment-shell';
import { PageFrame } from '@/components/shell/page-frame';
import { EditorProvider } from '@/components/assessment/editor-provider';
import { getEditorState } from '@/server/loaders/assessment';

// Focused assessment shell (Branding wireframes 08–16): logo, autosave state and Save & exit; no main nav.
// The editor keeps answers on the client across questions and saves them in the background.
export default async function AssessmentLayout({ children }: { children: ReactNode }) {
  const s = await getEditorState();
  if (!s.draft) {
    return (
      <>
        <AssessmentHeader exitLabel="Home" />
        <PageFrame>{children}</PageFrame>
      </>
    );
  }
  return (
    <EditorProvider key={s.draft.id} versionId={s.draft.id} initial={s.answers} intention={s.intention} branches={s.branches}>
      <AssessmentHeader />
      <PageFrame>{children}</PageFrame>
    </EditorProvider>
  );
}
