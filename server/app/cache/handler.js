import crypto from 'crypto';
import { cacheProvider } from '../../lib/cache/init.js';

const ALLOWED_EXACT_HOSTS = new Set([
  'api.alquran.cloud',
  'api.quran.com',
  'api.qurancdn.com',
  'mp3quran.net',
]);

function isAllowedTargetUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_EXACT_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith('.mp3quran.net');
  } catch {
    return false;
  }
}

export async function handleCachedProxyFetch(req, res, parsedUrl) {
  const targetUrl = parsedUrl.searchParams.get('url') || '';
  const ttlSec = Math.max(10, Math.min(86_400, parseInt(parsedUrl.searchParams.get('ttl') || '300', 10) || 300));

  if (!isAllowedTargetUrl(targetUrl)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Target URL is not in the allowed API host list.' }));
  }

  const ip = req.socket?.remoteAddress || 'unknown';
  try {
    const rlKey = `aimusic:rl:${ip}`;
    const count = await cacheProvider.incr(rlKey);
    if (count === 1) await cacheProvider.expire(rlKey, 60);
    if (count > 120) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Too many requests.' }));
    }
  } catch (err) {
    console.warn('[aimusic:rl] Redis unavailable, failing open:', err.message);
  }

  const hash = crypto.createHash('sha256').update(targetUrl).digest('hex');
  const cacheKey = `aimusic:http:${hash}`;

  try {
    const cached = await cacheProvider.get(cacheKey);
    if (cached) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'X-Cache': 'HIT' });
      return res.end(cached);
    }
  } catch (err) {
    console.warn('[aimusic:cache] Redis read failed:', err.message);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const upstream = await fetch(targetUrl, { signal: controller.signal });
    if (!upstream.ok) {
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: `Upstream HTTP ${upstream.status}` }));
    }
    const text = await upstream.text();
    cacheProvider.set(cacheKey, text, ttlSec).catch(() => {});
    res.writeHead(200, { 'Content-Type': 'application/json', 'X-Cache': 'MISS' });
    return res.end(text);
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: err.message || 'Upstream fetch failed' }));
  } finally {
    clearTimeout(timer);
  }
}

