// F1 공식 레이스 페이지가 쓰는 트랙 지도(흰 외곽선, 투명 배경) 주소를 circuit.map에 저장한다.
// 실행: npm run collect:circuit-maps [-- --year 2026]
// 주소 규칙(12.01 2026 레이스 페이지 23곳에서 확인): common/f1/{연도}/track/{연도}track{이름}whiteoutline.webp.
// 이름은 대부분 도시(locality)를 소문자로 붙인 것이고(Monte Carlo → montecarlo), 다른 곳만 아래 표로 둔다.
// 없는 주소는 404라서 실제로 200이 오는 것만 저장한다.
import { parseArgs } from 'node:util';
import { pool, query } from '../server/db.js';

const SLUGS = {
  catalunya: 'catalunya', spa: 'spafrancorchamps', hungaroring: 'hungaroring', interlagos: 'interlagos',
  marina_bay: 'singapore', yas_marina: 'yasmarinacircuit', madring: 'madring',
};
const { values } = parseArgs({ options: { year: { type: 'string' } } });
const year = Number(values.year ?? new Date().getUTCFullYear());
const slugOf = (c) => SLUGS[c.id] ?? (c.locality ?? '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();

try {
  const { rows } = await query(
    'SELECT DISTINCT c.id, c.locality FROM race ra JOIN circuit c ON c.id = ra.circuit_id WHERE ra.season = $1 ORDER BY c.id', [year]);
  for (const c of rows) {
    const url = `https://media.formula1.com/image/upload/c_fit,h_560/q_auto/v1740000001/common/f1/${year}/track/${year}track${slugOf(c)}whiteoutline.webp`;
    const ok = (await fetch(url, { method: 'HEAD' })).status === 200;
    await query('UPDATE circuit SET map = $2 WHERE id = $1', [c.id, ok ? url : null]);
    console.log(`${c.id} (${slugOf(c)}): ${ok ? 'O' : 'X'}`);
  }
} finally {
  await pool.end();
}
