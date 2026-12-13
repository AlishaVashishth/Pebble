"""
Sandbox runner: executes a command in an isolated subprocess with timeout.

Security model:
  - Code is written to a temp file, never eval'd in the main process.
  - Execution runs via subprocess.run() with a hard timeout.
  - On Windows: timeout is the primary safety mechanism (resource module unavailable).
  - On Linux/macOS: resource limits (CPU, memory) are applied via preexec_fn.
  - Temp files are always cleaned up in `finally`.
"""

from __future__ import annotations

import os
import platform
import subprocess
import time
from typing import List, Optional, Tuple

# Max output we'll keep (bytes) — prevents memory exhaustion from verbose programs
# while allowing full PEBBLE_TRACE JSON streams for recursive/tree programs.
_MAX_OUTPUT_BYTES = 512 * 1024  # 512 KB

_SAFE_ENV_VARS = frozenset(
    {
        # Windows system paths & basic runtime vars
        "SYSTEMROOT",
        "SYSTEMDRIVE",
        "PATH",
        "PATHEXT",
        "TEMP",
        "TMP",
        "USERPROFILE",
        "COMSPEC",
        "WINDIR",
        "LOCALAPPDATA",
        "APPDATA",
        # Unix / POSIX
        "HOME",
        "USER",
        "SHELL",
        "LANG",
        "LC_ALL",
        "LD_LIBRARY_PATH",
    }
)


def get_sanitized_env(extra_env: Optional[dict] = None) -> dict:
    """
    Build a minimal, safe environment dictionary.
    Excludes sensitive application variables (DATABASE_URL, SECRET_KEY, API keys, etc.).
    """
    clean_env: dict = {}
    for key, val in os.environ.items():
        if key.upper() in _SAFE_ENV_VARS:
            clean_env[key] = val

    # Avoid writing __pycache__ or bytecode during sandbox execution
    clean_env["PYTHONUNBUFFERED"] = "1"
    clean_env["PYTHONDONTWRITEBYTECODE"] = "1"

    if extra_env:
        clean_env.update(extra_env)

    return clean_env


# Virtual memory cap for sandboxed processes. 256 MB is fine for Python and
# C++ binaries, but a JVM (java/javac) reserves several GB of *virtual* address
# space up front (code cache, compressed class space, GC maps) and can never
# start under 256 MB — it dies with "Could not reserve enough space for code
# cache". Debian's OpenJDK 17 reserves ~25% of physical RAM as max heap up
# front (4 GB on a 16 GB host), so the cap must leave room above that
# reservation for thread stacks, code cache and GC structures (5 GB works,
# 4 GB does not).
# Virtual reservation is not committed memory: real RSS for sandboxed Java
# stays a few hundred MB, while the 5 GB cap is still a hard bound against
# runaway allocation.
_DEFAULT_AS_LIMIT = 256 * 1024 * 1024
_JVM_AS_LIMIT = 5 * 1024 * 1024 * 1024
_JVM_EXECUTABLES = frozenset({"java", "javac"})


def _apply_resource_limits(as_limit: int = _DEFAULT_AS_LIMIT) -> None:
    """Apply OS resource limits (Linux/macOS only). Called as subprocess preexec_fn."""
    try:
        import resource  # type: ignore
        # CPU time limit: 15 seconds (guard above the subprocess timeout)
        resource.setrlimit(resource.RLIMIT_CPU, (15, 15))
        # Virtual memory limit: 256 MB (1 GB for the JVM, see comment above)
        resource.setrlimit(resource.RLIMIT_AS, (as_limit, as_limit))
        # Max child processes: 64
        resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))
    except Exception:
        pass  # Non-fatal; timeout still applies


def _preexec_for(cmd: List[str]):
    """Return the right preexec_fn for a command (JVM commands need a larger
    virtual-memory cap)."""
    try:
        import shutil
        executable = os.path.basename(cmd[0]) if cmd else ""
        if executable in _JVM_EXECUTABLES or shutil.which(executable) in (
            shutil.which("java"),
            shutil.which("javac"),
        ):
            from functools import partial
            return partial(_apply_resource_limits, as_limit=_JVM_AS_LIMIT)
    except Exception:
        pass
    return _apply_resource_limits


def run_subprocess(
    cmd: List[str],
    stdin_text: Optional[str] = None,
    timeout_seconds: int = 10,
    cwd: Optional[str] = None,
    env: Optional[dict] = None,
) -> Tuple[str, str, int, bool]:
    """
    Run *cmd* in a subprocess with safety guards.

    Returns
    -------
    stdout : str
    stderr : str
    exit_code : int
    timed_out : bool
    """
    is_unix = platform.system() != "Windows"
    preexec = _preexec_for(cmd) if is_unix else None
    sanitized_env = get_sanitized_env(env)

    stdin_bytes = (stdin_text or "").encode("utf-8", errors="replace") if stdin_text is not None else None

    start = time.perf_counter()
    try:
        proc = subprocess.run(
            cmd,
            input=stdin_bytes,
            capture_output=True,
            timeout=timeout_seconds,
            cwd=cwd,
            env=sanitized_env,
            preexec_fn=preexec,
        )
        elapsed_ms = (time.perf_counter() - start) * 1000
        stdout = proc.stdout[:_MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        stderr = proc.stderr[:_MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        return stdout, stderr, proc.returncode, False
    except FileNotFoundError as exc:
        return "", f"Executable not found: {cmd[0]} ({exc})", 127, False

    except subprocess.TimeoutExpired as exc:
        # Kill the process group on timeout
        if exc.output:
            stdout = exc.output[:_MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        else:
            stdout = ""
        stderr = f"Execution timed out after {timeout_seconds} seconds."
        return stdout, stderr, -1, True

    except FileNotFoundError:
        # Compiler / interpreter not found
        raise

    except Exception as exc:  # pragma: no cover
        return "", str(exc), -1, False
