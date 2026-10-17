"""The v4 oracle must agree exactly with the supplied reference engine wherever that engine already
implements the spec. Run: py -I tools/reference-engine/test_oracle.py

Compared facets: every facet whose maths and input format are identical in both files. Excluded, with
reasons logged in docs/decisions.md: categorical facets (the reference uses placeholder codes), switch
facets (placeholder codes), SEs the reference fixes or approximates (PAT, need_space, pn3; D-025),
and the fam_inv weight (the reference omits the 9.9 modulator; D-026). Acquiescence is set to zero in
both, because the reference also corrects non-agreement items (D-023).
"""
import math
import os
import random
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import erosiq_v4_oracle as oracle  # noqa: E402
import golden  # noqa: E402

ref = oracle.ref
NAME = {"attach_pat": "attachment", "famInv": "fam_inv", "money_arr": "money_arrangement"}
SE_SKIP = {"attach_pat", "pursue_withdraw", "need_space", "pn3", "interests", "values_profile"}
WEIGHT_SKIP = {"famInv"}
FACET_SKIP = {"support", "children", "exclusivity", "living", "career", "roles", "household", "pets",
              "belief_identity", "upbringing", "disagree", "interests", "values_profile", "need_solution"}


class OracleMatchesReference(unittest.TestCase):
    def test_shared_facets_identical(self):
        cfg = oracle.load_config()
        ctx = oracle.Ctx(cfg)
        orig_acq_ref, orig_acq = ref.acquiescence, oracle.acquiescence
        ref.acquiescence = lambda ans: 0.0
        oracle.acquiescence = lambda cfg_, ans: 0.0
        compared = 0
        try:
            for seed in range(60):
                a, b = golden.make_pair(seed, cfg, random.Random(seed).choice([0.0, 0.5, 0.8]))
                A, B = oracle.profile(ctx, a), oracle.profile(ctx, b)
                mine = oracle.Direction(ctx, A, B).build()
                oracle.pn_rows(mine)
                by_name = {r["facet"]: r for r in mine.rows}
                RA, RB = ref.profile(a["answers"]), ref.profile(b["answers"])
                for dim, name, w, c, s, se in ref.fits(RA, RB, a["answers"], b["answers"]):
                    if name in FACET_SKIP:
                        continue
                    m = by_name.get(NAME.get(name, name))
                    self.assertIsNotNone(m, f"seed {seed}: oracle has no facet {name}")
                    self.assertAlmostEqual(m["s"], s, delta=1e-12, msg=f"seed {seed} {name} fit")
                    self.assertAlmostEqual(m["c"], c, delta=1e-12, msg=f"seed {seed} {name} coverage")
                    if name not in SE_SKIP:
                        self.assertAlmostEqual(m["se"], se, delta=1e-12, msg=f"seed {seed} {name} se")
                    if name not in WEIGHT_SKIP:
                        self.assertAlmostEqual(m["w"], w, delta=1e-12, msg=f"seed {seed} {name} weight")
                    compared += 1
        finally:
            ref.acquiescence, oracle.acquiescence = orig_acq_ref, orig_acq
        self.assertGreater(compared, 60 * 30)

    def test_rank_weights_match_doc_table(self):
        # Math v4 3.3 table, lambda 0.5, distinct ranks 1..7.
        w = ref.rank_weights([7, 6, 5, 4, 3, 2, 1], 0.5)
        for got, want in zip(w, [0.196, 0.179, 0.161, 0.143, 0.125, 0.107, 0.089]):
            self.assertAlmostEqual(got, want, delta=5e-4)

    def test_kernel_constants_match_spec(self):
        ctx = oracle.Ctx(oracle.load_config())
        self.assertAlmostEqual(ctx.tau(0), 0.375)
        self.assertAlmostEqual(ctx.tau(1), 0.125)
        self.assertAlmostEqual(ctx.thr(0.25), 0.45)
        self.assertAlmostEqual(ctx.thr(1), 0.75)

    def test_phi_matches_math_erfc(self):
        for z in [-9, -4.2, -1.5, -0.01, 0, 0.7, 2.9, 3.0, 3.1, 6]:
            self.assertAlmostEqual(oracle.phi(z), 0.5 * math.erfc(-z / math.sqrt(2)), delta=1e-15)


if __name__ == "__main__":
    unittest.main(verbosity=2)
