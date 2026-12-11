#!/usr/bin/env bash
# On a Colab CPU VM: restore Dreyer2023 from the mirror, then write /content/out/motor-imagery.json.
#   colab new -s mi-post
#   colab upload -s mi-post analyze.py /content/analyze.py
#   colab upload -s mi-post job.sh /content/job.sh
#   colab exec -s mi-post -f launch.py        # then colab exec -s mi-post -f poll.py until JOB-DONE
#   colab download -s mi-post /content/out/motor-imagery.json motor-imagery.full.json
#   colab stop -s mi-post
# The opening figure's trials were chosen after this run, so person 56 was rerun alone with the same script:
#   python analyze.py --subjects 56 --out t56.json
# then: python slim.py motor-imagery.full.json ../../src/components/motor-imagery/motor-imagery.json t56.json
set -euo pipefail
export MNE_DATA=/content/mne_data
mkdir -p "$MNE_DATA" /content/out

pip install -q "moabb @ git+https://github.com/NeuroTechX/moabb@555d14aebc1f1175e8476faeebabbfcafc522aba" "mne>=1.13" huggingface_hub

python - <<'PY'
from huggingface_hub import snapshot_download
snapshot_download("EEGDash/eeg-mi-datasets", repo_type="dataset", allow_patterns=["Dreyer2023/*"], local_dir="/content/mirror")
PY
rsync -a /content/mirror/Dreyer2023/ "$MNE_DATA"/

# Each worker holds a person's trials in several bands at once, about 2 GB.
WORKERS=$(python -c "import os; print(max(1, min(os.cpu_count(), int(os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 2.5e9))))")
echo "workers: $WORKERS"
python /content/analyze.py --workers "$WORKERS" --out /content/out/motor-imagery.json
echo JOB-DONE
