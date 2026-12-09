// Express 서버 진입점: 정적 화면(client/)과 JSON API를 한 서버에서 제공한다.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import health from './routes/health.js';
import races from './routes/races.js';
import standings from './routes/standings.js';
import summary from './routes/summary.js';
import profiles from './routes/profiles.js';
import analysis from './routes/analysis.js';
import news from './routes/news.js';
import search from './routes/search.js';
import highlights from './routes/highlights.js';
import raceAnalysis from './routes/race-analysis.js';
import live from './routes/live.js';
import auth from './routes/auth.js';
import favorites from './routes/favorites.js';
import fantasy from './routes/fantasy.js';
import notifications from './routes/notifications.js';
import posts from './routes/posts.js';
import ai from './routes/ai.js';
import { scheduleNotifications } from './services/notifications.js';
import { scheduleNews } from './services/news.js';

const app = express();
const clientDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client');

// Render는 프록시 1단 뒤에서 동작한다: req.ip를 실제 접속 주소로(로그인·AI 한도에 사용)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// 보안 응답 헤더: 스크립트는 자기 서버만, 이미지는 F1 공식 이미지 주소, 글꼴은 Google Fonts만 허용한다.
// style 속성(h()의 style:)을 쓰므로 style-src에 'unsafe-inline'이 필요하다.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: https://media.formula1.com https://www.formula1.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': CSP,
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});
app.use(express.json());
app.use('/api/health', health);
app.use('/api/auth', auth);
app.use('/api/favorites', favorites);
app.use('/api/fantasy', fantasy);
app.use('/api/notifications', notifications);
app.use('/api/posts', posts);
app.use('/api/ai', ai);
app.use('/api/standings', standings);
app.use('/api/summary', summary);
app.use('/api', races); // /seasons, /races ...
app.use('/api', raceAnalysis); // /races/:id/pace
app.use('/api', live); // /races/:id/stream (SSE)
app.use('/api/analysis', analysis);
app.use('/api/news', news);
app.use('/api/search', search);
app.use('/api/highlights', highlights);
app.use('/api', profiles); // /drivers, /teams, /circuits

// 존재하지 않는 API 경로는 일관된 오류 형식으로 응답한다.
app.use('/api', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '존재하지 않는 API입니다.' } });
});

// 리플레이 위치 샘플(대용량 JSON)은 DB가 아니라 파일로 정적 서빙한다.
app.use('/data/replay', express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '../data/replay')));
app.use(express.static(clientDir));

// 없는 화면 주소는 한국어 404 화면으로 응답한다.
app.use((req, res) => res.status(404).sendFile(path.join(clientDir, '404.html')));

// 처리하지 못한 오류는 여기서 한 번에 응답한다(상세 내용은 로그에만 남긴다).
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: '서버 오류가 발생했습니다.' } });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`F1 PITWALL 서버: http://localhost:${port}`);
  scheduleNews(); // 뉴스 RSS: 시작 시 + 하루 1회
  scheduleNotifications(); // 알림: 시작 시 + 10분마다
});
