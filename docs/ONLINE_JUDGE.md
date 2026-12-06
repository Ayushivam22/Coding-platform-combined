# Online judge

The official judge supports C, C++ and Python. C/C++ compile once per submission. Each test runs in a new container with the compiled workspace mounted read-only. Python uses the same read-only source workspace. Expected outputs stay in the trusted judge process. Input is supplied through stdin.

Cases use whitespace-token comparison. This policy suits the included exercises and must be considered when authoring output-sensitive problems. Evaluation stops on the first failure. Tests passed counts completed successful cases.

| Bound | Value |
| --- | --- |
| Source | 64 KiB |
| Input or expected output per case | 64 KiB |
| Case count | 1–100 |
| Runtime limit per case | 100–5000 ms |
| Memory cap | 32–512 MiB |
| Compilation | 15 seconds, 512 MiB |
| Combined stdout and stderr | 64 KiB |
| Concurrent executions | Default 2, maximum 4 |
| Whole judging request budget | Approximately 10 minutes |

Measured execution time is Docker CLI wall time including container startup. It is not isolated CPU time. Memory caps are configured, but peak memory is not measured. OOM and signal exits are conservatively reported as runtime errors. No memory measurement or Memory Limit Exceeded claim is made.

QUEUED and RUNNING are persisted progress states. Terminal values are ACCEPTED, WRONG_ANSWER, COMPILE_ERROR, RUNTIME_ERROR, TIME_LIMIT_EXCEEDED, OUTPUT_LIMIT_EXCEEDED and INTERNAL_ERROR. COMPILE_ERROR preserves the existing frontend identifier. Fine-grained COMPILING progress is still pending.

The Docker runner has no network, dropped capabilities, no-new-privileges, a non-root UID, memory/swap/CPU/PID limits, read-only root filesystem, bounded temporary storage and file-size limit. An in-container timeout also bounds a process if the service dies. Normal and error paths force-remove the named container and remove its workspace.

A hard process crash can leave workspace directories. Operator cleanup and automated orphan recovery need further validation. Docker shares the host kernel and needs stronger isolation such as gVisor or microVMs before exposure to hostile public users. The Docker socket is never mounted into student containers.

Official runtime stdout/stderr are discarded from responses because submitted programs can echo private input. Compilation diagnostics are bounded and returned separately.

Runtime parameter references were reviewed in the Docker documentation. [Docker run reference](https://docs.docker.com/engine/containers/run/)
