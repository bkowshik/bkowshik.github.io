"""Start job.sh detached on the Colab VM, logging to /content/job.log."""

import os
import subprocess

log = open("/content/job.log", "w")
subprocess.Popen(["bash", "/content/job.sh"], stdout=log, stderr=subprocess.STDOUT, start_new_session=True, env=os.environ.copy())
print("launched", os.environ.get("SUBJECTS") or "all subjects")
