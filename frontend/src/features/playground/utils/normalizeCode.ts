/**
 * Normalize source code consistently across display, preflight wrapping, and execution tracing.
 * - Strips UTF-8 BOM
 * - Converts CRLF and CR to LF
 * - Expands tabs to 4 spaces
 */
export function normalizeCode(code: string): string {
  return (code || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ');
}
