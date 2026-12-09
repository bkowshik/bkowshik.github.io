#!/usr/bin/env bash
# On a Colab CPU VM: restore Dreyer2023 and BNCI2014_001 from the mirror, then write /content/out/calibration.json.
# SUBJECTS=N runs on the first N subjects of each dataset only.
#   colab new -s calib-post
#   colab upload -s calib-post analyze.py /content/analyze.py
#   colab upload -s calib-post job.sh /content/job.sh
#   colab exec -s calib-post -f launch.py        # then colab exec -s calib-post -f poll.py until JOB-DONE
#   colab download -s calib-post /content/out/calibration.json ../../src/components/calibration/calibration.json
#   colab stop -s calib-post
set -euo pipefail
export MNE_DATA=/content/mne_data
mkdir -p "$MNE_DATA" /content/out

pip install -q "moabb @ git+https://github.com/NeuroTechX/moabb@555d14aebc1f1175e8476faeebabbfcafc522aba" "mne>=1.13" pyriemann huggingface_hub

python - <<'EOF'
import os
from huggingface_hub import snapshot_download

n = int(os.environ.get("SUBJECTS") or 0)
if n:
    patterns = ["Dreyer2023/*/[!s]*", "Dreyer2023/*/stimuli.zip"]
    patterns += [f"Dreyer2023/*/sub-{s:02d}.zip" for s in range(1, n + 1)]
    patterns += [f"BNCI2014_001/*/A{s:02d}*" for s in range(1, n + 1)]
else:
    patterns = ["Dreyer2023/*", "BNCI2014_001/*"]
snapshot_download("EEGDash/eeg-mi-datasets", repo_type="dataset", allow_patterns=patterns, local_dir="/content/mirror")
EOF
rsync -a /content/mirror/Dreyer2023/ "$MNE_DATA"/
rsync -a /content/mirror/BNCI2014_001/ "$MNE_DATA"/

python /content/analyze.py ${SUBJECTS:+--subjects "$SUBJECTS"} --out /content/out/calibration.json
echo JOB-DONE
