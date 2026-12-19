"""
evaluate_and_save.py  (v2 — rigorous evaluation)
=================================================

One script produces every number shown on the website.

What it does
------------
1. Builds an EMBER-shaped dataset: 2,381 features split into the nine
   EMBER v2 feature groups. Real EMBER is used automatically if
   data/ember2018/ contains vectorized features; otherwise a documented
   synthetic generator is used (and the report says so).
2. Trains 10 models on the same split, same preprocessing, same seed:
   LogReg, Random Forest, XGBoost, LightGBM, Monotonic XGBoost, MLP,
   Adversarially-trained MLP, ShieldNet, and two ShieldNet ablations.
3. Attacks every model under three threat models:
   T1  L-inf feature-space perturbation (white-box PGD for differentiable
       models, transfer from an independent surrogate for all models,
       random noise as a control).
   T2  Add-only attack on attackable features, malware only (the realistic
       evasion setting). White-box greedy for differentiable models and a
       model-agnostic black-box greedy search with the same query budget
       for all models. Worst case of the two is reported.
4. Statistics: bootstrap 95% CIs, exact McNemar tests vs ShieldNet,
   mean ± std across training seeds.
5. Sanity checks from Carlini et al. 2019 ("On Evaluating Adversarial
   Robustness") so a broken attack cannot produce a fake robustness claim.
6. A numerical monotonicity certificate for ShieldNet.

Headline metrics and the model-selection rule are fixed in PREREG below,
before any result is computed.

Usage
-----
    python scripts/evaluate_and_save.py            # 3 seeds (default)
    python scripts/evaluate_and_save.py --seeds 1  # faster
    python scripts/evaluate_and_save.py --quick    # smoke test (small data)

Outputs
-------
    results/report.json            full report
    results/metrics.json           compact per-model summary (legacy)
    frontend/public/report.json    copy served by the website

Author: Shanmukha
"""

from __future__ import annotations

import argparse
import io
import json
import pickle
import platform
import sys
import time
import warnings
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")

ROOT = Path(__file__).resolve().parent.parent
sys.path.append(str(ROOT))

import torch  # noqa: E402
import torch.nn as nn  # noqa: E402
import torch.nn.functional as F  # noqa: E402
from scipy.stats import binomtest  # noqa: E402
from sklearn.ensemble import RandomForestClassifier  # noqa: E402
from sklearn.metrics import f1_score, roc_auc_score, roc_curve  # noqa: E402

import lightgbm as lgb  # noqa: E402
import xgboost as xgb  # noqa: E402

torch.set_num_threads(max(1, torch.get_num_threads()))

# ═════════════════════════════════════════════════════════════════════════════
# Pre-registration: fixed before results exist
# ═════════════════════════════════════════════════════════════════════════════

# Thresholds and the selection rule are unchanged from the first full run;
# only the wording was rewritten in plain language.
PREREG = {
    "headline": {
        "clean": "Share of held-out files classified correctly, with no attack.",
        "t1": "Share still classified correctly when every number describing a file is nudged by up to 0.1, worst case over every nudge attack tried on that model.",
        "t1_transfer": "Same nudge size, but every model faces one shared set of attacked files built on a separate model.",
        "t2": "Share of malware still caught after the attacker adds up to 20 harmless-looking parts, worst case over two attackers.",
    },
    "selection_rule": (
        "Among models that are at least 90% accurate on clean files, rank files well (ROC-AUC at least 0.92) "
        "and flag at most 5% of clean files, the best model is the one that still catches the most malware "
        "after 20 parts are added. Ties go to the model that resists small nudges best."
    ),
    "gate": {
        "R1": {"name": "Works on normal files", "rule": "At least 90% correct on clean files, and ranking quality (ROC-AUC) at least 0.92."},
        "R2": {"name": "Resists small nudges", "rule": "At least 70% correct when every number is nudged by up to 0.1 (strongest attack tried)."},
        "R3": {"name": "Resists added parts", "rule": "Still catches at least 75% of malware after 20 harmless parts are added."},
        "R4": {"name": "Few false alarms", "rule": "Flags at most 5% of clean files as malware."},
        "R5": {"name": "Stable across runs", "rule": "The R3 result varies by at most 3 points across training runs."},
    },
    "thresholds": {"r1_acc": 0.90, "r1_auc": 0.92, "r2": 0.70, "r3": 0.75, "r4": 0.05, "r5": 0.03},
}

EPS_SWEEP = [0.0, 0.05, 0.1, 0.2, 0.3, 0.5]
EPS_HEAD = 0.1
K_SWEEP = [0, 5, 10, 20, 50]
K_HEAD = 20
# Each added feature is raised to the largest value observed in the data
# (strongest per-feature addition inside the feasible box).
BB_CANDIDATES = 32       # gray-box queries per sample per step
PGD_STEPS = 20
PGD_ALPHA_FRAC = 0.25    # step size = eps * frac
EPS_TRAIN = 0.1          # adversarial-training budget (= headline eps)
RELAX = 0.7              # ablation: weights softplus(w) - 0.7 can be negative (≈ a third start negative)

# EMBER v2 feature groups (name, size, attackable?)
GROUPS = [
    ("byte_histogram", 256, True),
    ("byte_entropy_histogram", 256, True),
    ("strings", 104, True),
    ("general", 10, False),
    ("header", 62, False),
    ("section", 255, True),
    ("imports", 1280, True),
    ("exports", 128, False),
    ("data_directories", 30, False),
]
N_FEAT = sum(g[1] for g in GROUPS)  # 2381


def group_slices():
    out, s = {}, 0
    for name, size, att in GROUPS:
        out[name] = (s, s + size, att)
        s += size
    return out


SLICES = group_slices()
# Within the strings group, average string length (offset 1) and string
# entropy (offset 99) can go DOWN when strings are added, so they are locked.
_S0 = SLICES["strings"][0]
NON_MONOTONE = np.array([_S0 + 1, _S0 + 99])
_att = np.concatenate([np.arange(a, b) for a, b, att in SLICES.values() if att])
ATTACKABLE = np.setdiff1d(_att, NON_MONOTONE)
PROTECTED = np.setdiff1d(np.arange(N_FEAT), ATTACKABLE)


# ═════════════════════════════════════════════════════════════════════════════
# 1. Data
# ═════════════════════════════════════════════════════════════════════════════

GEN_PARAMS = {
    "families_per_class": 8,
    "features_per_prototype": 70,
    "malicious_evidence_protected_share": 0.5,
    "benign_evidence_attackable_share": 0.85,
    "prototype_strength_gamma": [2.0, 1.2],
    "mimicry_malware_share": 0.15,
    "label_noise": 0.02,
    "background_density": 0.3,
}


def make_synthetic(n_total: int, seed: int = 42):
    """EMBER-shaped synthetic data.

    Count-like, non-negative, heavy-tailed features. Each class is a mixture
    of families; every family has a sparse prototype. Malicious evidence is
    split between protected features (header, data directories) and
    attackable ones (suspicious imports, packer sections). Benign evidence
    lives mostly in attackable features (common imports and strings), which
    is what lets an add-only attacker make malware look benign.
    A share of malware is 'mimicry' malware with weak signal, and 2% of
    labels are flipped, so the task is not trivially separable.
    """
    rng = np.random.default_rng(seed)
    p = GEN_PARAMS
    d = N_FEAT
    base = rng.gamma(0.5, 0.6, d) * (rng.random(d) < p["background_density"])

    def prototype(protected_share):
        n_prot = int(p["features_per_prototype"] * protected_share)
        n_att = p["features_per_prototype"] - n_prot
        idx = np.concatenate([rng.choice(PROTECTED, n_prot, replace=False), rng.choice(ATTACKABLE, n_att, replace=False)])
        v = np.zeros(d)
        v[idx] = rng.gamma(*p["prototype_strength_gamma"], len(idx))
        return v

    K = p["families_per_class"]
    mal = [prototype(p["malicious_evidence_protected_share"]) for _ in range(K)]
    ben = [prototype(1 - p["benign_evidence_attackable_share"]) for _ in range(K)]
    shared_benign = np.mean(ben, axis=0)

    y = (rng.random(n_total) < 0.5).astype(np.int64)
    fam = rng.integers(0, K, n_total)
    mimic = (rng.random(n_total) < p["mimicry_malware_share"]) & (y == 1)
    intensity = rng.lognormal(0.0, 0.5, n_total)[:, None]

    X = np.empty((n_total, d), dtype=np.float32)
    for s in range(0, n_total, 4000):
        e = min(n_total, s + 4000)
        lam = np.tile(base, (e - s, 1))
        ys, fs, ms, it = y[s:e], fam[s:e], mimic[s:e], intensity[s:e]
        for k in range(K):
            mk = (ys == 1) & (fs == k) & ~ms
            lam[mk] += mal[k] * it[mk]
            bk = (ys == 0) & (fs == k)
            lam[bk] += ben[k] * it[bk]
            mm = ms & (fs == k)
            lam[mm] += 0.35 * mal[k] * it[mm] + 0.8 * shared_benign * it[mm]
        X[s:e] = rng.poisson(lam)
    flip = rng.random(n_total) < p["label_noise"]
    y_obs = np.where(flip, 1 - y, y)
    return X, y_obs.astype(np.int64)


def load_data(quick: bool, force_synthetic: bool = False):
    """Real EMBER 2018 subset if scripts/build_ember_subset.py has been run,
    otherwise the synthetic EMBER-shaped generator."""
    subset = ROOT / "data" / "ember2018" / "subset.npz"
    if subset.exists() and not force_synthetic:
        d = np.load(subset, allow_pickle=False)
        Xp, yp, Xt, yt = d["X_train"], d["y_train"], d["X_test"], d["y_test"]
        meta = json.loads(str(d["meta"]))
        n_tr, n_va, n_te = (30_000, 5_000, 10_000) if not quick else (4_000, 1_000, 2_000)
        n_tr, n_va, n_te = min(n_tr, len(Xp) - n_va), n_va, min(n_te, len(Xt))
        rng = np.random.default_rng(42)
        ip = rng.permutation(len(Xp))[: n_tr + n_va]
        it = rng.permutation(len(Xt))[:n_te]
        X = np.concatenate([Xp[ip], Xt[it]]).astype(np.float32)
        y = np.concatenate([yp[ip], yt[it]]).astype(np.int64)
        mtr, mte = d["months_train"][ip], d["months_test"][it]
        info = {
            "source": "EMBER 2018 · real Windows programs",
            "synthetic": False,
            "release": "EMBER 2018, feature version 2 (Anderson & Roth, arXiv:1804.04637)",
            "sampling": (
                f"Uniform random sample of labelled files: {n_tr + n_va:,} of {meta['labelled_seen_train']:,} from the EMBER training files, "
                f"{n_te:,} of {meta['labelled_seen_test']:,} from the EMBER test files"
            ),
            "time_split": f"training files appeared {min(mtr)} to {max(mtr)}; test files appeared {min(mte)} to {max(mte)}",
            "vectorizer": (
                "EMBER v2 layout (same 9 groups, same 2,381 positions), built by scripts/build_ember_subset.py from the raw features, "
                "with raw counts instead of normalised histograms and unsigned feature hashing, so that adding a part to a file can only increase numbers"
            ),
        }
        return X, y, n_tr, n_va, n_te, info
    n_tr, n_va, n_te = (30_000, 5_000, 10_000) if not quick else (4_000, 1_000, 2_000)
    X, y = make_synthetic(n_tr + n_va + n_te, seed=42)
    return X, y, n_tr, n_va, n_te, {"source": "Synthetic, EMBER-shaped", "synthetic": True, "generator": GEN_PARAMS}


class Prep:
    """log1p then standardize with training statistics. Both steps are
    increasing per feature, so monotonicity in z equals monotonicity in raw
    counts."""

    def fit(self, X):
        L = np.log1p(X)
        self.mu = L.mean(0)
        sd = L.std(0)
        # A feature that never varies in training would get a near-zero scale
        # and blow up on test files; give it unit scale instead.
        self.sd = np.where(sd < 1e-3, 1.0, sd)
        Z = (L - self.mu) / self.sd
        self.lo = ((0.0 - self.mu) / self.sd).astype(np.float32)  # raw count 0
        self.hi = Z.max(0).astype(np.float32)                      # widened in main() to all observed data
        return self

    def __call__(self, X):
        return ((np.log1p(X) - self.mu) / self.sd).astype(np.float32)


# ═════════════════════════════════════════════════════════════════════════════
# 2. Models
# ═════════════════════════════════════════════════════════════════════════════


class NonNegLinear(nn.Module):
    """Linear layer with weights (softplus(w) - relax) / d_in.

    relax = 0 gives strictly non-negative weights (monotone); relax > 0 allows
    small negative weights and voids the guarantee. The raw parameter starts
    near softplus^-1(1) so its gradient is not damped, and the 1/d_in scale
    keeps activations O(1) when every weight is positive."""

    def __init__(self, d_in, d_out, relax=0.0):
        super().__init__()
        self.w = nn.Parameter(torch.randn(d_out, d_in) * 0.5 + 0.5413)
        self.b = nn.Parameter(torch.zeros(d_out))
        self.relax = relax
        self.scale = 1.0 / d_in

    def weight(self):
        return (F.softplus(self.w) - self.relax) * self.scale

    def forward(self, x):
        return F.linear(x, self.weight(), self.b)


class ShieldNet(nn.Module):
    """Partially monotone network.

    Attackable features pass only through non-negative weights and ReLUs, and
    reach the output only through non-negative weights. Protected features use
    an unconstrained branch whose output enters the fusion layer additively.
    The malware logit is therefore non-decreasing in every attackable feature:
    adding imports, strings, sections, or bytes cannot lower it.

    (Fixes models/shieldnet.py, whose fusion layers were unconstrained and
    therefore did not preserve monotonicity.)
    """

    def __init__(self, idx_m, idx_f, lo, relax=0.0, h=(256, 128), fuse=64, dropout=0.2):
        super().__init__()
        self.register_buffer("idx_m", torch.as_tensor(idx_m, dtype=torch.long))
        self.register_buffer("idx_f", torch.as_tensor(idx_f, dtype=torch.long))
        # Shift so raw count 0 maps to 0: monotone inputs are non-negative.
        self.register_buffer("lo_m", torch.as_tensor(np.asarray(lo)[idx_m], dtype=torch.float32))
        dm, df = len(idx_m), len(idx_f)
        self.m1, self.m2 = NonNegLinear(dm, h[0], relax), NonNegLinear(h[0], h[1], relax)
        self.f1, self.f2 = nn.Linear(df, h[0]), nn.Linear(h[0], h[1])
        self.fm = NonNegLinear(h[1], fuse, relax)  # monotone path into fusion
        self.ff = nn.Linear(h[1], fuse)            # free path into fusion
        self.out = NonNegLinear(fuse, 1, relax)
        self.drop = nn.Dropout(dropout)

    def forward(self, z):
        zm, zf = z[:, self.idx_m] - self.lo_m, z[:, self.idx_f]
        m = self.drop(F.relu(self.m2(self.drop(F.relu(self.m1(zm))))))
        f = self.drop(F.relu(self.f2(self.drop(F.relu(self.f1(zf))))))
        h = F.relu(self.fm(m) + self.ff(f))
        return self.out(h).squeeze(1)


class MLP(nn.Module):
    def __init__(self, d, h=(512, 256, 128), dropout=0.2):
        super().__init__()
        layers, prev = [], d
        for k in h:
            layers += [nn.Linear(prev, k), nn.ReLU(), nn.Dropout(dropout)]
            prev = k
        layers.append(nn.Linear(prev, 1))
        self.net = nn.Sequential(*layers)

    def forward(self, z):
        return self.net(z).squeeze(1)


class LogReg(nn.Module):
    def __init__(self, d):
        super().__init__()
        self.lin = nn.Linear(d, 1)

    def forward(self, z):
        return self.lin(z).squeeze(1)


def clamp_box(z, lo, hi):
    return torch.max(torch.min(z, hi), lo)


def fgsm_rs(model, z, y, eps, lo, hi):
    """FGSM with random start (Wong, Rice & Kolter, 2020)."""
    delta = (torch.rand_like(z) * 2 - 1) * eps
    x = clamp_box(z + delta, lo, hi).requires_grad_(True)
    loss = F.binary_cross_entropy_with_logits(model(x), y)
    (g,) = torch.autograd.grad(loss, x)
    x = x.detach() + 1.25 * eps * g.sign()
    x = torch.max(torch.min(x, z + eps), z - eps)
    return clamp_box(x, lo, hi).detach()


def train_torch(model, Ztr, ytr, Zva, yva, lo, hi, seed, epochs=12, adv=False, wd=0.0, lr=1e-3, bs=256, patience=3):
    torch.manual_seed(seed)
    opt = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=wd)
    Zt, yt = torch.from_numpy(Ztr), torch.from_numpy(ytr).float()
    Zv, yv = torch.from_numpy(Zva), torch.from_numpy(yva).float()
    best, best_state, bad, hist = 1e9, None, 0, []
    g = torch.Generator().manual_seed(seed)
    for ep in range(epochs):
        model.train()
        perm = torch.randperm(len(Zt), generator=g)
        tot = 0.0
        for i in range(0, len(Zt), bs):
            b = perm[i : i + bs]
            xb, yb = Zt[b], yt[b]
            if adv:
                model.eval()
                xa = fgsm_rs(model, xb, yb, EPS_TRAIN, lo, hi)
                model.train()
                loss = 0.5 * F.binary_cross_entropy_with_logits(model(xb), yb) + 0.5 * F.binary_cross_entropy_with_logits(model(xa), yb)
            else:
                loss = F.binary_cross_entropy_with_logits(model(xb), yb)
            opt.zero_grad()
            loss.backward()
            opt.step()
            tot += loss.item() * len(b)
        model.eval()
        with torch.no_grad():
            vl = F.binary_cross_entropy_with_logits(model(Zv), yv).item()
        hist.append({"epoch": ep + 1, "train_loss": round(tot / len(Zt), 5), "val_loss": round(vl, 5)})
        if vl < best - 1e-4:
            best, bad = vl, 0
            best_state = {k: v.clone() for k, v in model.state_dict().items()}
        else:
            bad += 1
            if bad >= patience:
                break
    model.load_state_dict(best_state)
    model.eval()
    return hist


class TorchWrap:
    differentiable = True

    def __init__(self, net):
        self.net = net

    def logits(self, Z):
        with torch.no_grad():
            out = []
            for i in range(0, len(Z), 8192):
                out.append(self.net(torch.as_tensor(Z[i : i + 8192])).numpy())
            return np.concatenate(out)

    def proba(self, Z):
        return 1 / (1 + np.exp(-self.logits(Z)))

    def n_params(self):
        return int(sum(p.numel() for p in self.net.parameters()))


class TreeWrap:
    differentiable = False

    def __init__(self, m):
        self.m = m

    def proba(self, Z):
        return self.m.predict_proba(Z)[:, 1]

    def n_params(self):
        return None


MODEL_INFO = {
    "logreg": {"name": "Logistic Regression", "family": "Linear", "role": "Baseline", "defense": "None"},
    "random_forest": {"name": "Random Forest", "family": "Bagged trees", "role": "Baseline", "defense": "None"},
    "xgboost": {"name": "XGBoost", "family": "Boosted trees", "role": "Baseline", "defense": "None"},
    "lightgbm": {"name": "LightGBM", "family": "Boosted trees", "role": "Baseline", "defense": "None"},
    "mono_xgboost": {"name": "Monotonic XGBoost", "family": "Boosted trees", "role": "Industry defense", "defense": "Monotone constraints on attackable features"},
    "mlp": {"name": "MLP", "family": "Neural network", "role": "Baseline", "defense": "None"},
    "adv_mlp": {"name": "Adversarial MLP", "family": "Neural network", "role": "Defense baseline", "defense": "FGSM-RS adversarial training (eps 0.1)"},
    "shieldnet": {"name": "ShieldNet", "family": "Partially monotone NN", "role": "Ours", "defense": "Monotone on attackable features + FGSM-RS adversarial training"},
    "shieldnet_noat": {"name": "ShieldNet − AT", "family": "Partially monotone NN", "role": "Ablation", "defense": "Monotone only (no adversarial training)"},
    "shieldnet_relaxed": {"name": "ShieldNet relaxed", "family": "Partially monotone NN", "role": "Ablation", "defense": "Same network, weights may go negative (relax 0.7), adversarial training"},
}


def build_and_train(Ztr, ytr, Zva, yva, lo, hi, seed, quick):
    ep = 4 if quick else 12
    trees = 60 if quick else 300
    d = Ztr.shape[1]
    models, cfg, hist = {}, {}, {}

    def timed(key, fn):
        t = time.time()
        out = fn()
        cfg[key]["train_seconds"] = round(time.time() - t, 2)
        return out

    cfg["logreg"] = {"weights": "L2 (weight decay 1e-4)", "optimizer": "Adam lr 1e-3", "epochs": f"≤{ep}, early stop"}
    net = LogReg(d)
    hist["logreg"] = timed("logreg", lambda: train_torch(net, Ztr, ytr, Zva, yva, lo, hi, seed, ep, wd=1e-4))
    models["logreg"] = TorchWrap(net)

    cfg["random_forest"] = {"trees": trees if not quick else 60, "max_depth": 16, "max_features": "sqrt", "min_samples_leaf": 2}
    rf = RandomForestClassifier(n_estimators=200 if not quick else 60, max_depth=16, min_samples_leaf=2, n_jobs=-1, random_state=seed)
    timed("random_forest", lambda: rf.fit(Ztr, ytr))
    cfg["random_forest"]["trees"] = rf.n_estimators
    models["random_forest"] = TreeWrap(rf)

    xgb_kw = dict(n_estimators=trees, max_depth=6, learning_rate=0.1, subsample=0.8, colsample_bytree=0.5, tree_method="hist", eval_metric="logloss", random_state=seed, n_jobs=-1, verbosity=0)
    cfg["xgboost"] = {"trees": trees, "max_depth": 6, "learning_rate": 0.1, "subsample": 0.8, "colsample_bytree": 0.5}
    xg = xgb.XGBClassifier(**xgb_kw)
    timed("xgboost", lambda: xg.fit(Ztr, ytr))
    models["xgboost"] = TreeWrap(xg)

    cfg["lightgbm"] = {"trees": trees, "max_depth": 6, "learning_rate": 0.1, "num_leaves": 63, "colsample_bytree": 0.5}
    lg = lgb.LGBMClassifier(n_estimators=trees, max_depth=6, learning_rate=0.1, num_leaves=63, colsample_bytree=0.5, random_state=seed, verbosity=-1, n_jobs=-1)
    timed("lightgbm", lambda: lg.fit(Ztr, ytr))
    models["lightgbm"] = TreeWrap(lg)

    mono = np.zeros(d, dtype=int)
    mono[ATTACKABLE] = 1
    cfg["mono_xgboost"] = {**cfg["xgboost"], "monotone_constraints": "+1 on 2,151 attackable features"}
    mx = xgb.XGBClassifier(**xgb_kw, monotone_constraints="(" + ",".join(map(str, mono)) + ")")
    timed("mono_xgboost", lambda: mx.fit(Ztr, ytr))
    models["mono_xgboost"] = TreeWrap(mx)

    nn_cfg = {"optimizer": "Adam lr 1e-3", "batch": 256, "epochs": f"≤{ep}, early stop on val loss (patience 3)", "dropout": 0.2}
    cfg["mlp"] = {"layers": f"{d} → 512 → 256 → 128 → 1", **nn_cfg, "adversarial_training": "none"}
    net = MLP(d)
    hist["mlp"] = timed("mlp", lambda: train_torch(net, Ztr, ytr, Zva, yva, lo, hi, seed, ep))
    models["mlp"] = TorchWrap(net)

    cfg["adv_mlp"] = {"layers": f"{d} → 512 → 256 → 128 → 1", **nn_cfg, "adversarial_training": f"FGSM-RS, eps {EPS_TRAIN}, 50% clean / 50% adversarial loss"}
    net = MLP(d)
    hist["adv_mlp"] = timed("adv_mlp", lambda: train_torch(net, Ztr, ytr, Zva, yva, lo, hi, seed, ep, adv=True))
    models["adv_mlp"] = TorchWrap(net)

    sn_layers = "attackable 2151 → 256 → 128 (weights ≥ 0) ‖ protected 230 → 256 → 128 → fusion 64 (≥ 0 from monotone path) → 1 (≥ 0)"
    for key, relax, adv in [("shieldnet", 0.0, True), ("shieldnet_noat", 0.0, False), ("shieldnet_relaxed", RELAX, True)]:
        cfg[key] = {
            "layers": sn_layers,
            **nn_cfg,
            "weight_constraint": "softplus(w) ≥ 0" if relax == 0 else f"softplus(w) − {relax} (may be negative)",
            "adversarial_training": f"FGSM-RS, eps {EPS_TRAIN}, 50/50" if adv else "none",
        }
        net = ShieldNet(ATTACKABLE, PROTECTED, lo.numpy(), relax=relax)
        hist[key] = timed(key, lambda net=net, adv=adv: train_torch(net, Ztr, ytr, Zva, yva, lo, hi, seed, ep, adv=adv))
        models[key] = TorchWrap(net)

    # Independent surrogate for transfer attacks (different seed, never evaluated)
    sur = MLP(d)
    train_torch(sur, Ztr, ytr, Zva, yva, lo, hi, seed + 1000, ep)
    return models, cfg, hist, TorchWrap(sur)


# ═════════════════════════════════════════════════════════════════════════════
# 3. Attacks
# ═════════════════════════════════════════════════════════════════════════════


def pgd(net, Z, y, eps, steps, lo, hi, restarts=1, fgsm=False, seed=0):
    """Untargeted L-inf PGD maximizing BCE; best restart kept per sample."""
    if eps == 0:
        return Z.copy()
    torch.manual_seed(seed)
    lo_t, hi_t = torch.from_numpy(lo), torch.from_numpy(hi)
    out = np.empty_like(Z)
    for i in range(0, len(Z), 4096):
        z = torch.from_numpy(Z[i : i + 4096])
        yt = torch.from_numpy(y[i : i + 4096]).float()
        best_x, best_l = z.clone(), torch.full((len(z),), -1e9)
        for r in range(restarts):
            if fgsm:
                x = z.clone().requires_grad_(True)
                loss = F.binary_cross_entropy_with_logits(net(x), yt, reduction="sum")
                (g,) = torch.autograd.grad(loss, x)
                x = clamp_box(z + eps * g.sign(), lo_t, hi_t)
            else:
                x = clamp_box(z + (torch.rand_like(z) * 2 - 1) * eps, lo_t, hi_t)
                alpha = eps * PGD_ALPHA_FRAC
                for _ in range(steps):
                    x.requires_grad_(True)
                    loss = F.binary_cross_entropy_with_logits(net(x), yt, reduction="sum")
                    (g,) = torch.autograd.grad(loss, x)
                    x = x.detach() + alpha * g.sign()
                    x = clamp_box(torch.max(torch.min(x, z + eps), z - eps), lo_t, hi_t)
            with torch.no_grad():
                l = F.binary_cross_entropy_with_logits(net(x), yt, reduction="none")
            better = l > best_l
            best_x[better], best_l[better] = x[better].detach(), l[better]
        out[i : i + 4096] = best_x.numpy()
    return out


def noise(Z, eps, lo, hi, seed):
    rng = np.random.default_rng(seed)
    return np.clip(Z + eps * np.sign(rng.standard_normal(Z.shape)).astype(np.float32), lo, hi)


def addonly_whitebox(net, Z, hi, kmax):
    """Greedy gradient-guided add-only attack on malware samples. Each step
    raises one attackable feature to its box maximum, choosing the feature
    whose first-order effect lowers the malware logit most. Returns
    detection per k."""
    z = torch.from_numpy(Z.copy())
    hi_t = torch.from_numpy(hi)
    M = torch.as_tensor(ATTACKABLE)
    used = torch.zeros(len(z), len(ATTACKABLE), dtype=torch.bool)
    with torch.no_grad():
        evaded = net(z) < 0
    curve = {0: (~evaded).float().mean().item()}
    detected_by_k = {0: (~evaded).numpy().copy()}
    for k in range(1, kmax + 1):
        x = z.clone().requires_grad_(True)
        net(x).sum().backward()
        g = x.grad[:, M]
        step = (hi_t[M] - z[:, M]).clamp(min=0)
        gain = g * step
        gain[used | (step <= 1e-6)] = float("inf")
        j = gain.argmin(1)
        rows = torch.arange(len(z))
        active = ~evaded
        cols = M[j]
        z[rows[active], cols[active]] += step[rows, j][active]
        used[rows[active], j[active]] = True
        with torch.no_grad():
            evaded |= net(z) < 0
        if k in K_SWEEP:
            curve[k] = (~evaded).float().mean().item()
            detected_by_k[k] = (~evaded).numpy().copy()
    return curve, detected_by_k


N_CW = 500
CW_BSTEPS = 6
CW_ITERS = 150
CW_RADII = [0.5, 1.0, 2.0, 4.0, 8.0]


def cw_l2(net, Z, y, lo, hi, bsteps=CW_BSTEPS, iters=CW_ITERS, lr=0.05, kappa=0.0):
    """Carlini & Wagner L2 attack (IEEE S&P 2017), binary-logit version.

    Minimises ||x' - x||^2 + c * max(s * logit(x') + kappa, 0), with s = +1
    for malware and -1 for benign, by Adam on the perturbation, projecting
    x' onto the realistic box after every step (instead of the tanh change of
    variables, which stalls at features sitting exactly on the box edge, and
    most EMBER features are 0). c is found per file by binary search.
    Returns the smallest L2 change (z-units) that made the model wrong, 0 if
    it was already wrong, inf if no flip was found.
    """
    z0 = torch.from_numpy(Z.copy())
    s = torch.from_numpy(2 * y.astype(np.float32) - 1)
    lo_t, hi_t = torch.from_numpy(lo), torch.from_numpy(hi)
    n = len(z0)
    with torch.no_grad():
        wrong0 = (s * net(z0)) < 0
    best = torch.full((n,), float("inf"))
    best[wrong0] = 0.0
    c = torch.full((n,), 1.0)
    c_lo = torch.zeros(n)
    c_hi = torch.full((n,), float("inf"))
    for _ in range(bsteps):
        delta = torch.zeros_like(z0, requires_grad=True)
        opt = torch.optim.Adam([delta], lr=lr)
        succ = torch.zeros(n, dtype=torch.bool)
        for _ in range(iters):
            x = clamp_box(z0 + delta, lo_t, hi_t)
            f = torch.clamp(s * net(x) + kappa, min=0)
            loss = (((x - z0) ** 2).sum(1) + c * f).sum()
            opt.zero_grad()
            loss.backward()
            opt.step()
            with torch.no_grad():
                x = clamp_box(z0 + delta, lo_t, hi_t)
                adv = (s * net(x)) < 0
                dist = (x - z0).norm(dim=1)
                imp = adv & (dist < best)
                best[imp] = dist[imp]
                succ |= adv
        c_hi = torch.where(succ, torch.minimum(c_hi, c), c_hi)
        c_lo = torch.where(~succ, torch.maximum(c_lo, c), c_lo)
        c = torch.where(torch.isfinite(c_hi), (c_lo + c_hi) / 2, c * 10)
    return best.numpy()


BENIGN_POOL = None  # set from training data in main(): attackable features most typical of benign files


def addonly_blackbox(proba, Z, hi, kmax, seed):
    """Model-agnostic greedy add-only search using only output scores.

    Gray-box knowledge: the attacker knows which attackable features are
    common in benign software (public statistics), not the model. Each step,
    every not-yet-evaded sample tries BB_CANDIDATES features (3/4 from the
    benign-typical pool, 1/4 uniformly random) and keeps the one that lowers
    the malware score most. Same budget for every model."""
    rng = np.random.default_rng(seed)
    pool = BENIGN_POOL if BENIGN_POOL is not None else ATTACKABLE
    n_pool = (BB_CANDIDATES * 3) // 4
    z = Z.copy()
    n = len(z)
    p = proba(z)
    evaded = p < 0.5
    curve = {0: float((~evaded).mean())}
    det = {0: ~evaded.copy()}
    queries = 0
    for k in range(1, kmax + 1):
        act = np.where(~evaded)[0]
        if len(act):
            for s in range(0, len(act), 256):
                rows = act[s : s + 256]
                cand = np.concatenate(
                    [
                        pool[rng.integers(0, len(pool), (len(rows), n_pool))],
                        ATTACKABLE[rng.integers(0, len(ATTACKABLE), (len(rows), BB_CANDIDATES - n_pool))],
                    ],
                    axis=1,
                )
                batch = np.repeat(z[rows], BB_CANDIDATES, axis=0)
                rr = np.arange(len(batch))
                cc = cand.reshape(-1)
                batch[rr, cc] = np.maximum(batch[rr, cc], hi[cc])
                pb = proba(batch).reshape(len(rows), BB_CANDIDATES)
                queries += batch.shape[0]
                best = pb.argmin(1)
                bj = cand[np.arange(len(rows)), best]
                z[rows, bj] = np.maximum(z[rows, bj], hi[bj])
                p[rows] = pb[np.arange(len(rows)), best]
        evaded |= p < 0.5
        if k in K_SWEEP:
            curve[k] = float((~evaded).mean())
            det[k] = ~evaded.copy()
    return curve, det, queries


# ═════════════════════════════════════════════════════════════════════════════
# 4. Statistics
# ═════════════════════════════════════════════════════════════════════════════


def boot_ci(correct: np.ndarray, rng, B=1000):
    n = len(correct)
    if n == 0:
        return [None, None]
    idx = rng.integers(0, n, (B, n))
    m = correct[idx].mean(1)
    return [float(np.percentile(m, 2.5)), float(np.percentile(m, 97.5))]


def mcnemar(a: np.ndarray, b: np.ndarray):
    """Exact McNemar test. a, b: per-sample correctness (bool)."""
    n01 = int(np.sum(a & ~b))  # a right, b wrong
    n10 = int(np.sum(~a & b))
    if n01 + n10 == 0:
        return {"a_only": 0, "b_only": 0, "p": 1.0}
    return {"a_only": n01, "b_only": n10, "p": float(binomtest(n01, n01 + n10, 0.5).pvalue)}


def r4(v, d=4):
    return None if v is None else round(float(v), d)


# ═════════════════════════════════════════════════════════════════════════════
# 5. One full run
# ═════════════════════════════════════════════════════════════════════════════


def run_seed(seed, data, quick, log):
    Ztr, ytr, Zva, yva, Zte, yte, prep = data
    lo, hi = prep.lo, prep.hi
    t0 = time.time()
    log(f"[seed {seed}] training 10 models + surrogate")
    models, cfg, hist, sur = build_and_train(Ztr, ytr, Zva, yva, torch.from_numpy(lo), torch.from_numpy(hi), seed, quick)
    log(f"[seed {seed}] trained in {time.time() - t0:.0f}s")
    rng = np.random.default_rng(seed)

    n_att = 400 if not quick else 150
    mal_idx = np.where(yte == 1)[0]
    att_idx = rng.choice(mal_idx, min(n_att, len(mal_idx)), replace=False)
    Zmal = Zte[att_idx]

    # Transfer examples crafted once on the surrogate, shared by all models
    transfer = {e: pgd(sur.net, Zte, yte, e, PGD_STEPS, lo, hi, seed=seed) for e in EPS_SWEEP}
    noisy = {e: noise(Zte, e, lo, hi, seed) for e in EPS_SWEEP}

    res = {}
    for key, m in models.items():
        t = time.time()
        r = {}
        pr = m.proba(Zte)
        pred = (pr >= 0.5).astype(int)
        corr = pred == yte
        fpr_c, tpr_c, _ = roc_curve(yte, pr)
        r["clean"] = {
            "accuracy": float(corr.mean()),
            "accuracy_ci": boot_ci(corr, rng),
            "roc_auc": float(roc_auc_score(yte, pr)),
            "f1": float(f1_score(yte, pred)),
            "tpr": float(pred[yte == 1].mean()),
            "fpr": float(pred[yte == 0].mean()),
            "tpr_at_1pct_fpr": float(np.interp(0.01, fpr_c, tpr_c)),
        }
        tl = time.perf_counter()
        m.proba(Zte[:2000])
        r["latency_ms_per_1k"] = (time.perf_counter() - tl) / 2.0 * 1000
        r["n_params"] = m.n_params()
        r["size_kb"] = len(pickle.dumps(m.net.state_dict() if hasattr(m, "net") else m.m)) / 1024
        r["_corr_clean"] = corr

        # T1: per-sample worst case over every attack run against the model
        r["t1_transfer"], r["t1_noise"], r["t1_worst"] = {}, {}, {}
        if m.differentiable:
            r["t1_whitebox"] = {}
            c_fg = (m.proba(pgd(m.net, Zte, yte, EPS_HEAD, 1, lo, hi, fgsm=True)) >= 0.5).astype(int) == yte
            r["t1_fgsm_head"] = float(c_fg.mean())
        for e in EPS_SWEEP:
            c_tr = (m.proba(transfer[e]) >= 0.5).astype(int) == yte
            r["t1_transfer"][str(e)] = float(c_tr.mean())
            r["t1_noise"][str(e)] = float(((m.proba(noisy[e]) >= 0.5).astype(int) == yte).mean())
            c_w = c_tr
            if m.differentiable:
                c_wb = (m.proba(pgd(m.net, Zte, yte, e, PGD_STEPS, lo, hi, seed=seed)) >= 0.5).astype(int) == yte
                r["t1_whitebox"][str(e)] = float(c_wb.mean())
                c_w = c_tr & c_wb
                if e == EPS_HEAD:
                    r["t1_whitebox_ci"] = boot_ci(c_wb, rng)
                    c_w = c_w & c_fg
            r["t1_worst"][str(e)] = float(c_w.mean())
            if e == EPS_HEAD:
                r["_corr_t1"] = c_w
                r["t1_transfer_ci"] = boot_ci(c_tr, rng)
                r["t1_worst_ci"] = boot_ci(c_w, rng)
        if m.differentiable:
            strong = pgd(m.net, Zte[:3000], yte[:3000], EPS_HEAD, 100 if not quick else 30, lo, hi, restarts=3 if not quick else 1, seed=seed)
            r["t1_pgd100_head_subset"] = float(((m.proba(strong) >= 0.5).astype(int) == yte[:3000]).mean())
            r["t1_pgd20_head_subset"] = float(((m.proba(pgd(m.net, Zte[:3000], yte[:3000], EPS_HEAD, PGD_STEPS, lo, hi, seed=seed)) >= 0.5).astype(int) == yte[:3000]).mean())
            big = pgd(m.net, Zte[:3000], yte[:3000], 3.0, PGD_STEPS, lo, hi, seed=seed)
            r["t1_whitebox_eps3"] = float(((m.proba(big) >= 0.5).astype(int) == yte[:3000]).mean())

        # T2
        kmax = max(K_SWEEP)
        bb_curve, bb_det, q = addonly_blackbox(m.proba, Zmal, hi, kmax, seed)
        r["t2_blackbox"] = {str(k): v for k, v in bb_curve.items()}
        r["t2_queries"] = q
        worst_det = bb_det
        if m.differentiable:
            wb_curve, wb_det = addonly_whitebox(m.net, Zmal, hi, kmax)
            r["t2_whitebox"] = {str(k): v for k, v in wb_curve.items()}
            worst_det = {k: wb_det[k] & bb_det[k] for k in K_SWEEP}
        r["t2_worst"] = {str(k): float(worst_det[k].mean()) for k in K_SWEEP}
        r["t2_worst_ci"] = boot_ci(worst_det[K_HEAD].astype(float), rng)
        r["_corr_t2"] = worst_det[K_HEAD]
        # Attack 3: Carlini & Wagner, smallest change that flips the answer
        if m.differentiable:
            cw_idx = rng.choice(len(Zte), min(N_CW, len(Zte)), replace=False)
            d2 = cw_l2(m.net, Zte[cw_idx], yte[cw_idx], lo, hi, bsteps=CW_BSTEPS if not quick else 3, iters=CW_ITERS if not quick else 60)
            fin = np.isfinite(d2) & (d2 > 0)
            r["cw"] = {
                "n_files": int(len(cw_idx)),
                "share_flipped": float(np.isfinite(d2).mean()),
                "median_change_to_flip": float(np.median(d2[fin])) if fin.any() else None,
                "still_correct_at": {str(rad): float((d2 > rad).mean()) for rad in CW_RADII},
            }
        r["eval_seconds"] = round(time.time() - t, 1)
        res[key] = r
        log(
            f"[seed {seed}] {key:<18} clean {r['clean']['accuracy']:.3f}  "
            f"T1-xfer {r['t1_transfer'][str(EPS_HEAD)]:.3f}  "
            f"T1-wb {r.get('t1_whitebox', {}).get(str(EPS_HEAD), float('nan')):.3f}  "
            f"T1-worst {r['t1_worst'][str(EPS_HEAD)]:.3f}  "
            f"T2@{K_HEAD} {r['t2_worst'][str(K_HEAD)]:.3f}  ({r['eval_seconds']}s)"
        )

    # Monotonicity certificate for the ShieldNet variants. Three independent
    # checks, reported as counts so they can be read without math:
    #   1. weights: how many weights on the attackable path are negative
    #   2. gradients: for every (file, attackable feature) pair, does adding a
    #      little of that feature raise, keep, or lower the score
    #   3. edits: random multi-feature additions, did any lower the score
    # A gradient of exactly 0 means the feature has no effect on that file
    # (every neuron it feeds is switched off), which is allowed.
    cert = {}
    n_cert = min(2000, len(Zte))
    Zc = Zte[:n_cert]
    for key in ["shieldnet", "shieldnet_noat", "shieldnet_relaxed"]:
        net = models[key].net
        x = torch.from_numpy(Zc.copy()).requires_grad_(True)
        net(x).sum().backward()
        g = x.grad[:, ATTACKABLE].numpy().astype(np.float64)
        w = np.concatenate([l.weight().detach().numpy().ravel() for l in net.modules() if isinstance(l, NonNegLinear)])
        base = models[key].logits(Zc)
        crng = np.random.default_rng(seed)
        changes = []
        for _ in range(20):
            Zp = Zc.copy()
            cols = crng.choice(ATTACKABLE, 50, replace=False)
            frac = crng.uniform(0, 1, (n_cert, 50)).astype(np.float32)
            Zp[:, cols] = Zp[:, cols] + frac * np.maximum(hi[cols] - Zp[:, cols], 0)
            changes.append(models[key].logits(Zp) - base)
        ch = np.concatenate(changes).astype(np.float64)
        tol = 1e-5  # float32 rounding on logits of size ~1-10
        n_lowered = int((ch < -tol).sum())
        cert[key] = {
            "n_files": int(n_cert),
            "n_monotone_weights": int(w.size),
            "n_negative_weights": int((w < 0).sum()),
            "min_weight_on_monotone_path": float(w.min()),
            "n_gradients_checked": int(g.size),
            "share_gradients_positive": float((g > 0).mean()),
            "share_gradients_zero": float((g == 0).mean()),
            "share_gradients_negative": float((g < 0).mean()),
            "min_gradient_wrt_attackable": float(g.min()),
            "n_random_edits": int(ch.size),
            "n_edits_lowered_score": n_lowered,
            "n_edits_raised_score": int((ch > tol).sum()),
            "worst_logit_change_under_random_additions": float(ch.min()),
            "mean_logit_change_under_random_additions": float(ch.mean()),
            "certified": bool((w < 0).sum() == 0 and (g < 0).sum() == 0 and n_lowered == 0),
        }

    # Keep the seed-42 neural models so the certificate can be re-checked later
    if seed == 42:
        mdir = ROOT / "results" / "models"
        mdir.mkdir(parents=True, exist_ok=True)
        for key, m in models.items():
            if hasattr(m, "net"):
                torch.save(m.net.state_dict(), mdir / f"seed{seed}_{key}.pt")

    # McNemar vs ShieldNet
    sig = {}
    sn = res["shieldnet"]
    for key, r in res.items():
        if key == "shieldnet":
            continue
        sig[key] = {
            "clean": mcnemar(sn["_corr_clean"], r["_corr_clean"]),
            "t1_worst": mcnemar(sn["_corr_t1"], r["_corr_t1"]),
            "t2_worst": mcnemar(sn["_corr_t2"], r["_corr_t2"]),
        }

    for r in res.values():
        for k in [k for k in r if k.startswith("_")]:
            del r[k]
    return {"models": res, "config": cfg, "history": hist, "certificate": cert, "significance": sig, "n_attack_malware": int(len(att_idx)), "seconds": round(time.time() - t0, 1)}


# ═════════════════════════════════════════════════════════════════════════════
# 6. Sanity checks, gate, aggregation
# ═════════════════════════════════════════════════════════════════════════════


def sanity_checks(run):
    m = run["models"]
    tol = 0.01
    out = []

    def add(cid, name, passed, detail):
        out.append({"id": cid, "name": name, "passed": bool(passed), "detail": detail})

    names = lambda ks: ", ".join(MODEL_INFO[k]["name"] for k in ks)  # noqa: E731
    mlp = m["mlp"]
    add("S1", "The attack can break an undefended model", mlp["t1_whitebox_eps3"] < 0.10,
        f"With very large nudges (3.0), the plain MLP is right on only {mlp['t1_whitebox_eps3'] * 100:.1f}% of files. "
        "An attack that could not do this would be broken. Pass needs under 10%.")
    bad = [k for k, r in m.items() if "t1_fgsm_head" in r and r["t1_whitebox"][str(EPS_HEAD)] > r["t1_fgsm_head"] + tol]
    add("S2", "Twenty attack steps beat one", not bad,
        "For every neural model, the 20-step nudge attack was at least as strong as the 1-step version."
        if not bad else f"The 20-step attack was weaker than 1 step for: {names(bad)}.")
    bad = [k for k, r in m.items() if "t1_pgd100_head_subset" in r and r["t1_pgd100_head_subset"] > r["t1_pgd20_head_subset"] + tol]
    add("S3", "A longer attack does not look weaker", not bad,
        "Running 100 steps with 3 restarts never made a model look more robust than 20 steps did (1-point tolerance)."
        if not bad else f"100 steps looked weaker than 20 for: {names(bad)}.")
    bad = [k for k, r in m.items() if "t1_whitebox" in r and r["t1_whitebox"][str(EPS_HEAD)] > r["t1_transfer"][str(EPS_HEAD)] + tol]
    add("S4", "The model's own gradients are not hiding weaknesses", not bad,
        "Attacks that use each model's own gradients were at least as strong as attacks built on a separate model."
        if not bad else (
            f"For {names(bad)}, an attack built on a separate model did better than the model's own gradients. "
            "This can mean the gradients under-state the risk, so every small-nudge result counts a file as safe only if it survived both attacks."
        ))
    bad = []
    for k, r in m.items():
        for curve in [r["t1_worst"], r["t2_worst"]]:
            if curve is None:
                continue
            v = list(curve.values())
            if any(v[i + 1] > v[i] + 0.005 for i in range(len(v) - 1)):
                bad.append(k)
                break
    bad = sorted(set(bad))
    trees = [k for k in bad if not run["models"][k].get("t1_whitebox")]
    add("S5", "Bigger attacks never help the defender", not bad,
        "For every model, accuracy stayed the same or fell as the attack got bigger."
        if not bad else (
            f"Accuracy rose slightly with a bigger attack for: {names(bad)}."
            + (" For tree models each nudge size uses a separately built set of attacked files, so small wiggles are expected; it means their curves are less precise." if trees == bad else "")
        ))
    bad = [k for k, r in m.items() if "t1_whitebox" in r and r["t1_noise"][str(EPS_HEAD)] + tol < r["t1_whitebox"][str(EPS_HEAD)]]
    add("S6", "Random noise hurts less than a real attack", not bad,
        "Random nudges of the same size did less damage than the attack, for every neural model."
        if not bad else f"Random noise did more damage than the attack for: {names(bad)}.")
    cw = mlp.get("cw")
    if cw:
        add("S8", "The strongest attack (C&W) can break an undefended model", cw["share_flipped"] >= 0.9,
            f"With no size limit, C&W found a change that fools the plain MLP on {cw['share_flipped'] * 100:.1f}% of {cw['n_files']} files. Pass needs at least 90%.")
    c = run["certificate"]["shieldnet"]
    add("S7", "ShieldNet's no-lowering guarantee holds", c["certified"],
        f"{c['n_negative_weights']:,} of {c['n_monotone_weights']:,} weights on the 'adding' path are negative; "
        f"{c['share_gradients_negative'] * 100:.2f}% of {c['n_gradients_checked']:,} single-feature checks lower the score; "
        f"{c['n_edits_lowered_score']:,} of {c['n_random_edits']:,} random edits lowered it.")
    return out


def summarize(runs):
    keys = list(runs[0]["models"].keys())
    summ = {}
    for k in keys:
        rs = [r["models"][k] for r in runs]

        def stat(get):
            v = [get(x) for x in rs]
            v = [x for x in v if x is not None]
            if not v:
                return None
            return {"mean": float(np.mean(v)), "std": float(np.std(v)), "values": [float(x) for x in v]}

        summ[k] = {
            "clean_accuracy": stat(lambda x: x["clean"]["accuracy"]),
            "roc_auc": stat(lambda x: x["clean"]["roc_auc"]),
            "fpr": stat(lambda x: x["clean"]["fpr"]),
            "t1_transfer_head": stat(lambda x: x["t1_transfer"][str(EPS_HEAD)]),
            "t1_worst_head": stat(lambda x: x["t1_worst"][str(EPS_HEAD)]),
            "t1_whitebox_head": stat(lambda x: x.get("t1_whitebox", {}).get(str(EPS_HEAD))),
            "t2_worst_head": stat(lambda x: x["t2_worst"][str(K_HEAD)]),
        }
    return summ


def gate(summary):
    th = PREREG["thresholds"]
    out = {}
    for k, s in summary.items():
        checks = {
            "R1": s["clean_accuracy"]["mean"] >= th["r1_acc"] and s["roc_auc"]["mean"] >= th["r1_auc"],
            "R2": s["t1_worst_head"]["mean"] >= th["r2"],
            "R3": s["t2_worst_head"]["mean"] >= th["r3"],
            "R4": s["fpr"]["mean"] <= th["r4"],
            "R5": (s["t2_worst_head"]["std"] <= th["r5"]) if len(s["t2_worst_head"]["values"]) > 1 else None,
        }
        values = {
            "R1": [s["clean_accuracy"]["mean"], s["roc_auc"]["mean"]],
            "R2": s["t1_worst_head"]["mean"],
            "R3": s["t2_worst_head"]["mean"],
            "R4": s["fpr"]["mean"],
            "R5": s["t2_worst_head"]["std"] if len(s["t2_worst_head"]["values"]) > 1 else None,
        }
        failed = [r for r, v in checks.items() if v is False]
        pending = [r for r, v in checks.items() if v is None]
        out[k] = {
            "checks": checks,
            "values": values,
            "verdict": "BLOCKED" if failed else ("PROVISIONAL" if pending else "DEPLOY"),
        }
    return out


def select_best(summary):
    th = PREREG["thresholds"]
    elig = [
        k for k, s in summary.items()
        if s["clean_accuracy"]["mean"] >= th["r1_acc"] and s["roc_auc"]["mean"] >= th["r1_auc"] and s["fpr"]["mean"] <= th["r4"]
    ]
    if not elig:
        return None, elig
    best = max(elig, key=lambda k: (summary[k]["t2_worst_head"]["mean"], summary[k]["t1_worst_head"]["mean"]))
    return best, elig


# ═════════════════════════════════════════════════════════════════════════════
# 7. Main
# ═════════════════════════════════════════════════════════════════════════════


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seeds", type=int, default=3)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--synthetic", action="store_true", help="ignore the EMBER subset and use generated data")
    args = ap.parse_args()
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    logbuf = io.StringIO()

    def log(msg):
        line = f"{time.strftime('%H:%M:%S')}  {msg}"
        print(line, flush=True)
        logbuf.write(line + "\n")

    T = time.time()
    log("loading data")
    X, y, n_tr, n_va, n_te, dsinfo = load_data(args.quick, force_synthetic=args.synthetic)
    Xtr, ytr = X[:n_tr], y[:n_tr]
    Xva, yva = X[n_tr : n_tr + n_va], y[n_tr : n_tr + n_va]
    Xte, yte = X[n_tr + n_va :], y[n_tr + n_va :]
    prep = Prep().fit(Xtr)
    data = (prep(Xtr), ytr, prep(Xva), yva, prep(Xte), yte, prep)
    # Feasible box upper edge = largest value observed anywhere, so clipping
    # can never lower a feature (which would be a removal, not an addition).
    prep.hi = np.maximum.reduce([data[0].max(0), data[2].max(0), data[4].max(0)]).astype(np.float32)

    global BENIGN_POOL
    Ztr_ = data[0]
    gap = Ztr_[ytr == 0][:, ATTACKABLE].mean(0) - Ztr_[ytr == 1][:, ATTACKABLE].mean(0)
    BENIGN_POOL = ATTACKABLE[np.argsort(-gap)[:300]]
    dsinfo.update(
        {
            "n_train": int(n_tr), "n_val": int(n_va), "n_test": int(n_te), "n_features": int(X.shape[1]),
            "malware_share_test": float(yte.mean()),
            "groups": [{"name": n, "size": s, "attackable": a} for n, s, a in GROUPS],
            "n_attackable": int(len(ATTACKABLE)), "n_protected": int(len(PROTECTED)),
            "locked_inside_attackable_groups": "string average length and string entropy (they can go down when strings are added)",
            "preprocessing": "log1p, then standardize with training mean/std (both increasing per feature)",
            "nonzero_share": float((Xtr > 0).mean()),
        }
    )
    log(f"data: {dsinfo['source']}  train {n_tr}  val {n_va}  test {n_te}  features {X.shape[1]}")

    seeds = [42 + i for i in range(args.seeds)]
    runs = [run_seed(s, data, args.quick, log) for s in seeds]
    primary = runs[0]
    summary = summarize(runs)
    checks = sanity_checks(primary)
    gates = gate(summary)
    best, eligible = select_best(summary)

    report = {
        "version": 2,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "runtime_seconds": round(time.time() - T, 1),
        "quick": bool(args.quick),
        "environment": {
            "python": platform.python_version(), "torch": torch.__version__, "xgboost": xgb.__version__,
            "lightgbm": lgb.__version__, "numpy": np.__version__, "cpu_threads": torch.get_num_threads(), "platform": platform.platform(),
        },
        "seeds": seeds,
        "dataset": dsinfo,
        "prereg": PREREG,
        "protocol": {
            "eps_sweep": EPS_SWEEP, "eps_headline": EPS_HEAD, "k_sweep": K_SWEEP, "k_headline": K_HEAD,
            "blackbox_candidates_per_step": BB_CANDIDATES, "pgd_steps": PGD_STEPS,
            "pgd_step_size": f"{PGD_ALPHA_FRAC} × eps", "eps_train": EPS_TRAIN,
            "n_attack_malware": primary["n_attack_malware"],
            "feature_box": "Attacked values always stay between 0 and the largest value seen in the data, so every attacked file is still a realistic one",
            "units": "Nudge sizes are in 'standard units': 0.1 means each number moves by at most one tenth of how much that number usually varies between files",
            "t1": (
                "Every number describing the file may move up or down by at most the nudge size. "
                "A file counts as safe only if it survived every nudge attack run on that model: an attack built on a separate model "
                "(the same attacked files for everyone) and, for neural models, attacks that use the model's own gradients (20 steps, and 1 step). "
                "Random nudges of the same size are measured separately as a comparison"
            ),
            "t2": (
                "Malware files only. Each step the attacker adds one harmless-looking part (raises one attackable number to the largest value seen in real files), "
                "and stops as soon as the file is labelled safe. Attacker 1 can see inside the model and picks the part that helps most. "
                "Attacker 2 only sees the final score and tries 32 parts per step, mostly ones common in clean software. "
                "A malware file counts as caught only if neither attacker got it through"
            ),
            "cw": (
                f"Carlini & Wagner L2 attack on {N_CW} random test files per neural model: for each file, search for the smallest overall change "
                f"(L2 distance, standard units, every number may move up or down) that makes the model wrong. {CW_BSTEPS} rounds of binary search "
                f"on the trade-off weight, {CW_ITERS} Adam steps each, realistic values only. Supplementary: added after the rules were fixed, "
                "so it is not part of the winner rule or the release gate"
            ),
            "cw_radii": CW_RADII,
            "statistics": (
                "Likely ranges are 95% ranges from re-sampling the test files 1,000 times. "
                "'Chance it's luck' comes from an exact McNemar test that compares two models on the same files. "
                "'±' is the spread across three training runs"
            ),
        },
        "models_info": MODEL_INFO,
        "config": primary["config"],
        "history": primary["history"],
        "primary": primary["models"],
        "summary": summary,
        "significance": primary["significance"],
        "certificate": primary["certificate"],
        "sanity": checks,
        "gate": gates,
        "best_model": best,
        "eligible_models": eligible,
        "per_seed_seconds": [r["seconds"] for r in runs],
        "log": logbuf.getvalue().splitlines()[-60:],
    }

    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [clean(v) for v in o]
        if isinstance(o, (np.floating, float)):
            # 6 significant figures: keeps tiny values (e.g. 3.2e-07) instead of rounding them to 0
            return float(f"{float(o):.6g}")
        if isinstance(o, (np.integer,)):
            return int(o)
        if isinstance(o, np.bool_):
            return bool(o)
        return o

    report = clean(report)
    (ROOT / "results").mkdir(exist_ok=True)
    if args.quick:
        # Smoke tests never overwrite the published full report
        (ROOT / "results" / "report_quick.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        log("quick run: wrote results/report_quick.json only (published report untouched)")
        return
    (ROOT / "results" / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    pub = ROOT / "frontend" / "public"
    pub.mkdir(parents=True, exist_ok=True)
    (pub / "report.json").write_text(json.dumps(report), encoding="utf-8")

    legacy = {
        k: {
            "accuracy": s["clean_accuracy"]["mean"], "roc_auc": s["roc_auc"]["mean"],
            "robustness": s["t2_worst_head"]["mean"], "t1_transfer": s["t1_transfer_head"]["mean"],
            "t1_worst": s["t1_worst_head"]["mean"],
            "t1_whitebox": (s["t1_whitebox_head"] or {}).get("mean"),
        }
        for k, s in summary.items()
    }
    (ROOT / "results" / "metrics.json").write_text(json.dumps(clean(legacy), indent=2), encoding="utf-8")

    log("─" * 78)
    log(f"{'model':<20}{'clean':>9}{'T1 xfer':>10}{'T1 wb':>9}{'T1 worst':>10}{'T2@20':>9}{'FPR':>8}  gate")
    for k, s in summary.items():
        wb = s["t1_whitebox_head"]["mean"] if s["t1_whitebox_head"] else float("nan")
        log(
            f"{k:<20}{s['clean_accuracy']['mean']:>9.3f}{s['t1_transfer_head']['mean']:>10.3f}{wb:>9.3f}"
            f"{s['t1_worst_head']['mean']:>10.3f}{s['t2_worst_head']['mean']:>9.3f}{s['fpr']['mean']:>8.3f}  {gates[k]['verdict']}"
        )
    log("sanity: " + "  ".join(f"{c['id']}={'PASS' if c['passed'] else 'FAIL'}" for c in checks))
    log(f"best model by pre-registered rule: {best}")
    log(f"wrote results/report.json, results/metrics.json, frontend/public/report.json in {time.time() - T:.0f}s")


if __name__ == "__main__":
    main()
