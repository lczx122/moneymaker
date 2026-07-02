import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';

/**
 * Node's fetch ignores HTTP(S)_PROXY by default. Honor it when present so
 * self-hosters behind corporate proxies (and CI sandboxes) still reach the
 * market feed. A plain no-op everywhere else.
 */
declare global {
  // eslint-disable-next-line no-var
  var __serenityProxyInstalled: boolean | undefined;
}

if (!globalThis.__serenityProxyInstalled) {
  globalThis.__serenityProxyInstalled = true;
  const hasProxy =
    process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (hasProxy) {
    try {
      setGlobalDispatcher(new EnvHttpProxyAgent());
    } catch {
      // Older undici without EnvHttpProxyAgent — carry on without a proxy.
    }
  }
}

export {};
