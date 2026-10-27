# Themes progress

Source: `important documents/ErosIQ — Theme System Spec.pdf` and the reference images in `important documents/themes/`.
Order: Sweetheart, Moonlit, Plush picnic, Rainy café, Golden boardwalk, Cloud nine, Velvet Rose.

- [x] Step 0: foundation (light/dark removed, 7 token blocks, slots, picker, `theme` column + migration `0010_user_theme.sql`, first-visit gate)
- [x] Sweetheart (scene, pair, prop, ambient, 7 moments, tile, copy; mobile banner via PairBanner)
- [x] Moonlit (scene, camp prop, boat pair, ambient, 7 moments, tile, copy; old dark palette gone)
- [x] Plush picnic (scene, basket, daisies, teddy+kitten pair, 7 moments, tile, copy)
- [x] Rainy café (window, rain, fairy lights, counter, mugs pair, plant/books/croissant prop, 7 moments, tile; seasonal variants by date: monsoon chai glasses + heavier rain, winter cocoa + snow, otherwise coffee)
- [x] Golden boardwalk (sunset, sea, pier + Ferris wheel (60 s turn), sand heart + footprints pair, cotton candy prop, 7 moments, tile)
- [x] Cloud nine (sky, rainbow, paper plane, cloud floor prop, balloons pair, 7 moments, tile; one heart only)
- [x] Velvet Rose (silk, fans, hairline frame, gold line-art rose prop, flutes pair, 7 moments, tile; shape tokens: 4px cards, 3px options, 2px gold-foil button, spaced capitals, quiet Back link, line progress + diamond)

## Assumptions
- Illustrations are original inline SVG for every theme (no raster layers), so there are no WebP files to load; each theme's art is code-split and loads only when active.
- Art colours live inside the illustration files (`themes/<id>/*.tsx`); UI components use only theme tokens.
- First-visit gate is a cookie (`erosiq-theme`) read in `proxy.ts`; localStorage (next-themes) holds the same value.
- Decorations setting is stored in the `erosiq-decor` cookie and applied as `data-decor` on `<html>`.
- Reports use a `data-theme="sweetheart"` scope on screen; PDFs already use their own light tokens.
- Remaining dev-only `/design` page shows Sweetheart and Moonlit side by side.

## Left over
- Not run here: the full sign-up to report walk-through in every theme at 375 px and 1440 px, and signing in on a fresh browser to confirm the Neon theme wins. They need the local Postgres (`pnpm db:up`, `pnpm db:migrate`) and `pnpm test:e2e`. Verified instead: build, lint, typecheck, the first-visit redirect (curl: no cookie goes to /vibe, with the cookie it does not) and the picker showing all 7 tiles in the browser.
- The art is simple hand-drawn inline SVG, so it is plainer than the reference images; richer art can replace the files in `themes/<id>/` without touching any screen.
- Only Sweetheart and the picker grid were looked at in a browser. The other themes' scenes and moment animations were not watched.
- e2e specs: the light/dark loops now run Sweetheart and Moonlit via the theme cookie; not re-run.
- Contrast was not re-measured; token values are the spec's exact values.
- The foundation commit also contains uncommitted perf work that was already in the tree (perf.ts, visible-interval.ts, loading.tsx, perf-debug route).
