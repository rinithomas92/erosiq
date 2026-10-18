"""Synthetic pairs, calibration and golden vectors for the v4 engine.

    py -I tools/reference-engine/golden.py calibrate [N]   # random-pair percentiles (Math v4 5.3)
    py -I tools/reference-engine/golden.py vectors         # writes packages/engine/test/golden/vectors.json

Profiles are generated in the engine's normalised input format (see erosiq_v4_oracle.py). Deterministic:
every vector is reproducible from its seed.
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import erosiq_v4_oracle as oracle  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "packages", "engine", "test", "golden", "vectors.json")

GRID5 = [0.0, 0.25, 0.5, 0.75, 1.0]
LEVELS = {"5.1": [0.0, 1 / 3, 2 / 3, 1.0], "5.2": [0.0, 1 / 3, 2 / 3, 1.0], "10.3": [0.0, 0.5, 1.0]}
TARGETS = {"2.17": "2.16", "3.6": "3.5", "3.8": "3.7", "5.2": "5.1", "7.2": "7.1", "7.4": "7.3", "8.2": "8.1",
           "9.5": "9.4", "11.5": "11.2", "D7": "D6"}
CATEGORICAL = {
    "1.7": ["mostly-thinks-like-me", "shares-my-core-views-but-challenges-some-of-my-t", "often-brings-very-different-perspectives", "NSP"],
    "2.1": ["comfort-reassurance-quickly", "someone-to-listen-without-trying-to-fix-it", "practical-solutions", "space-first-then-conversation", "mostly-to-process-it-myself"],
    "2.2": ["offer-comfort-and-reassurance", "listen-without-trying-to-fix-it", "help-find-practical-solutions", "give-them-space-then-talk", "let-them-work-through-it-themselves"],
    "6.6": ["mine-to-take-priority", "theirs-to-take-priority", "whichever-situation-fits-better", "wed-decide-each-time"],
    "6.7": ["mostly-traditional", "based-on-each-persons-strengths-circumstances", "as-equally-divided-as-possible", "WILD"],
    "6.8": ["mostly-traditionally", "by-each-persons-strengths-circumstances", "as-equally-as-possible", "WILD"],
    "7.7": ["love-them-i-have-or-want-pets", "fine-with-them", "prefer-not", "cant-allergy-or-strong-preference"],
    "9.1": ["no", "no", "no", "yes-living-with-me", "yes-not-living-with-me", "PNS"],
    "9.2": ["definitely-yes", "probably-yes", "UNSURE", "probably-no", "definitely-no"],
    "9.3": ["no", "no", "no", "yes", "PNS"],
    "9.10": ["on-our-own", "near-my-or-their-family", "with-family-joint-household", "WILD"],
    "9.11": ["yes", "possibly", "no"],
    "10.1": ["exclusive", "exclusive", "exclusive-open-to-talking-about-it-later", "open-to-non-exclusivity", "UNSURE", "PNS"],
    "10.6": ["id-want-to", "open-to-it", "prefer-not", "not-an-option-for-me"],
    "11.6": ["religious", "spiritual-but-not-religious", "both-religious-and-spiritual", "neither", "unsure-or-questioning", "prefer-to-self-describe"],
    "11.7": ["hindu", "muslim", "christian", "sikh", "buddhist", "jain", "jewish", "parsi-zoroastrian", "other", "none", "PNS"],
    "11.10": ["within-my-tradition", "exposed-to-both-parents-traditions", "free-to-choose-for-themselves", "without-religion", "WILD"],
    "12.1": ["no", "no", "used-to-not-now", "occasionally", "regularly", "PNS"],
    "12.2": ["no", "no", "no", "occasionally", "regularly", "PNS"],
}
INTERESTS = ["books", "films-series", "music", "sport", "fitness", "travel", "food-cooking", "technology", "science",
             "current-affairs-politics", "art-design", "philosophy-spirituality", "gaming", "nature-outdoors", "business-money", "fashion"]
ROWS_61 = ["family", "career-achievement", "love-partnership", "freedom-independence", "financial-security", "personal-growth",
           "faith-spirituality", "adventure-experiences", "service-community", "stability"]
ROWS_D3 = ["playful-banter-and-humour", "debating-ideas-and-opinions", "deep-personal-conversations", "sharing-interests"]
NEEDS = ["calm", "reassure", "space", "direct", "account", "solution", "understood"]
INTENTIONS = ["long-term", "exploring", "together-want-clarity", "not-sure"]


def q(x, grid=GRID5):
    return min(grid, key=lambda g: abs(g - x))


class Latent:
    """A person's underlying dispositions. Partners are blended toward each other by alpha."""

    def __init__(self, rng, cfg, base=None, alpha=0.0):
        self.f = {}
        for name in cfg["facets"]:
            own = rng.betavariate(2.2, 2.2) if cfg["facets"][name]["prior"] == "pref" else rng.betavariate(4, 2)
            self.f[name] = own if base is None else alpha * base.f[name] + (1 - alpha) * own
        self.cat = {}
        for k, opts in CATEGORICAL.items():
            own = rng.choice(opts)
            self.cat[k] = base.cat[k] if base is not None and rng.random() < alpha else own
        self.rows = {r: rng.random() for r in ROWS_61 + ROWS_D3}
        if base is not None:
            for r in self.rows:
                self.rows[r] = alpha * base.rows[r] + (1 - alpha) * self.rows[r]
        own_i = rng.sample(INTERESTS, rng.randint(0, 6))
        self.interests = own_i if base is None else list(dict.fromkeys(
            [i for i in base.interests if rng.random() < alpha] + own_i))[: rng.randint(0, 7)]


def make_profile(rng, cfg, lat, acq_bias=0.0, careless=False, depth_p=0.6):
    ans = {}
    for name, spec in cfg["facets"].items():
        for item, key, kind in spec["items"]:
            if item in ans:
                continue
            if item.startswith("D") and rng.random() > depth_p:
                continue
            if kind == "A":
                base = lat.f[name] if key == "+" else 1 - lat.f[name]
                ans[item] = q(min(1, max(0, base + rng.gauss(0, 0.15) + acq_bias)))
            else:
                ans[item] = q(min(1, max(0, lat.f[name] + rng.gauss(0, 0.12))), LEVELS.get(item, GRID5))
    ans["11.9"] = q(rng.random())
    if rng.random() < 0.03:
        ans["4.10"] = "PNS"
    for t, self_item in TARGETS.items():
        if t.startswith("D") and self_item not in ans:
            continue
        if rng.random() < 0.12:
            ans[t] = "NSP"
        else:
            own = ans.get(self_item)
            own = own if oracle.num(own) else 0.5
            ans[t] = q(min(1, max(0, own + rng.gauss(0, 0.2))), LEVELS.get(t, GRID5))
    for item in ("4.11", "4.14", "6.2", "9.9", "11.8"):
        ans[item] = rng.choice(GRID5)
    for k, v in lat.cat.items():
        ans[k] = v
    # Skipped answers. Whether a branch was shown at all is decided by the config's branch rules (D-048):
    # the engine ignores an answer to a branch that is not shown, so these profiles exercise both paths.
    if rng.random() < 0.4:
        ans.pop("9.11", None)
    if rng.random() < 0.3:
        ans.pop("10.6", None)
    if rng.random() < 0.3:
        ans.pop("11.10", None)
    if rng.random() < 0.75:
        ans["10.3"] = rng.choice([0.0, 0.5, 1.0, "WILD"])
    ans["8.8"] = rng.choice(GRID5 + ["WILD"])
    ans["12.3"] = rng.choice(GRID5 + ["PNS"]) if rng.random() < 0.97 else "PNS"
    ans["1.8"] = list(lat.interests)
    for r in ROWS_61:
        ans[f"6.1.{r}"] = q(lat.rows[r] + rng.gauss(0, 0.1))
    ans["6.1.attention"] = 0.5 if rng.random() < 0.95 else rng.choice([0.0, 0.25, 0.75, 1.0])
    if rng.random() < depth_p:
        for r in ROWS_D3:
            ans[f"D3.{r}"] = q(lat.rows[r] + rng.gauss(0, 0.1))
    for r in NEEDS:
        ans[f"5.12.{r}"] = rng.choice(GRID5)
    for r in range(1, 15):
        ans[f"14.1.{r}"] = rng.choice(GRID5)
    ans["14.1.attention"] = 0.5 if rng.random() < 0.95 else rng.choice([0.0, 0.25, 0.75, 1.0])
    if careless:
        for item in cfg["agreementOrder"]:
            if item in ans:
                ans[item] = 0.75
    prof = dict(
        answers=ans,
        priorities={k: rng.choice(GRID5) for k in oracle.COMPONENTS},
        boundaries={},
        customQuestions=[],
        customAnswers={},
        medianResponseMs=rng.choice([1500, 2600, 4200, 6100, 8800]) if not careless else 1200,
    )
    for row in "abcdefghijklm":
        sev = rng.choices(["DOESNT_MATTER", "PREFER", "VERY_IMPORTANT", "NON_NEGOTIABLE"], [0.6, 0.2, 0.15, 0.05])[0]
        prof["boundaries"][row] = dict(severity=sev, confirmed=rng.random() < 0.8)
    return prof


def add_custom(rng, author, answerer, owner_tag):
    for k in range(rng.randint(0, 3)):
        qid = f"{owner_tag}-q{k}"
        fmt = rng.choice(["yes_no", "single_choice", "scale", "free_text"])
        qd = dict(id=qid, format=fmt, importance=rng.choice([0.25, 0.5, 0.75, 1.0]), isLimit=rng.random() < 0.2,
                  templateId=rng.choice([None, "tpl-smoking"]) , dimension=rng.choice(["VAL", "PSY", None]))
        if fmt == "yes_no":
            qd["acceptable"] = rng.choice(["yes", "no"])
            ans = rng.choice(["yes", "no", "UNSURE"])
        elif fmt == "single_choice":
            qd["acceptable"] = {"opt-a": "ideal", "opt-b": "acceptable", "opt-c": "not"}
            ans = rng.choice(["opt-a", "opt-b", "opt-c"])
        elif fmt == "scale":
            qd["acceptable"] = dict(direction=rng.choice(["at_least", "about", "at_most"]), level=rng.choice(GRID5))
            ans = rng.choice(GRID5)
        else:
            ans = "free text is never scored"
        author["customQuestions"].append(qd)
        if rng.random() < 0.9:
            answerer["customAnswers"][qid] = ans


def make_pair(seed, cfg, alpha):
    rng = random.Random(seed)
    la = Latent(rng, cfg)
    lb = Latent(rng, cfg, base=la, alpha=alpha)
    a = make_profile(rng, cfg, la, acq_bias=0.25 if rng.random() < 0.05 else 0.0)
    b = make_profile(rng, cfg, lb, acq_bias=0.25 if rng.random() < 0.05 else 0.0)
    add_custom(rng, a, b, "a")
    add_custom(rng, b, a, "b")
    # Profile intention (scoring 4.1.0) from its own stream, so every earlier draw is unchanged.
    irng = random.Random(seed * 31 + 7)
    a["intention"] = irng.choices(INTENTIONS + [None], [0.45, 0.2, 0.2, 0.1, 0.05])[0]
    b["intention"] = a["intention"] if irng.random() < alpha else irng.choices(INTENTIONS + [None], [0.45, 0.2, 0.2, 0.1, 0.05])[0]
    return a, b


def edge_cases(cfg):
    rng = random.Random(4242)
    cases = []
    la = Latent(rng, cfg)
    base_a = make_profile(rng, cfg, la)
    base_b = make_profile(rng, cfg, Latent(rng, cfg, base=la, alpha=0.6))
    for p in (base_a, base_b):  # a clean slate: each edge case sets only the boundaries it tests
        p["boundaries"] = {row: dict(severity="DOESNT_MATTER", confirmed=False) for row in "abcdefghijklm"}
        p["customQuestions"], p["customAnswers"] = [], {}
        p["intention"] = "long-term"

    def clone(p):
        return json.loads(json.dumps(p))

    # Worked-example shape: A pursues, B withdraws and needs space (Essential); A's children non-negotiable.
    a, b = clone(base_a), clone(base_b)
    for i, v in (("5.3", 1.0), ("5.4", 0.0), ("5.5", 0.0), ("5.6", 1.0)):
        a["answers"][i] = v
    for i, v in (("5.3", 0.25), ("5.4", 0.75), ("5.5", 1.0), ("5.6", 0.0)):
        b["answers"][i] = v
    b["answers"]["5.12.space"] = 1.0
    a["answers"]["9.2"], b["answers"]["9.2"] = "definitely-yes", "probably-yes"
    a["boundaries"]["d"] = dict(severity="NON_NEGOTIABLE", confirmed=True)
    cases.append(("worked-example-shape", a, b))

    # Hard conflict: A's firm non-negotiable on smoking, B smokes regularly.
    a, b = clone(base_a), clone(base_b)
    a["boundaries"]["a"] = dict(severity="NON_NEGOTIABLE", confirmed=True)
    b["answers"]["12.1"] = "regularly"
    cases.append(("hard-conflict-smoking", a, b))

    # Unconfirmed non-negotiable ("Review them first") acts as Very important: soft consideration, no cap.
    a, b = clone(a), clone(b)
    a["boundaries"]["a"] = dict(severity="NON_NEGOTIABLE", confirmed=False)
    cases.append(("unconfirmed-non-negotiable", a, b))

    # Everything "No strong preference".
    a, b = clone(base_a), clone(base_b)
    for p in (a, b):
        for t in list(TARGETS) + ["1.7"]:
            p["answers"][t] = "NSP"
    cases.append(("all-no-strong-preference", a, b))

    # Acquiescent, careless, fast responder.
    a = make_profile(random.Random(7), cfg, la, acq_bias=0.4, careless=True)
    a["boundaries"] = clone(base_a["boundaries"])
    cases.append(("acquiescent-careless", a, clone(base_b)))

    # Two failed attention checks: Poor quality.
    a = clone(base_a)
    a["answers"]["6.1.attention"] = 1.0
    a["answers"]["14.1.attention"] = 0.0
    cases.append(("poor-quality", a, clone(base_b)))

    # Missing branches and thin answers: dimensions fall below the coverage floor.
    a, b = clone(base_a), clone(base_b)
    for p in (a, b):
        for k in list(p["answers"]):
            if k in ("9.11", "10.3", "10.6", "11.10") or k.startswith("D") or (k.startswith("11.") and k != "11.9"):
                p["answers"].pop(k)
    for k in ("2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "3.1", "3.2", "3.3", "3.4"):
        b["answers"].pop(k, None)
    cases.append(("missing-branches-thin", a, b))

    # D-048: child-free pair, so 11.10 is not shown and Upbringing is ineligible (the stale 11.10 answers are
    # ignored); A has no fixed timeline and is exploring, so 10.6 is not shown either.
    a, b = clone(base_a), clone(base_b)
    for p in (a, b):
        p["answers"]["9.1"], p["answers"]["9.2"] = "no", "definitely-no"
        p["answers"]["11.10"] = "without-religion"
    a["answers"]["10.3"], a["intention"] = "WILD", "exploring"
    cases.append(("branch-not-shown", a, b))

    # Same pair but both want children and skipped 11.10: shown but skipped stays missing.
    a, b = clone(base_a), clone(base_b)
    for p in (a, b):
        p["answers"]["9.1"], p["answers"]["9.2"] = "no", "probably-yes"
        p["answers"].pop("11.10", None)
    cases.append(("branch-shown-skipped", a, b))

    # D-049: row g. Intention fit 0.5 raises Discuss even when timelines agree; never a confirmed mismatch.
    a, b = clone(base_a), clone(base_b)
    a["intention"], b["intention"] = "long-term", "exploring"
    a["answers"]["10.3"] = b["answers"]["10.3"] = 0.5
    a["boundaries"]["g"] = dict(severity="NON_NEGOTIABLE", confirmed=True)
    b["boundaries"]["g"] = dict(severity="VERY_IMPORTANT", confirmed=False)
    cases.append(("intention-discuss", a, b))

    # Identical twins.
    cases.append(("identical", clone(base_a), clone(base_a)))

    # Custom questions incl. a reviewed-template limit that is not met.
    a, b = clone(base_a), clone(base_b)
    a["customQuestions"] = [
        dict(id="t1", format="yes_no", importance=1.0, acceptable="yes", isLimit=True, templateId="tpl-pets", dimension="VAL"),
        dict(id="t2", format="scale", importance=0.75, acceptable=dict(direction="at_least", level=0.75), isLimit=False, templateId=None, dimension=None),
        dict(id="t3", format="single_choice", importance=0.5, acceptable={"x": "ideal", "y": "acceptable"}, isLimit=True, templateId=None, dimension="PSY"),
    ]
    b["customAnswers"] = {"t1": "no", "t2": 0.5, "t3": "y"}
    cases.append(("custom-template-limit", a, b))

    # Nothing answered but priorities: no pair result.
    empty = dict(answers={}, intention=None, priorities={k: 0.5 for k in oracle.COMPONENTS}, boundaries={}, customQuestions=[], customAnswers={}, medianResponseMs=None)
    cases.append(("empty", empty, clone(empty)))
    return cases


def strip(o):
    """Drop item-id audit lists from expected output (not part of numeric parity)."""
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if k != "items"}
    if isinstance(o, list):
        return [strip(v) for v in o]
    return o


def calibrate(n):
    cfg = oracle.load_config()
    I, dims = [], {d: [] for d in oracle.DIMS}
    for s in range(n):
        a, b = make_pair(10_000 + s, cfg, 0.0)
        r = oracle.analyse(a, b, cfg)
        if r["pair"]:
            I.append(r["pair"]["I"])
        for d in oracle.DIMS:
            if r["dimensions"][d]["D"] is not None:
                dims[d].append(r["dimensions"][d]["D"])

    def pct(xs, p):
        xs = sorted(xs)
        k = (len(xs) - 1) * p
        f = math.floor(k)
        c = min(f + 1, len(xs) - 1)
        return xs[f] + (xs[c] - xs[f]) * (k - f)

    print(f"random pairs: {n}")
    print(f"I    p25={pct(I, .25):.3f} p75={pct(I, .75):.3f} median={pct(I, .5):.3f}  (doc simulated cut-points 0.786, 0.829)")
    for d in oracle.DIMS:
        print(f"{d:4} p25={pct(dims[d], .25):.3f} p75={pct(dims[d], .75):.3f} median={pct(dims[d], .5):.3f} n={len(dims[d])}")
    hi = []
    for s in range(n // 3):
        a, b = make_pair(50_000 + s, cfg, 0.8)
        r = oracle.analyse(a, b, cfg)
        if r["pair"]:
            hi.append(r["pair"]["I"])
    sd = lambda xs: math.sqrt(sum((x - sum(xs) / len(xs)) ** 2 for x in xs) / (len(xs) - 1))
    print(f"random I sd={sd(I):.4f}; highly aligned (alpha .8) median I={pct(hi, .5):.3f}; separation={(pct(hi, .5) - pct(I, .5)) / sd(I):.2f} SD")


def vectors():
    cfg = oracle.load_config()
    out = []
    levels = [0.0] * 80 + [0.5] * 60 + [0.8] * 60
    for k, alpha in enumerate(levels):
        a, b = make_pair(1000 + k, cfg, alpha)
        out.append(dict(name=f"synthetic-{k:03d}-alpha{alpha}", a=a, b=b, expected=strip(oracle.analyse(a, b, cfg))))
    for name, a, b in edge_cases(cfg):
        out.append(dict(name=name, a=a, b=b, expected=strip(oracle.analyse(a, b, cfg))))
    # Reference worked example of the normal CDF for the TS erfc port.
    zs = [-8, -5, -3.5, -2.2, -1, -0.3, 0, 0.4, 1.28, 2.5, 3.0, 4.7, 9]
    doc = dict(scoringVersion=cfg["version"], generator="tools/reference-engine/golden.py", vectors=out,
               phi=[[z, oracle.phi(z), 0.5 * math.erfc(-z / math.sqrt(2))] for z in zs])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, separators=(",", ":"), sort_keys=True)
        f.write("\n")
    print(f"wrote {len(out)} vectors to {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) // 1024} KB)")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "vectors"
    if cmd == "calibrate":
        calibrate(int(sys.argv[2]) if len(sys.argv) > 2 else 3000)
    else:
        vectors()
