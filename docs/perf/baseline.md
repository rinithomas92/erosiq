# Performance baseline

Measured on the local production build (`next build && next start`), local Postgres 17, demo data (`pnpm db:demo`),
signed in as Alex where a page needs it. Tools: `tools/perf/measure.mjs` (server time and every query, 7 runs, median),
`tools/perf/lighthouse.mjs` (Lighthouse 13, mobile profile, simulated slow 4G, 4x CPU, median of 3). Raw data is in
`docs/perf/data/baseline-*.json`. Not measured here (needs the hosted setup): Vercel preview, Neon cold starts, INP on a real device.

## Server side (before any fix)

| Route | TTFB ms | Queries / statements |
|---|---|---|
| Public pages (/, /about, /sign-in, /sign-up) | 26 to 31 | 0 |
| Home | 174 | 30 / 50 |
| Profile | 39 | 4 / 8 |
| Assessment routes | 58 to 177 | 10 / 16 (even for redirects) |
| My assessment | 78 | 12 / 20 |
| Connection (map) | 94 | 27 / 47 |
| Unlock | 86 | 27 / 47 |
| Report | 155 | **42 / 78** |
| PDF couple / private | 1366 / 747 | 21 / 39 and 25 / 47 |
| Settings | 74 | 12 / 24 |

## Browser side (Lighthouse mobile, before)

| Route | Score | TTFB | LCP | TBT | JS KB | Total KB |
|---|---|---|---|---|---|---|
| Landing | 72 | 132 | 4548 | 468 | 213 | 759 |
| About | 77 | 93 | 4998 | 258 | 213 | 752 |
| Sign in | 86 | 461 | 4144 | 130 | 214 | 765 |
| Sign up | 79 | 566 | 5136 | 200 | 214 | 766 |
| Home | 76 | 387 | 3654 | 449 | 214 | 761 |
| My assessment | 74 | 142 | 4906 | 394 | 214 | 754 |
| Map | 78 | 324 | 5055 | 195 | 227 | 767 |
| Unlock | 81 | 331 | 4899 | 317 | 218 | 766 |
| Report | 58 | 412 | 6080 | 737 | 216 | 795 |
| Settings | 74 | 567 | 4607 | 379 | 223 | 765 |

CLS was 0 everywhere.

## Top causes, with evidence

1. **The same data read again and again in one request.** The profile was read 4 to 6 times per request (header, layout, loaders); the
   connection, entitlement and bill rows were read by the page and again by each loader. Every read costs four round trips
   (BEGIN, set_config, query, COMMIT). The report page ran 78 statements. With a database 6 ms away that is 300 to 470 ms of waiting.
2. **About 500 KB of fonts loaded up front.** Six preloaded font files (Newsreader normal and italic, Plus Jakarta Sans, each in latin
   and latin-ext) were larger than the JavaScript. On slow 4G they compete with everything else.
3. **Shared JavaScript of 213 to 227 KB gz on every route** against a 170 KB budget, including the sign-in client on every page.

Other findings: no `loading.tsx` or Suspense anywhere; the root layout reads the CSP nonce, so every page renders per request
(this is what the security headers need); polling loops did not stop in hidden tabs.
