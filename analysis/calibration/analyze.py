"""Real data for the calibration post: Dreyer2023's learning curves, strangers' decoder and scalp patterns, and BNCI2014_001's two days."""

import argparse
import json

import moabb
import numpy as np
import pandas as pd
from mne import create_info
from mne.channels.layout import _find_topomap_coords
from mne.utils.check import _check_sphere
from moabb.datasets import BNCI2014_001, Dreyer2023
from moabb.paradigms import LeftRightImagery
from pyriemann.estimation import Covariances
from pyriemann.tangentspace import TangentSpace
from pyriemann.utils.base import invsqrtm
from pyriemann.utils.mean import mean_riemann
from pyriemann.utils.tangentspace import tangent_space
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

BAND = (8.0, 30.0)
WINDOW = (0.5, 3.5)
TEST = 20
K = range(1, 61)
K_DAYS = range(1, 53)
UNLABELLED = 20


def sessions(dataset, subject):
    """Yield (session, X, y, onset, run, info), trials sorted by run, then onset; y is 1 for the right hand."""
    paradigm = LeftRightImagery(fmin=BAND[0], fmax=BAND[1], tmin=WINDOW[0], tmax=WINDOW[1])
    epochs, labels, meta = paradigm.get_data(dataset, subjects=[subject], return_epochs=True)
    X = epochs.get_data(copy=False)
    y = (np.asarray(labels) == "right_hand").astype(int)
    onset = epochs.events[:, 0] / epochs.info["sfreq"]
    for session in pd.unique(meta["session"]):
        m = (meta["session"] == session).to_numpy()
        run = pd.factorize(meta.loc[m, "run"])[0]
        order = np.lexsort((onset[m], run))
        yield session, X[m][order], y[m][order], onset[m][order], run[order], epochs.info


def split(y):
    """The test block, each hand's last TEST trials, and the other trials, both in recording order."""
    test = np.sort(np.concatenate([np.flatnonzero(y == c)[-TEST:] for c in (0, 1)]))
    return np.setdiff1d(np.arange(len(y)), test), test


def first(y, rest, k):
    """The first k trials of each hand among rest."""
    idx = [rest[y[rest] == c][:k] for c in (0, 1)]
    if min(len(i) for i in idx) < k:
        raise ValueError(f"fewer than {k} calibration trials of a hand")
    return np.sort(np.concatenate(idx))


def curves(C, y, rest, tests, ks):
    """Accuracy on each (C, y) test set after calibrating on the first k trials of each hand, for every k."""
    out = [[] for _ in tests]
    for k in ks:
        idx = first(y, rest, k)
        clf = make_pipeline(TangentSpace(metric="riemann"), LogisticRegression(max_iter=1000))
        clf.fit(C[idx], y[idx])
        for acc, (Ct, yt) in zip(out, tests):
            acc.append(round(float((clf.predict(Ct) == yt).mean()), 4))
    return out


def aligned(C, ref):
    """Tangent vectors at the identity after re-centring C on the Riemannian mean of ref."""
    P = invsqrtm(mean_riemann(ref))
    return tangent_space(P @ C @ P, np.eye(C.shape[-1]))


def head(names):
    """2D positions of names on a head of radius 1 whose rim passes through Fpz, Oz, T7 and T8, as EEGLAB draws it."""
    full = create_info(list(names) + ["Fpz", "Oz", "T7", "T8"], 128.0, "eeg").set_montage("standard_1005")
    sphere = _check_sphere("eeglab", full)
    pos = _find_topomap_coords(full, picks=list(range(len(names))), sphere=sphere) / sphere[3]
    return [[round(float(a), 4), round(float(b), 4)] for a, b in pos]


def period(onset, run):
    """Median seconds from one cue to the next within a run."""
    gaps = np.diff(onset)[np.diff(run) == 0]
    return round(float(np.median(gaps)), 2)


def dreyer(subjects):
    people, train, test, periods = [], [], [], []
    for s in subjects:
        _, X, y, onset, run, info = next(sessions(Dreyer2023(), s))
        C = Covariances("oas").transform(X)
        rest, block = split(y)
        (own,) = curves(C, y, rest, [(C[block], y[block])], K)
        logvar = np.log(X.var(axis=-1))
        pattern = [round(float(np.corrcoef(logvar[:, c], y)[0, 1]), 4) for c in range(X.shape[1])]
        train.append((aligned(C, C), y))
        test.append((aligned(C[block], C[:UNLABELLED]), y[block]))
        periods.append(period(onset, run))
        people.append({"id": int(s), "trials": len(y), "own": own, "pattern": pattern})
        print(f"Dreyer2023 {s}: {len(y)} trials, own at k=60 {own[-1]:.3f}", flush=True)

    for j, person in enumerate(people):
        F = np.concatenate([f for i, (f, _) in enumerate(train) if i != j])
        Y = np.concatenate([t for i, (_, t) in enumerate(train) if i != j])
        clf = LogisticRegression(max_iter=2000).fit(F, Y)
        Ft, yt = test[j]
        person["strangers"] = round(float((clf.predict(Ft) == yt).mean()), 4)
        print(f"Dreyer2023 {person['id']}: strangers {person['strangers']:.3f}", flush=True)

    pos = head(info.ch_names)
    return {
        "k": list(K),
        "trialSeconds": float(np.median(periods)),
        "channels": info.ch_names,
        "pos": pos,
        "people": people,
    }


def bnci(subjects):
    people = []
    for s in subjects:
        days = {session: (Covariances("oas").transform(X), y) for session, X, y, *_ in sessions(BNCI2014_001(), s)}
        (C1, y1), (C2, y2) = (days[d] for d in sorted(days))
        rest, block = split(y1)
        same, nxt = curves(C1, y1, rest, [(C1[block], y1[block]), (C2, y2)], K_DAYS)
        people.append({"id": f"A{s:02d}", "sameDay": same, "nextDay": nxt})
        print(f"BNCI2014_001 {s}: same day {same[-1]:.3f}, next day {nxt[-1]:.3f}", flush=True)
    return {"k": list(K_DAYS), "people": people}


def main():
    # The mirror holds each dataset as its original host serves it; MOABB's default provider, NEMAR, would download anew.
    moabb.set_download_provider("upstream")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--subjects", type=int, help="only the first N subjects of each dataset")
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    out = {
        "dreyer": dreyer(Dreyer2023().subject_list[: args.subjects]),
        "bnci": bnci(BNCI2014_001().subject_list[: args.subjects]),
    }
    with open(args.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"wrote {args.out}", flush=True)


if __name__ == "__main__":
    main()
