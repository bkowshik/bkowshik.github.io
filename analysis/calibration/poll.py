"""Print whether job.sh still runs, any download from a host other than the mirror, and the log's tail."""

import subprocess

sh = "pgrep -af '[j]ob.sh'; grep -E 'Downloading data from|Preparing to download' /content/job.log | grep -v huggingface.co | head -3; tail -n 12 /content/job.log"
print(subprocess.run(sh, shell=True, capture_output=True, text=True).stdout)
