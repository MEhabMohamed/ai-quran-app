export class ApiError extends Error {
  status: number;
  url: string;

  constructor(message: string, status: number, url: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
  }
}

async function fetchJsonWithTimeout<T>(targetUrl: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, { signal: controller.signal });
    if (!res.ok) {
      throw new ApiError(`HTTP ${res.status} fetching ${targetUrl}`, res.status, targetUrl);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

let proxyUnavailableUntil = 0;

export async function httpGetJson<T>(
  url: string,
  options: { timeoutMs?: number; retries?: number; cacheTtlMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 12_000, retries = 1, cacheTtlMs = 300_000 } = options;
  const ttlSec = Math.max(10, Math.round(cacheTtlMs / 1000));
  const useProxy =
    typeof window !== 'undefined' &&
    window.location?.protocol?.startsWith('http') &&
    cacheTtlMs > 0 &&
    Date.now() >= proxyUnavailableUntil;
  const proxyUrl = `/api/cache/fetch?url=${encodeURIComponent(url)}&ttl=${ttlSec}`;
  const proxyTimeoutMs = Math.min(timeoutMs, 2_500);

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      if (useProxy && Date.now() >= proxyUnavailableUntil) {
        try {
          return await fetchJsonWithTimeout<T>(proxyUrl, proxyTimeoutMs);
        } catch (proxyErr) {
          if (proxyErr instanceof ApiError && proxyErr.status === 429) {
            throw proxyErr;
          }
          // If proxy server is down/unreachable/5xx, temporarily bypass it so subsequent requests are instant
          if (!(proxyErr instanceof ApiError) || proxyErr.status >= 500 || proxyErr.status === 404) {
            proxyUnavailableUntil = Date.now() + 60_000;
          }
          // Fall back to direct upstream fetch if proxy rejects or is unavailable
        }
      }
      return await fetchJsonWithTimeout<T>(url, timeoutMs);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
