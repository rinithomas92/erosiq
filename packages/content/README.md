# @erosiq/content

Content is data, not code (architecture: "Code structure"). Questions, scoring parameters, matrices,
band cut-points, report copy and rule conditions live here and are reviewed in pull requests.

- `item-bank.v2.1.csv` is a **byte-identical copy** of
  `../../../important documents/ErosIQ_Questionnaire_v2.1_item_bank.csv` (sha256
  `f07e108c634cbf5565fcb70dd0985afe33866d564cd49d2a24c7870991ad712e`). It is the question source of
  truth. Never edit it here; copy the original again and rerun `pnpm codegen`.
- `generated/` is written by `tools/codegen` (`pnpm codegen`): typed item definitions and the seed SQL
  for `questionnaire_versions` and `items`. Never hand-edit it, and never copy question text into components.
- `src/product.ts` holds the locked product values (price, invite expiry, band labels).
- `scoring/v4.0.0.json` (Milestone 2) and `copy/` (Milestone 6) follow.
