import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');
const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function getCacheControl(pathname) {
  if (pathname.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (pathname === '/sw.js' || pathname === '/index.html' || pathname === '/') {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

async function sendFile(res, filePath, pathname, headOnly) {
  const data = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': data.byteLength,
    'Cache-Control': getCacheControl(pathname),
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(headOnly ? undefined : data);
}

export function createMutqinServer(staticRoot = distDir) {
  const resolvedRoot = path.resolve(staticRoot);

  return http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Method Not Allowed' }));
      return;
    }

    const headOnly = method === 'HEAD';
    let pathname = '/';
    try {
      pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (pathname === '/api/health') {
      const body = JSON.stringify({ status: 'ok', app: 'mutqin' });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(headOnly ? undefined : body);
      return;
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(headOnly ? undefined : JSON.stringify({ error: 'Not Found' }));
      return;
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const candidate = path.resolve(resolvedRoot, relativePath);

    // Guard against path traversal outside dist/
    if (candidate !== resolvedRoot && !candidate.startsWith(`${resolvedRoot}${path.sep}`)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    try {
      const stat = await fs.stat(candidate);
      if (stat.isFile()) {
        await sendFile(res, candidate, pathname, headOnly);
        return;
      }
    } catch {
      // Missing file; handle below
    }

    // Never return index.html for missing static assets or explicit file extensions
    if (pathname.startsWith('/assets/') || path.extname(pathname) !== '') {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(headOnly ? undefined : 'Not Found');
      return;
    }

    // SPA navigation fallback to index.html
    try {
      await sendFile(res, path.join(resolvedRoot, 'index.html'), '/index.html', headOnly);
    } catch {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(headOnly ? undefined : 'Missing build output');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const server = createMutqinServer(distDir);
  server.listen(port, host, () => {
    console.log(`Mutqin server listening at http://${host}:${port}`);
  });
}
