"""Keep only what the post draws from analyze.py's output: python slim.py full.json page.json [traces.json]

traces.json, if given, is another analyze.py output whose single trials replace the full run's, for a person
rerun alone after the choice of trial changed."""

import json
import sys

import numpy as np

TEXTBOOK = 56  # the clearest head of the calibration post; its single trials open this post
SPAN = (-2.5, 6.5)  # seconds of each time course to keep


def main(src, dst, traces=None):
    d = json.load(open(src))
    if traces:
        override = {p["id"]: p for p in json.load(open(traces))["people"] if "traces" in p}
        for p in d["people"]:
            if p["id"] in override:
                p["traces"] = override[p["id"]]["traces"]
                p["traceSfreq"] = override[p["id"]]["traceSfreq"]
    freqs = np.array(d["people"][0]["freqs"])
    alpha = (freqs >= 8) & (freqs <= 13)
    t0, step = d["epoch"][0], d["step"]
    n = len(d["people"][0]["course"]["ownLap"]["contra"])
    t = t0 + step * (np.arange(n) + 0.5)
    keep = (t >= SPAN[0]) & (t <= SPAN[1])
    ints = lambda v: [int(round(x)) for x in np.asarray(v)[keep]]
    two = lambda v: [round(float(x), 2) for x in v]

    people = []
    for p in d["people"]:
        q = {
            "id": p["id"],
            "band": p["ownBand"],
            "lat": p["ownLat"],
            "latRaw": p["ownLatRaw"],
            "muDrop": p["muDrop"],
            "muIpsi": p["muIpsiDrop"],
            "muLapDrop": p["muLapDrop"],
            "muLapIpsi": p["muLapIpsiDrop"],
            "peak": p.get("muPeak"),
            "peakHz": p.get("muPeakHz"),
            "corr": p["corr"],
            "contra": ints(p["course"]["ownLap"]["contra"]),
            "ipsi": ints(p["course"]["ownLap"]["ipsi"]),
            "specContra": two(p["specLap"]["contra"]),
            "specIpsi": two(p["specLap"]["ipsi"]),
        }
        if "restOE" in p and "restCE" in p:
            q["eyesBack"] = round(float(10 * np.mean(np.subtract(p["restCE"]["back"], p["restOE"]["back"])[alpha])), 2)
            q["eyesCentral"] = round(
                float(10 * np.mean(np.subtract(p["restCE"]["central"], p["restOE"]["central"])[alpha])), 2
            )
        if p["id"] == TEXTBOOK and "traces" in p:
            sf = p["traceSfreq"]
            tt = t0 + np.arange(len(p["traces"]["left"]["C3"]["mu"])) / sf
            k = (tt >= SPAN[0]) & (tt <= SPAN[1])
            q["traces"] = {
                hand: {
                    ch: {kind: [round(float(x), 1) for x in np.asarray(v[kind])[k]] for kind in ("raw", "mu")}
                    for ch, v in tr.items()
                    if ch in ("C3", "C4")
                }
                for hand, tr in p["traces"].items()
            }
            q["traceSfreq"] = sf
        people.append(q)

    out = {
        "span": list(SPAN),
        "step": step,
        "t": [round(float(x), 4) for x in t[keep]],
        "freqs": freqs.tolist(),
        "baseline": d["baseline"],
        "imagery": d["imagery"],
        "channels": d["channels"],
        "corrC3": [round(float(x), 3) for x in np.array(d["corrMean"])[d["channels"].index("C3")]],
        "corrC4": [round(float(x), 3) for x in np.array(d["corrMean"])[d["channels"].index("C4")]],
        "textbook": TEXTBOOK,
        "people": people,
    }
    with open(dst, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"wrote {dst}: {len(people)} people")


if __name__ == "__main__":
    main(*sys.argv[1:])
