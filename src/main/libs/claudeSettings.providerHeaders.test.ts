import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('electron', () => ({
  net: { fetch: vi.fn() },
}));

import type { SqliteStore } from '../sqliteStore';
import { resolveAllEnabledProviderConfigs, setStoreGetter } from './claudeSettings';

function fakeStore(appConfig: unknown): SqliteStore {
  return {
    get: (key: string) => (key === 'app_config' ? appConfig : undefined),
    set: vi.fn(),
  } as unknown as SqliteStore;
}

const models = [{ id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash' }];

afterEach(() => {
  setStoreGetter(() => null);
});

describe('resolveAllEnabledProviderConfigs custom headers', () => {
  test('forwards custom request headers of enabled providers', () => {
    setStoreGetter(() => fakeStore({
      providers: {
        custom_0: {
          enabled: true,
          apiKey: 'oc_sk_test',
          baseUrl: 'https://opencode.ai/zen/go/v1',
          apiFormat: 'openai',
          headers: { 'x-opencode-session': 'session-1' },
          models,
        },
      },
    }));

    const resolved = resolveAllEnabledProviderConfigs();

    expect(resolved).toHaveLength(1);
    expect(resolved[0].providerName).toBe('custom_0');
    expect(resolved[0].headers).toEqual({ 'x-opencode-session': 'session-1' });
  });

  test('omits headers when unset or empty', () => {
    setStoreGetter(() => fakeStore({
      providers: {
        custom_0: {
          enabled: true,
          apiKey: 'key-a',
          baseUrl: 'https://a.test/v1',
          apiFormat: 'openai',
          headers: {},
          models,
        },
        custom_1: {
          enabled: true,
          apiKey: 'key-b',
          baseUrl: 'https://b.test/v1',
          apiFormat: 'openai',
          models,
        },
      },
    }));

    const resolved = resolveAllEnabledProviderConfigs();
    const byProvider = Object.fromEntries(resolved.map(config => [config.providerName, config]));

    expect(byProvider.custom_0.headers).toBeUndefined();
    expect(byProvider.custom_1.headers).toBeUndefined();
  });
});
