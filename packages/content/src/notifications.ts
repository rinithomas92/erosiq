// Notification copy (technical architecture - mvp.md, Notifications, PRD §23): fixed kinds, neutral wording,
// no score or private detail. {name} is the other person's first name.

export const NOTIFICATIONS = {
  request_received: { text: '{name} wants to compare compatibility with you.', email: { subject: 'Someone wants to compare with you on ErosIQ', line: '{name} sent you a request on ErosIQ.' } },
  partner_joined: { text: '{name} joined your connection.', email: null },
  map_ready: { text: 'Your Compatibility Map with {name} is ready.', email: { subject: 'Your Compatibility Map is ready', line: 'Your shared Compatibility Map is ready to view.' } },
  reports_unlocked: { text: 'Your personalised report with {name} is ready to read.', email: { subject: 'Your ErosIQ report is ready', line: 'Your personalised report is ready to read.' } },
  payment_refunded: { text: 'A second payment for the same reports was refunded automatically.', email: { subject: 'Your duplicate payment was refunded', line: 'Your reports were already unlocked, so your second payment was refunded automatically.' } },
  partner_paid_half: { text: '{name} paid their half of your couple report.', email: { subject: 'Your half of the couple report', line: '{name} paid their half of your couple report. You can add your half whenever you are ready.' } },
  nudge: { text: '{name} would like to read your couple report with you.', email: { subject: 'A note about your couple report', line: '{name} would like to read your couple report with you. Your half is all that is left.' } },
  half_offer: { text: 'Your half is still in. You can pay the rest, or take your half back.', email: { subject: 'Your half of the couple report', line: 'Your half is still in. You can pay the rest, or take your half back, whichever you prefer.' } },
  half_refunded: { text: 'Your half was refunded.', email: { subject: 'Your half was refunded', line: 'Your half of the couple report was refunded in full.' } },
  reminder: {
    text: 'Your part of a connection with {name} is still open.',
    email: { subject: 'Your part is still open on ErosIQ', line: 'Your part of a connection with {name} is still open. You can pick up where you left off; this is the only reminder we send.' },
  },
  connection_ended: { text: 'A connection is no longer available.', email: null },
  erasure_notice: { text: 'Your account will be deleted in 48 hours because it hasn’t been used for a year.', email: { subject: 'Your ErosIQ account will be deleted in 48 hours', line: 'Your account hasn’t been used for a year, so it will be deleted in 48 hours. Sign in before then to keep it.' } },
} as const;

export type NotificationKind = keyof typeof NOTIFICATIONS;
