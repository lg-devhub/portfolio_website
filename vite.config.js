import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import contactHandler from './api/contact.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootAssetsDir = path.resolve(__dirname, 'assets');
const MAX_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB chunks for instant MP4 moov seek & smooth streaming

function streamLocalMediaMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const urlPath = (req.url || '').split('?')[0];
  if (!urlPath.startsWith('/assets/')) return next();

  let safeName = '';
  try {
    safeName = path.basename(decodeURIComponent(urlPath));
  } catch {
    return next();
  }

  if (!/\.(mp4|webm|ogg|mp3|wav)$/i.test(safeName)) return next();

  const filePath = path.join(rootAssetsDir, safeName);
  if (!filePath.startsWith(rootAssetsDir + path.sep) || !fs.existsSync(filePath)) {
    return next();
  }

  const stat = fs.statSync(filePath);
  const total = stat.size;
  const ext = path.extname(safeName).toLowerCase();
  const mime =
    ext === '.mp4'
      ? 'video/mp4'
      : ext === '.webm'
        ? 'video/webm'
        : ext === '.ogg'
          ? 'video/ogg'
          : ext === '.mp3'
            ? 'audio/mpeg'
            : 'audio/wav';

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=3600');

  const pipeRange = (start, end) => {
    const chunkLen = end - start + 1;
    res.setHeader('Content-Length', String(chunkLen));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath, { start, end, highWaterMark: 256 * 1024 });
    const cleanup = () => {
      if (!stream.destroyed) stream.destroy();
    };
    req.once('close', cleanup);
    res.once('close', cleanup);
    stream.once('error', () => {
      cleanup();
      if (!res.writableEnded) res.end();
    });
    stream.pipe(res);
  };

  const range = req.headers.range;
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      let start = match[1] ? parseInt(match[1], 10) : 0;
      let end;
      if (!match[1] && match[2]) {
        // Suffix range: bytes=-131072
        const suffix = parseInt(match[2], 10);
        start = Math.max(0, total - suffix);
        end = total - 1;
      } else if (match[2]) {
        end = Math.min(parseInt(match[2], 10), total - 1);
      } else {
        // Open-ended range (e.g. bytes=0-): cap chunk so browser can instantly seek to moov atom
        end = Math.min(start + MAX_CHUNK_BYTES - 1, total - 1);
      }

      if (Number.isNaN(start) || Number.isNaN(end) || start >= total || start > end) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${total}`);
        return res.end();
      }

      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      pipeRange(start, end);
      return;
    }
  }

  res.statusCode = 200;
  pipeRange(0, total - 1);
}

function localApiContactMiddleware(req, res, next) {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath !== '/api/contact') return next();
  Promise.resolve(contactHandler(req, res)).catch(() => {
    if (!res.writableEnded) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ success: false, message: 'Erro interno no envio local.' }));
    }
  });
}

export default defineConfig({
  plugins: [
    {
      name: 'stream-root-assets-media',
      configureServer(server) {
        server.middlewares.use(localApiContactMiddleware);
        server.middlewares.use(streamLocalMediaMiddleware);
      },
      configurePreviewServer(server) {
        server.middlewares.use(localApiContactMiddleware);
        server.middlewares.use(streamLocalMediaMiddleware);
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
