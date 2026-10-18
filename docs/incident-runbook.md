# Incident runbook (personal data breach)

DPDP Act duty (technical architecture - mvp.md, "Breaches"): tell affected people and the Data Protection
Board without delay, and send a detailed report within 72 hours.

1. **Contain (first hour).** Rotate the exposed secret (Neon role passwords, `BETTER_AUTH_SECRET`,
   `FIELD_ENCRYPTION_KEY_V<n>` → add V<n+1> and set `FIELD_ENCRYPTION_KEY_CURRENT`, Razorpay keys, Resend key).
   Revoke all sessions if auth is involved. Turn `PAYMENTS_ENABLED` off if payments are involved.
2. **Preserve evidence.** Export Vercel runtime logs, Sentry events and the `audit_log` rows for the window.
   Don't delete anything.
3. **Scope.** From `audit_log` and logs, list which tables and which users. Free text and custom-question
   wording are encrypted at rest; note whether the key was exposed too.
4. **Notify without delay.** Email affected people (plain, no relationship detail beyond what was exposed) and
   notify the Data Protection Board through its portal.
5. **Within 72 hours.** Send the Board the detailed report: what happened, when, data and people affected,
   steps taken, and the contact person.
6. **Afterwards.** Write a blameless postmortem in `docs/incidents/` and add a test for the cause.
