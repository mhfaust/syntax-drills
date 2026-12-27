/** The large files Pyodide needs, which the page downloads for its worker. */
export type PyodideFiles = { wasm: ArrayBuffer; stdlib: ArrayBuffer };

/** Sent to the worker once, separately from its requests. */
export type PyodideFilesMessage = { type: 'files' } & (
  { files: PyodideFiles; error?: undefined } | { files?: undefined; error: string }
);
