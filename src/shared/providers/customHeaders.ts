/**
 * Custom request headers for user-defined providers (SSOT).
 *
 * Some OpenAI-compatible endpoints require headers beyond the API key — e.g.
 * OpenCode Go requires a stable `x-opencode-session` id on every inference
 * request. The Settings UI stores them as one `Key: Value` line per entry; the
 * renderer request paths and the OpenClaw config sync both consume this module
 * so parsing rules never diverge.
 */

export type CustomHeaderParseResult = {
  headers: Record<string, string>;
  errors: string[];
};

/** RFC 7230 token: printable ASCII minus separators. */
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/**
 * Headers whose values come from the API key or the transport itself. Letting a
 * user override them silently breaks authentication, so they are rejected at
 * parse time instead of being merged.
 */
export const RESERVED_REQUEST_HEADERS: ReadonlySet<string> = new Set([
  'authorization',
  'content-type',
  'x-api-key',
  'x-goog-api-key',
  'anthropic-version',
]);

/**
 * Parse the `Key: Value` textarea into headers.
 *
 * Blank lines and `#` comments are ignored. A malformed line is reported and
 * dropped; valid siblings still apply so one typo does not discard the whole
 * set.
 */
export const parseCustomHeaders = (text: string): CustomHeaderParseResult => {
  const headers: Record<string, string> = {};
  const errors: string[] = [];

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;

    const separator = line.indexOf(':');
    if (separator <= 0) {
      errors.push(`${index + 1}: expected "Key: Value"`);
      return;
    }

    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!HEADER_NAME_PATTERN.test(name)) {
      errors.push(`${index + 1}: invalid header name "${name}"`);
      return;
    }
    if (RESERVED_REQUEST_HEADERS.has(name.toLowerCase())) {
      errors.push(`${index + 1}: "${name}" is managed by the provider; remove it`);
      return;
    }

    headers[name] = value;
  });

  return { headers, errors };
};

/** Render stored headers back into the textarea format. */
export const formatCustomHeaders = (headers?: Record<string, string>): string => (
  Object.entries(headers ?? {})
    .map(([name, value]) => `${name}: ${value}`)
    .join('\n')
);

/**
 * Merge custom headers into a request's headers. Reserved names are skipped
 * defensively (values loaded from older configs may predate validation).
 */
export const mergeCustomHeaders = (
  base: Record<string, string>,
  custom?: Record<string, string>,
): Record<string, string> => {
  if (!custom) return base;
  for (const [name, value] of Object.entries(custom)) {
    if (RESERVED_REQUEST_HEADERS.has(name.toLowerCase())) continue;
    base[name] = value;
  }
  return base;
};
