import { Check, CircleDashed, Clock, Hourglass, Mail, Minus, UserPlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * Connection status (Branding: "Connection status"): icon + one plain sentence. Never shows how far
 * along the partner is (Branding wireframe 19).
 */
export type ConnectionStatusKind =
  | 'invite_sent'
  | 'invite_expired'
  | 'request_sent'
  | 'request_received'
  | 'your_turn'
  | 'joined'
  | 'analyzing'
  | 'map_ready'
  | 'reports_ready'
  | 'declined'
  | 'ended';

const STATUS: Record<ConnectionStatusKind, { icon: LucideIcon; text: (name: string) => string }> = {
  invite_sent: { icon: Mail, text: () => 'Invite sent · not opened yet' },
  invite_expired: { icon: Hourglass, text: () => 'Invite expired · send a fresh one' },
  request_sent: { icon: Mail, text: () => 'Request sent · waiting for an answer' },
  request_received: { icon: UserPlus, text: (n) => `${n} wants to compare with you` },
  your_turn: { icon: Clock, text: () => 'Your part is still open' },
  joined: { icon: Clock, text: () => 'Joined · still answering their assessment' },
  analyzing: { icon: CircleDashed, text: () => 'Both finished · putting your map together' },
  map_ready: { icon: Check, text: () => 'Compatibility Map ready · reports locked' },
  reports_ready: { icon: Check, text: () => 'Compatibility Map ready · reports unlocked' },
  declined: { icon: Minus, text: (n) => `${n} chose not to take part` },
  ended: { icon: Minus, text: () => 'This connection is no longer available' },
};

export function ConnectionStatus({ kind, partnerName }: { kind: ConnectionStatusKind; partnerName: string }) {
  const { icon: Icon, text } = STATUS[kind];
  return (
    <span className="inline-flex items-center gap-1.5 text-label text-muted">
      <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={1.9} />
      {text(partnerName)}
    </span>
  );
}
