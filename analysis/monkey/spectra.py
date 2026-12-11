"""Spectra for the Monkey to Miracle post: each sitting's power spectrum, block by block.

    ~/code/bkowshik/monkey-to-miracle/.venv/bin/python analysis/monkey/spectra.py \
        --repo ~/code/bkowshik/monkey-to-miracle

Reads the raw recordings in <repo>/data/raw/ (they stay off GitHub) and finds
each sitting's blocks with the repo's own scripts/journey.py, so the blocks
match the Journey page. Writes src/components/monkey/spectra.json.

Like the Journey page's summary, the output is coarse and relative: for each
block, the average spectrum of its clean 4 s windows as a share of 1-40 Hz
power, in 0.5 Hz bins from 1 to 30 Hz. No values in the board's own units.
"""

import argparse
import importlib.util
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import signal

BLOCKS = ["open/pre", "closed/pre", "meditation", "closed/post"]
F_LO, F_HI, BIN = 1.0, 30.0, 0.5


def load_journey(repo: Path):
    spec = importlib.util.spec_from_file_location("journey", repo / "scripts" / "journey.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def spectra(j, path: Path) -> dict:
    summary = j.summarise(path)
    x = pd.read_csv(path)["Channel1"].to_numpy() * j.COUNTS_PER_UNIT
    nper = int(j.WIN_S * j.FS)
    f, t, S = signal.spectrogram(x, fs=j.FS, nperseg=nper, noverlap=nper - int(j.STEP_S * j.FS), window="hann")
    t = t - j.WIN_S / 2
    starts = (t * j.FS).astype(int)
    bad = np.array([np.ptp(x[s:s + nper]) for s in starts]) > j.BAD_PTP

    edges = np.arange(F_LO, F_HI + BIN / 2, BIN)
    out = {}
    for b in summary["blocks"]:
        if b["name"] not in BLOCKS:
            continue
        good = (t >= b["start"]) & (t + j.WIN_S <= b["end"]) & ~bad
        p = S[:, good].mean(axis=1)
        total = p[(f >= 1) & (f < 40)].sum()
        share = [p[(f >= lo) & (f < lo + BIN)].sum() / total for lo in edges[:-1]]
        out[b["name"]] = {"windows": int(good.sum()), "share": [round(float(v), 4) for v in share]}
    return {"date": summary["date"], "blocks": out}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--repo", type=Path, required=True, help="the monkey-to-miracle checkout")
    parser.add_argument("--out", type=Path, default=Path("src/components/monkey/spectra.json"))
    args = parser.parse_args()

    j = load_journey(args.repo)
    days = [spectra(j, p) for p in sorted((args.repo / "data" / "raw").glob("*.csv"))]
    hz = [F_LO + i * BIN for i in range(int((F_HI - F_LO) / BIN))]
    args.out.write_text(json.dumps({"bin_hz": BIN, "hz": hz, "days": days}, separators=(",", ":")) + "\n")
    print(f"wrote {args.out}: {len(days)} sittings")


if __name__ == "__main__":
    main()
