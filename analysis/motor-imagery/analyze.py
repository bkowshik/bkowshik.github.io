"""Real data for the motor-imagery post: how the mu and beta rhythms change over each trial in Dreyer2023 (87 people).

For every person: band power over time at C3 and C4 relative to the fixation cross, for each imagined hand;
spectra during imagery and at rest with eyes open and closed; a map of the mu drop over the 27 electrodes;
how strongly neighbouring electrodes share the mu rhythm; and the same measures after a small Laplacian filter.
"""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mne
import moabb
import numpy as np
from moabb.datasets import Dreyer2023
from scipy.signal import hilbert, welch

EEG = 27
EPOCH = (-3.0, 6.5)  # around the arrow; the cross appears at -3 s, the beep at -1 s, imagery ends at +5 s
BASELINE = (-2.5, -1.25)  # fixation cross, before the beep
IMAGERY = (0.5, 4.5)
BANDS = {"mu": (8.0, 13.0), "beta": (15.0, 30.0)}
STEP = 0.125  # seconds per point of a time course
FREQS = (3.0, 40.0)
TRACE_SFREQ = 128

# Each electrode's four nearest neighbours in this montage, for a small Laplacian: the electrode minus their mean.
NEIGHBOURS = {
    "C3": ["FC3", "CP3", "C5", "C1"],
    "C4": ["FC4", "CP4", "C6", "C2"],
    "Cz": ["FCz", "CPz", "C1", "C2"],
}


def r(v, n=3):
    return np.round(np.asarray(v, dtype=float), n).tolist()


def laplacian(data, names):
    """Add Laplacian versions of C3, C4 and Cz as extra channels named L-C3 and so on, along axis -2."""
    idx = {n: i for i, n in enumerate(names)}
    extra = [data[..., idx[c], :] - np.mean([data[..., idx[n], :] for n in nb], axis=0) for c, nb in NEIGHBOURS.items()]
    return np.concatenate([data, np.stack(extra, axis=-2)], axis=-2), names + [f"L-{c}" for c in NEIGHBOURS]


def runs(subject):
    """The six imagery runs' EEG, each as (raw, events) with events coded 1 left, 2 right."""
    for raw in Dreyer2023().get_data([subject])[subject]["0"].values():
        raw = raw.copy().pick("eeg")
        assert len(raw.ch_names) == EEG, raw.ch_names
        events, _ = mne.events_from_annotations(raw, event_id={"left_hand": 1, "right_hand": 2}, verbose=False)
        yield raw, events


def epochs_of(raw, events, band=None):
    """Trials as (n, channels + Laplacians, time) in µV, filtered to band (or 1-40 Hz) on the continuous run."""
    lo, hi = band or (1.0, 40.0)
    f = raw.copy().filter(lo, hi, method="iir", iir_params=dict(order=4, ftype="butter"), verbose=False)
    ep = mne.Epochs(f, events, tmin=EPOCH[0], tmax=EPOCH[1], baseline=None, preload=True, verbose=False)
    X, names = laplacian(ep.get_data(copy=False) * 1e6, list(ep.ch_names))
    return X, ep.events[:, 2] - 1, names


def rest(subject, task):
    """Eyes-open or eyes-closed resting EEG, 10 s trimmed from each end, as (channels + Laplacians, time) in µV."""
    root = Path(mne.get_config("MNE_DATA")) / "MNE-dreyer2023-data" / f"sub-{subject:02d}" / "eeg"
    path = root / f"sub-{subject:02d}_task-{task}baseline_eeg.edf"
    if not path.exists():
        return None, None
    raw = mne.io.read_raw_edf(path, preload=True, verbose=False)
    raw.pick([c for c in raw.ch_names if not c.startswith(("EOG", "EMG"))])
    raw.filter(1.0, 40.0, method="iir", iir_params=dict(order=4, ftype="butter"), verbose=False)
    sf = raw.info["sfreq"]
    X = raw.get_data()[:, int(10 * sf) : -int(10 * sf)] * 1e6
    return laplacian(X, list(raw.ch_names))


def induced(X, y):
    """Band power of each trial after removing its hand's average response, so that only the rhythm's own
    changes remain, not the brain's response to seeing the arrow (the inter-trial variance method)."""
    Z = X.copy()
    for hand in (0, 1):
        Z[y == hand] -= X[y == hand].mean(axis=0)
    return np.abs(hilbert(Z, axis=-1)) ** 2


def spectrum(x, sf):
    """Log10 power (µV²/Hz) over FREQS at 1 Hz resolution, averaged over leading axes."""
    f, p = welch(x, fs=sf, nperseg=int(sf), noverlap=int(sf) // 2, axis=-1)
    keep = (f >= FREQS[0]) & (f <= FREQS[1])
    p = p[..., keep]
    while p.ndim > 1:
        p = p.mean(axis=0)
    return f[keep], np.log10(p)


def peak(freqs, logp):
    """The mu peak above the 1/f background: a line in log-log fitted on 3-6 and 33-40 Hz; the largest
    excess in 7-14 Hz, in dB, and its frequency."""
    lf = np.log10(freqs)
    flank = ((freqs >= 3) & (freqs <= 6)) | ((freqs >= 33) & (freqs <= 40))
    fit = np.polyval(np.polyfit(lf[flank], logp[flank], 1), lf)
    band = (freqs >= 7) & (freqs <= 14)
    excess = 10 * (logp - fit)
    i = np.argmax(np.where(band, excess, -np.inf))
    return float(excess[i]), float(freqs[i])


def person(subject, keep_traces):
    raws = list(runs(subject))
    sf = raws[0][0].info["sfreq"]
    t = np.arange(int(round((EPOCH[1] - EPOCH[0]) * sf)) + 1) / sf + EPOCH[0]
    base = (t >= BASELINE[0]) & (t < BASELINE[1])
    imag = (t >= IMAGERY[0]) & (t < IMAGERY[1])
    bins = int(round(STEP * sf))
    nb = len(t) // bins

    broad = [epochs_of(raw, ev) for raw, ev in raws]
    names = broad[0][2]
    X = np.concatenate([b[0] for b in broad])
    y = np.concatenate([b[1] for b in broad])
    ch = {n: i for i, n in enumerate(names)}

    out = {"id": int(subject), "trials": int(len(y))}
    course, maps = {}, {}
    for band, edges in BANDS.items():
        Xb = np.concatenate([epochs_of(raw, ev, edges)[0] for raw, ev in raws])
        power = induced(Xb, y)  # trials, channels, time
        rel = {}
        for hand in (0, 1):
            m = power[y == hand].mean(axis=0)
            m = m / m[:, base].mean(axis=1, keepdims=True) - 1
            rel[hand] = m
            if band == "mu":
                maps["left" if hand == 0 else "right"] = r(100 * m[:EEG, imag].mean(axis=1), 1)
        binned = {h: rel[h][:, : nb * bins].reshape(len(names), nb, bins).mean(axis=-1) for h in rel}
        # Contralateral: C4 for the left hand, C3 for the right; ipsilateral the other way round.
        for pre in ("", "L-"):
            contra = (binned[0][ch[pre + "C4"]] + binned[1][ch[pre + "C3"]]) / 2
            ipsi = (binned[0][ch[pre + "C3"]] + binned[1][ch[pre + "C4"]]) / 2
            key = band + ("Lap" if pre else "")
            course[key] = {"contra": r(100 * contra, 1), "ipsi": r(100 * ipsi, 1)}
            out[key + "Drop"] = round(
                float(100 * ((rel[0][ch[pre + "C4"], imag].mean() + rel[1][ch[pre + "C3"], imag].mean()) / 2)), 1
            )
            out[key + "IpsiDrop"] = round(
                float(100 * ((rel[0][ch[pre + "C3"], imag].mean() + rel[1][ch[pre + "C4"], imag].mean()) / 2)), 1
            )
        if band == "mu":
            # How much neighbouring electrodes share the mu rhythm: correlation of the band-passed signals.
            seg = Xb[:, :, imag | base]
            flat = seg.transpose(1, 0, 2).reshape(len(names), -1)
            C = np.corrcoef(flat)
            out["corr"] = {
                "C3-C1": round(float(C[ch["C3"], ch["C1"]]), 3),
                "C3-Cz": round(float(C[ch["C3"], ch["Cz"]]), 3),
                "C3-C4": round(float(C[ch["C3"], ch["C4"]]), 3),
                "L-C3-L-C4": round(float(C[ch["L-C3"], ch["L-C4"]]), 3),
            }
            out["corrMatrix"] = C[:EEG, :EEG]
            if keep_traces:
                out["muCourse"] = {
                    f"{c}-{h}": r(100 * binned[hand][ch[c]], 1)
                    for c in ("C3", "C4", "L-C3", "L-C4")
                    for hand, h in ((0, "left"), (1, "right"))
                }
    out["course"] = course
    out["map"] = maps

    # Spectra during imagery, contralateral and ipsilateral, at C3/C4 as recorded.
    for pre, key in (("", "spec"), ("L-", "specLap")):
        _, contra = spectrum(np.concatenate([X[y == 0][:, ch[pre + "C4"], imag], X[y == 1][:, ch[pre + "C3"], imag]]), sf)
        freqs, ipsi = spectrum(np.concatenate([X[y == 0][:, ch[pre + "C3"], imag], X[y == 1][:, ch[pre + "C4"], imag]]), sf)
        out[key] = {"contra": r(contra), "ipsi": r(ipsi)}
    out["freqs"] = freqs.tolist()

    # Each person's own band: the 4 Hz window in 6-30 Hz where imagery lowers the opposite side most
    # relative to the same side, on the Laplacian spectra; then the time course in that band.
    lat = 10 * (np.array(out["specLap"]["contra"]) - np.array(out["specLap"]["ipsi"]))
    starts = [f for f in range(6, 28)]
    means = [lat[(freqs >= f) & (freqs <= f + 3)].mean() for f in starts]
    lo = starts[int(np.argmin(means))]
    out["ownBand"] = [lo, lo + 4]
    out["ownLat"] = round(float(min(means)), 2)
    raw_lat = 10 * (np.array(out["spec"]["contra"]) - np.array(out["spec"]["ipsi"]))
    out["ownLatRaw"] = round(float(raw_lat[(freqs >= lo) & (freqs <= lo + 3)].mean()), 2)
    Xo = np.concatenate([epochs_of(raw, ev, (lo, lo + 4))[0] for raw, ev in raws])
    po = induced(Xo, y)
    rel = {}
    for hand in (0, 1):
        m = po[y == hand].mean(axis=0)
        rel[hand] = m / m[:, base].mean(axis=1, keepdims=True) - 1
    binned = {h: rel[h][:, : nb * bins].reshape(len(names), nb, bins).mean(axis=-1) for h in rel}
    for pre, key in (("", "own"), ("L-", "ownLap")):
        contra = (binned[0][ch[pre + "C4"]] + binned[1][ch[pre + "C3"]]) / 2
        ipsi = (binned[0][ch[pre + "C3"]] + binned[1][ch[pre + "C4"]]) / 2
        course[key] = {"contra": r(100 * contra, 1), "ipsi": r(100 * ipsi, 1)}

    # Rest with eyes open and closed: spectra over the hand areas and at the back of the head.
    for task in ("OE", "CE"):
        R, rnames = rest(subject, task)
        if R is None:
            continue
        rc = {n: i for i, n in enumerate(rnames)}
        _, central = spectrum(R[[rc["C3"], rc["C4"]]], sf)
        _, back = spectrum(R[[rc["P3"], rc["Pz"], rc["P4"]]], sf)
        f, lap = spectrum(R[[rc["L-C3"], rc["L-C4"]]], sf)
        out["rest" + task] = {"central": r(central), "back": r(back), "lap": r(lap)}
        if task == "OE":
            height, at = peak(f, lap)
            out["muPeak"] = round(height, 2)
            out["muPeakHz"] = at

    if keep_traces:
        # Single trials for the opening figure: for each hand, a trial whose mu power drops on the opposite
        # side but not on the same side, at the 90th percentile of that one-sidedness: clear, not extreme.
        Xmu = np.concatenate([epochs_of(raw, ev, BANDS["mu"])[0] for raw, ev in raws])
        step = int(sf // TRACE_SFREQ)
        traces = {}
        for hand, c, other in ((0, "C4", "C3"), (1, "C3", "C4")):
            idx = np.flatnonzero(y == hand)
            pw = np.abs(hilbert(Xmu[idx], axis=-1)) ** 2
            shown = (t >= 1.25) & (t < 5.0)  # while the feedback bar is up, as the figure labels it
            ratio = lambda k: pw[:, ch[k], shown].mean(axis=1) / pw[:, ch[k], base].mean(axis=1)
            score = np.log(ratio(c)) + np.maximum(0, -np.log(ratio(other)))  # low: opposite drops, same side holds
            best = idx[np.argsort(score)[len(score) // 10]]
            traces["left" if hand == 0 else "right"] = {
                "trial": int(best),
                c: {"raw": r(X[best, ch[c], ::step], 2), "mu": r(Xmu[best, ch[c], ::step], 2)},
                other: {"raw": r(X[best, ch[other], ::step], 2), "mu": r(Xmu[best, ch[other], ::step], 2)},
            }
        out["traces"] = traces
        out["traceSfreq"] = TRACE_SFREQ
    return out, names[:EEG], nb


def safe(args):
    s, traces = args
    try:
        return s, person(s, traces), None
    except Exception as e:  # keep going: one broken recording should not stop the other 86
        return s, None, repr(e)


def main():
    moabb.set_download_provider("upstream")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--subjects", type=int, nargs="*", help="only these subjects")
    parser.add_argument("--traces", type=int, nargs="*", default=[22, 38, 72, 56], help="subjects whose single trials to keep")
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    people, mats = [], []
    jobs = [(s, s in args.traces) for s in (args.subjects or Dreyer2023().subject_list)]
    with ProcessPoolExecutor(args.workers) as pool:
        for s, result, err in pool.map(safe, jobs):
            if err:
                print(f"Dreyer2023 {s}: FAILED {err}", flush=True)
                continue
            p, names, nb = result
            mats.append(p.pop("corrMatrix"))
            people.append(p)
            print(
                f"Dreyer2023 {s}: {p['trials']} trials, mu drop contra {p['muDrop']}% ipsi {p['muIpsiDrop']}%, "
                f"Laplacian {p['muLapDrop']}% / {p['muLapIpsiDrop']}%, own band {p['ownBand']} {p['ownLat']} dB, "
                f"peak {p.get('muPeak')} dB at {p.get('muPeakHz')} Hz",
                flush=True,
            )

    out = {
        "epoch": list(EPOCH),
        "baseline": list(BASELINE),
        "imagery": list(IMAGERY),
        "step": STEP,
        "bands": BANDS,
        "channels": names,
        "corrMean": r(np.mean(mats, axis=0), 3),
        "people": people,
    }
    with open(args.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"wrote {args.out}", flush=True)


if __name__ == "__main__":
    main()
