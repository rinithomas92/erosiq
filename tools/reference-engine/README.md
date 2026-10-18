# Reference engine and v4 oracle

| File | What it is |
| --- | --- |
| `ErosIQ_reference_engine.py` | **Byte-identical copy** of `../../../important documents/ErosIQ_reference_engine.py` (sha256 `5d558b444256dc8112efb4cc17e8bd35991bea874f5987265865d8d1c09300cb`, checked in CI). Never edit it. |
| `erosiq_v4_oracle.py` | Full implementation of Math v4, the test oracle for `packages/engine`. Loads the file above for `psi` and `rank_weights` and adds everything it leaves out (docs/decisions.md D-003, D-022 to D-040). Reads every number from the live scoring file in `packages/content/scoring/` (`LIVE_SCORING_FILE`). |
| `test_oracle.py` | Proves the oracle equals the original to 1e-12 on every facet both compute. |
| `golden.py` | Synthetic profile generator; `vectors` writes `packages/engine/test/golden/vectors.json` (200 pairs at three alignment levels plus edge cases); `calibrate` prints random-pair percentiles (Math v4 §5.3). |
| `run.mjs` | Runs a script with whichever Python 3.10+ is installed. |

```bash
pnpm test:oracle    # oracle vs original
pnpm golden         # regenerate golden vectors after any oracle or config change
pnpm calibrate      # random-pair cut-points
```

Pure standard library. Scripts run with `python -I` (isolated mode).
