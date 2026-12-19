"""
build_ember_subset.py
=====================

Builds a real-data subset from the EMBER 2018 (feature version 2) release.

    python scripts/build_ember_subset.py

Input : data/ember2018_raw/ember_dataset_2018_2.tar.bz2   (official release, 1.6 GB)
Output: data/ember2018/subset.npz

What it does
------------
1. Streams the archive once (no 9 GB extraction to disk).
2. Uniform random sample (reservoir) of labelled files:
     35,000 from the EMBER training files (Jan-Oct 2018)  -> train + validation
     10,000 from the EMBER test file       (Nov-Dec 2018) -> test
   so the test files are later in time than the training files, like a real
   deployment. Unlabelled files (label -1) are skipped.
3. Converts each file's raw features into EMBER's 2,381-number layout, with
   two deliberate differences from ember.PEFeatureExtractor, so that "adding
   a part to a file" can only increase numbers (needed for the add-only
   threat model and for ShieldNet's guarantee):
     - histograms and printable-character distributions are raw counts, not
       normalised (normalising makes an addition lower other bins)
     - feature hashing is unsigned (alternate_sign=False); EMBER's default
       signed hashing lets an added import subtract from a bucket
   Group sizes and order are identical to EMBER v2:
     byte histogram 256, byte-entropy 256, strings 104, general 10,
     header 62, section 255, imports 1280, exports 128, data directories 30.

Reference: Anderson & Roth, "EMBER: An Open Dataset for Training Static PE
Malware Machine Learning Models", arXiv:1804.04637.
"""

from __future__ import annotations

import json
import re
import sys
import tarfile
import time
from pathlib import Path

import numpy as np
from scipy import sparse
from sklearn.feature_extraction import FeatureHasher

ROOT = Path(__file__).resolve().parent.parent
ARCHIVE = ROOT / "data" / "ember2018_raw" / "ember_dataset_2018_2.tar.bz2"
OUT = ROOT / "data" / "ember2018" / "subset.npz"

N_TRAINPOOL = 35_000
N_TEST = 10_000
SEED = 42
LABEL_RE = re.compile(rb'"label":\s*(-?\d)')

HEADER_NUMERIC = [
    "major_image_version", "minor_image_version", "major_linker_version", "minor_linker_version",
    "major_operating_system_version", "minor_operating_system_version", "major_subsystem_version",
    "minor_subsystem_version", "sizeof_code", "sizeof_headers", "sizeof_heap_commit",
]
GENERAL = ["size", "vsize", "has_debug", "exports", "imports", "has_relocations", "has_resources", "has_signature", "has_tls", "symbols"]


def H(n, kind="string"):
    return FeatureHasher(n, input_type=kind, alternate_sign=False)


def sample(archive: Path):
    """One pass over the archive; reservoir-sample raw JSON lines."""
    rng = np.random.default_rng(SEED)
    pools = {"train": [], "test": []}
    caps = {"train": N_TRAINPOOL, "test": N_TEST}
    seen = {"train": 0, "test": 0}
    skipped_unlabelled = 0
    t0 = time.time()
    with tarfile.open(archive, mode="r|bz2") as tar:
        for member in tar:
            name = member.name.rsplit("/", 1)[-1]
            if not name.endswith(".jsonl"):
                continue
            part = "test" if name.startswith("test_features") else "train" if name.startswith("train_features") else None
            if part is None:
                continue
            print(f"  reading {name} ({member.size / 1e9:.2f} GB)", flush=True)
            f = tar.extractfile(member)
            for line in f:
                m = LABEL_RE.search(line)
                if not m or m.group(1) == b"-1":
                    skipped_unlabelled += 1
                    continue
                seen[part] += 1
                pool, cap = pools[part], caps[part]
                if len(pool) < cap:
                    pool.append(line)
                else:
                    j = rng.integers(0, seen[part])
                    if j < cap:
                        pool[j] = line
            print(f"    labelled so far: train {seen['train']:,} · test {seen['test']:,} · {time.time() - t0:.0f}s", flush=True)
    return pools, seen, skipped_unlabelled


def vectorize(records):
    n = len(records)
    dense = np.zeros((n, 256 + 256 + 104 + 10), dtype=np.float32)
    hdr_num = np.zeros((n, 1 + len(HEADER_NUMERIC)), dtype=np.float32)
    sec_gen = np.zeros((n, 5), dtype=np.float32)
    dd = np.zeros((n, 30), dtype=np.float32)
    machine, chars, subsys, dllc, magic = [], [], [], [], []
    s_size, s_ent, s_vsz, s_entry, s_props = [], [], [], [], []
    libs, funcs, exps = [], [], []
    y = np.zeros(n, dtype=np.int64)
    months = []
    for i, r in enumerate(records):
        y[i] = int(r["label"])
        months.append(r.get("appeared", ""))
        dense[i, 0:256] = r.get("histogram", [0] * 256)
        dense[i, 256:512] = r.get("byteentropy", [0] * 256)
        s = r.get("strings", {})
        # EMBER order: numstrings, avlength, printables, printabledist[96], entropy, paths, urls, registry, MZ
        dense[i, 512] = s.get("numstrings", 0)
        dense[i, 513] = s.get("avlength", 0)
        dense[i, 514] = s.get("printables", 0)
        dense[i, 515:611] = s.get("printabledist", [0] * 96)
        dense[i, 611] = s.get("entropy", 0)
        dense[i, 612] = s.get("paths", 0)
        dense[i, 613] = s.get("urls", 0)
        dense[i, 614] = s.get("registry", 0)
        dense[i, 615] = s.get("MZ", 0)
        g = r.get("general", {})
        dense[i, 616:626] = [g.get(k, 0) for k in GENERAL]

        h = r.get("header", {})
        coff, opt = h.get("coff", {}), h.get("optional", {})
        hdr_num[i, 0] = coff.get("timestamp", 0)
        hdr_num[i, 1:] = [opt.get(k, 0) for k in HEADER_NUMERIC]
        machine.append([str(coff.get("machine", ""))])
        chars.append([str(c) for c in coff.get("characteristics", [])])
        subsys.append([str(opt.get("subsystem", ""))])
        dllc.append([str(c) for c in opt.get("dll_characteristics", [])])
        magic.append([str(opt.get("magic", ""))])

        sec = r.get("section", {})
        sections = sec.get("sections", [])
        entry = sec.get("entry", "")
        sec_gen[i] = [
            len(sections),
            sum(1 for x in sections if x.get("size", 0) == 0),
            sum(1 for x in sections if x.get("name", "") == ""),
            sum(1 for x in sections if "MEM_READ" in x.get("props", []) and "MEM_EXECUTE" in x.get("props", [])),
            sum(1 for x in sections if "MEM_WRITE" in x.get("props", [])),
        ]
        s_size.append([(x.get("name", ""), max(0.0, float(x.get("size", 0)))) for x in sections])
        s_ent.append([(x.get("name", ""), max(0.0, float(x.get("entropy", 0)))) for x in sections])
        s_vsz.append([(x.get("name", ""), max(0.0, float(x.get("vsize", 0)))) for x in sections])
        s_entry.append([entry])
        props = [p for x in sections if x.get("name", "") == entry for p in x.get("props", [])]
        s_props.append(props)

        imp = r.get("imports", {}) or {}
        libs.append(list({l.lower() for l in imp.keys()}))
        funcs.append([l.lower() + ":" + e for l, el in imp.items() for e in el])
        exps.append([str(e) for e in (r.get("exports", []) or [])])

        for j, d in enumerate((r.get("datadirectories", []) or [])[:15]):
            dd[i, 2 * j] = d.get("size", 0)
            dd[i, 2 * j + 1] = d.get("virtual_address", 0)

    header = sparse.hstack(
        [
            sparse.csr_matrix(hdr_num[:, :1]),
            H(10).transform(machine),
            H(10).transform(chars),
            H(10).transform(subsys),
            H(10).transform(dllc),
            H(10).transform(magic),
            sparse.csr_matrix(hdr_num[:, 1:]),
        ]
    )
    section = sparse.hstack(
        [
            sparse.csr_matrix(sec_gen),
            H(50, "pair").transform(s_size),
            H(50, "pair").transform(s_ent),
            H(50, "pair").transform(s_vsz),
            H(50).transform(s_entry),
            H(50).transform(s_props),
        ]
    )
    imports = sparse.hstack([H(256).transform(libs), H(1024).transform(funcs)])
    exports = H(128).transform(exps)
    X = np.hstack(
        [
            dense[:, :616],
            dense[:, 616:626],
            header.toarray().astype(np.float32),
            section.toarray().astype(np.float32),
            imports.toarray().astype(np.float32),
            exports.toarray().astype(np.float32),
            dd,
        ]
    )
    assert X.shape[1] == 2381, X.shape
    X = np.nan_to_num(np.maximum(X, 0), nan=0.0, posinf=0.0)
    return X, y, months


def main():
    if not ARCHIVE.exists():
        sys.exit(f"Missing {ARCHIVE}. Download https://ember.elastic.co/ember_dataset_2018_2.tar.bz2 there first.")
    t0 = time.time()
    print("sampling labelled files from the archive (one pass)…", flush=True)
    pools, seen, skipped = sample(ARCHIVE)
    print("parsing and vectorizing…", flush=True)
    tr = [json.loads(l) for l in pools["train"]]
    te = [json.loads(l) for l in pools["test"]]
    Xtr, ytr, mtr = vectorize(tr)
    Xte, yte, mte = vectorize(te)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        OUT,
        X_train=Xtr, y_train=ytr, X_test=Xte, y_test=yte,
        months_train=np.array(mtr), months_test=np.array(mte),
        meta=json.dumps({
            "labelled_seen_train": seen["train"], "labelled_seen_test": seen["test"], "unlabelled_skipped": skipped,
            "seed": SEED, "vectorizer": "EMBER v2 layout; raw counts; unsigned feature hashing",
        }),
    )
    print(
        f"done in {time.time() - t0:.0f}s · train pool {Xtr.shape} (malware {ytr.mean():.1%}) · "
        f"test {Xte.shape} (malware {yte.mean():.1%}) · months train {min(mtr)}–{max(mtr)}, test {min(mte)}–{max(mte)} · wrote {OUT}"
    )


if __name__ == "__main__":
    main()
