# Performance plan

Rules kept: no change to scoring, copy or behaviour; nothing personal in a shared cache; payment state is always read fresh; no new service.

1. Read each thing once per request (React `cache`): profile, connection, bill. Mutating actions keep calling the raw readers.
2. Fonts: latin subset only (names and copy are English with Indian names written in Latin script). Optical sizes kept, so the look is unchanged.
3. Load the sign-in client only when someone signs out.
4. Skeleton while signed-in pages load; polling pauses in hidden tabs and ticks once on return.
5. CI guards: JS size per public route and Lighthouse on the public pages.
6. Not done on purpose: static caching of public pages (the CSP nonce makes pages per-request; changing that is a security decision),
   `use cache` on anything personal, dropping the Newsreader optical-size axis (a brand decision, would save about 100 KB).
