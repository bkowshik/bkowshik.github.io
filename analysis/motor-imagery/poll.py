"""Print whether job.sh still runs, how many people are done, any failure, and the log's tail."""

import subprocess

sh = (
    "pgrep -af '[j]ob.sh'; grep -a 'workers:' /content/job.log; "
    "echo done: $(grep -ac 'Dreyer2023 .*trials' /content/job.log); "
    "grep -a 'FAILED\\|Traceback' /content/job.log | tail -3; tail -n 3 /content/job.log"
)
print(subprocess.run(sh, shell=True, capture_output=True, text=True).stdout)
