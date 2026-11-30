import http from 'node:http';
import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const port = Number(process.env.PORT || 3000);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8'
};

const sendJson = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };

const server = http.createServer(async (req, res) => {
  const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (requestPath.startsWith('/api/') && req.method === 'OPTIONS') return sendJson(res, 204, {});
  if (requestPath === '/api/generate' && req.method === 'POST') return sendJson(res, 503, { code: 'missing_gemini_key', error: '本地預覽尚未設定 GEMINI_API_KEY，Cloudflare Pages Functions 部署後即可呼叫 Gemini。' });
  if (requestPath === '/api/config' && req.method === 'GET') return sendJson(res, 200, { supabaseUrl: '', supabaseAnonKey: '', maintenance: { enabled: false, notice: '' }, antiDebug: { enabled: false }, adSlots: [] });
  if (requestPath === '/api/admin-login' && (req.method === 'POST' || req.method === 'PUT')) return sendJson(res, 503, { code: 'supabase_not_configured', error: '本地預覽尚未設定會員與管理者服務，請部署後設定 Supabase 環境變數。' });
  if (requestPath.startsWith('/api/') && requestPath !== '/api/config' && req.method !== 'GET') return sendJson(res, 503, { code: 'supabase_not_configured', error: '本地預覽尚未設定 Supabase 環境變數。' });
  if (requestPath.startsWith('/api/') && requestPath !== '/api/config') return sendJson(res, 503, { code: 'supabase_not_configured', error: '本地預覽尚未設定 Supabase 環境變數。' });
  const candidate = path.resolve(root, `.${requestPath}`);
  const safe = candidate.startsWith(root) ? candidate : path.join(root, 'index.html');
  let file = safe;
  try { const info = await stat(file); if (info.isDirectory()) file = path.join(file, 'index.html'); } catch { file = path.join(root, 'index.html'); }
  try {
    const extension = path.extname(file);
    res.writeHead(200, { 'Content-Type': mime[extension] || 'application/octet-stream', 'Cache-Control': extension === '.html' ? 'no-cache' : 'public, max-age=3600' });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); }
});

server.listen(port, '0.0.0.0', () => console.log(`DD Tribu preview listening on http://0.0.0.0:${port}`));
