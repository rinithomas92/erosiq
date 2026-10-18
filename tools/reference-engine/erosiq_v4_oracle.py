"""ErosIQ v4 oracle: a full implementation of ErosIQ_Mathematical_Architecture_v4.md, used as the test
oracle for packages/engine (golden vectors, 1e-9 parity).

It extends the supplied reference engine (ErosIQ_reference_engine.py, loaded unmodified for its psi and
rank_weights primitives) with everything that file leaves out: coverage floors, the constraint layer,
severity routing, custom questions, the guardrail, band display, balance, confidence and quality grades,
and kappa = 1.25. Every parameter comes from the live scoring file (LIVE_SCORING_FILE in packages/content/scoring/). Judgement calls the
spec leaves open are marked "D-0xx" and listed in docs/decisions.md for product-owner review.

Input profiles are *normalised*: ordered answers are numbers in [0, 1] (agreement raw, unreversed;
orientation already applied), categorical answers are option codes, special codes are the strings
NSP / WILD / UNSURE / PNS, multi-select answers are lists, and matrix rows are keyed "<item>.<row>".
A profile may carry "intention" (the profile's relationship intention code, used by branch rules and row g).
Pure standard library; no I/O except load_config.
"""
import importlib.util
import json
import math
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("erosiq_reference_engine", os.path.join(_HERE, "ErosIQ_reference_engine.py"))
ref = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ref)

DIMS = ["INT", "PSY", "AFF", "VAL", "CON", "SPI"]
COMPONENTS = DIMS + ["PN"]  # 15.1 row order
SPECIAL = ("NSP", "WILD", "UNSURE", "PNS")
STATE_RANK = {"CLEAR": 0, "DISCUSS": 1, "SOFT": 2, "HARD": 3}
SOLUTIONS_SUPPLY = "help-find-practical-solutions"
LIVE_SCORING_FILE = "v4.1.0.json"


def load_config(path=None):
    path = path or os.path.join(_HERE, "..", "..", "packages", "content", "scoring", LIVE_SCORING_FILE)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def clip(x, lo=0.0, hi=1.0):
    return lo if x < lo else hi if x > hi else x


def psi(d, t, dl):
    return ref.psi(d, t, dl)


def mean(xs):
    return sum(xs) / len(xs)


# ---------------------------------------------------------------- normal CDF (shared algorithm with TS)
def erfc(x):
    """Complementary error function: series for |x| < 3, Lentz continued fraction beyond (D-039)."""
    if x < 0:
        return 2.0 - erfc(-x)
    if x < 3.0:
        # erf(x) = 2/sqrt(pi) * exp(-x^2) * sum_{n>=0} 2^n x^(2n+1) / (1*3*...*(2n+1))
        term = x
        total = x
        n = 0
        while abs(term) > 1e-17 * abs(total):
            n += 1
            term *= 2.0 * x * x / (2 * n + 1)
            total += term
        return 1.0 - 2.0 / math.sqrt(math.pi) * math.exp(-x * x) * total
    # erfc(x) = exp(-x^2)/sqrt(pi) * 1/(x + 1/2/(x + 1/(x + 3/2/(x + ...)))), modified Lentz
    tiny = 1e-300
    f = x
    c = x
    d = 0.0
    for k in range(1, 200):
        a = k / 2.0
        d = x + a * d
        d = tiny if d == 0 else d
        c = x + a / c
        c = tiny if c == 0 else c
        d = 1.0 / d
        delta = c * d
        f *= delta
        if abs(delta - 1.0) < 1e-16:
            break
    return math.exp(-x * x) / (math.sqrt(math.pi) * f)


def phi(z):
    return 0.5 * erfc(-z / math.sqrt(2.0))


# ---------------------------------------------------------------- Layer 1: measurement
class Ctx:
    def __init__(self, cfg):
        self.cfg = cfg
        m, o = cfg["measurement"], cfg["operators"]
        self.m, self.o, self.ag = m, o, cfg["aggregation"]

    def tau(self, i):
        return self.o["tauMax"] - self.o["tauSlope"] * i

    def thr(self, i):
        return self.o["thrBase"] + self.o["thrSlope"] * i

    def mod(self, i):
        return self.ag["modulatorBase"] + i


def acquiescence(cfg, ans):
    """Math v4 1.1: mean over facets keyed both ways of (mean raw + items, mean raw R items)/2 - 0.5."""
    vals = []
    for spec in cfg["facets"].values():
        pos = [ans[i] for i, k, kind in spec["items"] if kind == "A" and k == "+" and num(ans.get(i))]
        rev = [ans[i] for i, k, kind in spec["items"] if kind == "A" and k == "R" and num(ans.get(i))]
        if pos and rev:
            vals.append(0.5 * (mean(pos) + mean(rev)) - 0.5)
    return mean(vals) if vals else 0.0


def estimate(ctx, ans, name, acq):
    spec = ctx.cfg["facets"][name]
    xs, used = [], []
    for item, key, kind in spec["items"]:
        v = ans.get(item)
        if not num(v):
            continue
        if kind == "A":
            v = clip(v - acq)
        xs.append(1.0 - v if key == "R" else v)
        used.append(item)
    n = len(xs)
    if n == 0:
        return None
    rb = ctx.m["rBar"]
    rho = ctx.m["rhoAnchored"] if spec.get("anchored") else n * rb / (1 + (n - 1) * rb)
    mu = ctx.m["muCapacity"] if spec["prior"] == "cap" else ctx.m["muPreference"]
    n_core = len([i for i, _, _ in spec["items"] if not i.startswith("D")]) or 1
    return dict(x=rho * mean(xs) + (1 - rho) * mu, se=ctx.m["sigmaT"] * math.sqrt(1 - rho), c=min(1.0, n / n_core), rho=rho, items=used)


def quality(ctx, prof, acq):
    cfg, ans = ctx.cfg, prof["answers"]
    failures = sum(1 for k, want in cfg["attentionChecks"].items() if num(ans.get(k)) and abs(ans[k] - want) > 1e-9)
    run, best, prev = 0, 0, None
    for item in cfg["agreementOrder"]:
        v = ans.get(item)
        if not num(v):
            continue
        run = run + 1 if prev is not None and abs(v - prev) < 1e-12 else 1
        prev = v
        best = max(best, run)
    long_string = best >= ctx.m["longStringRun"]
    med = prof.get("medianResponseMs")
    fast = num(med) and med < ctx.m["fastMedianMs"]
    if failures >= 2 or (long_string and fast):
        grade = "Poor"
    elif failures == 1 or abs(acq) > ctx.m["acqFlag"] or long_string:
        grade = "Caution"
    else:
        grade = "Good"
    return dict(grade=grade, acq=acq, attentionFailures=failures, longestRun=best, longString=long_string, fast=bool(fast))


def branch_shown(rule, ans, intention):
    """Scoring 4.1.0 branch rules (config "branches"; D-048). A leaf is true only when the value is present
    and listed, so showWhen hides on unknown and hideWhen shows on unknown."""
    def cond(c):
        if "all" in c:
            return all(cond(x) for x in c["all"])
        if "any" in c:
            return any(cond(x) for x in c["any"])
        v = intention if c.get("profile") == "intention" else ans.get(c["item"])
        return isinstance(v, str) and v in c["in"]
    if rule.get("always"):
        return True
    if "showWhen" in rule:
        return cond(rule["showWhen"])
    if "hideWhen" in rule:
        return not cond(rule["hideWhen"])
    raise ValueError(rule)


def hidden_items(cfg, prof):
    ans = prof["answers"]
    rules = {k: v for k, v in (cfg.get("branches") or {}).items() if not k.startswith("$")}
    return {item for item, rule in rules.items() if not branch_shown(rule, ans, prof.get("intention"))}


def profile(ctx, prof):
    # D-048: an answer to a branch that is not shown (e.g. left over from before the trigger changed) is ignored.
    hidden = hidden_items(ctx.cfg, prof)
    ans = {k: v for k, v in prof["answers"].items() if k not in hidden}
    acq = acquiescence(ctx.cfg, ans)
    est = {k: estimate(ctx, ans, k, acq) for k in ctx.cfg["facets"]}
    return dict(raw=prof, ans=ans, acq=acq, est=est, quality=quality(ctx, prof, acq), hidden=hidden)


# ---------------------------------------------------------------- Layer 2 helpers
def fd(f, xs, ses):
    """Finite-difference SE over one SE of each estimated input, one input at a time (Math v4: Uncertainty)."""
    tot = 0.0
    for k in range(len(xs)):
        if not ses[k]:
            continue
        up = list(xs)
        dn = list(xs)
        up[k] += ses[k]
        dn[k] -= ses[k]
        d = (f(*up) - f(*dn)) / 2.0
        tot += d * d
    return math.sqrt(tot)


def cat_fit(cfg, mname, a, b):
    """CAT-S lookup. WILD fits anything; UNSURE is the negotiable column. None = not scorable."""
    if a is None or b is None or a == "PNS" or b == "PNS":
        return None
    if a == "WILD" or b == "WILD":
        return 1.0
    mx = cfg["matrices"][mname]
    codes = mx["codes"]
    if a == "UNSURE" or b == "UNSURE":
        if "UNSURE" not in codes:
            return 0.5
    if a not in codes or b not in codes:
        return None
    return float(mx["m"][codes.index(a)][codes.index(b)])


class Direction:
    """Builds the facet records of one direction (owner A evaluates partner B)."""

    def __init__(self, ctx, A, B):
        self.ctx, self.A, self.B = ctx, A, B
        self.cfg, self.o = ctx.cfg, ctx.o
        self.aa, self.ba = A["ans"], B["ans"]
        self.ea, self.eb = A["est"], B["est"]
        # D-048: a branch not shown to either person makes its facet ineligible for the pair (not missing).
        self.hidden = A.get("hidden", set()) | B.get("hidden", set())
        self.rows = []

    # A record per eligible facet. s None = eligible but not scorable (missing), which lowers coverage.
    def add(self, dim, facet, base, s, c, se, rho, items, mod_item=None, cat=0, unsure=0):
        w = self.ctx.ag["baseWeights"][base] if isinstance(base, str) else float(base)
        mi = self.aa.get(mod_item) if mod_item else None
        if num(mi):
            w *= self.ctx.mod(mi)
        self.rows.append(dict(dim=dim, facet=facet, w=w, c=c if s is not None else 0.0, s=s, se=se if s is not None else 0.0,
                              rho=rho if s is not None else None, items=items, cat=cat, unsure=unsure))

    def imp(self, item):
        v = self.aa.get(item)
        return v if num(v) else self.o["defaultImportance"]

    # --- operator wrappers -------------------------------------------------------------------------
    def ful_ns(self, dim, facet, base, need, supply):
        a, x = self.ea[need], self.eb[supply]
        if not (a and x):
            return self.add(dim, facet, base, None, 0, 0, None, [])
        f = lambda av, xv: psi(max(0.0, av - xv), self.o["nsTau"], self.o["deltaM"])
        self.add(dim, facet, base, f(a["x"], x["x"]), min(a["c"], x["c"]), fd(f, [a["x"], x["x"]], [a["se"], x["se"]]),
                 min(a["rho"], x["rho"]), a["items"] + x["items"])

    def lev(self, dim, facet, base, name, mod_item=None):
        x = self.eb[name]
        if not x:
            return self.add(dim, facet, base, None, 0, 0, None, [], mod_item)
        self.add(dim, facet, base, x["x"], x["c"], x["se"], x["rho"], x["items"], mod_item)

    def ful_t(self, dim, facet, base, target_item, supply, imp=None, ceiling=False, mod_item=None):
        t = self.aa.get(target_item)
        if t == "NSP":
            return  # A does not evaluate B on this facet: not eligible
        x = self.eb[supply]
        if not num(t) or not x:
            return self.add(dim, facet, base, None, 0, 0, None, [], mod_item)
        tau = self.ctx.tau(self.o["defaultImportance"] if imp is None else imp)
        if ceiling:
            f = lambda xv: psi(max(0.0, xv - t), tau, self.o["delta"])
        else:
            f = lambda xv: psi(abs(xv - t), tau, self.o["delta"])
        self.add(dim, facet, base, f(x["x"]), x["c"], fd(f, [x["x"]], [x["se"]]), x["rho"], [target_item] + x["items"], mod_item)

    def sim_w(self, dim, facet, base, name, tau=None, mod_item=None):
        a, x = self.ea[name], self.eb[name]
        if not (a and x):
            return self.add(dim, facet, base, None, 0, 0, None, [], mod_item)
        t = self.ctx.tau(self.o["defaultImportance"]) if tau is None else tau
        f = lambda av, xv: psi(abs(av - xv), t, self.o["delta"])
        self.add(dim, facet, base, f(a["x"], x["x"]), min(a["c"], x["c"]), fd(f, [a["x"], x["x"]], [a["se"], x["se"]]),
                 min(a["rho"], x["rho"]), a["items"] + x["items"], mod_item)

    def pat(self, dim, facet, base, p_name, w_name):
        ins = [self.ea[p_name], self.ea[w_name], self.eb[p_name], self.eb[w_name]]
        if not all(ins):
            return self.add(dim, facet, base, None, 0, 0, None, [])
        e = self.o["patElevation"]
        g = lambda v: max(0.0, (v - e) / (1 - e))
        f = lambda pa, wa, pb, wb: clip(1 - (g(pa) * g(wb) + g(pb) * g(wa)))
        xs = [i["x"] for i in ins]
        self.add(dim, facet, base, f(*xs), min(i["c"] for i in ins), fd(f, xs, [i["se"] for i in ins]),
                 min(i["rho"] for i in ins), sum((i["items"] for i in ins), []))

    def disc_a(self, w, e, tau):
        if e < w:
            return psi(w - e, tau, self.o["discDeltaMinus"])
        return psi(e - w, tau, self.o["discDeltaPlus"])

    def cat(self, dim, facet, base, mname, item, a=None, b=None):
        a = self.aa.get(item) if a is None else a
        b = self.ba.get(item) if b is None else b
        s = cat_fit(self.cfg, mname, a, b)
        uns = int(a == "UNSURE") + int(b == "UNSURE")
        self.add(dim, facet, base, s, 1.0, 0.0, 1.0, [item], cat=2 if s is not None else 0, unsure=uns if s is not None else 0)

    def sim_o(self, dim, facet, base, item):
        a, b = self.aa.get(item), self.ba.get(item)
        if "WILD" in (a, b) and a is not None and b is not None:
            return self.add(dim, facet, base, 1.0, 1.0, 0.0, 1.0, [item])
        if not (num(a) and num(b)):
            return self.add(dim, facet, base, None, 0, 0, None, [])
        self.add(dim, facet, base, psi(abs(a - b), self.o["simOTau"], self.o["delta"]), 1.0, 0.0, 1.0, [item])

    def sim_p(self, dim, facet, base, item, keys, tau, mod_item=None):
        """Centrality-weighted profile distance (Math v4 2.3). Profile SE from its row reliability (D-024)."""
        pairs = [(self.aa.get(f"{item}.{k}"), self.ba.get(f"{item}.{k}")) for k in keys]
        both = [(a, b) for a, b in pairs if num(a) and num(b)]
        if not both:
            return self.add(dim, facet, base, None, 0, 0, None, [], mod_item)
        na = len([1 for a, _ in pairs if num(a)])
        nb = len([1 for _, b in pairs if num(b)])
        rb = self.ctx.m["profileRowRBar"]
        rho = lambda n: n * rb / (1 + (n - 1) * rb)
        se_a = self.ctx.m["sigmaT"] * math.sqrt(1 - rho(na))
        se_b = self.ctx.m["sigmaT"] * math.sqrt(1 - rho(nb))
        floor = self.o["simPOmegaFloor"]

        def f(da, db):
            num_, den = 0.0, 0.0
            for a, b in both:
                a2, b2 = a + da, b + db
                w = max(a2, b2) + floor
                num_ += w * max(0.0, abs(a2 - b2) - tau)
                den += w * (1 - tau)
            return 1 - num_ / den

        s = f(0.0, 0.0)
        self.add(dim, facet, base, s, len(both) / len(keys), fd(f, [0.0, 0.0], [se_a, se_b]), min(rho(na), rho(nb)), [item], mod_item)

    # --- the facet map (Math v4 "Facet map") ---------------------------------------------------------
    def build(self):
        aa, ba, ea, eb, o = self.aa, self.ba, self.ea, self.eb, self.o
        # INT
        self.ful_ns("INT", "depth", "core", "depth", "depth")
        self.ful_ns("INT", "curiosity", "core", "curiosity", "curiosity")
        sw = aa.get("1.7")
        if sw in o["switchTau"]:
            self.sim_w("INT", "disagree", "sec", "disagree", tau=o["switchTau"][sw])
            self.sim_p("INT", "conv_modes", "low", "D3",
                       ["playful-banter-and-humour", "debating-ideas-and-opinions", "deep-personal-conversations", "sharing-interests"],
                       o["switchTau"][sw])
        sa, sb = aa.get("1.8"), ba.get("1.8")
        if isinstance(sa, list) and isinstance(sb, list):
            if len(sa) >= o["jacMinPicks"] and len(sb) >= o["jacMinPicks"]:
                j = len(set(sa) & set(sb)) / len(set(sa) | set(sb))
                self.add("INT", "interests", "low", min(1.0, j / o["jacSaturation"]), 1.0, 0.0, 1.0, ["1.8"])
        else:
            self.add("INT", "interests", "low", None, 0, 0, None, [])
        # PSY
        sup = self.cfg["matrices"]["support"]
        na_, sb_ = aa.get("2.1"), ba.get("2.2")
        if na_ in sup["rows"] and sb_ in sup["cols"]:
            self.add("PSY", "support", "core", float(sup["m"][sup["rows"].index(na_)][sup["cols"].index(sb_)]), 1.0, 0.0, 1.0, ["2.1", "2.2"], cat=2)
        else:
            self.add("PSY", "support", "core", None, 0, 0, None, [])
        self.lev("PSY", "openness", "core", "openness")
        self.lev("PSY", "responsive", "core", "responsive")
        self.lev("PSY", "opencomm", "core", "opencomm")
        self.ful_t("PSY", "closeness", "core", "2.17", "closeness")
        self.ful_ns("PSY", "reassurance", "sec", "reass_need", "reass_supply")
        self.ful_t("PSY", "contact", "sec", "3.6", "contact")
        self.ful_t("PSY", "tone", "sec", "3.8", "tone")
        self.ful_t("PSY", "comm_mode", "low", "D7", "commode")
        self.pat("PSY", "attachment", "low", "reass_need", "avoid")
        # AFF
        w_, e_ = ea["aff_want"], eb["aff_give"]
        if w_ and e_:
            f = lambda wv, ev: self.disc_a(wv, ev, o["discTau"])
            self.add("AFF", "affection", "core", f(w_["x"], e_["x"]), min(w_["c"], e_["c"]), fd(f, [w_["x"], e_["x"]], [w_["se"], e_["se"]]),
                     min(w_["rho"], e_["rho"]), w_["items"] + e_["items"])
        else:
            self.add("AFF", "affection", "core", None, 0, 0, None, [])
        if "PNS" not in (aa.get("4.10"), ba.get("4.10")):
            fa, fb = ea["int_freq"], eb["int_freq"]
            if fa and fb:
                tau = self.ctx.tau(self.imp("4.11"))
                f = lambda av, bv: self.disc_a(av, bv, tau)
                self.add("AFF", "int_freq", "core", f(fa["x"], fb["x"]), min(fa["c"], fb["c"]), fd(f, [fa["x"], fb["x"]], [fa["se"], fb["se"]]),
                         min(fa["rho"], fb["rho"]), ["4.10"], mod_item="4.11")
            else:
                self.add("AFF", "int_freq", "core", None, 0, 0, None, [], mod_item="4.11")
        self.cat("AFF", "exclusivity", "core", "exclusivity", "10.1")
        self.lev("AFF", "int_comm", "sec", "int_comm", mod_item="4.14")
        self.sim_w("AFF", "pacing", "low", "pacing")
        self.sim_w("AFF", "friend_norms", "low", "friend_norms")
        # CON
        self.pat("CON", "pursue_withdraw", "core", "pursue", "withdraw")
        self.lev("CON", "repair", "core", "repair")
        self.lev("CON", "nonattack", "core", "nonattack")
        self.ful_t("CON", "timing", "sec", "5.2", "timing")
        route = {"calm": "nonattack", "reassure": "reass_supply", "space": "pursue", "direct": "opencomm",
                 "account": "repair", "understood": "responsive"}
        for row in ["calm", "reassure", "space", "direct", "account", "solution", "understood"]:
            i = aa.get(f"5.12.{row}")
            if not num(i) or i <= 0:
                continue
            w = self.ctx.ag["conflictNeedWeight"] * i
            t = self.ctx.thr(i)
            if row == "solution":
                sup_b = ba.get("2.2")
                if sup_b is None:
                    self.add("CON", "need_solution", w, None, 0, 0, None, [])
                else:
                    sf = o["solutionNeedFit"]
                    self.add("CON", "need_solution", w, float(sf["match"] if sup_b == SOLUTIONS_SUPPLY else sf["otherwise"]), 1.0, 0.0, 1.0, ["5.12", "2.2"])
                continue
            x = eb[route[row]]
            if not x:
                self.add("CON", f"need_{row}", w, None, 0, 0, None, [])
                continue
            if row == "space":
                f = lambda pv, t=t: psi(max(0.0, t - (1 - pv)), 0.0, o["deltaM"])
            else:
                f = lambda xv, t=t: psi(max(0.0, t - xv), 0.0, o["deltaM"])
            self.add("CON", f"need_{row}", w, f(x["x"]), x["c"], fd(f, [x["x"]], [x["se"]]), x["rho"], ["5.12"] + x["items"])
        # VAL
        self.cat("VAL", "children", "core", "children", "9.2")
        tau_v = self.ctx.tau(self.imp("6.2"))
        self.sim_p("VAL", "values_profile", "core", "6.1",
                   ["family", "career-achievement", "love-partnership", "freedom-independence", "financial-security",
                    "personal-growth", "faith-spirituality", "adventure-experiences", "service-community", "stability"],
                   tau_v, mod_item="6.2")
        self.lev("VAL", "money_handling", "core", "money_handling")
        self.cat("VAL", "living", "sec", "living", "9.10")
        if "10.6" not in self.hidden:
            self.cat("VAL", "cohabiting", "sec", "cohabiting", "10.6")
        self.cat("VAL", "career", "sec", "career", "6.6")
        fits, uns = [], 0
        for mname, item in (("roles", "6.7"), ("household", "6.8")):
            s = cat_fit(self.cfg, mname, aa.get(item), ba.get(item))
            if s is not None:
                fits.append(s)
        self.add("VAL", "roles", "sec", mean(fits) if fits else None, 1.0, 0.0, 1.0, ["6.7", "6.8"], cat=2 * len(fits), unsure=uns)
        self.sim_w("VAL", "workfam", "sec", "workfam")
        self.sim_w("VAL", "joint", "sec", "joint")
        self.sim_w("VAL", "autonomy", "sec", "autonomy", tau=self.ctx.tau(self.imp("9.9")), mod_item="9.9")
        self.ful_t("VAL", "social", "sec", "7.2", "social")
        self.ful_t("VAL", "structure", "sec", "7.4", "structure")
        self.ful_t("VAL", "fam_inv", "sec", "9.5", "fam_inv", imp=self.imp("9.9"), ceiling=True, mod_item="9.9")
        self.sim_o("VAL", "timeline", "sec", "10.3")
        self.sim_o("VAL", "money_arrangement", "sec", "8.8")
        self.ful_t("VAL", "money_style", "low", "8.2", "money_style")
        self.cat("VAL", "pets", "low", "pets", "7.7")
        # SPI
        ra, rb = ea["religiosity"], eb["religiosity"]
        if ra and rb:
            comfort = aa.get("11.9")
            comfort = comfort if num(comfort) else 0.5
            tau = clip(self.ctx.tau(self.imp("11.8")) * (0.5 + comfort), o["religTauMin"], o["religTauMax"])
            f = lambda av, bv: psi(abs(av - bv), tau, o["delta"])
            self.add("SPI", "religiosity", "core", f(ra["x"], rb["x"]), min(ra["c"], rb["c"]), fd(f, [ra["x"], rb["x"]], [ra["se"], rb["se"]]),
                     min(ra["rho"], rb["rho"]), ra["items"] + rb["items"], mod_item="11.8")
        else:
            self.add("SPI", "religiosity", "core", None, 0, 0, None, [], mod_item="11.8")
        self.ful_t("SPI", "partner_practice", "core", "11.5", "practice")
        if num(aa.get("11.8")) and aa["11.8"] >= o["beliefIdentityMinImportance"]:
            self.cat("SPI", "belief_identity", "sec", "beliefIdentity", "11.6")
        ua, ub = aa.get("11.10"), ba.get("11.10")
        up = self.cfg["matrices"]["upbringing"]
        if "11.10" in self.hidden:
            pass
        elif ua == "within-my-tradition" and ub == "within-my-tradition" and up.get("withinWithinRequiresSameTradition"):
            ta, tb = aa.get("11.7"), ba.get("11.7")
            same = ta == tb and ta not in (None, "other", "none", "PNS")
            self.add("SPI", "upbringing", "sec", 1.0 if same else 0.0, 1.0, 0.0, 1.0, ["11.10", "11.7"], cat=2)
        else:
            self.cat("SPI", "upbringing", "sec", "upbringing", "11.10")
        return self


# ---------------------------------------------------------------- Partner Needs, custom criteria, constraints
PN_ROUTE = {1: "openness", 2: "aff_give", 4: "honesty", 5: "ambition", 6: "finresp", 7: "famorient", 8: "curiosity",
            9: "depth", 10: "adventure", 11: "nonattack", 12: "responsive", 13: "respect", 14: "active"}


def pn_rows(d):
    """14.1 rows: FUL-M, threshold t(i), weight nu = i; 'Not important' rows are inactive."""
    ctx, eb, o = d.ctx, d.eb, d.o
    nu_rated = 0.0
    for r in range(1, 15):
        i = d.aa.get(f"14.1.{r}")
        if not num(i) or i <= 0:
            continue
        nu_rated += i
        t = ctx.thr(i)
        if r == 3:
            oc, wd = eb["opencomm"], eb["withdraw"]
            if not (oc and wd):
                d.add("PN", "pn3", i, None, 0, 0, None, [])
                continue
            f = lambda ov, wv, t=t: psi(max(0.0, t - 0.5 * (ov + 1 - wv)), 0.0, o["deltaM"])
            d.add("PN", "pn3", i, f(oc["x"], wd["x"]), min(oc["c"], wd["c"]), fd(f, [oc["x"], wd["x"]], [oc["se"], wd["se"]]),
                  min(oc["rho"], wd["rho"]), oc["items"] + wd["items"])
            continue
        x = eb[PN_ROUTE[r]]
        if not x:
            d.add("PN", f"pn{r}", i, None, 0, 0, None, [])
            continue
        f = lambda xv, t=t: psi(max(0.0, t - xv), 0.0, o["deltaM"])
        d.add("PN", f"pn{r}", i, f(x["x"]), x["c"], fd(f, [x["x"]], [x["se"]]), x["rho"], x["items"])
    return nu_rated


def scalar_state(ctx, s, se):
    """Scalar confirmation rule (Math v4 4.2): confirmed iff s + z*SE < cut. Interval straddling the cut = Discuss (D-030)."""
    c = ctx.cfg["constraints"]
    if s + c["scalarZ"] * se < c["scalarCut"]:
        return "MISMATCH"
    if s - c["scalarZ"] * se < c["scalarCut"]:
        return "DISCUSS"
    return "CLEAR"


def facet_lookup(d, name):
    for r in d.rows:
        if r["facet"] == name and r["s"] is not None and r["c"] >= d.ctx.m["facetCoverageFloor"]:
            return r
    return None


def mean_fit(rs):
    """Mean of independent facet fits with SE sqrt(sum se^2)/n (D-031)."""
    rs = [r for r in rs if r]
    if not rs:
        return None, None
    return mean([r["s"] for r in rs]), math.sqrt(sum(r["se"] ** 2 for r in rs)) / len(rs)


def predicate(d, row):
    """One 12.7 row: A's declaration against B's evidence. Returns (state, fit, se) with state in
    CLEAR / DISCUSS / MISMATCH / MISSING (Math v4 4.2)."""
    ctx, aa, ba, cfg = d.ctx, d.aa, d.ba, d.cfg
    cons = cfg["constraints"]

    def cat_state(v, bad, pns=("PNS",)):
        if v is None or v in pns:
            return ("MISSING", None, 0.0)
        return ("MISMATCH", 0.0, 0.0) if v in bad else ("CLEAR", 1.0, 0.0)

    if row == "a":
        return cat_state(ba.get("12.1"), ("occasionally", "regularly"))
    if row == "b":
        return cat_state(ba.get("12.2"), ("occasionally", "regularly"))
    if row == "c":
        a, b = aa.get("12.3"), ba.get("12.3")
        if not (num(a) and num(b)):
            return ("MISSING", None, 0.0)
        steps = round(abs(a - b) * 4)
        return ("MISMATCH", 0.0, 0.0) if steps >= cons["alcoholMismatchSteps"] else ("CLEAR", 1.0, 0.0)
    if row == "d":
        a, b = aa.get("9.2"), ba.get("9.2")
        if a is None or b is None:
            return ("MISSING", None, 0.0)
        if "UNSURE" in (a, b):
            return ("DISCUSS", 0.5, 0.0)
        fit = cat_fit(cfg, "children", a, b)
        if fit == 0.0:
            both_def = a.startswith("definitely") and b.startswith("definitely")
            return ("MISMATCH", 0.0, 0.0) if both_def else ("DISCUSS", 0.5, 0.0)
        return ("DISCUSS", 0.5, 0.0) if fit == 0.5 else ("CLEAR", 1.0, 0.0)
    if row == "e":
        return cat_state(ba.get("9.1"), ("yes-living-with-me", "yes-not-living-with-me"))
    if row == "f":
        return cat_state(ba.get("9.3"), ("yes",))
    if row == "g":
        # Timeline evidence (D-032), plus the intention matrix from scoring 4.1.0 (D-049): fit 0 = mismatch,
        # 0.5 = Discuss. With the wireframe options no pair has fit 0, so row g is Discuss-only.
        a, b = aa.get("10.3"), ba.get("10.3")
        if num(a) and num(b):
            t = "DISCUSS" if round(abs(a - b) * 2) >= cons["timelineDiscussSteps"] else "CLEAR"
        elif "WILD" in (a, b) and a is not None and b is not None:
            t = "CLEAR"
        else:
            t = "MISSING"
        mx = cfg["matrices"].get("intention")
        fit = cat_fit(cfg, "intention", d.A["raw"].get("intention"), d.B["raw"].get("intention")) if mx else None
        if fit == 0.0:
            return ("MISMATCH", 0.0, 0.0)
        if fit == 0.5 or t == "DISCUSS":
            return ("DISCUSS", 0.5, 0.0)
        if t == "MISSING" and fit is None:
            return ("MISSING", None, 0.0)
        return ("CLEAR", 1.0, 0.0)
    if row == "h":
        a, b = aa.get("10.1"), ba.get("10.1")
        if a is None or b is None or "PNS" in (a, b):
            return ("MISSING", None, 0.0)
        if {a, b} == {"exclusive", "open-to-non-exclusivity"}:
            return ("MISMATCH", 0.0, 0.0)
        if "UNSURE" in (a, b) or "exclusive-open-to-talking-about-it-later" in (a, b):
            return ("DISCUSS", 0.5, 0.0)
        return ("CLEAR", 1.0, 0.0)
    if row == "i":
        if "PNS" in (aa.get("4.10"), ba.get("4.10")):
            return ("MISSING", None, 0.0)
        s, se = mean_fit([facet_lookup(d, "affection"), facet_lookup(d, "int_freq")])
        if s is None:
            return ("MISSING", None, 0.0)
        return (scalar_state(ctx, s, se), s, se)
    if row == "j":
        a, b = aa.get("11.7"), ba.get("11.7")
        if a is None or b is None or "PNS" in (a, b):
            return ("MISSING", None, 0.0)
        if "other" in (a, b):
            return ("DISCUSS", 0.5, 0.0)
        return ("CLEAR", 1.0, 0.0) if a == b else ("MISMATCH", 0.0, 0.0)
    if row == "k":
        s, se = mean_fit([facet_lookup(d, "religiosity"), facet_lookup(d, "partner_practice"), facet_lookup(d, "upbringing")])
        if s is None:
            return ("MISSING", None, 0.0)
        return (scalar_state(ctx, s, se), s, se)
    if row == "l":
        pa, pb = d.ea["privacy"], d.eb["privacy"]
        if not (pa and pb):
            return ("MISSING", None, 0.0)
        tau = ctx.tau(ctx.o["defaultImportance"])
        f = lambda av, bv: psi(abs(av - bv), tau, ctx.o["delta"])
        s = f(pa["x"], pb["x"])
        se = fd(f, [pa["x"], pb["x"]], [pa["se"], pb["se"]])
        return (scalar_state(ctx, s, se), s, se)
    if row == "m":
        a, b = aa.get("9.10"), ba.get("9.10")
        if a is None or b is None:
            return ("MISSING", None, 0.0)
        if "WILD" in (a, b) or ba.get("9.11") == "possibly":
            return ("DISCUSS", 0.5, 0.0)
        fit = cat_fit(cfg, "living", a, b)
        return ("MISMATCH", 0.0, 0.0) if fit == 0.0 else ("CLEAR", 1.0, 0.0)
    raise ValueError(row)


def boundaries(d):
    """Severity routing (Math v4 4.1) and considerations for this direction."""
    ag = d.ctx.ag
    cons = []
    for row in "abcdefghijklm":
        decl = (d.A["raw"].get("boundaries") or {}).get(row)
        if not decl or decl["severity"] == "DOESNT_MATTER":
            continue
        sev, confirmed = decl["severity"], bool(decl.get("confirmed"))
        state, fit, se = predicate(d, row)
        dim = d.cfg["constraints"]["rowDimensions"][row]
        if sev == "NON_NEGOTIABLE" and confirmed:
            # Removed from the score; evaluated only in Layer 4.
            label = "HARD" if state == "MISMATCH" else "DISCUSS" if state in ("DISCUSS", "MISSING") else "CLEAR"
        else:
            w = ag["boundaryPreferWeight"] if sev == "PREFER" else ag["boundaryVeryImportantWeight"]
            # Missing evidence leaves the criterion unscorable (lowers coverage), never a 0.5 (D-029).
            d.add("PN", f"boundary_{row}", w, None if state == "MISSING" else fit, 1.0, se, 1.0, ["12.7"])
            if sev == "PREFER":
                continue
            label = "SOFT" if state == "MISMATCH" else "DISCUSS" if state in ("DISCUSS", "MISSING") else "CLEAR"
        if label != "CLEAR":
            cons.append(dict(source="boundary", row=row, dimension=dim, state=label))
    return cons


def custom(d):
    """A's custom questions answered by B (Math v4: Custom and session-specific questions)."""
    ctx, o, cc = d.ctx, d.o, d.cfg["custom"]
    answers = d.B["raw"].get("customAnswers") or {}
    scored, cons = [], []
    for q in d.A["raw"].get("customQuestions") or []:
        if q["format"] == "free_text":
            continue  # never scored (PRD SC-11)
        ans = answers.get(q["id"])
        if ans is None:
            scored.append(dict(id=q["id"], nu=q["importance"], s=None, c=0.0))
            continue
        c = 1.0
        if q["format"] == "yes_no":
            if ans == "UNSURE":
                s, c = 0.5, cc["unsureCoverage"]
            else:
                s = 1.0 if ans == q["acceptable"] else 0.0
        elif q["format"] == "single_choice":
            s = {"ideal": 1.0, "acceptable": 0.5, "not": 0.0}[q["acceptable"].get(ans, "not")]
        elif q["format"] == "scale":
            t, tau = q["acceptable"]["level"], ctx.tau(q["importance"])
            dirn = q["acceptable"]["direction"]
            if dirn == "at_least":
                s = psi(max(0.0, t - ans), tau, o["deltaM"])
            elif dirn == "about":
                s = psi(abs(ans - t), tau, o["delta"])
            else:
                s = psi(max(0.0, ans - t), tau, o["delta"])
        else:
            raise ValueError(q["format"])
        unmet = ans == "UNSURE" or s < 1.0
        if q.get("isLimit") and q.get("templateId"):
            # Reviewed template with a factual format: evaluated like a 12.7 row, outside the score.
            if ans == "UNSURE":
                cons.append(dict(source="custom", row=q["id"], dimension=q.get("dimension") or "PN", state="DISCUSS"))
            elif s == 0.0:
                cons.append(dict(source="custom", row=q["id"], dimension=q.get("dimension") or "PN", state="HARD"))
            continue
        if (q.get("isLimit") or ans == "UNSURE") and unmet:
            cons.append(dict(source="custom", row=q["id"], dimension=q.get("dimension") or "PN", state="DISCUSS"))
        scored.append(dict(id=q["id"], nu=q["importance"], s=cc["rhoC"] * s + (1 - cc["rhoC"]) * 0.5, c=c))
    return scored, cons


# ---------------------------------------------------------------- Layer 3: aggregation
def dimension_scores(ctx, rows, kappa):
    out = {}
    floor = ctx.m["facetCoverageFloor"]
    for dim in COMPONENTS:
        fr = [r for r in rows if r["dim"] == dim]
        elig = sum(r["w"] for r in fr)
        act = [r for r in fr if r["s"] is not None and r["c"] >= floor and r["w"] > 0]
        den = sum(r["w"] * r["c"] for r in act)
        if elig <= 0 or den <= 0:
            out[dim] = dict(D=None, SE=None, C=0.0, meanRho=None, suppressed=True, cat=0, unsure=0)
            continue
        C = den / elig
        D = sum(r["w"] * r["c"] * r["s"] for r in act) / den
        SE = kappa * math.sqrt(sum((r["w"] * r["c"] * r["se"]) ** 2 for r in act)) / den
        out[dim] = dict(D=D, SE=SE, C=C, meanRho=mean([r["rho"] for r in act]),
                        suppressed=C < ctx.ag["dimensionCoverageFloor"],
                        cat=sum(r["cat"] for r in act), unsure=sum(r["unsure"] for r in act))
    return out


def guardrail(ctx, wn, dims):
    cap = 1.0 / len(COMPONENTS)
    flagged = [k for k in wn if dims[k]["C"] < ctx.ag["guardrailCoverage"] or (dims[k]["meanRho"] or 0) < ctx.ag["guardrailRho"]]
    free = [k for k in wn if k not in flagged]
    if not flagged or not free:
        return dict(wn), flagged
    out = dict(wn)
    excess = 0.0
    for k in flagged:
        if out[k] > cap:
            excess += out[k] - cap
            out[k] = cap
    tot_free = sum(out[k] for k in free)
    for k in free:
        out[k] += excess * out[k] / tot_free
    return out, flagged


def directional(ctx, A, B, kappa):
    d = Direction(ctx, A, B).build()
    nu_rated = pn_rows(d)
    cons = boundaries(d)
    cust, ccons = custom(d)
    cons += ccons
    dims = dimension_scores(ctx, d.rows, kappa)
    # Partner Needs: std rows + 12.7 criteria, mixed with custom criteria at share pi (Math v4 3.2, custom).
    act_c = [q for q in cust if q["s"] is not None and q["c"] >= ctx.m["facetCoverageFloor"]]
    pi = 0.0
    if act_c:
        den = sum(q["nu"] * q["c"] for q in act_c)
        if den > 0:
            cs = sum(q["nu"] * q["c"] * q["s"] for q in act_c) / den
            nu_c = sum(q["nu"] for q in cust)
            pi = min(ctx.cfg["custom"]["piCap"], nu_c / (nu_c + nu_rated)) if (nu_c + nu_rated) > 0 else 0.0
            pn = dims["PN"]
            if pn["D"] is None:
                c_cov = den / nu_c if nu_c > 0 else 0.0
                dims["PN"] = dict(D=cs, SE=0.0, C=c_cov, meanRho=1.0, suppressed=c_cov < ctx.ag["dimensionCoverageFloor"], cat=0, unsure=0)
                pi = 1.0
            else:
                pn["D"] = (1 - pi) * pn["D"] + pi * cs
                pn["SE"] = (1 - pi) * pn["SE"]
    ratings = A["raw"].get("priorities") or {}
    r = [ratings.get(k) if num(ratings.get(k)) else ctx.o["defaultImportance"] for k in COMPONENTS]
    w_all = ref.rank_weights(r, ctx.ag["lambda"])
    keys = [k for k in COMPONENTS if not dims[k]["suppressed"]]
    tot = sum(w_all[COMPONENTS.index(k)] for k in keys)
    wn = {k: w_all[COMPONENTS.index(k)] / tot for k in keys} if tot > 0 else {}
    wn, flagged = guardrail(ctx, wn, dims)
    O = sum(wn[k] * dims[k]["D"] for k in keys) if keys else None
    seO = math.sqrt(sum((wn[k] * dims[k]["SE"]) ** 2 for k in keys)) if keys else None
    elig = sum(r_["w"] for r_ in d.rows)
    act = sum(r_["w"] * r_["c"] for r_ in d.rows if r_["s"] is not None and r_["c"] >= ctx.m["facetCoverageFloor"])
    return dict(facets=d.rows, dims=dims, weights=wn, rawWeights=dict(zip(COMPONENTS, w_all)), guardrailed=flagged,
                O=O, seO=seO, pi=pi, custom=cust, considerations=cons, coverage=act / elig if elig else 0.0)


# ---------------------------------------------------------------- Layer 5: output
def display(ctx, value, se, cuts):
    bands = ctx.cfg["output"]["bands"]
    edges = [-math.inf] + list(cuts) + [math.inf]
    if se is None or se <= 0:
        k = sum(1 for c in cuts if value >= c)
        probs = [1.0 if i == k else 0.0 for i in range(len(bands))]
    else:
        cdf = [0.0 if e == -math.inf else 1.0 if e == math.inf else phi((e - value) / se) for e in edges]
        probs = [cdf[i + 1] - cdf[i] for i in range(len(bands))]
    k = max(range(len(bands)), key=lambda i: (probs[i], -i))
    if probs[k] >= ctx.cfg["output"]["displayProbability"]:
        lo = hi = k
    else:
        nbrs = [j for j in (k - 1, k + 1) if 0 <= j < len(bands)]
        j = max(nbrs, key=lambda i: (probs[i], -i))
        lo, hi = min(k, j), max(k, j)
    return dict(lower=bands[lo], upper=bands[hi], probabilities=probs)


def grade(ctx, C, SE):
    cf = ctx.cfg["output"]["confidence"]
    if C >= cf["high"]["coverage"] and SE <= cf["high"]["se"]:
        return 2
    if C >= cf["medium"]["coverage"] and SE <= cf["medium"]["se"]:
        return 1
    return 0


GRADES = ["Low", "Medium", "High"]


def analyse(a, b, cfg, kappa=None):
    ctx = Ctx(cfg)
    kappa = cfg["uncertainty"]["kappa"] if kappa is None else kappa
    A, B = profile(ctx, a), profile(ctx, b)
    ab, ba = directional(ctx, A, B, kappa), directional(ctx, B, A, kappa)
    out = cfg["output"]
    qa, qb = A["quality"]["grade"], B["quality"]["grade"]
    shared = {}
    for dim in DIMS:
        x, y = ab["dims"][dim], ba["dims"][dim]
        if x["suppressed"] or y["suppressed"]:
            shared[dim] = dict(D=None, SE=None, C=min(x["C"], y["C"]), band=None, confidence=None)
            continue
        D, SE, C = 0.5 * (x["D"] + y["D"]), 0.5 * (x["SE"] + y["SE"]), min(x["C"], y["C"])
        g = grade(ctx, C, SE)
        cat_n, uns_n = x["cat"] + y["cat"], x["unsure"] + y["unsure"]
        if "Caution" in (qa, qb) or (cat_n > 0 and uns_n / cat_n > out["unsureShareDrop"]):
            g = max(0, g - 1)
        if "Poor" in (qa, qb):
            g = 0
        shared[dim] = dict(D=D, SE=SE, C=C, band=display(ctx, D, SE, out["dimensionCutPoints"][dim]), confidence=GRADES[g])
    if ab["O"] is None or ba["O"] is None:
        pair = None
    else:
        I = 0.5 * (ab["O"] + ba["O"])
        seI = 0.5 * (ab["seO"] + ba["seO"])
        delta = ab["O"] - ba["O"]
        seD = math.hypot(ab["seO"], ba["seO"])
        band = display(ctx, I, seI, out["pairCutPoints"])
        uncapped = dict(lower=band["lower"], upper=band["upper"])
        hards = [c for c in ab["considerations"] + ba["considerations"] if c["state"] == "HARD"]
        hard = bool(hards)
        cap_note = []
        if hard:
            band = dict(lower=out["bands"][0], upper=out["bands"][0], probabilities=band["probabilities"])
            # D-040: explain the cap wherever the owning dimension's band (or, for a limit with no shared
            # dimension, the uncapped pair band) is higher than the capped band.
            for c in hards:
                sd = shared.get(c["dimension"])
                ref_band = sd["band"]["upper"] if sd and sd["band"] else uncapped["upper"]
                if out["bands"].index(ref_band) > 0 and c["dimension"] not in cap_note:
                    cap_note.append(c["dimension"])
            cap_note.sort()
        bal = out["balance"]
        if abs(delta) < bal["small"] or abs(delta) <= bal["z"] * seD:
            balance = "Balanced"
        elif abs(delta) >= bal["large"]:
            balance = "Notably uneven"
        else:
            balance = "Somewhat uneven"
        pair = dict(I=I, seI=seI, delta=delta, seDelta=seD, band=band, uncapped=uncapped, capped=hard, capNote=cap_note, balance=balance)
    worst = max([STATE_RANK[c["state"]] for c in ab["considerations"] + ba["considerations"]] or [0])
    return dict(
        scoringVersion=cfg["version"], kappa=kappa,
        quality=dict(A=A["quality"], B=B["quality"]),
        reviewBeforeReport=dict(A=qa == "Poor", B=qb == "Poor"),
        directions=dict(AB=ab, BA=ba),
        dimensions=shared,
        pair=pair,
        constraintState=[k for k, v in STATE_RANK.items() if v == worst][0],
    )
