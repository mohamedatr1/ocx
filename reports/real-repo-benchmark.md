# Real-repository index benchmark attempt

Date: 2026-11-27  
Host build under test: `bd800e649b`  
Repository: pinned `upstream/` OpenCode checkout  
Command: `ocx index build --json` with a temporary `OCX_HOME`

Result: the build **did not finish within 600 seconds** and was terminated by
the harness deadline. No completion JSON was produced. This is a measured
failure, not a performance claim. It confirms that the current synchronous
full-repository build is not acceptable for real large repositories.

Next required work:
- identify the dominant cost (walk, read, SQLite writes, FTS, reference resolution);
- implement bounded/incremental processing with cancellation;
- rerun on the same fixture and record completion time, peak RSS and file counts.
