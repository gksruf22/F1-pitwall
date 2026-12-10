// 시연용 샘플 데이터: 평가용 계정·샘플 사용자, 게시글·댓글, 즐겨찾기, Fantasy 예측(seed-demo.json).
// 실행할 때마다 @f1pitwall.test 계정을 지우고(글·댓글·예측·알림까지 함께 삭제) 처음부터 다시 넣는다.
// 평가용 계정 비밀번호는 .env의 DEMO_PASSWORD. 다른 샘플 계정은 무작위 비밀번호라 로그인하지 않는다.
//   npm run seed:demo            넣기(다시 넣기)
//   npm run seed:demo -- --remove  지우기만
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { query, pool } from '../server/db.js';
import { hashPassword } from '../server/services/auth.js';
import { createNotifications } from '../server/services/notifications.js';

const DOMAIN = '@f1pitwall.test';
const data = JSON.parse(readFileSync(new URL('./seed-demo.json', import.meta.url), 'utf8'));

// 같은 입력이면 같은 결과가 나오는 난수(예측이 실행할 때마다 바뀌지 않게)
function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const POOL = ['antonelli', 'russell', 'max_verstappen', 'norris', 'leclerc', 'hamilton', 'piastri', 'hadjar'];

async function main() {
  await query(`DELETE FROM app_user WHERE email LIKE $1`, [`%${DOMAIN}`]);
  if (process.argv.includes('--remove')) return console.log('샘플 데이터 삭제 완료');
  if (!process.env.DEMO_PASSWORD) throw new Error('.env에 DEMO_PASSWORD가 없습니다.');

  const id = {};
  for (const u of data.users) {
    const pw = u.key === 'demo' ? process.env.DEMO_PASSWORD : randomBytes(24).toString('base64url');
    const { rows } = await query(
      `INSERT INTO app_user (email, nickname, pw_hash, created_utc) VALUES ($1, $2, $3, '2026-03-01T00:00:00Z') RETURNING id`,
      [u.email, u.nickname, hashPassword(pw)]);
    id[u.key] = rows[0].id;
    for (const [kind, ref] of u.favorites) await query('INSERT INTO favorite (user_id, kind, ref_id) VALUES ($1, $2, $3)', [id[u.key], kind, ref]);
  }

  for (const p of data.posts) {
    const { rows } = await query('INSERT INTO post (user_id, title, body, created_utc) VALUES ($1, $2, $3, $4) RETURNING id', [id[p.by], p.title, p.body, p.at]);
    for (const c of p.comments) await query('INSERT INTO comment (post_id, user_id, body, created_utc) VALUES ($1, $2, $3, $4)', [rows[0].id, id[c.by], c.body, c.at]);
  }

  // Fantasy: 2026 끝난 레이스에 사용자마다 fantasyFrom 라운드부터 약 80% 참여, 예측 시각은 결승 하루 전
  const { rows: races } = await query(
    `SELECT ra.id, ra.round, s.start_utc FROM race ra JOIN session s ON s.race_id = ra.id AND s.type = 'R'
      WHERE ra.season = 2026 AND EXISTS (SELECT 1 FROM result r WHERE r.session_id = s.id) ORDER BY ra.round`);
  const fixed = new Map(data.fantasyFixed.map((f) => [`${f.user}:${f.round}`, f.pick]));
  let n = 0;
  for (const [ui, u] of data.users.entries()) {
    const rand = rng(ui + 1);
    for (const r of races) {
      if (r.round < u.fantasyFrom) continue;
      let pick = fixed.get(`${u.key}:${r.round}`);
      if (!pick) {
        if (rand() > 0.8) continue;
        pick = [];
        while (pick.length < 3) { const d = POOL[Math.floor(rand() ** 1.6 * POOL.length)]; if (!pick.includes(d)) pick.push(d); }
      }
      await query(
        `INSERT INTO fantasy_prediction (user_id, race_id, p1, p2, p3, updated_utc) VALUES ($1, $2, $3, $4, $5, $6::timestamptz - interval '1 day')`,
        [id[u.key], r.id, ...pick, r.start_utc]);
      n++;
    }
  }

  await createNotifications(); // 채점 + 즐겨찾기·Fantasy 알림 생성
  console.log(`샘플 데이터: 사용자 ${data.users.length}명, 글 ${data.posts.length}개, 댓글 ${data.posts.reduce((a, p) => a + p.comments.length, 0)}개, 예측 ${n}건`);
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
