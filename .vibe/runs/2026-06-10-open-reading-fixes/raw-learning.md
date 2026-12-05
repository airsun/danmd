# Raw Learning

- File mode should treat the user-provided document path as authoritative. Directory scans are an index, not the source of truth for explicit targets.
- Reader state should commit after document fetch success. Persisting activePath before I/O completes creates both race and recovery problems.
- Companion recommendations need a "current artifact root" prefix, not assumptions about whether the app was launched at that root.
