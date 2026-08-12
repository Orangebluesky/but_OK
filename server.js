/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 로컬 개발용 Node.js 서버 (server.js)
 * ====================================================================
 * 
 * Vercel 개발 CLI(vercel dev) 없이도 `node server.js` 명령어로
 * 로컬에서 프론트엔드 웹페이지와 /api/analyze 백엔드 API를 바로 시연할 수 있게 해줍니다.
 */

require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const analyzeHandler = require('./api/analyze');

const PORT = process.env.PORT || 3000;

// MIME 타입 구조체
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // 1. API 요청 포워딩 (/api/analyze)
  if (pathname.startsWith('/api/analyze')) {
    if (req.method === 'POST') {
      let bodyStr = '';
      req.on('data', chunk => { bodyStr += chunk; });
      req.on('end', async () => {
        try {
          req.body = bodyStr ? JSON.parse(bodyStr) : {};
        } catch (e) {
          req.body = {};
        }
        try {
          await analyzeHandler(req, res);
        } catch (err) {
          console.error('[BUY:OK Server Error]:', err);
          if (!res.writableEnded) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
              ok: false,
              code: 'SERVER_EXCEPTION',
              message: '서버 내부 처리 중 예외가 발생했습니다.'
            }));
          }
        }
      });
      return;
    } else {
      req.query = Object.fromEntries(parsedUrl.searchParams);
      try {
        await analyzeHandler(req, res);
      } catch (err) {
        console.error('[BUY:OK Server Error]:', err);
        if (!res.writableEnded) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({
            ok: false,
            code: 'SERVER_EXCEPTION',
            message: '서버 내부 처리 중 예외가 발생했습니다.'
          }));
        }
      }
      return;
    }
  }

  // 2. 정적 파일 라이브러리 포워딩 (최상위 index.html 및 public/ 디렉토리)
  let filePath;
  if (pathname === '/' || pathname === '/index.html') {
    filePath = path.join(__dirname, 'index.html');
  } else {
    filePath = path.join(__dirname, pathname);
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // SPA Fallback (최상위 index.html)
        fs.readFile(path.join(__dirname, 'index.html'), (indexErr, indexContent) => {
          if (indexErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(indexContent);
          }
        });
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 BUY:OK AI 로컬 개발 서버가 시작되었습니다!`);
  console.log(`👉 접속 주소: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
