import { t } from '@erosiq/content';
import type { CouplePayload, PrivatePayload } from '@/server/loaders/couple-report';
import { CoupleReport } from './couple-report';
import { PrivateTab } from './private-tab';
import { ReportShell, type ChapterRef } from './report-shell';

// The couple report page body: shell (tabs, navigation) around the Together and Just for you parts.
export function ReportView({
  sessionId,
  couple,
  priv,
  me,
  rowLabels,
  date,
}: {
  sessionId: string;
  couple: CouplePayload;
  priv: PrivatePayload;
  me: 'A' | 'B';
  rowLabels: { pn: Record<string, string>; boundary: Record<string, string> };
  date: string;
}) {
  const partner = couple.names[me === 'A' ? 'B' : 'A'];
  const chapters: ChapterRef[] = [
    { n: 0, title: t('COVER.SUB') },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n, title: t(`CH.${n}.TITLE` as 'CH.1.TITLE') })),
  ];
  return (
    <ReportShell
      sessionId={sessionId}
      chapters={chapters}
      together={<CoupleReport p={couple} sessionId={sessionId} date={date} />}
      priv={<PrivateTab p={priv} partner={partner} rowLabels={rowLabels} />}
      labels={{
        together: t('TAB.TOGETHER'),
        private: t('TAB.PRIVATE'),
        lock: t('TAB.PRIVATE.LOCK'),
        chapters: t('NAV.CHAPTERS'),
        togetherNote: t('TAB.TOGETHER.NOTE'),
        progress: t('NAV.PROGRESS', { n: '{n}', total: '{total}' }),
        prev: 'Previous chapter',
        next: 'Next chapter',
      }}
    />
  );
}
