// F1 공식 사이트(formula1.com/en/teams)가 쓰는 팀 로고·차량 사진 주소를 team.logo·team.car에 저장한다.
// 실행: npm run collect:team-images [-- --year 2026]
// 주소 규칙(12.01 팀 페이지에서 확인): common/f1/{연도}/{팀}/{연도}{팀}logowhite.webp, …carright.webp.
// 없는 주소는 404라서, 실제로 200이 오는 것만 저장한다. 팀 이름(경로)과 Jolpica 팀 id가 달라 아래 표로 연결한다.
import { parseArgs } from 'node:util';
import { pool, query } from '../server/db.js';

const SLUGS = {
  mclaren: 'mclaren', red_bull: 'redbullracing', audi: 'audi', alpine: 'alpine', cadillac: 'cadillac',
  mercedes: 'mercedes', aston_martin: 'astonmartin', ferrari: 'ferrari', williams: 'williams',
  rb: 'racingbulls', haas: 'haasf1team',
};
const { values } = parseArgs({ options: { year: { type: 'string' } } });
const year = Number(values.year ?? new Date().getUTCFullYear());
const BASE = 'https://media.formula1.com/image/upload';
const exists = async (url) => (await fetch(url, { method: 'HEAD' })).status === 200;

try {
  for (const [id, slug] of Object.entries(SLUGS)) {
    const dir = `v1740000001/common/f1/${year}/${slug}/${year}${slug}`;
    const logo = `${BASE}/c_lfill,w_96/q_auto/${dir}logowhite.webp`;
    const car = `${BASE}/c_lfill,h_224/q_auto/${dir}carright.webp`;
    const [okLogo, okCar] = [await exists(logo), await exists(car)];
    const { rowCount } = await query('UPDATE team SET logo = $2, car = $3 WHERE id = $1',
      [id, okLogo ? logo : null, okCar ? car : null]);
    console.log(`${id}: 로고 ${okLogo ? 'O' : 'X'} · 차량 ${okCar ? 'O' : 'X'} (${rowCount}행)`);
  }
} finally {
  await pool.end();
}
