import { describe, expect, test } from 'vitest';

import {
  formatCustomHeaders,
  mergeCustomHeaders,
  parseCustomHeaders,
  RESERVED_REQUEST_HEADERS,
} from './customHeaders';

describe('parseCustomHeaders', () => {
  test('parses one header per line and keeps values verbatim after the first colon', () => {
    expect(parseCustomHeaders('x-opencode-session: 6f1c2b0e\nX-Tenant: acme:prod')).toEqual({
      headers: { 'x-opencode-session': '6f1c2b0e', 'X-Tenant': 'acme:prod' },
      errors: [],
    });
  });

  test('ignores blank lines, comments and surrounding whitespace', () => {
    expect(parseCustomHeaders('\n  # source: console\n  x-trace:   abc  \r\n\n')).toEqual({
      headers: { 'x-trace': 'abc' },
      errors: [],
    });
  });

  test('reports malformed and reserved lines without dropping valid siblings', () => {
    const result = parseCustomHeaders('x-good: 1\nno colon here\nAuthorization: Bearer leaked\nx-after: 2');
    expect(result.headers).toEqual({ 'x-good': '1', 'x-after': '2' });
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('2: expected "Key: Value"');
    expect(result.errors[1]).toContain('3: "Authorization" is managed by the provider');
  });

  test('rejects names that are not RFC 7230 tokens', () => {
    const result = parseCustomHeaders('bad name: 1\nx-ok: 2');
    expect(result.headers).toEqual({ 'x-ok': '2' });
    expect(result.errors[0]).toContain('invalid header name "bad name"');
  });

  test('lets a repeated name keep its last value', () => {
    expect(parseCustomHeaders('x-a: 1\nx-a: 2').headers).toEqual({ 'x-a': '2' });
  });

  test('accepts an empty value so blanking a header in the UI removes nothing else', () => {
    expect(parseCustomHeaders('x-empty:')).toEqual({ headers: { 'x-empty': '' }, errors: [] });
  });
});

describe('formatCustomHeaders', () => {
  test('round-trips through parseCustomHeaders', () => {
    const headers = { 'x-opencode-session': '6f1c2b0e', 'x-tenant': 'acme corp' };
    expect(parseCustomHeaders(formatCustomHeaders(headers))).toEqual({ headers, errors: [] });
  });

  test('formats absent headers as empty text', () => {
    expect(formatCustomHeaders(undefined)).toBe('');
  });
});

describe('mergeCustomHeaders', () => {
  test('adds custom headers to the request headers', () => {
    expect(mergeCustomHeaders({ 'Content-Type': 'application/json' }, { 'x-opencode-session': 'a' })).toEqual({
      'Content-Type': 'application/json',
      'x-opencode-session': 'a',
    });
  });

  test('never overrides headers the provider derives from the API key', () => {
    const base = { Authorization: 'Bearer real', 'x-api-key': 'real' };
    expect(mergeCustomHeaders({ ...base }, {
      authorization: 'Bearer stale',
      'x-api-key': 'stale',
      'content-type': 'text/plain',
    })).toEqual(base);
  });

  test('leaves the base object untouched when no custom headers exist', () => {
    const base = { 'x-one': '1' };
    expect(mergeCustomHeaders(base, undefined)).toBe(base);
  });

  test('exposes the reserved set so the UI can explain rejections', () => {
    expect([...RESERVED_REQUEST_HEADERS]).toContain('authorization');
  });
});
