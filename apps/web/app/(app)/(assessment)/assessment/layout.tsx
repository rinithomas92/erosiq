import type { ReactNode } from 'react';
import { AssessmentHeader } from '@/components/assessment/assessment-shell';
import { EditorProvider } from '@/components/assessment/editor-provider';
import { SkipLink } from '@/components/shell/skip-link';
import { getEditorState } from '@/server/loaders/assessment';

// Focused assessment shell (Branding wireframes 08–16): logo, autosave state and Save & exit; no main nav.
// The editor keeps answers on the client across questions and saves them in the background.
export default async function AssessmentLayout({ children }: { children: ReactNode }) {
  const s = await getEditorState();
  if (!s.draft) {
    return (
      <>
        <SkipLink />
        <AssessmentHeader exitLabel="Home" />
        {children}
      </>
    );
  }
  return (
    <EditorProvider key={s.draft.id} versionId={s.draft.id} initial={s.answers} intention={s.intention} branches={s.branches}>
      <SkipLink />
      <AssessmentHeader />
      {children}
    </EditorProvider>
  );
}
