import 'dotenv/config';
import http from 'http';
import { handleCachedProxyFetch } from './app/cache/handler.js';
import { closeRedis } from './lib/cache/init.js';

const PORT = parseInt(process.env.PORT || '3006', 10);

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  try {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Malformed request URL or Host header' }));
    }

    if (req.method === 'GET' && parsedUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'ok', service: 'ai-musicplayer-app', cache: 'redis', timestamp: new Date().toISOString() }));
    }

    if (req.method === 'GET' && parsedUrl.pathname === '/api/cache/fetch') {
      return await handleCachedProxyFetch(req, res, parsedUrl);
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Route not found' }));
  } catch (err) {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
});

server.listen(PORT, () => {
  console.log(`AI Music Player Redis cache server running on http://localhost:${PORT}`);
});

const shutdown = async () => {
  await closeRedis();
  server.close(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

