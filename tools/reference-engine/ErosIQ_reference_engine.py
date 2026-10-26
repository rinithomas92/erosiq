# ErosIQ v4 reference engine — calibration prototype for the Mathematical Architecture v4 spec.
# Simplified: CAT matrices, custom criteria and constraints are partial. Not production code.
"""ErosIQ v4 reference engine (scoring layers 1-3 + pair output), for calibration and worked examples.

Answers: dict item_id -> value.
  agreement / scale items: float in [0,1] (raw, unreversed)
  categorical items: string
  special codes: 'NSP' (no strong preference), 'PNS' (prefer not / skipped), 'UNSURE', 'WILD' (open to any)
"""
import math

R_BAR, RHO_ANCHOR, SIGMA_T = 0.35, 0.60, 0.18
DELTA, DELTA_M, DEFF = 0.50, 0.40, 1.25  # Math v5: design effect kappa = 1.25 (the supplied prototype still carries 1.5)
TAU_MAX, TAU_RANGE, NS_TAU, DEF_TAU = 0.375, 0.25, 0.125, 0.25
BASE = {"core": 1.0, "sec": 0.6, "low": 0.3}
DIMS = ["INT", "PSY", "AFF", "CON", "VAL", "SPI", "PN"]


def tau(i):
    return TAU_MAX - TAU_RANGE * i


def thr(i):
    return 0.35 + 0.40 * i


def psi(d, t, dl):
    if d <= t:
        return 1.0
    if d >= t + dl:
        return 0.0
    return 1 - (d - t) / dl


def num(v):
    return isinstance(v, (int, float))


# ---------------- facet specs ----------------
# items: list of (item, '+'/'R'); prior: 'pref' (mu .5) or 'cap' (mu .65); anchored: single concrete choice item
F = {}


def facet(name, items, prior="pref", anchored=False):
    F[name] = dict(items=items, prior=prior, anchored=anchored)


facet("depth", [("1.1", "+"), ("1.2", "R"), ("D1", "+")])
facet("curiosity", [("1.5", "+"), ("1.6", "R"), ("D2", "+")])
facet("disagree", [("1.3", "+"), ("1.4", "R")])
facet("openness", [("2.3", "+"), ("2.4", "+"), ("2.5", "R")], "cap")
facet("responsive", [("2.6", "+"), ("2.7", "+"), ("2.8", "R"), ("D5", "+")], "cap")
facet("opencomm", [("3.1", "+"), ("3.2", "R"), ("3.3", "+"), ("3.4", "R")], "cap")
facet("closeness", [("2.16", "+"), ("2.18", "+"), ("2.19", "+"), ("2.20", "R")])
facet("reass_need", [("2.9", "+"), ("2.10", "R"), ("D4", "+")])
facet("reass_supply", [("2.11", "+")], "cap")
facet("avoid", [("2.12", "+"), ("2.13", "R")])
facet("contact", [("3.5", "+")], anchored=True)
facet("tone", [("3.7", "+")], anchored=True)
facet("aff_want", [("4.1", "+"), ("4.2", "+"), ("4.3", "R"), ("4.4", "+")])
facet("aff_give", [("4.5", "+"), ("4.6", "+"), ("4.7", "+"), ("4.8", "R")])
facet("int_freq", [("4.10", "+")], anchored=True)
facet("int_comm", [("4.12", "+"), ("4.13", "R")], "cap")
facet("pacing", [("4.9", "+"), ("D8", "R")])
facet("friend_norms", [("10.2", "+"), ("D13", "+")])
facet("timing", [("5.1", "+")], anchored=True)
facet("pursue", [("5.3", "+"), ("5.4", "R")])
facet("withdraw", [("5.5", "+"), ("5.6", "R")])
facet("repair", [("5.7", "+"), ("5.8", "R"), ("5.9", "+"), ("D9", "+")], "cap")
facet("nonattack", [("5.10", "+"), ("5.11", "R"), ("D10", "+")], "cap")
facet("workfam", [("6.3", "+")])
facet("joint", [("6.9", "+"), ("D11", "R")])
facet("autonomy", [("9.6", "+"), ("9.7", "R")])
facet("social", [("7.1", "+")], anchored=True)
facet("structure", [("7.3", "+")], anchored=True)
facet("famInv", [("9.4", "+")], anchored=True)
facet("money_handling", [("8.5", "+"), ("8.6", "+"), ("8.7", "R")], "cap")
facet("money_style", [("8.1", "+")], anchored=True)
facet("religiosity", [("11.1", "+"), ("11.2", "+"), ("11.3", "+"), ("11.4", "R")])
facet("practice", [("11.2", "+")], anchored=True)
facet("privacy", [("12.4", "+"), ("12.5", "R")])
# Partner Needs evidence
facet("honesty", [("2.14", "+"), ("2.15", "R")], "cap")
facet("ambition", [("6.4", "+"), ("6.5", "R")], "cap")
facet("finresp", [("8.3", "+"), ("8.4", "R")], "cap")
facet("famorient", [("9.8", "+")], "cap")
facet("adventure", [("7.6", "+")], "cap")
facet("respect", [("12.6", "+")], "cap")
facet("active", [("7.5", "+")], "cap")

CORE_N = {k: len([i for i, _ in v["items"] if not i.startswith("D")]) or 1 for k, v in F.items()}


# ---------------- Layer 1 ----------------
def acquiescence(ans):
    vals = []
    for spec in F.values():
        pos = [ans[i] for i, k in spec["items"] if k == "+" and num(ans.get(i)) and not spec["anchored"]]
        rev = [ans[i] for i, k in spec["items"] if k == "R" and num(ans.get(i))]
        if pos and rev:
            vals.append(0.5 * (sum(pos) / len(pos) + sum(rev) / len(rev)) - 0.5)
    return sum(vals) / len(vals) if vals else 0.0


def estimate(ans, name, acq):
    spec = F[name]
    xs = []
    for i, k in spec["items"]:
        v = ans.get(i)
        if not num(v):
            continue
        if not spec["anchored"] and len(spec["items"]) >= 1 and i not in ("2.16", "4.4", "4.6", "11.2"):
            v = min(1, max(0, v - acq))  # agreement items only
        xs.append(1 - v if k == "R" else v)
    n = len(xs)
    if n == 0:
        return None
    rho = RHO_ANCHOR if spec["anchored"] else n * R_BAR / (1 + (n - 1) * R_BAR)
    mu = 0.65 if spec["prior"] == "cap" else 0.5
    xbar = sum(xs) / n
    return dict(x=rho * xbar + (1 - rho) * mu, se=SIGMA_T * math.sqrt(1 - rho), n=n,
                c=min(1, n / CORE_N[name]), rho=rho)


def profile(ans):
    acq = acquiescence(ans)
    est = {k: estimate(ans, k, acq) for k in F}
    return dict(ans=ans, acq=acq, est=est)


# ---------------- CAT matrices ----------------
CHILD = ["DY", "PY", "U", "PN", "DN"]
M_CHILD = [[1, 1, .5, 0, 0], [1, 1, .5, .5, 0], [.5] * 5, [0, .5, .5, 1, 1], [0, 0, .5, 1, 1]]
SUP = ["comfort", "listen", "solve", "space", "self"]
M_SUP = [[1, .75, .25, 0, 0], [.75, 1, .25, .5, .25], [.25, .5, 1, .25, .25], [0, .5, .25, 1, .75], [0, .25, 0, .75, 1]]


def cat_generic(a, b):
    if a == "WILD" or b == "WILD":
        return 1.0
    if a == "UNSURE" or b == "UNSURE":
        return 0.5
    if a == b:
        return 1.0
    return 0.5 if frozenset((a, b)) in NEGOTIABLE else 0.0


NEGOTIABLE = {frozenset(p) for p in [("both", "choose"), ("mine", "both"), ("near", "own"), ("near", "joint"),
                                      ("rel", "both"), ("spir", "both"), ("a", "b"), ("b", "c"), ("fine", "love"), ("fine", "prefer_not")]}


EXCL = {("excl", "excl"): 1, ("excl", "later"): .5, ("excl", "open"): 0, ("later", "later"): 1, ("later", "open"): .5,
        ("open", "open"): 1}


def excl(a, b):
    if "UNSURE" in (a, b):
        return 0.5
    return EXCL.get((a, b), EXCL.get((b, a), 0))


# ---------------- Layer 2: facet fits for direction A->B ----------------
def fits(A, B, a_ans, b_ans):
    """returns list of (dim, facet, weight, coverage, fit, se) for A->B"""
    out = []
    ea, eb = A["est"], B["est"]

    def add(dim, name, base, fit, cov, se, mod=None):
        if fit is None:
            return
        w = BASE[base] if isinstance(base, str) else base
        if mod is not None and num(a_ans.get(mod)):
            w *= 0.5 + a_ans[mod]
        out.append((dim, name, w, cov, fit, se))

    def fd(fun, xa, xb, sea, seb):  # finite-difference SE over both inputs
        d1 = (fun(xa + sea, xb) - fun(xa - sea, xb)) / 2 if sea else 0
        d2 = (fun(xa, xb + seb) - fun(xa, xb - seb)) / 2 if seb else 0
        return math.sqrt(d1 * d1 + d2 * d2)

    def fulns(need, sup, base, dim, name):
        A_, B_ = ea[need], eb[sup]
        if A_ and B_:
            f = lambda a, x: psi(max(0, a - x), NS_TAU, DELTA_M)
            add(dim, name, base, f(A_["x"], B_["x"]), min(A_["c"], B_["c"]), fd(f, A_["x"], B_["x"], A_["se"], B_["se"]))

    def fult(target_item, sup, base, dim, name, imp=0.5, ceiling=False):
        t = a_ans.get(target_item)
        B_ = eb[sup]
        if not num(t) or not B_:
            return
        if ceiling:
            f = lambda _, x: psi(max(0, x - t), tau(imp), DELTA)
        else:
            f = lambda _, x: psi(abs(x - t), tau(imp), DELTA)
        add(dim, name, base, f(0, B_["x"]), B_["c"], fd(f, 0, B_["x"], 0, B_["se"]))

    def simw(name, base, dim, t_=None, mod=None):
        t_ = DEF_TAU if t_ is None else t_
        A_, B_ = ea[name], eb[name]
        if A_ and B_:
            f = lambda a, x: psi(abs(a - x), t_, DELTA)
            add(dim, name, base, f(A_["x"], B_["x"]), min(A_["c"], B_["c"]), fd(f, A_["x"], B_["x"], A_["se"], B_["se"]), mod)

    def lev(name, base, dim, mod=None):
        B_ = eb[name]
        if B_:
            add(dim, name, base, B_["x"], B_["c"], B_["se"], mod)

    # INT
    fulns("depth", "depth", "core", "INT", "depth")
    fulns("curiosity", "curiosity", "core", "INT", "curiosity")
    sw = a_ans.get("1.7")
    if sw in ("like_me", "challenge"):
        simw("disagree", "sec", "INT", 0.125 if sw == "like_me" else 0.375)
    sa, sb = a_ans.get("1.8"), b_ans.get("1.8")
    if isinstance(sa, set) and isinstance(sb, set) and len(sa) >= 2 and len(sb) >= 2:
        J = len(sa & sb) / len(sa | sb)
        add("INT", "interests", "low", min(1, J / 0.4), 1, 0.08)
    # PSY
    if a_ans.get("2.1") in SUP and b_ans.get("2.2") in SUP:
        add("PSY", "support", "core", M_SUP[SUP.index(a_ans["2.1"])][SUP.index(b_ans["2.2"])], 1, 0.0)
    lev("openness", "core", "PSY"); lev("responsive", "core", "PSY"); lev("opencomm", "core", "PSY")
    fult("2.17", "closeness", "core", "PSY", "closeness")
    fulns("reass_need", "reass_supply", "sec", "PSY", "reassurance")
    fult("3.6", "contact", "sec", "PSY", "contact")
    fult("3.8", "tone", "sec", "PSY", "tone")
    # attachment PAT (same value both directions)
    def pat(p1, w1, p2, w2):
        g = lambda e: max(0, (e["x"] - 0.5) / 0.5)
        return max(0, min(1, 1 - (g(p1) * g(w2) + g(p2) * g(w1))))
    if all([ea["reass_need"], ea["avoid"], eb["reass_need"], eb["avoid"]]):
        add("PSY", "attach_pat", "low", pat(ea["reass_need"], ea["avoid"], eb["reass_need"], eb["avoid"]), 1, 0.06)
    # AFF
    if ea["aff_want"] and eb["aff_give"]:
        f = lambda w, e: psi(abs(e - w), DEF_TAU, DELTA)
        add("AFF", "affection", "core", f(ea["aff_want"]["x"], eb["aff_give"]["x"]),
            min(ea["aff_want"]["c"], eb["aff_give"]["c"]),
            fd(f, ea["aff_want"]["x"], eb["aff_give"]["x"], ea["aff_want"]["se"], eb["aff_give"]["se"]))
    if ea["int_freq"] and eb["int_freq"]:
        imp = a_ans.get("4.11", 0.5)
        f = lambda a, b: psi(abs(a - b), tau(imp), DELTA)
        add("AFF", "int_freq", "core", f(ea["int_freq"]["x"], eb["int_freq"]["x"]), 1,
            fd(f, ea["int_freq"]["x"], eb["int_freq"]["x"], ea["int_freq"]["se"], eb["int_freq"]["se"]), "4.11")
    if a_ans.get("10.1") and b_ans.get("10.1") and a_ans["10.1"] != "PNS" and b_ans["10.1"] != "PNS":
        add("AFF", "exclusivity", "core", excl(a_ans["10.1"], b_ans["10.1"]), 1, 0.0)
    lev("int_comm", "sec", "AFF", "4.14")
    simw("pacing", "low", "AFF"); simw("friend_norms", "low", "AFF")
    # CON
    if all([ea["pursue"], ea["withdraw"], eb["pursue"], eb["withdraw"]]):
        add("CON", "pursue_withdraw", "core", pat(ea["pursue"], ea["withdraw"], eb["pursue"], eb["withdraw"]), 1, 0.06)
    lev("repair", "core", "CON"); lev("nonattack", "core", "CON")
    fult("5.2", "timing", "sec", "CON", "timing")
    route = {"calm": "nonattack", "reassure": "reass_supply", "direct": "opencomm", "account": "repair",
             "understood": "responsive"}
    for row, fac in route.items():
        i = a_ans.get("5.12." + row)
        if num(i) and i > 0 and eb[fac]:
            t = thr(i)
            f = lambda _, x, t=t: psi(max(0, t - x), 0, DELTA_M)
            add("CON", "need_" + row, 0.6 * i, f(0, eb[fac]["x"]), eb[fac]["c"], fd(f, 0, eb[fac]["x"], 0, eb[fac]["se"]))
    i = a_ans.get("5.12.space")
    if num(i) and i > 0 and eb["pursue"]:
        t = thr(i); x = 1 - eb["pursue"]["x"]
        add("CON", "need_space", 0.6 * i, psi(max(0, t - x), 0, DELTA_M), eb["pursue"]["c"], eb["pursue"]["se"] / DELTA_M if t > x else 0)
    i = a_ans.get("5.12.solution")
    if num(i) and i > 0 and b_ans.get("2.2") in SUP:
        add("CON", "need_solution", 0.6 * i, 1.0 if b_ans["2.2"] == "solve" else 0.3, 1, 0)
    # VAL
    if a_ans.get("9.2") in CHILD and b_ans.get("9.2") in CHILD:
        add("VAL", "children", "core", M_CHILD[CHILD.index(a_ans["9.2"])][CHILD.index(b_ans["9.2"])], 1, 0)
    va, vb = a_ans.get("6.1"), b_ans.get("6.1")
    if va and vb:
        imp = a_ans.get("6.2", 0.5); t_ = tau(imp)
        wsum = num_ = 0
        for k in range(10):
            w = max(va[k], vb[k]) + 0.1
            num_ += w * max(0, abs(va[k] - vb[k]) - t_); wsum += w * (1 - t_)
        add("VAL", "values_profile", "core", 1 - num_ / wsum, 1, 0.05, "6.2")
    lev("money_handling", "core", "VAL")
    for it, nm in (("9.10", "living"), ("6.6", "career"), ("6.7", "roles"), ("6.8", "household"), ("7.7", "pets")):
        if a_ans.get(it) and b_ans.get(it):
            add("VAL", nm, "low" if nm == "pets" else "sec", cat_generic(a_ans[it], b_ans[it]), 1, 0)
    simw("workfam", "sec", "VAL"); simw("joint", "sec", "VAL")
    simw("autonomy", "sec", "VAL", tau(a_ans.get("9.9", 0.5)), "9.9")
    fult("7.2", "social", "sec", "VAL", "social")
    fult("7.4", "structure", "sec", "VAL", "structure")
    fult("9.5", "famInv", "sec", "VAL", "famInv", a_ans.get("9.9", 0.5), ceiling=True)
    for it, nm in (("8.8", "money_arr"), ("10.3", "timeline")):
        x, y = a_ans.get(it), b_ans.get(it)
        if x is not None and y is not None:
            add("VAL", nm, "sec", 1.0 if "WILD" in (x, y) else psi(abs(x - y), DEF_TAU, DELTA), 1, 0)
    fult("8.2", "money_style", "low", "VAL", "money_style")
    # SPI
    if ea["religiosity"] and eb["religiosity"]:
        imp = a_ans.get("11.8", 0.5); comfort = a_ans.get("11.9", 0.5)
        t_ = min(0.5, max(0.125, tau(imp) * (0.5 + comfort)))
        f = lambda a, x: psi(abs(a - x), t_, DELTA)
        add("SPI", "religiosity", "core", f(ea["religiosity"]["x"], eb["religiosity"]["x"]),
            min(ea["religiosity"]["c"], eb["religiosity"]["c"]),
            fd(f, ea["religiosity"]["x"], eb["religiosity"]["x"], ea["religiosity"]["se"], eb["religiosity"]["se"]), "11.8")
    fult("11.5", "practice", "core", "SPI", "partner_practice")
    if num(a_ans.get("11.8")) and a_ans["11.8"] >= 0.75 and a_ans.get("11.6") and b_ans.get("11.6"):
        add("SPI", "belief_identity", "sec", cat_generic(a_ans["11.6"], b_ans["11.6"]), 1, 0)
    if a_ans.get("11.10") and b_ans.get("11.10"):
        add("SPI", "upbringing", "sec", cat_generic(a_ans["11.10"], b_ans["11.10"]), 1, 0)
    # PN rows
    pn = {1: "openness", 2: "aff_give", 4: "honesty", 5: "ambition", 6: "finresp", 7: "famorient", 8: "curiosity",
          9: "depth", 10: "adventure", 11: "nonattack", 12: "responsive", 13: "respect", 14: "active"}
    for row in range(1, 15):
        i = a_ans.get(f"14.1.{row}")
        if not num(i) or i == 0:
            continue
        if row == 3:
            if not (eb["opencomm"] and eb["withdraw"]):
                continue
            x = 0.5 * (eb["opencomm"]["x"] + 1 - eb["withdraw"]["x"]); se = 0.5 * math.hypot(eb["opencomm"]["se"], eb["withdraw"]["se"]); c = 1
        else:
            e = eb[pn[row]]
            if not e:
                continue
            x, se, c = e["x"], e["se"], e["c"]
        t = thr(i)
        f = lambda _, x, t=t: psi(max(0, t - x), 0, DELTA_M)
        out.append(("PN", f"pn{row}", i, c, f(0, x), fd(f, 0, x, 0, se)))
    return out


# ---------------- Layer 3 ----------------
def rank_weights(ratings, lam=0.5):
    n = len(ratings)
    order = sorted(range(n), key=lambda k: -ratings[k])
    ranks = [0] * n
    pos = 0
    while pos < n:
        j = pos
        while j + 1 < n and ratings[order[j + 1]] == ratings[order[pos]]:
            j += 1
        avg = (pos + 1 + j + 1) / 2
        for q in range(pos, j + 1):
            ranks[order[q]] = avg
        pos = j + 1
    tot = sum(n + 1 - r for r in range(1, n + 1))
    return [(1 - lam) / n + lam * (n + 1 - r) / tot for r in ranks]


def directional(A, B, lam=0.5, custom=None):
    rows = fits(A, B, A["ans"], B["ans"])
    D, SE, C = {}, {}, {}
    for d in DIMS:
        fr = [r for r in rows if r[0] == d]
        den = sum(w * c for _, _, w, c, _, _ in fr)
        if den == 0:
            continue
        D[d] = sum(w * c * s for _, _, w, c, s, _ in fr) / den
        SE[d] = DEFF * math.sqrt(sum((w * c * se) ** 2 for _, _, w, c, _, se in fr)) / den
    if custom:  # list of (importance, fit)
        cs = sum(i * (0.5 * s + 0.25) for i, s in custom) / sum(i for i, _ in custom)
        pi = min(0.4, sum(i for i, _ in custom) / (sum(i for i, _ in custom) + sum(r[2] for r in rows if r[0] == "PN")))
        D["PN"] = (1 - pi) * D.get("PN", cs) + pi * cs
    w = rank_weights(A["ans"]["15.1"], lam)
    keys = [d for d in DIMS if d in D]
    wk = {d: w[DIMS.index(d)] for d in keys}
    tw = sum(wk.values())
    O = sum(wk[d] * D[d] for d in keys) / tw
    seO = math.sqrt(sum((wk[d] / tw * SE[d]) ** 2 for d in keys if d in SE))
    return dict(D=D, SE=SE, O=O, seO=seO, rows=rows, w=wk)


def pair(A, B, lam=0.5, cA=None, cB=None):
    ab, ba = directional(A, B, lam, cA), directional(B, A, lam, cB)
    I = 0.5 * (ab["O"] + ba["O"])
    seI = 0.5 * (ab["seO"] + ba["seO"])
    delta = ab["O"] - ba["O"]
    seD = math.hypot(ab["seO"], ba["seO"])
    shared = {d: 0.5 * (ab["D"][d] + ba["D"][d]) for d in DIMS[:6] if d in ab["D"] and d in ba["D"]}
    sharedSE = {d: 0.5 * (ab["SE"][d] + ba["SE"][d]) for d in shared}
    return dict(ab=ab, ba=ba, I=I, seI=seI, delta=delta, seD=seD, shared=shared, sharedSE=sharedSE)
