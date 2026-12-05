# Raw Learning

- Standard browsers expose dropped file content but not a reliable absolute filesystem path; immediate reading is best modeled as a session-only document, not a new root context.
- Existing document payload and rendering paths can support external transient content without a server upload API.
- Every asynchronous `File.text()` ingestion needs latest-request generation control; event order alone does not preserve user intent.
- Browser drag tests must wait on user-visible settled conditions such as switcher closure rather than assuming event dispatch awaits async listeners.
- A global npm symlink can be structurally correct while a sandboxed smoke still fails on loopback binding; reproduce foreground to separate installation failure from execution-policy failure.
